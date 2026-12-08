// Presentación de Ledger: pestañas de pantallas, selector de sistema y datos del APK. Sin dependencias.
(function () {
  var P = {
    panel:      { d: 'd-panel-clr', m: 'm-panel-osc', t: 'El panel junta lo importante: impuesto del último mes, ingresos del año, caja disponible real y próximo vencimiento. Cada tarjeta se puede ocultar o reordenar.', altD: 'Panel en el navegador', altM: 'Panel en el teléfono' },
    resumen:    { d: 'd-resumen-osc', m: 'm-resumen-clr', t: 'El resumen mensual muestra ventas, compras, IGV y renta, con el régimen sugerido y cuánto conviene reservar.', altD: 'Resumen en el navegador', altM: 'Resumen en el teléfono' },
    calendario: { d: 'd-calendario-osc', m: 'm-calendario-osc', t: 'Obligaciones: el cronograma de SUNAT según tu RUC. Marcas cada declaración y pago, y la app avisa de lo vencido o por vencer.', altD: 'Obligaciones en el navegador', altM: 'Obligaciones en el teléfono' },
    registros:  { d: 'd-registros-osc', m: 'm-registros-osc', t: 'Registros: todos tus meses en una tabla, con ventas, compras, IGV y detracciones. Los agregas a mano o los importas con la plantilla de Excel, y exportas cuando quieras.', altD: 'Registros en el navegador', altM: 'Registros en el teléfono' },
    acceso:     { d: 'd-panel-clr', m: 'm-acceso', t: 'Entra con tu cuenta, o prueba la demo guiada sin registrarte. También puedes usar el modo local, que guarda tus datos solo en tu dispositivo.', altD: 'Pantalla de acceso', altM: 'Pantalla de acceso en el teléfono' }
  };
  // Acceso solo tiene captura de teléfono.
  var SOLO_MOVIL = { acceso: 1 };
  var base = '/presentacion/capturas/';

  var visor = document.querySelector('[data-visor]');
  if (visor) {
    var imgD = visor.querySelector('[data-img-escritorio]'), imgM = visor.querySelector('[data-img-movil]');
    var figD = visor.querySelector('[data-vista="escritorio"]'), txt = visor.querySelector('[data-visor-texto]');
    var pest = visor.querySelectorAll('[role=tab]');
    var mostrar = function (k) {
      var p = P[k];
      pest.forEach(function (b) { b.setAttribute('aria-selected', b.dataset.p === k ? 'true' : 'false'); });
      imgM.src = base + p.m + '.jpg'; imgM.alt = p.altM;
      if (!SOLO_MOVIL[k]) { imgD.src = base + p.d + '.jpg'; imgD.alt = p.altD; }
      figD.hidden = !!SOLO_MOVIL[k];
      visor.classList.toggle('solo-movil', !!SOLO_MOVIL[k]);
      txt.textContent = p.t;
    };
    pest.forEach(function (b) { b.addEventListener('click', function () { mostrar(b.dataset.p); }); });
    mostrar('panel');
  }

  var inst = document.querySelector('[data-instalar]');
  if (inst) {
    var bs = inst.querySelectorAll('[data-so]'), ps = inst.querySelectorAll('[data-panel-so]');
    var elegir = function (so) {
      bs.forEach(function (b) { b.setAttribute('aria-selected', b.dataset.so === so ? 'true' : 'false'); });
      ps.forEach(function (p) { p.hidden = p.dataset.panelSo !== so; });
    };
    bs.forEach(function (b) { b.addEventListener('click', function () { elegir(b.dataset.so); }); });
    // Abre por defecto el sistema del visitante.
    elegir(/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'iphone' : 'android');
  }

  var info = document.querySelector('[data-apk-info]');
  if (info && window.fetch) {
    fetch('/descargas/version.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (v && v.version) info.textContent = 'Versión ' + v.version + ' · ' + (v.bytes / 1048576).toFixed(1) + ' MB · Android 10 o superior';
    }).catch(function () { /* se deja el texto por defecto */ });
  }
})();
