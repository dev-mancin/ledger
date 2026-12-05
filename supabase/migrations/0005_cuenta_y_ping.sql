-- Derecho de eliminación (Ley 29733): el usuario borra su cuenta y todo lo que creó.
-- Requiere sesión con verificación en dos pasos. Elimina también su rastro en la bitácora.
create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_contribuyentes uuid[];
begin
  if v_uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not privado.mfa_ok() then raise exception 'Se requiere verificación en dos pasos' using errcode = '42501'; end if;
  select coalesce(array_agg(id), '{}') into v_contribuyentes from public.contribuyentes where creado_por = v_uid;
  delete from auth.users where id = v_uid;  -- cascada: contribuyentes, registros, fuentes, membresías, consentimientos
  delete from public.auditoria where usuario = v_uid or contribuyente_id = any (v_contribuyentes);
end $$;
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;

-- Latido para que el proyecto gratuito de Supabase no se pause por inactividad (lo llama una tarea semanal).
create or replace function public.ping()
returns text
language sql stable set search_path = '' as $$ select 'ok'::text $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
