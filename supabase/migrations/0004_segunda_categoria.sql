-- Campos de 2ª categoría (rentas de capital) en los registros mensuales.
-- Mismas políticas RLS que el resto de la tabla: no se agregan permisos nuevos.
alter table public.registros_mensuales
  add column intereses numeric(14, 2) not null default 0 check (intereses >= 0 and intereses < 100000000000),
  add column regalias numeric(14, 2) not null default 0 check (regalias >= 0 and regalias < 100000000000),
  add column dividendos numeric(14, 2) not null default 0 check (dividendos >= 0 and dividendos < 100000000000),
  add column alquiler_muebles numeric(14, 2) not null default 0 check (alquiler_muebles >= 0 and alquiler_muebles < 100000000000),
  add column ganancia_capital numeric(14, 2) not null default 0 check (ganancia_capital >= 0 and ganancia_capital < 100000000000),
  add column retenciones_2da numeric(14, 2) not null default 0 check (retenciones_2da >= 0 and retenciones_2da < 100000000000);
