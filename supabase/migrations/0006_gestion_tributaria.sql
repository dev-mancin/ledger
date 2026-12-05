-- Gestión tributaria: IGV con retenciones/percepciones, detracciones, caja, obligaciones mensuales,
-- detalle de compras (validador), y publicación de reglas por administradores.
-- Mismo modelo de seguridad: RLS por contribuyente, MFA restrictiva, permisos explícitos y auditoría.

alter table public.registros_mensuales
  add column retenciones_igv numeric(14, 2) not null default 0 check (retenciones_igv >= 0 and retenciones_igv < 100000000000),
  add column percepciones_igv numeric(14, 2) not null default 0 check (percepciones_igv >= 0 and percepciones_igv < 100000000000),
  add column detracciones_depositadas numeric(14, 2) not null default 0 check (detracciones_depositadas >= 0 and detracciones_depositadas < 100000000000),
  add column detracciones_usadas numeric(14, 2) not null default 0 check (detracciones_usadas >= 0 and detracciones_usadas < 100000000000);

alter table public.contribuyentes
  add column saldo_caja numeric(14, 2) not null default 0 check (saldo_caja >= 0 and saldo_caja < 100000000000),
  add column saldo_caja_fecha date;

-- Estado de cumplimiento de cada periodo (declaración, pago, registros, "sin movimiento").
create table public.obligaciones_mensuales (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  periodo date not null check (extract(day from periodo) = 1),
  declaracion text not null default 'pendiente' check (declaracion in ('pendiente', 'presentada', 'sin_movimiento')),
  pagado boolean not null default false,
  monto_pagado numeric(14, 2) not null default 0 check (monto_pagado >= 0 and monto_pagado < 100000000000),
  registros_al_dia boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (contribuyente_id, periodo)
);

-- Detalle de comprobantes de compra (para validar crédito fiscal). No guarda datos de terceros más allá del RUC y el importe.
create table public.compras_detalle (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  periodo date not null check (extract(day from periodo) = 1),
  fecha_emision date not null,
  tipo_doc text not null check (tipo_doc in ('01', '03', '07', '08', '12', '14', '00')),
  serie text not null check (char_length(serie) between 1 and 6),
  numero text not null check (char_length(numero) between 1 and 12),
  ruc_proveedor text not null check (ruc_proveedor ~ '^[0-9]{11}$'),
  base numeric(14, 2) not null default 0 check (base >= 0 and base < 100000000000),
  igv numeric(14, 2) not null default 0 check (igv >= 0 and igv < 100000000000),
  total numeric(14, 2) not null default 0 check (total >= 0 and total < 100000000000),
  relacionado_giro boolean,
  medio_pago text check (medio_pago is null or medio_pago in ('bancarizado', 'efectivo')),
  sujeto_detraccion boolean not null default false,
  detraccion_depositada boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (contribuyente_id, tipo_doc, serie, numero, ruc_proveedor)
);
create index compras_por_periodo on public.compras_detalle (contribuyente_id, periodo);

create trigger obligaciones_proteger before update on public.obligaciones_mensuales
  for each row execute function privado.proteger_registro();
create trigger compras_proteger before update on public.compras_detalle
  for each row execute function privado.proteger_registro();
create trigger auditar_obligaciones after insert or update or delete on public.obligaciones_mensuales
  for each row execute function privado.auditar();
create trigger auditar_compras after insert or update or delete on public.compras_detalle
  for each row execute function privado.auditar();

do $$
declare t text;
begin
  foreach t in array array['obligaciones_mensuales', 'compras_detalle'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (privado.es_miembro(contribuyente_id))', t || '_ver', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (privado.puede_editar(contribuyente_id))', t || '_crear', t);
    execute format('create policy %I on public.%I for update to authenticated using (privado.puede_editar(contribuyente_id)) with check (privado.puede_editar(contribuyente_id))', t || '_editar', t);
    execute format('create policy %I on public.%I for delete to authenticated using (privado.puede_editar(contribuyente_id))', t || '_borrar', t);
    execute format('create policy %I on public.%I as restrictive for all to authenticated using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()))', 'mfa_' || t, t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Administradores: solo ellos publican reglas y cronogramas. Se agregan a mano desde el panel de Supabase.
create table public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.administradores enable row level security;
revoke all on public.administradores from anon, authenticated;

create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.mfa_ok() and exists (select 1 from public.administradores where user_id = auth.uid())
$$;
revoke all on function privado.es_admin() from public, anon;
grant execute on function privado.es_admin() to authenticated;
grant usage on schema privado to authenticated;

create or replace function public.soy_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select privado.es_admin() $$;
revoke all on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;

-- Validaciones mínimas del contenido para que un error de carga no rompa a todos los usuarios.
alter table public.versiones_reglas add constraint reglas_contenido_valido
  check (jsonb_typeof(contenido) = 'object' and contenido ? 'uit' and contenido ? 'tasa_igv' and (contenido ->> 'uit')::numeric > 0);
alter table public.cronogramas add constraint cronograma_contenido_valido
  check (jsonb_typeof(contenido) = 'object' and contenido ? 'periodos');

create policy reglas_admin_insertar on public.versiones_reglas for insert to authenticated with check (privado.es_admin());
create policy reglas_admin_editar on public.versiones_reglas for update to authenticated using (privado.es_admin()) with check (privado.es_admin());
create policy cronogramas_admin_insertar on public.cronogramas for insert to authenticated with check (privado.es_admin());
create policy cronogramas_admin_editar on public.cronogramas for update to authenticated using (privado.es_admin()) with check (privado.es_admin());
grant insert, update on public.versiones_reglas, public.cronogramas to authenticated;
