// Prepara la carpeta "dist" lista para subir a InfinityFree (htdocs). Verifica límites y secretos.
import { cpSync, rmSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../web', import.meta.url));
const dist = fileURLToPath(new URL('../dist', import.meta.url));
rmSync(dist, { recursive: true, force: true });
cpSync(web, dist, { recursive: true, filter: (s) => !/config\.example\.js$/.test(s) });

let problemas = 0;
(function revisar(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { revisar(p); continue; }
    const kb = statSync(p).size / 1024;
    if (kb > 1000) { console.error(`✗ ${p} pesa ${kb.toFixed(0)} KB (InfinityFree limita archivos a 1 MB)`); problemas++; }
    if (/\.(js|json|html)$/.test(n)) {
      const t = readFileSync(p, 'utf8');
      const jwt = (t.match(/eyJ[\w-]+\.[\w-]+\./g) || []).some((x) => /service_role/.test(Buffer.from(x.split('.')[1], 'base64').toString()));
      if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(t) || jwt) { console.error('✗ Posible clave secreta en ' + p); problemas++; }
    }
  }
})(dist);
if (problemas) { console.error(`\n${problemas} problema(s). No subas esta carpeta.`); process.exit(1); }
console.log('✓ dist/ lista. Sube TODO su contenido (incluido .htaccess) a la carpeta htdocs de InfinityFree.');
