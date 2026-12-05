-- =====================================================================================
-- Ledger · Esquema inicial (Supabase / PostgreSQL)
-- Modelo multi-inquilino: cada "contribuyente" (persona natural o MYPE) es una unidad aislada.
-- El aislamiento se garantiza en la base de datos con RLS, no solo en la aplicación.
-- Decisiones de seguridad:
--   * Toda tabla con datos de usuario tiene RLS activa y permisos explícitos (principio de mínimo privilegio).
--   * NO existe ningún campo para guardar la Clave SOL ni credenciales de SUNAT.
--   * La verificación en dos pasos (AAL2) se exige con una política RESTRICTIVA (ver privado.config).
--   * Membresías, invitaciones y auditoría solo se modifican mediante funciones controladas.
--   * Nunca exponer la clave service_role fuera del servidor.
-- =====================================================================================

-- Esquema privado: no se expone por la API REST de Supabase.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

-- Configuración interna (solo accesible por funciones SECURITY DEFINER).
create table if not exists privado.config (
  clave text primary key,
  valor text not null
);
revoke all on privado.config from public, anon, authenticated;
insert into privado.config (clave, valor) values ('exigir_mfa', 'true')
  on conflict (clave) do nothing;

-- ------------------------------------------------------------------------------------
-- Tablas
-- ------------------------------------------------------------------------------------
create table public.contribuyentes (
  id uuid primary key default gen_random_uuid(),
  creado_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 120),
  tipo_persona text not null check (tipo_persona in ('natural', 'juridica')),
  ruc text check (ruc is null or ruc ~ '^[0-9]{11}$'),
  rentas text[] not null default '{}' check (rentas <@ array['1', '2', '3', '4', '5']::text[]),
  inicio_actividades date,
  regimen_actual text check (regimen_actual is null or regimen_actual in ('NRUS', 'RER', 'RMT', 'RG')),
  trabajadores_turno integer not null default 0 check (trabajadores_turno between 0 and 100000),
  activos_fijos numeric(14, 2) not null default 0 check (activos_fijos >= 0),
  establecimientos integer not null default 1 check (establecimientos between 0 and 1000),
  vinculadas boolean not null default false,
  ingresos_vinculadas numeric(14, 2) not null default 0 check (ingresos_vinculadas >= 0),
  actividades text[] not null default '{}' check (cardinality(actividades) <= 30),
  emite_facturas boolean not null default false,
  sucursal_extranjera boolean not null default false,
  ley_especial boolean not null default false,
  buen_contribuyente boolean not null default false,
  coeficiente numeric(8, 6) check (coeficiente is null or (coeficiente >= 0 and coeficiente <= 1)),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.registros_mensuales (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  periodo date not null check (extract(day from periodo) = 1),
  ingresos numeric(14, 2) not null default 0 check (ingresos >= 0 and ingresos < 100000000000),
  compras numeric(14, 2) not null default 0 check (compras >= 0 and compras < 100000000000),
  igv_ventas numeric(14, 2) check (igv_ventas is null or igv_ventas >= 0),
  igv_compras numeric(14, 2) check (igv_compras is null or igv_compras >= 0),
  gastos numeric(14, 2) not null default 0 check (gastos >= 0),
  ingresos_4ta numeric(14, 2) not null default 0 check (ingresos_4ta >= 0),
  retenciones_4ta numeric(14, 2) not null default 0 check (retenciones_4ta >= 0),
  ingresos_5ta numeric(14, 2) not null default 0 check (ingresos_5ta >= 0),
  alquileres_1ra numeric(14, 2) not null default 0 check (alquileres_1ra >= 0),
  origen text not null default 'manual' check (origen in ('manual', 'csv', 'sunat')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (contribuyente_id, periodo)
);
create index registros_por_contribuyente on public.registros_mensuales (contribuyente_id, periodo);

create table public.membresias (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('dueno', 'contador')),
  permiso text not null default 'lectura' check (permiso in ('lectura', 'edicion')),
  estado text not null default 'activa' check (estado in ('activa', 'revocada')),
  vence_en timestamptz,
  creado_en timestamptz not null default now(),
  unique (contribuyente_id, user_id),
  check (rol <> 'dueno' or permiso = 'edicion')
);
create index membresias_por_usuario on public.membresias (user_id) where estado = 'activa';

create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 254),
  permiso text not null check (permiso in ('lectura', 'edicion')),
  token_hash bytea not null unique,
  expira_en timestamptz not null,
  usada_en timestamptz,
  creado_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

-- Bitácora mínima: guarda quién hizo qué y cuándo, sin copiar los datos financieros.
create table public.auditoria (
  id bigint generated always as identity primary key,
  tabla text not null,
  operacion text not null,
  fila_id text,
  contribuyente_id uuid,
  usuario uuid,
  en timestamptz not null default now()
);
create index auditoria_por_contribuyente on public.auditoria (contribuyente_id, en desc);

create table public.consentimientos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('terminos', 'privacidad')),
  version text not null check (char_length(version) between 1 and 40),
  aceptado_en timestamptz not null default now(),
  primary key (user_id, tipo, version)
);

