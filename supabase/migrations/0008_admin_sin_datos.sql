-- 0008: el administrador gestiona la plataforma, no usa el servicio, y no ve datos de los contribuyentes.
-- 1) Se retiran las funciones que mostraban nombres de contribuyentes y accesos entre personas.
-- 2) Una cuenta administradora no puede crear contribuyentes (si quiere usar Ledger, usa otra cuenta).

drop function if exists public.admin_listar_contribuyentes();
drop function if exists public.admin_listar_membresias();
drop function if exists public.admin_cambiar_membresia(uuid, text, text);

create or replace function privado.es_cuenta_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.administradores where user_id = auth.uid())
$$;
revoke all on function privado.es_cuenta_admin() from public, anon;
grant execute on function privado.es_cuenta_admin() to authenticated;

drop policy if exists sin_admin_crea_contribuyentes on public.contribuyentes;
create policy sin_admin_crea_contribuyentes on public.contribuyentes as restrictive for insert to authenticated
  with check (not (select privado.es_cuenta_admin()));

-- La lista de usuarios muestra solo lo mínimo: correo, fechas y estado (sin conteos de sus datos).
drop function if exists public.admin_listar_usuarios();
create function public.admin_listar_usuarios()
returns table (id uuid, email text, creado_en timestamptz, ultimo_acceso timestamptz, confirmado boolean, bloqueado boolean, es_admin boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
           coalesce(u.banned_until > now(), false),
           exists (select 1 from public.administradores a where a.user_id = u.id)
    from auth.users u order by u.created_at desc limit 500;
end $$;
revoke all on function public.admin_listar_usuarios() from public, anon;
grant execute on function public.admin_listar_usuarios() to authenticated;
