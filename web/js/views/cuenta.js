import { h, campo, toast } from '../ui.js';
import { errorDeClave } from './acceso.js';
import { VERSION_LEGAL } from '../data/legal.js';
import { reducirFoto, fotoValida } from '../foto.js';

function tarjetaFoto(ctx) {
  const vista = h('span', { class: 'foto-vista' });
  const pintar = () => {
    const f = ctx.sesion && ctx.sesion.foto;
    vista.replaceChildren(fotoValida(f) ? h('img', { src: f, alt: 'Tu foto de perfil' }) : h('span', { class: 'foto-vacia', 'aria-hidden': 'true' }, ((ctx.sesion && ctx.sesion.email) || 'L').trim().slice(0, 1).toUpperCase()));
    quitar.hidden = !fotoValida(f);
  };
  const refrescarMenu = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const guardar = async (valor, mensaje) => {
    try { await ctx.repo.guardarFoto(valor); ctx.sesion = { ...ctx.sesion, foto: valor }; pintar(); toast(mensaje); refrescarMenu(); } catch (e) { toast(e.message, true); }
  };
  const archivo = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true, onchange: async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { await guardar(await reducirFoto(f), 'Foto actualizada.'); } catch (err) { toast(err.message, true); }
  } });
  const quitar = h('button', { type: 'button', class: 'sec', onclick: () => guardar(null, 'Foto eliminada.') }, 'Quitar foto');
  pintar();
  return h('div', { class: 'card' }, h('h2', null, 'Foto de perfil'),
    h('div', { class: 'foto-fila' }, vista,
      h('div', null, h('p', { class: 'mut' }, 'Se reduce a una miniatura en tu dispositivo; no guardamos el archivo original ni su ubicación. ', ctx.repo.modo === 'nube' ? 'Se asocia a tu cuenta y la ves en la web y en la app.' : 'En modo local se guarda solo en este navegador.'),
        h('div', { class: 'fila' }, h('button', { type: 'button', onclick: () => archivo.click() }, 'Elegir foto'), quitar, archivo))));
}

/** Reúne TODOS los datos del usuario (derecho de acceso y portabilidad, Ley 29733). */
async function reunirDatos(ctx) {
  const contribuyentes = await ctx.repo.listarContribuyentes();
  const completos = [];
  for (const c of contribuyentes) {
    completos.push({ ...c, registros: await ctx.repo.listarRegistros(c.id), fuentes_ingreso: await ctx.repo.listarFuentes(c.id) });
  }
  return {
    aplicacion: 'Ledger',
    exportado_en: new Date().toISOString(),
    modo: ctx.repo.modo,
    cuenta: ctx.sesion ? ctx.sesion.email : null,
    consentimientos: await ctx.repo.consentimientos(),
    contribuyentes: completos,
  };
}

function descargar(nombre, objeto) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(objeto, null, 2)], { type: 'application/json' }));
  const a = h('a', { href: url, download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function vistaCuenta(ctx) {
  const nube = ctx.repo.modo === 'nube';
  const consentimientos = await ctx.repo.consentimientos();
  const partes = [h('h1', null, 'Mi cuenta')];

  partes.push(h('div', { class: 'card' },
    h('p', null, nube ? ['Sesión: ', h('b', null, ctx.sesion.email)] : 'Modo local: tus datos están solo en este navegador.'),
    consentimientos.length ? h('p', { class: 'mut' }, 'Consentimientos: ' + consentimientos.map((c) => `${c.tipo} v${c.version} (${new Date(c.aceptado_en).toLocaleDateString('es-PE')})`).join(' · ')) : null));

  partes.push(tarjetaFoto(ctx));

  partes.push(h('div', { class: 'card' }, h('h2', null, 'Descargar mis datos'),
    h('p', { class: 'mut' }, 'Un archivo JSON con tu perfil, tus fuentes de ingreso, tus registros mensuales y tus consentimientos.'),
    h('button', { onclick: async () => {
      try { descargar(`ledger-datos-${new Date().toISOString().slice(0, 10)}.json`, await reunirDatos(ctx)); toast('Archivo generado.'); } catch (e) { toast(e.message, true); }
    } }, 'Descargar todo (JSON)')));

  if (nube) {
    const actual = h('input', { type: 'password', autocomplete: 'current-password', maxlength: 128 });
    const nueva = h('input', { type: 'password', autocomplete: 'new-password', maxlength: 128 });
    const repite = h('input', { type: 'password', autocomplete: 'new-password', maxlength: 128 });
    partes.push(h('form', { class: 'card', onsubmit: async (e) => {
      e.preventDefault();
      try {
        if (nueva.value !== repite.value) throw new Error('Las contraseñas nuevas no coinciden.');
        const ec = errorDeClave(nueva.value);
        if (ec) throw new Error(ec);
        await ctx.repo.cambiarClave(nueva.value, actual.value);
        actual.value = nueva.value = repite.value = '';
        toast('Contraseña actualizada.');
      } catch (err) { toast(err.message, true); }
    } }, h('h2', null, 'Cambiar contraseña'),
      h('div', { class: 'grid2' }, campo('Contraseña actual', actual), campo('Contraseña nueva', nueva, '12+ caracteres con minúsculas, mayúsculas y números'), campo('Repite la nueva', repite)),
      h('button', { type: 'submit' }, 'Cambiar contraseña')));

    const confirmar = h('input', { autocomplete: 'off', placeholder: 'Escribe ELIMINAR' });
    partes.push(h('div', { class: 'card' }, h('h2', null, 'Eliminar mi cuenta'),
      h('div', { class: 'alerta critico' }, h('b', null, 'No se puede deshacer'),
        'Se borran tu cuenta, los contribuyentes que creaste con sus registros y fuentes, y el acceso de los contadores a ellos. Descarga tus datos antes.'),
      campo('Para confirmar', confirmar),
      h('button', { class: 'pel', onclick: async () => {
        if (confirmar.value.trim() !== 'ELIMINAR') return toast('Escribe ELIMINAR para confirmar.', true);
        if (!confirm('Última confirmación: ¿eliminar tu cuenta y todos tus datos?')) return;
        try {
          await ctx.repo.eliminarCuenta();
          for (const k of Object.keys(sessionStorage)) if (k.startsWith('ledger_')) sessionStorage.removeItem(k);
          ctx.sesion = null;
          toast('Tu cuenta fue eliminada.');
          location.hash = '#/acceso';
          location.reload();
        } catch (err) { toast(err.message, true); }
      } }, 'Eliminar mi cuenta definitivamente')));
  } else {
    partes.push(h('div', { class: 'card' }, h('h2', null, 'Borrar datos de este navegador'),
      h('button', { class: 'pel', onclick: async () => {
        if (!confirm('Se borrarán todos los datos del modo local de este navegador. ¿Continuar?')) return;
        await ctx.repo.borrarTodo();
        localStorage.removeItem('ledger_modo');
        location.hash = '#/acceso';
        location.reload();
      } }, 'Borrar todo')));
  }
  partes.push(h('p', { class: 'mut' }, `Versión de los textos legales: ${VERSION_LEGAL}.`));
  return h('div', null, partes);
}
