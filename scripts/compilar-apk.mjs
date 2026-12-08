// Empaqueta la web dentro del proyecto Android (android/), compila el APK de lanzamiento y lo deja en web/descargas/.
// Requiere: Android Studio (JDK incluido) + Android SDK, y android/keystore.properties (firma, fuera de Git).
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const android = join(raiz, 'android');
const jdk = process.env.JAVA_HOME || 'C:/Program Files/Android/Android Studio/jbr';
const sdk = process.env.ANDROID_HOME || join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
if (!existsSync(join(android, 'keystore.properties'))) { console.error('✗ Falta android/keystore.properties (firma). Sin ella el APK no se puede instalar de forma estable.'); process.exit(1); }
if (!existsSync(sdk)) { console.error('✗ No encuentro el Android SDK en ' + sdk); process.exit(1); }

console.log('1/4 Preparando la web…');
execFileSync(process.execPath, [join(raiz, 'scripts', 'build-deploy.mjs')], { stdio: 'inherit', cwd: raiz });
const assets = join(android, 'app', 'src', 'main', 'assets', 'web');
rmSync(assets, { recursive: true, force: true });
cpSync(join(raiz, 'dist'), assets, { recursive: true, filter: (s) => !/[\\/](descargas|presentacion)([\\/]|$)/.test(s) && !/\.htaccess$/.test(s) });

console.log('2/4 Configurando el SDK…');
writeFileSync(join(android, 'local.properties'), `sdk.dir=${sdk.replaceAll('\\', '/')}\n`);

console.log('3/4 Compilando el APK (Gradle)…');
const gradlew = join(android, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
execFileSync(gradlew, ['assembleRelease', '--console=plain'], { stdio: 'inherit', cwd: android, env: { ...process.env, JAVA_HOME: jdk }, shell: process.platform === 'win32' });

console.log('4/4 Publicando en web/descargas/…');
const apk = join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(apk)) { console.error('✗ No se generó el APK (¿falta la firma?)'); process.exit(1); }
const destino = join(raiz, 'web', 'descargas');
mkdirSync(destino, { recursive: true });
cpSync(apk, join(destino, 'ledger.apk'));
const gradle = readFileSync(join(android, 'app', 'build.gradle.kts'), 'utf8');
const info = {
  version: /versionName = "([^"]+)"/.exec(gradle)[1],
  codigo: Number(/versionCode = (\d+)/.exec(gradle)[1]),
  android_minimo: Number(/minSdk = (\d+)/.exec(gradle)[1]),
  bytes: statSync(apk).size,
  sha256: createHash('sha256').update(readFileSync(apk)).digest('hex'),
};
writeFileSync(join(destino, 'version.json'), JSON.stringify(info, null, 2) + '\n');
console.log(`✓ web/descargas/ledger.apk  v${info.version}  ${(info.bytes / 1048576).toFixed(1)} MB  sha256 ${info.sha256.slice(0, 16)}…`);
