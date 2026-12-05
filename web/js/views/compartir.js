import { h, campo, toast } from '../ui.js';

export async function vistaCompartir(ctx) {
  if (ctx.repo.modo === 'local') return h('div', null, h('h1', null, 'Contador'), h('div', { class: 'alerta' }, 'Compartir con un contador requiere una cuenta en la nube. El modo local guarda los datos solo en este navegador.'));
  const c = ctx.actual;
  const soloDueno = c.mi_rol === 'dueno';
  const recargar = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const partes = [h('h1', null, 'Contador')];

  const token = h('input', { maxlength: 200, autocomplete: 'off', placeholder: 'Pega aquí el código de invitación' });
  partes.push(h('div', { class: 'card' }, h('h2', null, 'Tengo un código de invitación'),
    h('p', { class: 'mut' }, 'Si un cliente te invitó como contador, pega el código que te envió. Solo funciona con el correo con el que iniciaste sesión y una sola vez.'),
    h('div', { class: 'fila' }, token, h('button', { onclick: async () => {
      try { await ctx.repo.aceptarInvitacion(token.value.trim()); toast('Invitación aceptada.'); recargar(); } catch (e) { toast('Código inválido, vencido o ya usado.', true); }
    } }, 'Aceptar'))));

  if (!soloDueno) { partes.push(h('div', { class: 'alerta' }, 'Solo el dueño puede invitar o revocar accesos.')); return h('div', null, partes); }

  const email = h('input', { type: 'email', maxlength: 254, placeholder: 'correo@ejemplo.com' });
  const permiso = h('select', null, h('option', { value: 'lectura' }, 'Solo lectura'), h('option', { value: 'edicion' }, 'Puede editar registros'));
  const salida = h('div');
  partes.push(h('div', { class: 'card' }, h('h2', null, `Invitar a un contador a "${c.nombre}"`),
    h('p', { class: 'mut' }, 'Se genera un código de un solo uso que vence en 7 días. Envíaselo por un canal seguro. Puedes revocar el acceso en cualquier momento.'),
    h('div', { class: 'grid2' }, campo('Correo del contador', email), campo('Permiso', permiso)),
    h('button', { onclick: async () => {
      try {
        const t = await ctx.repo.invitar(c.id, email.value.trim().toLowerCase(), permiso.value);
        salida.replaceChildren(h('div', { class: 'alerta exito' }, h('b', null, 'Código de invitación (se muestra una sola vez):'), h('code', null, t)));
      } catch (e) { toast(e.message, true); }
    } }, 'Generar invitación'), salida));

  const miembros = (await ctx.repo.miembros(c.id)).filter((m) => m.estado === 'activa' && m.rol !== 'dueno');
  const pend = await ctx.repo.invitaciones(c.id);
  partes.push(h('div', { class: 'card' }, h('h2', null, 'Accesos'),
    miembros.length ? h('ul', null, miembros.map((m) => h('li', null, `Contador (${m.permiso}) `, h('button', { class: 'pel', onclick: async () => {
      if (!confirm('¿Revocar el acceso de este contador?')) return;
      try { await ctx.repo.revocar(m.id); toast('Acceso revocado.'); recargar(); } catch (e) { toast(e.message, true); }
    } }, 'Revocar')))) : h('p', { class: 'mut' }, 'Nadie más tiene acceso.'),
    pend.length ? h('div', null, h('h3', null, 'Invitaciones pendientes'), h('ul', null, pend.map((i) => h('li', null, `${i.email} (${i.permiso}) · vence ${new Date(i.expira_en).toLocaleDateString('es-PE')}`)))) : null));
  return h('div', null, partes);
}
