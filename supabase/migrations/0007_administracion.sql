-- 0007: panel de administración de la plataforma (usuarios, permisos, reglas, bitácora).
-- Todo pasa por funciones SECURITY DEFINER que exigen ser administrador con verificación en dos pasos.
-- No se expone ninguna clave secreta al navegador y la bitácora de administración no se puede editar.

alter table public.administradores add column if not exists creado_en timestamptz not null default now();
alter table public.administradores add column if not exists creado_por uuid;

create table if not exists public.registro_admin (
  id bigint generated always as identity primary key,
  admin_id uuid,
  accion text not null,
  objetivo text,
  detalle jsonb not null default '{}'::jsonb,
  en timestamptz not null default now()
);
alter table public.registro_admin enable row level security;
revoke all on public.registro_admin from anon, authenticated;

create or replace function privado.exigir_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not privado.es_admin() then
    raise exception 'Solo administradores con verificación en dos pasos' using errcode = '42501';
  end if;
end $$;
revoke all on function privado.exigir_admin() from public, anon;
grant execute on function privado.exigir_admin() to authenticated;

create or replace function privado.anotar_admin(p_accion text, p_objetivo text, p_detalle jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.registro_admin (admin_id, accion, objetivo, detalle) values (auth.uid(), p_accion, p_objetivo, coalesce(p_detalle, '{}'::jsonb))
$$;
revoke all on function privado.anotar_admin(text, text, jsonb) from public, anon, authenticated;

-- Cambios de reglas y cronogramas quedan registrados (quién, qué, cuándo).
create or replace function privado.registrar_cambio_reglas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'versiones_reglas' then
    insert into public.registro_admin (admin_id, accion, objetivo, detalle)
    values (auth.uid(), 'reglas_' || lower(tg_op), coalesce(new.version, old.version), jsonb_build_object('estado', coalesce(new.estado, old.estado)));
  else
    insert into public.registro_admin (admin_id, accion, objetivo, detalle)
    values (auth.uid(), 'cronograma_' || lower(tg_op), coalesce(new.anio, old.anio)::text, '{}'::jsonb);
  end if;
  return coalesce(new, old);
end $$;
revoke all on function privado.registrar_cambio_reglas() from public, anon, authenticated;
drop trigger if exists trg_reglas_registro on public.versiones_reglas;
create trigger trg_reglas_registro after insert or update or delete on public.versiones_reglas for each row execute function privado.registrar_cambio_reglas();
drop trigger if exists trg_cronogramas_registro on public.cronogramas;
create trigger trg_cronogramas_registro after insert or update or delete on public.cronogramas for each row execute function privado.registrar_cambio_reglas();

-- ------------------------------------------------------------------ Lecturas
create or replace function public.admin_resumen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'usuarios', (select count(*) from auth.users),
    'confirmados', (select count(*) from auth.users where email_confirmed_at is not null),
    'bloqueados', (select count(*) from auth.users where banned_until is not null and banned_until > now()),
    'administradores', (select count(*) from public.administradores),
    'contribuyentes', (select count(*) from public.contribuyentes),
    'registros', (select count(*) from public.registros_mensuales),
    'membresias_activas', (select count(*) from public.membresias where estado = 'activa'),
    'versiones_reglas', (select count(*) from public.versiones_reglas),
    'cronogramas', (select count(*) from public.cronogramas)
  );
end $$;

