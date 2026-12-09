// Repositorio Supabase. La seguridad real vive en la base de datos (RLS + MFA); aquí solo se consulta.
import { config } from '../config.js';

const aPeriodoDB = (p) => `${p}-01`;
const dePeriodoDB = (d) => String(d).slice(0, 7);
const CAMPOS_REG = ['ingresos', 'compras', 'igv_ventas', 'igv_compras', 'gastos', 'ingresos_4ta', 'retenciones_4ta', 'ingresos_5ta', 'alquileres_1ra', 'intereses', 'regalias', 'dividendos', 'alquiler_muebles', 'ganancia_capital', 'retenciones_2da', 'retenciones_igv', 'percepciones_igv', 'detracciones_depositadas', 'detracciones_usadas'];
const CAMPOS_OBLIG = ['declaracion', 'pagado', 'monto_pagado', 'registros_al_dia'];
const CAMPOS_COMPRA = ['periodo', 'fecha_emision', 'tipo_doc', 'serie', 'numero', 'ruc_proveedor', 'base', 'igv', 'total', 'relacionado_giro', 'medio_pago', 'sujeto_detraccion', 'detraccion_depositada'];
const CAMPOS_FUENTE = ['nombre', 'origen', 'documento', 'monto_mensual', 'desde', 'tiene_negocio_propio', 'subordinacion', 'es_giro_negocio', 'habitual', 'retiene_inquilino'];
const CAMPOS_CONTRIB = ['nombre', 'tipo_persona', 'ruc', 'rentas', 'inicio_actividades', 'regimen_actual', 'trabajadores_turno', 'activos_fijos', 'establecimientos', 'vinculadas', 'ingresos_vinculadas', 'actividades', 'emite_facturas', 'sucursal_extranjera', 'ley_especial', 'buen_contribuyente', 'coeficiente', 'saldo_caja', 'saldo_caja_fecha'];

export const disponible = () => Boolean(config.supabaseUrl && config.supabaseKey && window.supabase);