-- Reglas tributarias versionadas (lectura para usuarios autenticados; las escribe solo el administrador).
create table public.versiones_reglas (
  id integer generated always as identity primary key,
  version text not null unique,
  vigente_desde date not null,
  vigente_hasta date,
  estado text not null,
  contenido jsonb not null,
  publicado_en timestamptz not null default now()
);
create table public.cronogramas (
  anio integer primary key,
  fuente text not null,
  contenido jsonb not null,
  publicado_en timestamptz not null default now()
);

-- ------------------------------------------------------------------------------------
-- Funciones de apoyo para RLS (SECURITY DEFINER para evitar recursión; search_path vacío)
-- ------------------------------------------------------------------------------------
create or replace function privado.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select valor from privado.config where clave = 'exigir_mfa'), 'true') <> 'true'
      or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function privado.es_miembro(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresias m
    where m.contribuyente_id = cid
      and m.user_id = (select auth.uid())
      and m.estado = 'activa'
      and (m.vence_en is null or m.vence_en > now())
  );
$$;

create or replace function privado.puede_editar(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresias m
    where m.contribuyente_id = cid
      and m.user_id = (select auth.uid())
      and m.estado = 'activa'
      and (m.vence_en is null or m.vence_en > now())
      and m.permiso = 'edicion'
  );
$$;

create or replace function privado.es_dueno(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresias m
    where m.contribuyente_id = cid
      and m.user_id = (select auth.uid())
      and m.estado = 'activa'
      and m.rol = 'dueno'
  );
$$;

revoke all on function privado.mfa_ok(), privado.es_miembro(uuid), privado.puede_editar(uuid), privado.es_dueno(uuid) from public;
grant execute on function privado.mfa_ok(), privado.es_miembro(uuid), privado.puede_editar(uuid), privado.es_dueno(uuid) to authenticated;

-- ------------------------------------------------------------------------------------
-- Disparadores
-- ------------------------------------------------------------------------------------
create or replace function privado.al_crear_contribuyente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.membresias (contribuyente_id, user_id, rol, permiso)
  values (new.id, new.creado_por, 'dueno', 'edicion');
  return null;
end $$;
create trigger contribuyentes_membresia_dueno after insert on public.contribuyentes
  for each row execute function privado.al_crear_contribuyente();

create or replace function privado.proteger_contribuyente() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.id := old.id;
  new.creado_por := old.creado_por;
  new.creado_en := old.creado_en;
  new.actualizado_en := now();
  return new;
end $$;
create trigger contribuyentes_proteger before update on public.contribuyentes
  for each row execute function privado.proteger_contribuyente();

create or replace function privado.proteger_registro() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.contribuyente_id <> old.contribuyente_id then
    raise exception 'No se puede mover un registro a otro contribuyente' using errcode = '42501';
  end if;
  new.id := old.id;
  new.creado_en := old.creado_en;
  new.actualizado_en := now();
  return new;
end $$;
create trigger registros_proteger before update on public.registros_mensuales
  for each row execute function privado.proteger_registro();

create or replace function privado.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  fila jsonb;
  cid uuid;
begin
  if tg_op = 'DELETE' then fila := to_jsonb(old); else fila := to_jsonb(new); end if;
  if tg_table_name = 'contribuyentes' then cid := (fila ->> 'id')::uuid;
  else cid := (fila ->> 'contribuyente_id')::uuid; end if;
  insert into public.auditoria (tabla, operacion, fila_id, contribuyente_id, usuario)
  values (tg_table_name, tg_op, fila ->> 'id', cid, auth.uid());
  return null;
end $$;
create trigger auditar_contribuyentes after insert or update or delete on public.contribuyentes
  for each row execute function privado.auditar();
create trigger auditar_registros after insert or update or delete on public.registros_mensuales
  for each row execute function privado.auditar();
create trigger auditar_membresias after insert or update or delete on public.membresias
  for each row execute function privado.auditar();

-- ------------------------------------------------------------------------------------
-- RLS: activar en todas las tablas
-- ------------------------------------------------------------------------------------
alter table public.contribuyentes enable row level security;
alter table public.registros_mensuales enable row level security;
alter table public.membresias enable row level security;
alter table public.invitaciones enable row level security;
alter table public.auditoria enable row level security;
alter table public.consentimientos enable row level security;
alter table public.versiones_reglas enable row level security;
alter table public.cronogramas enable row level security;

-- Políticas
create policy contribuyentes_ver on public.contribuyentes for select to authenticated
  using (creado_por = (select auth.uid()) or privado.es_miembro(id));
create policy contribuyentes_crear on public.contribuyentes for insert to authenticated
  with check (creado_por = (select auth.uid()));
create policy contribuyentes_editar on public.contribuyentes for update to authenticated
  using (privado.puede_editar(id)) with check (privado.puede_editar(id));
create policy contribuyentes_borrar on public.contribuyentes for delete to authenticated
  using (privado.es_dueno(id));

