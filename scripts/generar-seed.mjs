// Genera supabase/migrations/0002_seed_reglas.sql a partir de los JSON de web/js/data.
// Así la base de datos y la aplicación comparten la misma fuente única de reglas.
import { readFileSync, writeFileSync } from 'node:fs';

const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const reglas = leer('../web/js/data/reglas-2026.json');
const cron = leer('../web/js/data/cronograma-2026.json');

// Escapa comillas simples y usa dollar-quoting con etiqueta única para evitar inyección en el SQL generado.
const lit = (obj) => `$json$${JSON.stringify(obj)}$json$::jsonb`;

const sql = `-- Generado por scripts/generar-seed.mjs. No editar a mano: edite web/js/data/*.json y vuelva a generar.
insert into public.versiones_reglas (version, vigente_desde, vigente_hasta, estado, contenido)
values ('${reglas.version}', '${reglas.vigencia.desde}', '${reglas.vigencia.hasta}', 'borrador', ${lit(reglas)})
on conflict (version) do update set contenido = excluded.contenido, estado = excluded.estado;

insert into public.cronogramas (anio, fuente, contenido)
values (2026, $f$${cron.fuente}$f$, ${lit(cron)})
on conflict (anio) do update set contenido = excluded.contenido, fuente = excluded.fuente;
`;

writeFileSync(new URL('../supabase/migrations/0002_seed_reglas.sql', import.meta.url), sql);
console.log('Generado supabase/migrations/0002_seed_reglas.sql');