create or replace function public.admin_listar_usuarios()
returns table (id uuid, email text, creado_en timestamptz, ultimo_acceso timestamptz, confirmado boolean, bloqueado boolean, es_admin boolean, contribuyentes bigint, membresias bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
           coalesce(u.banned_until > now(), false),
           exists (select 1 from public.administradores a where a.user_id = u.id),
           (select count(*) from public.contribuyentes c where c.creado_por = u.id),
           (select count(*) from public.membresias m where m.user_id = u.id and m.estado = 'activa')
    from auth.users u order by u.created_at desc limit 500;
end $$;

create or replace function public.admin_listar_contribuyentes()
returns table (id uuid, nombre text, tipo_persona text, regimen_actual text, rentas text[], propietario text, creado_en timestamptz, registros bigint, miembros bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return query
    select c.id, c.nombre, c.tipo_persona, c.regimen_actual, c.rentas, u.email::text, c.creado_en,
           (select count(*) from public.registros_mensuales r where r.contribuyente_id = c.id),
           (select count(*) from public.membresias m where m.contribuyente_id = c.id and m.estado = 'activa')
    from public.contribuyentes c left join auth.users u on u.id = c.creado_por
    order by c.creado_en desc limit 500;
end $$;

create or replace function public.admin_listar_membresias()
returns table (id uuid, contribuyente text, usuario text, rol text, permiso text, estado text, vence_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return query
    select m.id, c.nombre, u.email::text, m.rol, m.permiso, m.estado, m.vence_en
    from public.membresias m join public.contribuyentes c on c.id = m.contribuyente_id left join auth.users u on u.id = m.user_id
    order by m.creado_en desc limit 500;
end $$;

create or replace function public.admin_bitacora(p_limite integer default 100)
returns table (id bigint, en timestamptz, admin text, accion text, objetivo text, detalle jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return query
    select b.id, b.en, u.email::text, b.accion, b.objetivo, b.detalle
    from public.registro_admin b left join auth.users u on u.id = b.admin_id
    order by b.en desc, b.id desc limit least(greatest(coalesce(p_limite, 100), 1), 500);
end $$;

-- ------------------------------------------------------------------ Acciones
create or replace function public.admin_dar_admin(p_user uuid, p_si boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'El usuario no existe'; end if;
  if p_si then
    insert into public.administradores (user_id, creado_por) values (p_user, auth.uid()) on conflict do nothing;
  else
    if p_user = auth.uid() then raise exception 'No puedes quitarte el rol de administrador a ti mismo'; end if;
    delete from public.administradores where user_id = p_user;
  end if;
  perform privado.anotar_admin(case when p_si then 'admin_otorgado' else 'admin_quitado' end, p_user::text);
end $$;

create or replace function public.admin_bloquear(p_user uuid, p_si boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  if p_user = auth.uid() then raise exception 'No puedes bloquear tu propia cuenta'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'El usuario no existe'; end if;
  update auth.users set banned_until = case when p_si then now() + interval '100 years' else null end where id = p_user;
  perform privado.anotar_admin(case when p_si then 'usuario_bloqueado' else 'usuario_desbloqueado' end, p_user::text);
end $$;

create or replace function public.admin_eliminar_usuario(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_contribuyentes uuid[];
begin
  perform privado.exigir_admin();
  if p_user = auth.uid() then raise exception 'Para borrar tu propia cuenta usa la opción de Cuenta'; end if;
  if exists (select 1 from public.administradores where user_id = p_user) then raise exception 'Quita primero el rol de administrador a este usuario'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'El usuario no existe'; end if;
  select coalesce(array_agg(id), '{}') into v_contribuyentes from public.contribuyentes where creado_por = p_user;
  delete from auth.users where id = p_user;
  delete from public.auditoria where usuario = p_user or contribuyente_id = any (v_contribuyentes);
  perform privado.anotar_admin('usuario_eliminado', p_user::text, jsonb_build_object('contribuyentes', cardinality(v_contribuyentes)));
end $$;

create or replace function public.admin_cambiar_membresia(p_membresia uuid, p_permiso text, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_rol text;
begin
  perform privado.exigir_admin();
  if p_permiso not in ('lectura', 'edicion') then raise exception 'Permiso inválido'; end if;
  if p_estado not in ('activa', 'revocada') then raise exception 'Estado inválido'; end if;
  select rol into v_rol from public.membresias where id = p_membresia;
  if v_rol is null then raise exception 'La membresía no existe'; end if;
  if v_rol = 'dueno' and (p_permiso <> 'edicion' or p_estado <> 'activa') then raise exception 'El dueño siempre conserva su acceso de edición'; end if;
  update public.membresias set permiso = p_permiso, estado = p_estado where id = p_membresia;
  perform privado.anotar_admin('membresia_cambiada', p_membresia::text, jsonb_build_object('permiso', p_permiso, 'estado', p_estado));
end $$;

create or replace function public.admin_eliminar_reglas(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  delete from public.versiones_reglas where version = p_version;
  if not found then raise exception 'La versión no existe'; end if;
end $$;

create or replace function public.admin_eliminar_cronograma(p_anio integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  delete from public.cronogramas where anio = p_anio;
  if not found then raise exception 'El cronograma no existe'; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_resumen()', 'admin_listar_usuarios()', 'admin_listar_contribuyentes()', 'admin_listar_membresias()', 'admin_bitacora(integer)',
    'admin_dar_admin(uuid, boolean)', 'admin_bloquear(uuid, boolean)', 'admin_eliminar_usuario(uuid)', 'admin_cambiar_membresia(uuid, text, text)',
    'admin_eliminar_reglas(text)', 'admin_eliminar_cronograma(integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
