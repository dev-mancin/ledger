// Se ejecuta antes de pintar para evitar el destello de tema. Usa la preferencia guardada o la del sistema.
(function () {
  var guardado = null;
  try { guardado = localStorage.getItem('ledger:tema'); } catch (e) { /* sin almacenamiento */ }
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var t = guardado === 'oscuro' || guardado === 'claro' ? guardado : (mq && mq.matches ? 'oscuro' : 'claro');
  document.documentElement.dataset.tema = t;
  try { if (localStorage.getItem('ledger:nav') === 'fijo') document.documentElement.classList.add('nav-pinned'); } catch (e) { /* sin almacenamiento */ }
  if (!guardado && mq && mq.addEventListener) mq.addEventListener('change', function (e) {
    if (!localStorage.getItem('ledger:tema')) document.documentElement.dataset.tema = e.matches ? 'oscuro' : 'claro';
  });
})();
