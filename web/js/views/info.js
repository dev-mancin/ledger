import { h } from '../ui.js';

const ETQ = { verificado: 'verificado en fuente oficial', parcial: 'parcial', pendiente: 'pendiente de validar' };

export async function vistaReglas(ctx) {
  const r = ctx.reglas;
  return h('div', null, h('h1', null, `Reglas aplicadas (versión ${r.version})`),
    h('div', { class: 'alerta aviso' }, h('b', null, r.estado_global), 'Cada regla indica su norma y su estado. Las marcadas como parciales o pendientes deben validarse con un contador colegiado antes de uso profesional.'),
    h('div', { class: 'card tablaw' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Regla'), h('th', null, 'Norma'), h('th', null, 'Estado'))),
      h('tbody', null, r.catalogo.map((x) => h('tr', null, h('td', null, x.regla),
        h('td', null, x.url ? h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, x.norma) : x.norma),
        h('td', null, h('span', { class: `etq${x.estado === 'verificado' ? '' : ' mal'}` }, ETQ[x.estado] || x.estado))))))),
    h('p', { class: 'mut' }, 'Los códigos de tributo para pagar en SUNAT no se muestran porque aún no se verificaron contra la fuente oficial.'));
}

export async function vistaLegal() {
  return h('div', { class: 'card' }, h('h1', null, 'Privacidad, términos y límites'),
    h('div', { class: 'alerta aviso' }, h('b', null, 'BORRADOR'), 'Estos textos están pendientes de revisión por un abogado antes de publicar la aplicación.'),
    h('h2', null, 'Qué datos guarda Ledger'),
    h('ul', null, h('li', null, 'Correo, perfil tributario (rentas, régimen, RUC) y totales mensuales que tú registras o importas.'),
      h('li', null, 'No guarda tu Clave SOL, claves bancarias ni comprobantes individuales de tus clientes.'),
      h('li', null, 'Una bitácora mínima de acciones (quién y cuándo), sin montos.')),
    h('h2', null, 'Cómo se protegen'),
    h('ul', null, h('li', null, 'Cada contribuyente está aislado por reglas en la base de datos (RLS): un usuario solo ve lo suyo o lo que le compartieron.'),
      h('li', null, 'La cuenta exige verificación en dos pasos.'), h('li', null, 'Las invitaciones a contadores usan códigos de un solo uso, con vencimiento y revocables.')),
    h('h2', null, 'Tus derechos (Ley 29733)'),
    h('p', null, 'Puedes acceder, rectificar, exportar (CSV) y eliminar tus datos desde la aplicación. Los datos se almacenan en servidores de Supabase (región de Estados Unidos), lo que constituye un flujo transfronterizo que debe informarse y consentirse.'),
    h('h2', null, 'Alcance'),
    h('p', null, 'Ledger es una herramienta de orientación. No presenta declaraciones ni realiza pagos por ti, y sus resultados son estimaciones. La responsabilidad tributaria es del contribuyente.'));
}
