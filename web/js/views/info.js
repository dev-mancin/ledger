import { h } from '../ui.js';

export async function vistaLegal() {
  return h('div', { class: 'card' }, h('h1', null, 'Privacidad, términos y límites'),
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
