// Sube la carpeta dist/ a InfinityFree por FTP usando curl (sin dependencias de terceros).
// Variables: FTP_SERVER, FTP_USERNAME, FTP_PASSWORD, FTP_DIR (opcional, por defecto /htdocs/).
// Uso: node scripts/deploy-ftp.mjs [--dry]   (--dry solo lista lo que subiría)
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const dry = process.argv.includes('--dry');
const { FTP_SERVER, FTP_USERNAME, FTP_PASSWORD } = process.env;
const dir = (process.env.FTP_DIR || '/htdocs/').replace(/\/?$/, '/');

if (!dry && (!FTP_SERVER || !FTP_USERNAME || !FTP_PASSWORD)) {
  console.log('::notice::Faltan los secrets FTP_SERVER, FTP_USERNAME y FTP_PASSWORD: se omite la subida a InfinityFree.');
  process.exit(0);
}
if (!/^[A-Za-z0-9.-]+$/.test(FTP_SERVER || 'x')) { console.error('FTP_SERVER inválido (solo el nombre del servidor, sin ftp:// ni rutas).'); process.exit(1); }

const archivos = [];
(function recorrer(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) recorrer(p); else archivos.push(p);
  }
})(dist);
// .htaccess al final: así el sitio no cambia de reglas a mitad de la subida.
archivos.sort((a, b) => Number(a.endsWith('.htaccess')) - Number(b.endsWith('.htaccess')));

let fallos = 0;
for (const f of archivos) {
  const remoto = dir + relative(dist, f).split(sep).join('/');
  if (dry) { console.log(`(simulado) ${remoto}`); continue; }
  // Credenciales por stdin (--config -): no aparecen en la lista de procesos.
  const esc = (t) => t.split(String.fromCharCode(92)).join(String.fromCharCode(92, 92)).split('"').join(String.fromCharCode(92) + '"');
  const nl = String.fromCharCode(10);
  const conf = [`url = "ftp://${FTP_SERVER}${remoto}"`, `user = "${esc(FTP_USERNAME)}:${esc(FTP_PASSWORD)}"`, `upload-file = "${f.split(sep).join('/')}"`, 'ftp-create-dirs', 'silent', 'show-error', 'fail', 'max-time = 120', 'retry = 2'].join(nl) + nl;
  const r = spawnSync('curl', ['--config', '-'], { input: conf, encoding: 'utf8' });
  if (r.status !== 0) { fallos++; console.error(`✗ ${remoto}: ${(r.stderr || '').trim().replace(FTP_PASSWORD, '***')}`); } else console.log(`✓ ${remoto}`);
}
console.log(`${archivos.length - fallos}/${archivos.length} archivos ${dry ? 'listados' : 'subidos'} a ${FTP_SERVER || '(simulación)'}${dir}`);
if (fallos) process.exit(1);
