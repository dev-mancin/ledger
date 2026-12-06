-- 0009: anuncios publicados por el administrador (se muestran a todos los usuarios dentro de la app).
create table if not exists public.anuncios (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 120),
  mensaje text not null check (char_length(mensaje) between 1 and 1000),
  nivel text not null default 'info' check (nivel in ('info','aviso','importante')),
  inicia_en timestamptz not null default now(),
  termina_en timestamptz,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  creado_por uuid,
  check (termina_en is null or termina_en > inicia_en)
);
alter table public.anuncios enable row level security;
revoke all on public.anuncios from anon, authenticated;
grant select on public.anuncios to anon, authenticated;
grant insert, update, delete on public.anuncios to authenticated;

drop policy if exists anuncios_publico on public.anuncios;
create policy anuncios_publico on public.anuncios for select to anon, authenticated
  using (activo and inicia_en <= now() and (termina_en is null or termina_en > now()));
drop policy if exists anuncios_admin_leer on public.anuncios;
create policy anuncios_admin_leer on public.anuncios for select to authenticated using ((select privado.es_admin()));
drop policy if exists anuncios_admin_crear on public.anuncios;
create policy anuncios_admin_crear on public.anuncios for insert to authenticated with check ((select privado.es_admin()));
drop policy if exists anuncios_admin_editar on public.anuncios;
create policy anuncios_admin_editar on public.anuncios for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
drop policy if exists anuncios_admin_borrar on public.anuncios;
create policy anuncios_admin_borrar on public.anuncios for delete to authenticated using ((select privado.es_admin()));

create or replace function privado.registrar_anuncio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.registro_admin (admin_id, accion, objetivo, detalle)
  values (auth.uid(), 'anuncio_' || lower(tg_op), coalesce(new.titulo, old.titulo), jsonb_build_object('nivel', coalesce(new.nivel, old.nivel)));
  return coalesce(new, old);
end $$;
revoke all on function privado.registrar_anuncio() from public, anon, authenticated;
drop trigger if exists trg_anuncios_registro on public.anuncios;
create trigger trg_anuncios_registro after insert or update or delete on public.anuncios for each row execute function privado.registrar_anuncio();