export function crearRepoSupabase() {
  const sb = window.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  const ok = ({ data, error }) => { if (error) throw new Error(traducir(error.message)); return data; };

  return {
    modo: 'nube',
    requiereCuenta: true,
    sb,
    async sesion() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      return { email: data.session.user.email, aal: aal.currentLevel, siguiente: aal.nextLevel, uid: data.session.user.id, foto: data.session.user.user_metadata?.foto || null };
    },
    async guardarFoto(dataUrl) {
      ok(await sb.auth.updateUser({ data: { foto: dataUrl || null } }));
    },
    async registrar(email, clave) {
      ok(await sb.auth.signUp({ email, password: clave, options: { emailRedirectTo: location.origin + location.pathname } }));
    },
    async entrar(email, clave) { ok(await sb.auth.signInWithPassword({ email, password: clave })); },
    async recuperar(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async cerrarSesion() { await sb.auth.signOut(); },
    // ---- Verificación en dos pasos (TOTP) ----
    async factores() { const d = ok(await sb.auth.mfa.listFactors()); return d.totp || []; },
    async iniciarEnrolamiento() {
      for (const f of await this.factores()) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
      return ok(await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Ledger ' + new Date().toISOString().slice(0, 10) }));
    },
    async verificar(factorId, code) {
      const ch = ok(await sb.auth.mfa.challenge({ factorId }));
      ok(await sb.auth.mfa.verify({ factorId, challengeId: ch.id, code }));
    },
    // ---- Datos ----
    async listarContribuyentes() {
      const c = ok(await sb.from('contribuyentes').select('*').order('creado_en'));
      const uid = (await sb.auth.getUser()).data.user.id;
      const m = ok(await sb.from('membresias').select('contribuyente_id,rol,permiso,estado,user_id').eq('user_id', uid).eq('estado', 'activa'));
      const mapa = new Map(m.map((x) => [x.contribuyente_id, x]));
      return c.map((x) => {
        const mm = mapa.get(x.id);
        return { ...x, mi_rol: mm ? mm.rol : (x.creado_por === uid ? 'dueno' : 'contador'), permiso: mm ? mm.permiso : 'edicion' };
      });
    },
    async guardarContribuyente(p) {
      const fila = {};
      for (const k of CAMPOS_CONTRIB) if (p[k] !== undefined) fila[k] = p[k] === '' ? null : p[k];
      if (p.id) return ok(await sb.from('contribuyentes').update(fila).eq('id', p.id).select().single());
      return ok(await sb.from('contribuyentes').insert(fila).select().single());
    },
    async borrarContribuyente(id) { ok(await sb.from('contribuyentes').delete().eq('id', id)); },
    async listarRegistros(cid) {
      const d = ok(await sb.from('registros_mensuales').select('*').eq('contribuyente_id', cid).order('periodo'));
      return d.map((r) => ({ ...r, periodo: dePeriodoDB(r.periodo) }));
    },
    async guardarRegistros(cid, lista) {
      const filas = lista.map((r) => {
        const f = { contribuyente_id: cid, periodo: aPeriodoDB(r.periodo), origen: r.origen || 'manual' };
        for (const k of CAMPOS_REG) f[k] = r[k] === '' || r[k] === undefined ? null : r[k];
        for (const k of ['ingresos', 'compras', 'gastos', 'ingresos_4ta', 'retenciones_4ta', 'ingresos_5ta', 'alquileres_1ra', 'intereses', 'regalias', 'dividendos', 'alquiler_muebles', 'ganancia_capital', 'retenciones_2da', 'retenciones_igv', 'percepciones_igv', 'detracciones_depositadas', 'detracciones_usadas']) if (f[k] == null) f[k] = 0;
        return f;
      });
      ok(await sb.from('registros_mensuales').upsert(filas, { onConflict: 'contribuyente_id,periodo' }));
    },
    async borrarRegistro(cid, periodo) { ok(await sb.from('registros_mensuales').delete().eq('contribuyente_id', cid).eq('periodo', aPeriodoDB(periodo))); },
    async cambiarClave(nueva, actual) {
      const datos = { password: nueva };
      if (actual) datos.current_password = actual;
      ok(await sb.auth.updateUser(datos));
    },
    async tieneConsentimiento(version) {
      const d = ok(await sb.from('consentimientos').select('tipo').eq('version', version));
      return ['terminos', 'privacidad'].every((t) => d.some((x) => x.tipo === t));
    },
    async aceptarConsentimiento(version) {
      const uid = (await sb.auth.getUser()).data.user.id;
      ok(await sb.from('consentimientos').upsert(['terminos', 'privacidad'].map((tipo) => ({ user_id: uid, tipo, version })), { onConflict: 'user_id,tipo,version', ignoreDuplicates: true }));
    },
    async consentimientos() { return ok(await sb.from('consentimientos').select('tipo,version,aceptado_en')); },
    async eliminarCuenta() { ok(await sb.rpc('eliminar_mi_cuenta')); await sb.auth.signOut(); },
    // ---- Fuentes de ingreso (de ellas se deducen las rentas 1ª a 5ª) ----
    async listarFuentes(cid) {
      const d = ok(await sb.from('fuentes_ingreso').select('*').eq('contribuyente_id', cid).order('creado_en'));
      return d.map((f) => ({ ...f, desde: f.desde ? dePeriodoDB(f.desde) : null, monto_mensual: Number(f.monto_mensual) }));
    },
    async guardarFuente(cid, f) {
      const fila = {};
      for (const k of CAMPOS_FUENTE) if (f[k] !== undefined) fila[k] = f[k] === '' ? null : f[k];
      if (fila.desde) fila.desde = aPeriodoDB(fila.desde);
      if (f.id) return ok(await sb.from('fuentes_ingreso').update(fila).eq('id', f.id).select().single());
      return ok(await sb.from('fuentes_ingreso').insert({ ...fila, contribuyente_id: cid }).select().single());
    },
    async borrarFuente(cid, id) { ok(await sb.from('fuentes_ingreso').delete().eq('id', id).eq('contribuyente_id', cid)); },
    // ---- Compartir con contador ----
    async listarObligaciones(cid) {
      const d = ok(await sb.from('obligaciones_mensuales').select('*').eq('contribuyente_id', cid));
      return d.map((o) => ({ ...o, periodo: dePeriodoDB(o.periodo) }));
    },
    async guardarObligacion(cid, o) {
      const f = { contribuyente_id: cid, periodo: aPeriodoDB(o.periodo) };
      for (const k of CAMPOS_OBLIG) if (o[k] !== undefined) f[k] = o[k];
      return ok(await sb.from('obligaciones_mensuales').upsert(f, { onConflict: 'contribuyente_id,periodo' }).select().single());
    },
    async listarCompras(cid, periodo) {
      let q = sb.from('compras_detalle').select('*').eq('contribuyente_id', cid).order('fecha_emision');
      if (periodo) q = q.eq('periodo', aPeriodoDB(periodo));
      return ok(await q).map((c) => ({ ...c, periodo: dePeriodoDB(c.periodo) }));
    },
    async guardarCompras(cid, lista) {
      const filas = lista.map((c) => {
        const f = { contribuyente_id: cid };
        for (const k of CAMPOS_COMPRA) f[k] = k === 'periodo' ? aPeriodoDB(c.periodo) : (c[k] === '' || c[k] === undefined ? null : c[k]);
        f.sujeto_detraccion = !!f.sujeto_detraccion; f.detraccion_depositada = !!f.detraccion_depositada;
        return f;
      });
      for (let i = 0; i < filas.length; i += 200) ok(await sb.from('compras_detalle').upsert(filas.slice(i, i + 200), { onConflict: 'contribuyente_id,tipo_doc,serie,numero,ruc_proveedor' }));
    },
    async borrarCompra(cid, id) { ok(await sb.from('compras_detalle').delete().eq('id', id).eq('contribuyente_id', cid)); },
    async adminResumen() { return ok(await sb.rpc('admin_resumen')); },
    async adminUsuarios() { return ok(await sb.rpc('admin_listar_usuarios')); },
    async adminBitacora(limite = 100) { return ok(await sb.rpc('admin_bitacora', { p_limite: limite })); },
    async adminDarAdmin(id, si) { ok(await sb.rpc('admin_dar_admin', { p_user: id, p_si: si })); },
    async adminBloquear(id, si) { ok(await sb.rpc('admin_bloquear', { p_user: id, p_si: si })); },
    async adminEliminarUsuario(id) { ok(await sb.rpc('admin_eliminar_usuario', { p_user: id })); },
    async adminEliminarReglas(version) { ok(await sb.rpc('admin_eliminar_reglas', { p_version: version })); },
    async adminEliminarCronograma(anio) { ok(await sb.rpc('admin_eliminar_cronograma', { p_anio: anio })); },
    async anunciosVigentes() { return ok(await sb.from('anuncios').select('id,titulo,mensaje,nivel,inicia_en').order('inicia_en', { ascending: false }).limit(5)); },
    async adminAnuncios() { return ok(await sb.from('anuncios').select('id,titulo,mensaje,nivel,inicia_en,termina_en,activo,creado_en').order('creado_en', { ascending: false })); },
    async adminGuardarAnuncio(a) {
      const f = { titulo: a.titulo, mensaje: a.mensaje, nivel: a.nivel, inicia_en: a.inicia_en, termina_en: a.termina_en || null, activo: a.activo };
      if (a.id) ok(await sb.from('anuncios').update(f).eq('id', a.id)); else ok(await sb.from('anuncios').insert({ ...f, creado_por: (await sb.auth.getUser()).data.user?.id }));
    },
    async adminEliminarAnuncio(id) { ok(await sb.from('anuncios').delete().eq('id', id)); },
    async soyAdmin() { try { return ok(await sb.rpc('soy_admin')) === true; } catch { return false; } },
    async publicarReglas(version, vigenteDesde, estado, contenido) { return ok(await sb.from('versiones_reglas').upsert({ version, vigente_desde: vigenteDesde, estado, contenido }, { onConflict: 'version' }).select().single()); },
    async publicarCronograma(anio, fuente, contenido) { return ok(await sb.from('cronogramas').upsert({ anio, fuente, contenido }, { onConflict: 'anio' }).select().single()); },
    async reglasPublicadas() { return ok(await sb.from('versiones_reglas').select('version,vigente_desde,vigente_hasta,estado,contenido').order('vigente_desde')); },
    async cronogramasPublicados() { return ok(await sb.from('cronogramas').select('anio,fuente,contenido')); },
    async miembros(cid) { return ok(await sb.from('membresias').select('id,user_id,rol,permiso,estado,creado_en').eq('contribuyente_id', cid)); },
    async invitaciones(cid) { return ok(await sb.from('invitaciones').select('id,email,permiso,expira_en,usada_en').eq('contribuyente_id', cid).is('usada_en', null)); },
    async invitar(cid, email, permiso) { return ok(await sb.rpc('crear_invitacion', { p_contribuyente: cid, p_email: email, p_permiso: permiso })); },
    async aceptarInvitacion(token) { return ok(await sb.rpc('aceptar_invitacion', { p_token: token })); },
    async revocar(id) { ok(await sb.rpc('revocar_membresia', { p_membresia: id })); },
  };
}

function traducir(msg) {
  const m = String(msg || '');
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Confirma tu correo antes de entrar (revisa tu bandeja).';
  if (/already registered/i.test(m)) return 'Ese correo ya está registrado.';
  if (/rate limit|too many/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/row-level security|42501|dos pasos/i.test(m)) return 'No tienes permiso para esta acción (¿verificación en dos pasos pendiente?).';
  if (/Password should|weak/i.test(m)) return 'La contraseña es muy débil: usa 12+ caracteres con mayúsculas, minúsculas y números.';
  return m;
}
