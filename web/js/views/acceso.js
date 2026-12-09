import { h, campo, toast, marcaGrande, botonTema, descargarApp, enAppAndroid, bannerAnuncios } from '../ui.js';
import { crearMascota } from '../mascota.js';
import { icono } from '../icons.js';
import { VERSION_LEGAL } from '../data/legal.js';

/** Misma regla que exige el servidor: 12+ caracteres con minúscula, mayúscula y dígito. Devuelve el mensaje de error o null. */
export function errorDeClave(c) {
  if (c.length < 12) return 'Usa una contraseña de 12 o más caracteres.';
  if (!/[a-z]/.test(c) || !/[A-Z]/.test(c) || !/[0-9]/.test(c)) return 'La contraseña debe tener minúsculas, mayúsculas y números.';
  return null;
}

export function vistaAcceso(ctx, entrarLocal) {
  const nube = ctx.nubeDisponible;
  const email = h('input', { type: 'email', required: true, autocomplete: 'email', maxlength: 254 });
  const clave = h('input', { type: 'password', required: true, autocomplete: 'current-password', minlength: 12, maxlength: 128 });
  const acepto = h('input', { type: 'checkbox' });
  let registrando = false;
  const titulo = h('h1', null, 'Entrar a Ledger');
  const btn = h('button', { type: 'submit' }, 'Entrar');
  const alterna = h('button', { type: 'button', class: 'enlace' }, 'Crear cuenta nueva');
  const cajaAcepto = h('label', { class: 'chk' }, acepto, h('span', null, 'Leí y acepto la ', h('a', { href: '#/legal' }, 'política de privacidad y los términos'), '.'));
  cajaAcepto.hidden = true;

  alterna.addEventListener('click', () => {
    registrando = !registrando;
    titulo.textContent = registrando ? 'Crear cuenta' : 'Entrar a Ledger';
    btn.textContent = registrando ? 'Crear cuenta' : 'Entrar';
    alterna.textContent = registrando ? 'Ya tengo cuenta' : 'Crear cuenta nueva';
    clave.autocomplete = registrando ? 'new-password' : 'current-password';
    cajaAcepto.hidden = !registrando;
  });

  const form = h('form', { class: 'card form-acceso', onsubmit: async (e) => {
    e.preventDefault();
    btn.disabled = true;
    try {
      if (ctx.repo.modo === 'local' && !(ctx.usarNube && ctx.usarNube())) throw new Error('La cuenta en la nube no está disponible ahora. Puedes usar el modo local o la demo.');
      if (registrando) {
        if (!acepto.checked) throw new Error('Debes aceptar la política de privacidad para crear la cuenta.');
        const ec = errorDeClave(clave.value);
        if (ec) throw new Error(ec);
        await ctx.repo.registrar(email.value.trim().toLowerCase(), clave.value);
        toast('Cuenta creada. Revisa tu correo para confirmarla y luego entra.');
        alterna.click();
      } else {
        await ctx.repo.entrar(email.value.trim().toLowerCase(), clave.value);
        ctx.sesion = null;
        ctx.ir('panel');
      }
    } catch (err) { toast(err.message, true); } finally { btn.disabled = false; }
  } },
    campo('Correo electrónico', email), campo('Contraseña', clave, 'Mínimo 12 caracteres'), cajaAcepto,
    h('div', { class: 'acciones' }, btn,
      h('div', { class: 'enlaces' }, alterna,
        h('button', { type: 'button', class: 'enlace', onclick: async () => {
          try { if (ctx.repo.modo === 'local' && !(ctx.usarNube && ctx.usarNube())) throw new Error('La cuenta en la nube no está disponible ahora.'); await ctx.repo.recuperar(email.value.trim().toLowerCase()); toast('Si el correo existe, recibirás un enlace.'); } catch (err) { toast(err.message, true); }
        } }, 'Olvidé mi contraseña'))));

  const local = h('div', { class: 'card' },
    h('div', { class: 'demo-cab' }, crearMascota({ tam: 56, titulo: 'Qiu, la mascota de Ledger' }), h('h2', null, 'Probar sin cuenta')),
    h('p', { class: 'mut' }, 'Qiu, nuestra mascota, te guía en una demo que te enseña Ledger paso a paso con un negocio ficticio, en este navegador y sin enviar nada. Al terminar empiezas con tus propios datos. El modo local guarda tus datos solo aquí y no se pueden compartir con un contador.'),
    h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: () => entrarLocal(true) }, 'Ver demo guiada'), h('button', { type: 'button', class: 'sec', onclick: () => entrarLocal(false) }, 'Empezar con mis datos (modo local)')));
  const descarga = h('div', { class: 'card descarga' }, h('div', { class: 'descarga-txt' }, h('h2', null, 'Ledger en tu celular'), h('p', { class: 'mut' }, 'Lleva tu orientación tributaria a todas partes.')),
    h('button', { type: 'button', class: 'sec', onclick: descargarApp }, icono('download'), 'Descargar la app'));

  return [h('main', { id: 'principal', class: 'centro' }, h('div', { class: 'tema-flotante' }, botonTema()), marcaGrande(), bannerAnuncios(ctx.anuncios),
    h('div', { class: 'aviso-legal' }, 'Orientación tributaria referencial para MYPES y personas naturales (Perú). No reemplaza a un contador. Nunca te pediremos tu Clave SOL en esta pantalla.'),
    nube ? [titulo, form] : h('div', { class: 'alerta aviso' }, h('b', null, 'La nube no está configurada'), 'Solo está disponible el modo local. Completa js/config.js para activar cuentas.'),
    local, enAppAndroid() ? null : descarga,
    h('p', { class: 'mut centrado' }, h('a', { href: '#/legal' }, 'Privacidad y términos'), ' · ', h('a', { href: '#/legal' }, 'Licencia AGPL-3.0'), ' · ', h('a', { href: 'https://github.com/dev-mancin/ledger', target: '_blank', rel: 'noopener noreferrer' }, 'Código fuente')))];
}

