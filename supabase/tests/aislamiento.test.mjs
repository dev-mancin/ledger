// Pruebas de aislamiento entre inquilinos (RLS) sobre un PostgreSQL real en memoria (PGlite).
// Se simulan las piezas de Supabase que usa el esquema: schema auth, auth.uid(), auth.jwt() y los roles.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const dir = new URL('../migrations/', import.meta.url);
const db = new PGlite();

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const C = '33333333-3333-3333-3333-333333333333';
const correo = { [A]: 'a@ejemplo.pe', [B]: 'b@ejemplo.pe', [C]: 'contador@ejemplo.pe' };

async function como(uid, { aal = 'aal2', rol = 'authenticated' } = {}) {
  await db.exec('reset role');
  const claims = JSON.stringify({ sub: uid, email: uid ? correo[uid] : undefined, aal, role: rol });
  await db.query("select set_config('request.jwt.claims', $1, false)", [claims]);
  await db.exec(`set role ${rol}`);
}
const admin = async () => { await db.exec('reset role'); };

async function intenta(fn) {
  try { await fn(); return { ok: true }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
async function rechazado(fn, patron) {
  const r = await intenta(fn);
  assert.equal(r.ok, false, 'la operación debía ser rechazada');
  if (patron) assert.match(r.error, patron);
}
const q = async (sql, params) => (await db.query(sql, params)).rows;

before(async () => {
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now(), banned_until timestamptz);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
    create role anon nologin;
    create role authenticated nologin;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.jwt(), auth.uid() to anon, authenticated;
    insert into auth.users (id, email) values ('${A}', '${correo[A]}'), ('${B}', '${correo[B]}'), ('${C}', '${correo[C]}');
  `);
  // Aplica las migraciones en orden, como lo haría Supabase.
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(f, dir), 'utf8'));
  }
});

let idA; let idB; let regA;

test('cada usuario crea su contribuyente y se convierte en dueño automáticamente', async () => {
  await como(A);
  idA = (await q("insert into public.contribuyentes (nombre, tipo_persona, rentas) values ('Bodega A','natural','{3}') returning id"))[0].id;
  await como(B);
  idB = (await q("insert into public.contribuyentes (nombre, tipo_persona, rentas) values ('Taller B','natural','{3}') returning id"))[0].id;
  await como(A);
  const m = await q('select rol, permiso from public.membresias where contribuyente_id = $1', [idA]);
  assert.deepEqual(m, [{ rol: 'dueno', permiso: 'edicion' }]);
});

test('A solo ve sus propios contribuyentes y B solo los suyos', async () => {
  await como(A);
  assert.deepEqual((await q('select id from public.contribuyentes')).map((x) => x.id), [idA]);
  await como(B);
  assert.deepEqual((await q('select id from public.contribuyentes')).map((x) => x.id), [idB]);
});

test('A no puede insertar registros en el contribuyente de B', async () => {
  await como(A);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-01-01', 100)", [idB]), /row-level security/i);
});

test('A registra datos propios y B no los ve, no los edita y no los borra', async () => {
  await como(A);
  regA = (await q("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos, compras) values ($1, '2026-01-01', 5000, 3000) returning id", [idA]))[0].id;
  await como(B);
  assert.equal((await q('select id from public.registros_mensuales')).length, 0);
  const upd = await db.query("update public.registros_mensuales set ingresos = 1 where id = $1", [regA]);
  assert.equal(upd.affectedRows, 0);
  const del = await db.query('delete from public.registros_mensuales where id = $1', [regA]);
  assert.equal(del.affectedRows, 0);
  await como(A);
  assert.equal(Number((await q('select ingresos from public.registros_mensuales where id = $1', [regA]))[0].ingresos), 5000);
});

test('no se puede falsificar creado_por al crear un contribuyente', async () => {
  await como(B);
  await rechazado(() => db.query("insert into public.contribuyentes (creado_por, nombre, tipo_persona) values ($1, 'Robado', 'natural')", [A]), /row-level security/i);
});

test('no se puede mover un registro a otro contribuyente', async () => {
  await como(A);
  await rechazado(() => db.query('update public.registros_mensuales set contribuyente_id = $1 where id = $2', [idB, regA]));
});

test('creado_por no se puede reasignar con un UPDATE', async () => {
  await como(A);
  await db.query('update public.contribuyentes set creado_por = $1 where id = $2', [B, idA]);
  const r = (await q('select creado_por from public.contribuyentes where id = $1', [idA]))[0];
  assert.equal(r.creado_por, A);
});

test('nadie puede escribir membresías, invitaciones ni auditoría directamente', async () => {
  await como(A);
  await rechazado(() => db.query("insert into public.membresias (contribuyente_id, user_id, rol, permiso) values ($1, $2, 'contador', 'edicion')", [idA, C]), /permission denied/i);
  await rechazado(() => db.query("insert into public.auditoria (tabla, operacion) values ('x','y')"), /permission denied/i);
  await rechazado(() => db.query("update public.auditoria set tabla = 'x'"), /permission denied/i);
  await rechazado(() => db.query('delete from public.auditoria'), /permission denied/i);
  await rechazado(() => db.query("insert into public.invitaciones (contribuyente_id, email, permiso, token_hash, expira_en) values ($1,'x@y.pe','edicion','\\x00', now())", [idA]), /permission denied/i);
});

test('el rol anónimo no puede leer nada', async () => {
  await como(null, { rol: 'anon' });
  await rechazado(() => db.query('select * from public.contribuyentes'), /permission denied/i);
  await rechazado(() => db.query('select * from public.registros_mensuales'), /permission denied/i);
  await rechazado(() => db.query('select * from public.versiones_reglas'), /permission denied/i);
});

test('sin verificación en dos pasos (aal1) no se lee ni se escribe nada', async () => {
  await como(A, { aal: 'aal1' });
  assert.equal((await q('select id from public.contribuyentes')).length, 0);
  await rechazado(() => db.query("insert into public.contribuyentes (nombre, tipo_persona) values ('Sin MFA','natural')"), /row-level security/i);
  await rechazado(() => db.query('select public.crear_invitacion($1, $2)', [idA, 'contador@ejemplo.pe']), /dos pasos/i);
});

test('con aal2 vuelve el acceso normal', async () => {
  await como(A, { aal: 'aal2' });
  assert.equal((await q('select id from public.contribuyentes')).length, 1);
});

test('flujo del contador: invitación solo lectura', async () => {
  await como(A);
  const token = (await q("select public.crear_invitacion($1, 'Contador@Ejemplo.pe', 'lectura', 7) as t", [idA]))[0].t;
  assert.equal(token.length, 64);
  // Un tercero con otro correo no puede usarla
  await como(B);
  await rechazado(() => db.query('select public.aceptar_invitacion($1)', [token]), /inválida|vencida/i);
  // El contador legítimo sí
  await como(C);
  assert.equal((await q('select public.aceptar_invitacion($1) as id', [token]))[0].id, idA);
  // Ve los datos pero no puede escribir
  assert.equal((await q('select id from public.registros_mensuales where contribuyente_id = $1', [idA])).length, 1);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-02-01', 1)", [idA]), /row-level security/i);
  assert.equal((await db.query('update public.registros_mensuales set ingresos = 9 where id = $1', [regA])).affectedRows, 0);
  assert.equal((await db.query('delete from public.contribuyentes where id = $1', [idA])).affectedRows, 0);
  // No ve datos de B
  assert.equal((await q('select id from public.contribuyentes where id = $1', [idB])).length, 0);
  // La invitación no se puede reutilizar
  await rechazado(() => db.query('select public.aceptar_invitacion($1)', [token]), /inválida|vencida/i);
});

test('un token inventado o vacío no sirve', async () => {
  await como(C);
  await rechazado(() => db.query("select public.aceptar_invitacion('abc')"));
  await rechazado(() => db.query("select public.aceptar_invitacion('')"));
});

test('el contador con permiso de edición edita pero no borra el contribuyente', async () => {
  await como(A);
  const token = (await q("select public.crear_invitacion($1, 'contador@ejemplo.pe', 'edicion', 7) as t", [idA]))[0].t;
  await como(C);
  await q('select public.aceptar_invitacion($1)', [token]); // actualiza el permiso existente
  await db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-02-01', 777)", [idA]);
  assert.equal((await db.query('update public.registros_mensuales set ingresos = 800 where contribuyente_id = $1 and periodo = $2', [idA, '2026-02-01'])).affectedRows, 1);
  assert.equal((await db.query('delete from public.contribuyentes where id = $1', [idA])).affectedRows, 0);
});

test('solo el dueño ve la auditoría y registra al contador', async () => {
  await como(C);
  assert.equal((await q('select * from public.auditoria')).length, 0);
  await como(B);
  assert.equal((await q('select * from public.auditoria')).length, 0 + (await q('select * from public.auditoria where contribuyente_id = $1', [idB])).length);
  await como(A);
  const filas = await q('select tabla, usuario from public.auditoria where contribuyente_id = $1', [idA]);
  assert.ok(filas.length >= 4);
  assert.ok(filas.some((f) => f.usuario === C), 'la acción del contador debe quedar registrada');
});

test('el dueño revoca al contador y este pierde el acceso', async () => {
  await como(A);
  const mid = (await q("select id from public.membresias where user_id = $1 and contribuyente_id = $2", [C, idA]))[0].id;
  await db.query('select public.revocar_membresia($1)', [mid]);
  await como(C);
  assert.equal((await q('select id from public.contribuyentes')).length, 0);
  assert.equal((await q('select id from public.registros_mensuales')).length, 0);
});

test('nadie puede revocar al dueño y B no puede revocar membresías ajenas', async () => {
  await como(A);
  const dueno = (await q("select id from public.membresias where user_id = $1 and rol = 'dueno'", [A]))[0].id;
  await rechazado(() => db.query('select public.revocar_membresia($1)', [dueno]), /No autorizado/);
  await como(B);
  await rechazado(() => db.query('select public.revocar_membresia($1)', [dueno]), /No autorizado/);
});

test('B no puede invitar contadores a la empresa de A', async () => {
  await como(B);
  await rechazado(() => db.query("select public.crear_invitacion($1, 'x@y.pe', 'edicion', 7)", [idA]), /Solo el dueño/);
});

test('las invitaciones vencidas no sirven', async () => {
  await como(A);
  const token = (await q("select public.crear_invitacion($1, 'contador@ejemplo.pe', 'lectura', 1) as t", [idA]))[0].t;
  await admin();
  await db.exec("update public.invitaciones set expira_en = now() - interval '1 hour'");
  await como(C);
  await rechazado(() => db.query('select public.aceptar_invitacion($1)', [token]), /inválida|vencida/i);
});

test('restricciones de datos: ingresos negativos, RUC inválido y regímenes desconocidos', async () => {
  await como(A);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-03-01', -5)", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-03-15', 5)", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.contribuyentes (nombre, tipo_persona, ruc) values ('X','natural','123')"), /check/i);
  await rechazado(() => db.query("insert into public.contribuyentes (nombre, tipo_persona, regimen_actual) values ('X','natural','ZZZ')"), /check/i);
  await rechazado(() => db.query("insert into public.contribuyentes (nombre, tipo_persona, rentas) values ('X','natural','{9}')"), /check/i);
});

test('inyección SQL: los parámetros se tratan como datos, no como código', async () => {
  await como(A);
  const sucio = "x'; drop table public.registros_mensuales; --";
  await db.query("insert into public.contribuyentes (nombre, tipo_persona) values ($1, 'natural')", [sucio]);
  const r = await q('select nombre from public.contribuyentes where nombre = $1', [sucio]);
  assert.equal(r.length, 1);
  assert.equal((await q('select count(*)::int as n from public.registros_mensuales'))[0].n >= 1, true);
});

test('las reglas y el cronograma quedaron sembrados y son de solo lectura', async () => {
  await como(A);
  const r = await q('select version, estado from public.versiones_reglas');
  assert.equal(r.length, 1);
  assert.equal(r[0].version, '2026.1');
  assert.equal((await q('select anio from public.cronogramas'))[0].anio, 2026);
  assert.equal((await db.query("update public.versiones_reglas set estado = 'validado'")).affectedRows, 0);
  await rechazado(() => db.query("insert into public.cronogramas (anio, fuente, contenido) values (2027,'x','{\"periodos\":{}}')"), /row-level security/i);
});

test('el dueño puede borrar su contribuyente y se eliminan sus registros', async () => {
  await como(B);
  assert.equal((await db.query('delete from public.contribuyentes where id = $1', [idB])).affectedRows, 1);
  assert.equal((await q('select id from public.contribuyentes')).length, 0);
});

test('consentimientos: cada usuario registra y lee solo los suyos', async () => {
  await como(A);
  await db.query("insert into public.consentimientos (tipo, version) values ('terminos', 'borrador-1')");
  await rechazado(() => db.query("insert into public.consentimientos (user_id, tipo, version) values ($1, 'terminos', 'borrador-1')", [B]), /row-level security/i);
  await como(B);
  assert.equal((await q('select * from public.consentimientos')).length, 0);
});

// ---------------- Fuentes de ingreso ----------------
test('fuentes_ingreso: A crea fuentes propias; B no las ve ni las toca; no se puede insertar en otro contribuyente', async () => {
  await como(A);
  const fid = (await q("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen, documento, monto_mensual) values ($1, 'Mi sueldo', 'planilla', 'boleta_pago', 3000) returning id", [idA]))[0].id;
  await como(B);
  assert.equal((await q('select id from public.fuentes_ingreso')).length, 0);
  await q("update public.fuentes_ingreso set monto_mensual = 1 where id = $1", [fid]);
  await q('delete from public.fuentes_ingreso where id = $1', [fid]);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'Intruso', 'capital')", [idA]), /row-level security/i);
  await como(A);
  assert.equal((await q('select monto_mensual from public.fuentes_ingreso where id = $1', [fid]))[0].monto_mensual, '3000.00');
});

test('fuentes_ingreso: validaciones, MFA, anon y movimiento entre contribuyentes', async () => {
  await como(A);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'X', 'capital')", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'Fuente', 'inventada')", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen, monto_mensual) values ($1, 'Fuente', 'capital', -5)", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, '<b>' || repeat('x', 200), 'capital')", [idA]), /check/i);
  const f = (await q("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'Intereses', 'capital') returning id", [idA]))[0].id;
  await rechazado(() => db.query('update public.fuentes_ingreso set contribuyente_id = $1 where id = $2', [idB, f]), /otro contribuyente|row-level/i);
  await como(A, { aal: 'aal1' });
  assert.equal((await q('select id from public.fuentes_ingreso')).length, 0);
  await rechazado(() => db.query("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'Sin MFA', 'capital')", [idA]), /row-level security/i);
  await como(null, { rol: 'anon' });
  await rechazado(() => db.query('select * from public.fuentes_ingreso'), /permission denied/i);
});

// ---------------- 2ª categoría en registros ----------------
test('registros 2ª categoría: se guardan, validan valores negativos y siguen aislados', async () => {
  await como(A);
  const id = (await q("insert into public.registros_mensuales (contribuyente_id, periodo, intereses, dividendos, retenciones_2da) values ($1, '2026-07-01', 100, 200, 5) returning id", [idA]))[0].id;
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, intereses) values ($1, '2026-08-01', -1)", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, ganancia_capital) values ($1, '2026-09-01', 100000000000)", [idA]), /check/i);
  await como(B);
  assert.equal((await q('select id from public.registros_mensuales where id = $1', [id])).length, 0);
  await como(A);
  assert.equal((await q('select dividendos from public.registros_mensuales where id = $1', [id]))[0].dividendos, '200.00');
});

// ---------------- Eliminación de cuenta y ping ----------------
test('eliminar_mi_cuenta: borra todo lo del usuario, respeta a los demás y exige MFA', async () => {
  await admin();
  await db.exec(`insert into auth.users values ('44444444-4444-4444-4444-444444444444', 'd@ejemplo.pe')`);
  correo['44444444-4444-4444-4444-444444444444'] = 'd@ejemplo.pe';
  const D = '44444444-4444-4444-4444-444444444444';
  await como(D);
  const idD = (await q("insert into public.contribuyentes (nombre, tipo_persona) values ('Cliente D','natural') returning id"))[0].id;
  await q("insert into public.registros_mensuales (contribuyente_id, periodo, ingresos) values ($1, '2026-01-01', 10)", [idD]);
  await q("insert into public.fuentes_ingreso (contribuyente_id, nombre, origen) values ($1, 'Intereses', 'capital')", [idD]);
  await q("insert into public.consentimientos (tipo, version) values ('terminos', 'v1')");
  // sin MFA no se puede
  await como(D, { aal: 'aal1' });
  await rechazado(() => db.query('select public.eliminar_mi_cuenta()'), /dos pasos/i);
  // anon no puede
  await como(null, { rol: 'anon' });
  await rechazado(() => db.query('select public.eliminar_mi_cuenta()'), /permission denied/i);
  // con MFA sí
  await admin();
  const otros = (await q('select count(*)::int n from public.contribuyentes where creado_por <> $1', [D]))[0].n;
  await como(D);
  await q('select public.eliminar_mi_cuenta()');
  await admin();
  assert.equal((await q('select count(*)::int n from auth.users where id = $1', [D]))[0].n, 0);
  for (const t of ['contribuyentes', 'registros_mensuales', 'fuentes_ingreso', 'membresias', 'consentimientos']) {
    const col = t === 'contribuyentes' ? 'id' : t === 'consentimientos' || t === 'membresias' ? 'user_id' : 'contribuyente_id';
    const v = col === 'user_id' ? D : idD;
    assert.equal((await q(`select count(*)::int n from public.${t} where ${col} = $1`, [v]))[0].n, 0, t);
  }
  assert.equal((await q('select count(*)::int n from public.auditoria where usuario = $1 or contribuyente_id = $2', [D, idD]))[0].n, 0);
  // los demás usuarios siguen intactos
  assert.equal((await q('select count(*)::int n from public.contribuyentes where creado_por <> $1', [D]))[0].n, otros);
});

test('ping: anon y autenticados pueden llamarlo y no expone datos', async () => {
  await como(null, { rol: 'anon' });
  assert.equal((await q('select public.ping() as r'))[0].r, 'ok');
  await como(A);
  assert.equal((await q('select public.ping() as r'))[0].r, 'ok');
});

// ---------------- Gestión tributaria (migración 0006) ----------------
test('obligaciones_mensuales y compras_detalle: aislamiento, MFA, validaciones y movimiento entre contribuyentes', async () => {
  await como(A);
  idA = (await q("select id from public.contribuyentes limit 1"))[0].id;
  await q("insert into public.obligaciones_mensuales (contribuyente_id, periodo, declaracion, pagado, monto_pagado) values ($1,'2026-03-01','presentada',true,120)", [idA]);
  const cid = (await q("insert into public.compras_detalle (contribuyente_id, periodo, fecha_emision, tipo_doc, serie, numero, ruc_proveedor, base, igv, total) values ($1,'2026-03-01','2026-03-02','01','F001','1','20100070970',100,18,118) returning id", [idA]))[0].id;
  await como(B);
  assert.equal((await q('select id from public.obligaciones_mensuales')).length, 0);
  assert.equal((await q('select id from public.compras_detalle')).length, 0);
  await rechazado(() => db.query("insert into public.obligaciones_mensuales (contribuyente_id, periodo) values ($1,'2026-04-01')", [idA]), /row-level security/i);
  await rechazado(() => db.query("insert into public.compras_detalle (contribuyente_id, periodo, fecha_emision, tipo_doc, serie, numero, ruc_proveedor) values ($1,'2026-04-01','2026-04-02','01','F','2','20100070970')", [idA]), /row-level security/i);
  assert.equal((await db.query('delete from public.compras_detalle where id = $1', [cid])).affectedRows, 0);
  await como(A);
  await rechazado(() => db.query("insert into public.obligaciones_mensuales (contribuyente_id, periodo, declaracion) values ($1,'2026-05-01','hecha')", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.compras_detalle (contribuyente_id, periodo, fecha_emision, tipo_doc, serie, numero, ruc_proveedor) values ($1,'2026-05-01','2026-05-02','01','F','3','123')", [idA]), /check/i);
  await rechazado(() => db.query("insert into public.compras_detalle (contribuyente_id, periodo, fecha_emision, tipo_doc, serie, numero, ruc_proveedor) values ($1,'2026-03-01','2026-03-02','01','F001','1','20100070970')", [idA]), /unique|duplicate/i);
  await como(A, { aal: 'aal1' });
  assert.equal((await q('select id from public.obligaciones_mensuales')).length, 0);
  await como(A);
  await rechazado(() => db.query("insert into public.registros_mensuales (contribuyente_id, periodo, retenciones_igv) values ($1,'2026-09-01',-1)", [idA]), /check/i);
  await db.query("insert into public.registros_mensuales (contribuyente_id, periodo, retenciones_igv, percepciones_igv, detracciones_depositadas, detracciones_usadas) values ($1,'2026-09-01',10,5,300,100)", [idA]);
  await db.query('update public.contribuyentes set saldo_caja = 1500, saldo_caja_fecha = $2 where id = $1', [idA, '2026-09-30']);
  await rechazado(() => db.query('update public.contribuyentes set saldo_caja = -5 where id = $1', [idA]), /check/i);
});

test('publicar reglas: solo administradores con MFA; el contenido se valida', async () => {
  await como(A);
  assert.equal((await q('select public.soy_admin() as s'))[0].s, false);
  await rechazado(() => db.query("insert into public.versiones_reglas (version, vigente_desde, estado, contenido) values ('2027.1','2027-01-01','borrador','{\"uit\":1,\"tasa_igv\":0.18}')"), /row-level security/i);
  await rechazado(() => db.query('insert into public.administradores (user_id) values ($1)', [A]), /permission denied/i);
  await admin();
  await db.query('insert into public.administradores (user_id) values ($1)', [A]);
  await como(A, { aal: 'aal1' });
  assert.equal((await q('select public.soy_admin() as s'))[0].s, false);
  await como(A);
  assert.equal((await q('select public.soy_admin() as s'))[0].s, true);
  await db.query("insert into public.versiones_reglas (version, vigente_desde, estado, contenido) values ('2027.1','2027-01-01','borrador','{\"uit\":6000,\"tasa_igv\":0.18}')");
  await rechazado(() => db.query("insert into public.versiones_reglas (version, vigente_desde, estado, contenido) values ('2027.2','2027-01-01','borrador','{\"uit\":0,\"tasa_igv\":0.18}')"), /check/i);
  await rechazado(() => db.query("insert into public.versiones_reglas (version, vigente_desde, estado, contenido) values ('2027.3','2027-01-01','borrador','[1]')"), /check/i);
  await db.query("insert into public.cronogramas (anio, fuente, contenido) values (2027,'SUNAT','{\"periodos\":{}}')");
  await como(B);
  assert.equal((await q('select public.soy_admin() as s'))[0].s, false);
  await rechazado(() => db.query("insert into public.cronogramas (anio, fuente, contenido) values (2028,'x','{\"periodos\":{}}')"), /row-level security/i);
  assert.equal((await db.query("update public.cronogramas set fuente = 'hack' where anio = 2027")).affectedRows, 0);
});

test('administración: solo administradores con MFA usan las funciones admin_*', async () => {
  await como(B);
  for (const s of ['admin_resumen()', 'admin_listar_usuarios()', 'admin_bitacora(10)']) {
    await rechazado(() => db.query('select * from public.' + s), /administradores/i);
  }
  await rechazado(() => db.query('select public.admin_dar_admin($1, true)', [B]), /administradores/i);
  await rechazado(() => db.query('select public.admin_bloquear($1, true)', [A]), /administradores/i);
  await rechazado(() => db.query('select public.admin_eliminar_usuario($1)', [A]), /administradores/i);
  await como(A, { aal: 'aal1' });
  await rechazado(() => db.query('select public.admin_resumen()'), /administradores/i);
  await db.exec('reset role');
  await rechazado(async () => { await db.exec('set role anon'); await db.query('select public.admin_resumen()'); }, /permission denied/i);
  await db.exec('reset role');
  await rechazado(async () => { await db.exec('set role authenticated'); await db.query('select * from public.registro_admin'); }, /permission denied/i);
});

test('administración: A (admin) ve, otorga, bloquea y elimina; todo queda en la bitácora', async () => {
  await como(A);
  const r = (await q('select public.admin_resumen() as r'))[0].r;
  assert.equal(r.usuarios, 3); assert.equal(r.administradores, 1);
  const us = await q('select * from public.admin_listar_usuarios()');
  assert.equal(us.length, 3); assert.equal(us.find((x) => x.id === A).es_admin, true);
  await rechazado(() => db.query('select public.admin_dar_admin($1, false)', [A]), /a ti mismo/i);
  await rechazado(() => db.query('select public.admin_bloquear($1, true)', [A]), /propia cuenta/i);
  await rechazado(() => db.query('select public.admin_eliminar_usuario($1)', [A]), /Cuenta/i);
  await db.query('select public.admin_dar_admin($1, true)', [C]);
  await rechazado(() => db.query('select public.admin_eliminar_usuario($1)', [C]), /administrador/i);
  await db.query('select public.admin_dar_admin($1, false)', [C]);
  await db.query('select public.admin_bloquear($1, true)', [B]);
  assert.equal((await q('select bloqueado from public.admin_listar_usuarios() where id = $1', [B]))[0].bloqueado, true);
  await db.query('select public.admin_bloquear($1, false)', [B]);
  assert.equal((await q('select bloqueado from public.admin_listar_usuarios() where id = $1', [B]))[0].bloqueado, false);
  await db.query("insert into public.versiones_reglas (version, vigente_desde, estado, contenido) values ('2099.1','2099-01-01','borrador','{\"uit\":1,\"tasa_igv\":0.18}')");
  await db.query("update public.versiones_reglas set estado = 'validado' where version = '2099.1'");
  await db.query("select public.admin_eliminar_reglas('2099.1')");
  await rechazado(() => db.query("select public.admin_eliminar_reglas('no-existe')"), /no existe/i);
  await db.query("select public.admin_eliminar_usuario($1)", [B]);
  assert.equal((await q('select count(*)::int as n from public.admin_listar_usuarios()'))[0].n, 2);
  const b = await q('select accion from public.admin_bitacora(100)');
  const acciones = b.map((x) => x.accion);
  for (const a of ['admin_otorgado', 'admin_quitado', 'usuario_bloqueado', 'usuario_desbloqueado', 'usuario_eliminado', 'reglas_insert', 'reglas_update', 'reglas_delete']) assert.ok(acciones.includes(a), 'falta ' + a);
  await admin();
  assert.equal((await q("select count(*)::int as n from public.registro_admin where admin_id = '" + A + "'"))[0].n >= 8, true);
});

test('el administrador no ve datos de contribuyentes ni puede crearlos', async () => {
  await db.exec('reset role');
  const fns = await q("select proname from pg_proc where proname in ('admin_listar_contribuyentes','admin_listar_membresias','admin_cambiar_membresia')");
  assert.equal(fns.length, 0);
  await como(A);
  await rechazado(() => db.query("insert into public.contribuyentes (nombre, tipo_persona, rentas) values ('Admin SA','natural','{3}')"), /row-level security/i);
  await como(C);
  assert.equal((await q("insert into public.contribuyentes (nombre, tipo_persona, rentas) values ('Contador C','natural','{3}') returning id")).length, 1);
});

test('anuncios: todos ven los vigentes; solo el administrador los gestiona; queda en bitácora', async () => {
  await como(A);
  await db.query("insert into public.anuncios (titulo, mensaje, nivel) values ('Activo','Hola','aviso')");
  await db.query("insert into public.anuncios (titulo, mensaje, activo) values ('Apagado','x', false)");
  await db.query("insert into public.anuncios (titulo, mensaje, inicia_en) values ('Futuro','x', now() + interval '1 day')");
  await db.query("insert into public.anuncios (titulo, mensaje, inicia_en, termina_en) values ('Vencido','x', now() - interval '2 day', now() - interval '1 day')");
  assert.equal((await q('select * from public.anuncios')).length, 4);
  await como(B);
  assert.deepEqual((await q('select titulo from public.anuncios')).map((x) => x.titulo), ['Activo']);
  await rechazado(() => db.query("insert into public.anuncios (titulo, mensaje) values ('Falso','x')"), /row-level security/i);
  assert.equal((await db.query("update public.anuncios set titulo = 'Hack'")).affectedRows, 0);
  assert.equal((await db.query('delete from public.anuncios')).affectedRows, 0);
  await como(null, { rol: 'anon', aal: 'aal1' });
  assert.equal((await q('select * from public.anuncios')).length, 1);
  await como(A, { aal: 'aal1' });
  await rechazado(() => db.query("insert into public.anuncios (titulo, mensaje) values ('SinMFA','x')"), /row-level security/i);
  await como(A);
  await db.query("update public.anuncios set activo = false where titulo = 'Activo'");
  await db.query("delete from public.anuncios where titulo = 'Apagado'");
  await admin();
  const acc = (await q("select accion from public.registro_admin where accion like 'anuncio_%'")).map((x) => x.accion);
  for (const a of ['anuncio_insert', 'anuncio_update', 'anuncio_delete']) assert.ok(acc.includes(a), a);
});
