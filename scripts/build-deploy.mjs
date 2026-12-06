// Prepara la carpeta "dist" lista para subir a InfinityFree (htdocs). Verifica límites y secretos.
import { cpSync, rmSync, readdirSync, statSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../web', import.meta.url));
const dist = fileURLToPath(new URL('../dist', import.meta.url));
rmSync(dist, { recursive: true, force: true });
cpSync(web, dist, { recursive: true, filter: (s) => !/config\.example\.js$/.test(s) });

// Archivos que no viven en Git: la librería de Supabase (se copia desde node_modules) y la configuración pública.
const vendor = join(dist, 'js', 'vendor', 'supabase.js');
if (!existsSync(vendor)) {
  const umd = fileURLToPath(new URL('../node_modules/@supabase/supabase-js/dist/umd/supabase.js', import.meta.url));
  if (!existsSync(umd)) { console.error('✗ Falta la librería de Supabase: ejecuta "npm install" antes de compilar.'); process.exit(1); }
  mkdirSync(join(dist, 'js', 'vendor'), { recursive: true });
  cpSync(umd, vendor);
}
const cfg = join(dist, 'js', 'config.js');
if (!existsSync(cfg)) {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (url && key) {
    let urlOk = false;
    try { const u = new URL(url); urlOk = u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname === '/' && !u.search; } catch { /* inválida */ }
    if (!urlOk) { console.error('✗ SUPABASE_URL no tiene el formato https://<proyecto>.supabase.co'); process.exit(1); }
    const claveOk = /^[A-Za-z0-9_.-]+$/.test(key) && (key.startsWith('sb_publishable_') || key.startsWith('eyJ')) && !key.includes('sb_secret_');
    if (!claveOk) { console.error('✗ SUPABASE_PUBLISHABLE_KEY debe ser la clave publishable (nunca la secret ni service_role).'); process.exit(1); }
    writeFileSync(cfg, 'export const config = ' + JSON.stringify({ supabaseUrl: url, supabaseKey: key }, null, 2) + ';\n');
    console.log('✓ config.js generado desde las variables de entorno.');
  } else {
    writeFileSync(cfg, "export const config = { supabaseUrl: '', supabaseKey: '' };\n");
    console.warn('! Sin SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY: la web saldrá solo con modo local (sin cuentas).');
  }
}

let problemas = 0;
(function revisar(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { revisar(p); continue; }
    const kb = statSync(p).size / 1024;
    // El APK solo se sirve desde Vercel; InfinityFree (1 MB por archivo) debería omitir descargas/.
    if (kb > 1000 && !/descargas[\\/]ledger\.apk$/.test(p)) { console.error(`✗ ${p} pesa ${kb.toFixed(0)} KB (InfinityFree limita archivos a 1 MB)`); problemas++; }
    if (/\.(js|json|html)$/.test(n)) {
      const t = readFileSync(p, 'utf8');
      const jwt = (t.match(/eyJ[\w-]+\.[\w-]+\./g) || []).some((x) => /service_role/.test(Buffer.from(x.split('.')[1], 'base64').toString()));
      if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(t) || jwt) { console.error('✗ Posible clave secreta en ' + p); problemas++; }
    }
  }
})(dist);
if (problemas) { console.error(`\n${problemas} problema(s). No subas esta carpeta.`); process.exit(1); }
console.log('✓ dist/ lista. Sube TODO su contenido (incluido .htaccess) a la carpeta htdocs de InfinityFree.');