export async function vistaMfa(ctx) {
  const caja = h('main', { id: 'principal', class: 'centro' }, h('div', { class: 'tema-flotante' }, botonTema()), marcaGrande(), h('h1', null, 'Verificación en dos pasos'));
  const factores = (await ctx.repo.factores()).filter((f) => f.status === 'verified');
  const codigo = h('input', { inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: 6, autocomplete: 'one-time-code', required: true });
  const salir = h('button', { type: 'button', class: 'enlace', onclick: async () => { await ctx.repo.cerrarSesion(); ctx.sesion = null; ctx.ir('acceso'); } }, 'Cerrar sesión');
  const alFinal = () => { ctx.sesion = null; ctx.ir('panel'); };

  if (factores.length) {
    caja.append(h('p', null, 'Ingresa el código de 6 dígitos de tu aplicación de autenticación.'),
      h('form', { class: 'card', onsubmit: async (e) => {
        e.preventDefault();
        try { await ctx.repo.verificar(factores[0].id, codigo.value.trim()); alFinal(); } catch (err) { toast('Código incorrecto o vencido.', true); }
      } }, campo('Código', codigo), h('div', { class: 'acciones' }, h('button', { type: 'submit' }, 'Verificar'), h('div', { class: 'enlaces' }, salir))));
  } else {
    const en = await ctx.repo.iniciarEnrolamiento();
    caja.append(
      h('p', null, 'Para proteger la información tributaria, la cuenta exige un segundo paso. Escanea el código con Google Authenticator, Microsoft Authenticator o Authy.'),
      h('div', { class: 'card' },
        h('div', { class: 'qr' }, h('img', { src: en.totp.qr_code, alt: 'Código QR para tu aplicación de autenticación' })),
        h('p', { class: 'mut' }, 'Si no puedes escanear, ingresa esta clave manualmente: ', h('code', null, en.totp.secret)),
        h('form', { onsubmit: async (e) => {
          e.preventDefault();
          try { await ctx.repo.verificar(en.id, codigo.value.trim()); toast('Verificación en dos pasos activada.'); alFinal(); } catch (err) { toast('Código incorrecto. Revisa la hora de tu teléfono.', true); }
        } }, campo('Código de 6 dígitos', codigo), h('div', { class: 'acciones' }, h('button', { type: 'submit' }, 'Activar'), h('div', { class: 'enlaces' }, salir)))));
  }
  return caja;
}

export function vistaNuevaClave(ctx) {
  const nueva = h('input', { type: 'password', required: true, autocomplete: 'new-password', minlength: 12, maxlength: 128 });
  const repite = h('input', { type: 'password', required: true, autocomplete: 'new-password', minlength: 12, maxlength: 128 });
  const btn = h('button', { type: 'submit' }, 'Guardar contraseña');
  return h('main', { id: 'principal', class: 'centro' },
    h('div', { class: 'tema-flotante' }, botonTema()), marcaGrande(), h('h1', null, 'Elige tu nueva contraseña'),
    h('p', { class: 'mut' }, 'Mínimo 12 caracteres, con minúsculas, mayúsculas y números.'),
    h('form', { class: 'card', onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true;
      try {
        if (nueva.value !== repite.value) throw new Error('Las contraseñas no coinciden.');
        const ec = errorDeClave(nueva.value);
        if (ec) throw new Error(ec);
        await ctx.repo.cambiarClave(nueva.value);
        sessionStorage.removeItem('ledger_recuperando');
        toast('Contraseña actualizada.');
        ctx.ir('panel');
      } catch (err) { toast(err.message, true); } finally { btn.disabled = false; }
    } }, campo('Nueva contraseña', nueva), campo('Repite la contraseña', repite), h('div', { class: 'acciones' }, btn)));
}

export function vistaConsentimiento(ctx) {
  const acepto = h('input', { type: 'checkbox' });
  const btn = h('button', { type: 'button', onclick: async () => {
    if (!acepto.checked) return toast('Debes aceptar para continuar.', true);
    btn.disabled = true;
    try { await ctx.repo.aceptarConsentimiento(VERSION_LEGAL); ctx.consentido = true; ctx.ir('panel'); } catch (err) { toast(err.message, true); btn.disabled = false; }
  } }, 'Aceptar y continuar');
  return h('main', { id: 'principal', class: 'centro' },
    h('div', { class: 'tema-flotante' }, botonTema()), marcaGrande(), h('h1', null, 'Antes de continuar'),
    h('div', { class: 'card' },
      h('p', null, 'Ledger guarda tu perfil tributario y los totales que registras, aislados por contribuyente. Los datos se almacenan en servidores de Supabase (Estados Unidos). Puedes exportarlos o borrar tu cuenta cuando quieras desde Cuenta.'),
      h('p', null, h('a', { href: '#/legal' }, 'Leer política de privacidad y términos'), ' (versión ' + VERSION_LEGAL + ')'),
      h('label', { class: 'chk' }, acepto, h('span', null, 'Leí y acepto la política de privacidad y los términos, y consiento el almacenamiento de mis datos en el extranjero.')),
      h('div', { class: 'acciones' }, btn, h('div', { class: 'enlaces' }, h('button', { type: 'button', class: 'enlace', onclick: async () => { await ctx.repo.cerrarSesion(); ctx.sesion = null; ctx.ir('acceso'); } }, 'No acepto; cerrar sesión')))));
}
