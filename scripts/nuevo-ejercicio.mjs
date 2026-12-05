// Prepara un ejercicio nuevo. Uso: node scripts/nuevo-ejercicio.mjs 2027
// Copia las reglas del último ejercicio como BORRADOR (todo el catálogo queda "pendiente") para que alguien
// actualice la UIT y los topes con las normas oficiales. NO crea el cronograma: debe cargarse desde la resolución de SUNAT.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const anio = Number(process.argv[2]);
if (!Number.isInteger(anio) || anio < 2026 || anio > 2100) { console.error('Uso: node scripts/nuevo-ejercicio.mjs AAAA'); process.exit(1); }
const dir = new URL('../web/js/data/', import.meta.url);
const indice = JSON.parse(readFileSync(new URL('ejercicios.json', dir), 'utf8'));
if (indice.anios.includes(anio)) { console.error(`El ejercicio ${anio} ya existe.`); process.exit(1); }
const base = Math.max(...indice.anios.filter((a) => a < anio));
const reglas = JSON.parse(readFileSync(new URL(`reglas-${base}.json`, dir), 'utf8'));

reglas.version = `${anio}.0-borrador`;
reglas.vigencia = { desde: `${anio}-01-01`, hasta: `${anio}-12-31` };
reglas.estado_global = `BORRADOR: copiado de ${base}. Actualizar UIT y topes con las normas oficiales y validar con contador colegiado antes de usar`;
reglas.catalogo = reglas.catalogo.map((c) => ({ ...c, estado: 'pendiente' }));
const destino = new URL(`reglas-${anio}.json`, dir);
if (existsSync(destino)) { console.error('Ya existe reglas-' + anio + '.json'); process.exit(1); }
writeFileSync(destino, JSON.stringify(reglas, null, 2) + '\n');
indice.anios = [...indice.anios, anio].sort();
writeFileSync(new URL('ejercicios.json', dir), JSON.stringify(indice) + '\n');
console.log(`Creado reglas-${anio}.json (borrador). Falta: UIT ${anio} (DS del MEF), topes y cronograma-${anio}.json (resolución de SUNAT). Ver docs/actualizar-ejercicio.md`);
