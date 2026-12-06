// Genera web/js/data/reglas-AAAA.json (2020-2025) a partir de la estructura de reglas-2026.json.
// Cambia lo que depende del año (UIT, vigencia, topes en UIT, textos). El resto de parámetros se mantiene: están marcados «por verificar».
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../web/js/data/', import.meta.url);
const base = JSON.parse(readFileSync(new URL('reglas-2026.json', dir), 'utf8'));
const UIT = {
  2020: [4300, 'Decreto Supremo 380-2019-EF'], 2021: [4400, 'Decreto Supremo 392-2020-EF'], 2022: [4600, 'Decreto Supremo 398-2021-EF'],
  2023: [4950, 'Decreto Supremo 309-2022-EF'], 2024: [5150, 'Decreto Supremo 260-2023-EF'], 2025: [5350, 'Decreto Supremo 301-2024-EF'],
};
const miles = (n) => n.toLocaleString('en-US');
for (const [a, [uit, norma]] of Object.entries(UIT)) {
  const r = JSON.parse(JSON.stringify(base));
  r.version = `${a}.1`;
  r.vigencia = { desde: `${a}-01-01`, hasta: `${a}-12-31` };
  r.estado_global = `BORRADOR: generado a partir de la estructura 2026 con la UIT de ${a}; los demás parámetros están por verificar`;
  r.uit = uit;
  const s = r.trabajo.suspension;
  s.anual = Math.round(uit * 8.75); s.mensual = Math.round(s.anual / 12);
  s.directores_anual = Math.round(uit * 7); s.directores_mensual = Math.round(s.directores_anual / 12);
  r.catalogo = r.catalogo.filter((c) => !/^cronograma/.test(c.id)).map((c) => {
    const x = { ...c };
    if (x.id === 'uit_2026') { x.id = `uit_${a}`; x.regla = `UIT ${a} = S/ ${miles(uit)}`; x.norma = norma; x.url = null; }
    else if (x.id === 'suspension_2026') { x.id = `suspension_${a}`; x.regla = `Suspensión de retenciones y pagos a cuenta de 4ª ${a}: hasta S/ ${miles(s.mensual)} al mes y S/ ${miles(s.anual)} al año (directores y similares: S/ ${miles(s.directores_mensual)} y S/ ${miles(s.directores_anual)}); retención de 8%`; x.estado = 'pendiente'; }
    else if (x.id === 'primera_5') { x.regla = '1ª categoría (alquileres): tasa efectiva de 5% sobre la renta bruta'; x.estado = 'pendiente'; }
    else x.estado = x.estado === 'verificado' ? 'pendiente' : x.estado;
    return x;
  });
  writeFileSync(new URL(`reglas-${a}.json`, dir), JSON.stringify(r, null, 2) + '\n');
  console.log('reglas', a, 'UIT', uit);
}
writeFileSync(new URL('ejercicios.json', dir), JSON.stringify({ anios: [2020, 2021, 2022, 2023, 2024, 2025, 2026] }) + '\n');