create policy registros_ver on public.registros_mensuales for select to authenticated
  using (privado.es_miembro(contribuyente_id));
create policy registros_crear on public.registros_mensuales for insert to authenticated
  with check (privado.puede_editar(contribuyente_id));
create policy registros_editar on public.registros_mensuales for update to authenticated
  using (privado.puede_editar(contribuyente_id)) with check (privado.puede_editar(contribuyente_id));
create policy registros_borrar on public.registros_mensuales for delete to authenticated
  using (privado.puede_editar(contribuyente_id));

create policy membresias_ver on public.membresias for select to authenticated
  using (user_id = (select auth.uid()) or privado.es_dueno(contribuyente_id));
create policy invitaciones_ver on public.invitaciones for select to authenticated
  using (privado.es_dueno(contribuyente_id));
create policy auditoria_ver on public.auditoria for select to authenticated
  using (privado.es_dueno(contribuyente_id));
create policy consentimientos_ver on public.consentimientos for select to authenticated
  using (user_id = (select auth.uid()));
create policy consentimientos_crear on public.consentimientos for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy reglas_ver on public.versiones_reglas for select to authenticated using (true);
create policy cronogramas_ver on public.cronogramas for select to authenticated using (true);

-- Verificación en dos pasos obligatoria: política RESTRICTIVA (se suma con AND a las anteriores).
create policy mfa_contribuyentes on public.contribuyentes as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));
create policy mfa_registros on public.registros_mensuales as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));
create policy mfa_membresias on public.membresias as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));
create policy mfa_invitaciones on public.invitaciones as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));
create policy mfa_auditoria on public.auditoria as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));
create policy mfa_consentimientos on public.consentimientos as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));

-- ------------------------------------------------------------------------------------
-- Permisos explícitos (los proyectos nuevos de Supabase ya no los otorgan por defecto)
-- ------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.contribuyentes to authenticated;
grant select, insert, update, delete on public.registros_mensuales to authenticated;
grant select on public.membresias, public.invitaciones, public.auditoria to authenticated;
grant select, insert on public.consentimientos to authenticated;
grant select on public.versiones_reglas, public.cronogramas to authenticated;

-- ------------------------------------------------------------------------------------
-- Funciones públicas controladas (invitar, aceptar y revocar contadores)
-- ------------------------------------------------------------------------------------
create or replace function public.crear_invitacion(p_contribuyente uuid, p_email text, p_permiso text default 'lectura', p_dias integer default 7)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if not privado.mfa_ok() then raise exception 'Se requiere verificación en dos pasos' using errcode = '42501'; end if;
  if not privado.es_dueno(p_contribuyente) then raise exception 'Solo el dueño puede invitar' using errcode = '42501'; end if;
  if p_permiso not in ('lectura', 'edicion') then raise exception 'Permiso inválido'; end if;
  if p_dias < 1 or p_dias > 30 then raise exception 'La invitación debe durar entre 1 y 30 días'; end if;
  if p_email is null or lower(trim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo inválido'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invitaciones (contribuyente_id, email, permiso, token_hash, expira_en)
  values (p_contribuyente, lower(trim(p_email)), p_permiso, sha256(convert_to(v_token, 'UTF8')), now() + make_interval(days => p_dias));
  return v_token;
end $$;

create or replace function public.aceptar_invitacion(p_token text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitaciones;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not privado.mfa_ok() then raise exception 'Se requiere verificación en dos pasos' using errcode = '42501'; end if;
  if auth.uid() is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  select * into inv from public.invitaciones
   where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))
   for update;
  if not found or inv.usada_en is not null or inv.expira_en < now() or inv.email <> v_email then
    raise exception 'Invitación inválida o vencida' using errcode = '42501';
  end if;
  insert into public.membresias (contribuyente_id, user_id, rol, permiso)
  values (inv.contribuyente_id, auth.uid(), 'contador', inv.permiso)
  on conflict (contribuyente_id, user_id)
  do update set estado = 'activa', permiso = excluded.permiso, rol = 'contador'
  where public.membresias.rol <> 'dueno';
  update public.invitaciones set usada_en = now() where id = inv.id;
  return inv.contribuyente_id;
end $$;

create or replace function public.revocar_membresia(p_membresia uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.membresias;
begin
  if not privado.mfa_ok() then raise exception 'Se requiere verificación en dos pasos' using errcode = '42501'; end if;
  select * into m from public.membresias where id = p_membresia;
  if not found or m.rol = 'dueno' or not privado.es_dueno(m.contribuyente_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.membresias set estado = 'revocada' where id = p_membresia;
end $$;

revoke all on function public.crear_invitacion(uuid, text, text, integer) from public, anon;
revoke all on function public.aceptar_invitacion(text) from public, anon;
revoke all on function public.revocar_membresia(uuid) from public, anon;
grant execute on function public.crear_invitacion(uuid, text, text, integer) to authenticated;
grant execute on function public.aceptar_invitacion(text) to authenticated;
grant execute on function public.revocar_membresia(uuid) to authenticated;
