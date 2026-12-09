// Repositorio local: guarda todo en localStorage de ESTE navegador. Útil para probar sin cuenta.
// No sincroniza ni comparte. Se pierde si se borra el almacenamiento del navegador.
const K = 'ledger_local_v1';
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || { contribuyentes: [], registros: {}, fuentes: {} }; } catch { return { contribuyentes: [], registros: {}, fuentes: {} }; } };
const guardar = (d) => localStorage.setItem(K, JSON.stringify(d));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

export const repoLocal = {
  modo: 'local',
  requiereCuenta: false,
  async sesion() { let foto = null; try { foto = localStorage.getItem('ledger:foto'); } catch { /* sin almacenamiento */ } return { email: 'modo local', aal: 'local', foto }; },
  async guardarFoto(dataUrl) { try { if (dataUrl) localStorage.setItem('ledger:foto', dataUrl); else localStorage.removeItem('ledger:foto'); } catch { throw new Error('No se pudo guardar la foto en este navegador.'); } },
  async cerrarSesion() {},
  async anunciosVigentes() { return []; },
  async listarContribuyentes() { return leer().contribuyentes.map((c) => ({ ...c, mi_rol: 'dueno', permiso: 'edicion' })); },
  async guardarContribuyente(p) {
    const d = leer();
    const reg = { ...p, id: p.id || uuid() };
    const i = d.contribuyentes.findIndex((c) => c.id === reg.id);
    if (i >= 0) d.contribuyentes[i] = reg; else d.contribuyentes.push(reg);
    guardar(d);
    return reg;
  },
  async borrarContribuyente(id) {
    const d = leer();
    d.contribuyentes = d.contribuyentes.filter((c) => c.id !== id);
    delete d.registros[id];
    if (d.fuentes) delete d.fuentes[id];
    if (d.obligaciones) delete d.obligaciones[id];
    if (d.compras) delete d.compras[id];
    guardar(d);
  },
  async listarRegistros(cid) { return (leer().registros[cid] || []).sort((a, b) => a.periodo.localeCompare(b.periodo)); },
  async guardarRegistros(cid, lista) {
    const d = leer();
    const mapa = new Map((d.registros[cid] || []).map((r) => [r.periodo, r]));
    for (const r of lista) mapa.set(r.periodo, r);
    d.registros[cid] = [...mapa.values()];
    guardar(d);
  },
  async borrarRegistro(cid, periodo) {
    const d = leer();
    d.registros[cid] = (d.registros[cid] || []).filter((r) => r.periodo !== periodo);
    guardar(d);
  },
  async listarFuentes(cid) { return (leer().fuentes || {})[cid] || []; },
  async guardarFuente(cid, f) {
    const d = leer();
    d.fuentes = d.fuentes || {};
    const lista = d.fuentes[cid] || [];
    const reg = { ...f, id: f.id || uuid() };
    const i = lista.findIndex((x) => x.id === reg.id);
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    d.fuentes[cid] = lista;
    guardar(d);
    return reg;
  },
  async borrarFuente(cid, id) {
    const d = leer();
    if (d.fuentes) d.fuentes[cid] = (d.fuentes[cid] || []).filter((x) => x.id !== id);
    guardar(d);
  },
  async listarObligaciones(cid) { return (leer().obligaciones || {})[cid] || []; },
  async guardarObligacion(cid, o) {
    const d = leer(); d.obligaciones = d.obligaciones || {};
    const lista = d.obligaciones[cid] || [];
    const i = lista.findIndex((x) => x.periodo === o.periodo);
    const reg = { declaracion: 'pendiente', pagado: false, monto_pagado: 0, registros_al_dia: false, ...(i >= 0 ? lista[i] : {}), ...o };
    if (i >= 0) lista[i] = reg; else lista.push(reg);
    d.obligaciones[cid] = lista; guardar(d); return reg;
  },
  async listarCompras(cid, periodo) { const l = (leer().compras || {})[cid] || []; return (periodo ? l.filter((c) => c.periodo === periodo) : l).sort((a, b) => a.fecha_emision.localeCompare(b.fecha_emision)); },
  async guardarCompras(cid, lista) {
    const d = leer(); d.compras = d.compras || {};
    const clave = (c) => [c.tipo_doc, c.serie, c.numero, c.ruc_proveedor].join('|');
    const mapa = new Map((d.compras[cid] || []).map((c) => [clave(c), c]));
    for (const c of lista) { const k = clave(c); mapa.set(k, { ...c, id: (mapa.get(k) || {}).id || uuid() }); }
    d.compras[cid] = [...mapa.values()]; guardar(d);
  },
  async borrarCompra(cid, id) { const d = leer(); if (d.compras) d.compras[cid] = (d.compras[cid] || []).filter((c) => c.id !== id); guardar(d); },
  async soyAdmin() { return false; },
  async consentimientos() { return []; },
  async borrarTodo() { localStorage.removeItem(K); },
};
