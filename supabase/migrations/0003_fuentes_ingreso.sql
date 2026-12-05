-- Fuentes de ingreso: de qué origen vienen los ingresos de cada contribuyente. Con ellas la app deduce las rentas (1ª a 5ª).
-- Mismo modelo de seguridad que registros_mensuales: RLS por contribuyente, MFA restrictiva, permisos explícitos y auditoría.
create table public.fuentes_ingreso (
  id uuid primary key default gen_random_uuid(),
  contribuyente_id uuid not null references public.contribuyentes (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 80),
  origen text not null check (origen in ('planilla', 'pension', 'servicios', 'negocio', 'alquiler_inmueble', 'alquiler_mueble', 'capital', 'venta_activos')),
  documento text not null default 'ninguno' check (documento in ('boleta_pago', 'rxh', 'factura', 'contrato', 'ninguno')),
  monto_mensual numeric(14, 2) not null default 0 check (monto_mensual >= 0 and monto_mensual < 100000000000),
  desde date check (desde is null or extract(day from desde) = 1),
  tiene_negocio_propio boolean,
  subordinacion boolean,
  es_giro_negocio boolean,
  habitual boolean,
  retiene_inquilino boolean,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index fuentes_por_contribuyente on public.fuentes_ingreso (contribuyente_id);

create trigger fuentes_proteger before update on public.fuentes_ingreso
  for each row execute function privado.proteger_registro();
create trigger auditar_fuentes after insert or update or delete on public.fuentes_ingreso
  for each row execute function privado.auditar();

alter table public.fuentes_ingreso enable row level security;
create policy fuentes_ver on public.fuentes_ingreso for select to authenticated
  using (privado.es_miembro(contribuyente_id));
create policy fuentes_crear on public.fuentes_ingreso for insert to authenticated
  with check (privado.puede_editar(contribuyente_id));
create policy fuentes_editar on public.fuentes_ingreso for update to authenticated
  using (privado.puede_editar(contribuyente_id)) with check (privado.puede_editar(contribuyente_id));
create policy fuentes_borrar on public.fuentes_ingreso for delete to authenticated
  using (privado.puede_editar(contribuyente_id));
create policy mfa_fuentes on public.fuentes_ingreso as restrictive for all to authenticated
  using ((select privado.mfa_ok())) with check ((select privado.mfa_ok()));

revoke all on public.fuentes_ingreso from anon, authenticated;
grant select, insert, update, delete on public.fuentes_ingreso to authenticated;
