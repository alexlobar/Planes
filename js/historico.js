/* ============================================================
   historico.js — lo que ya hemos hecho, por meses.
   ============================================================ */
window.PL = window.PL || {};
PL.historico = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, C = PL.calc, UI = PL.ui, el = U.el;
  let sitio = null, mood = '';

  function apuntar() { PL.planes.editar(null, { hecho: true }); }
  function montar(main) {
    sitio = el('div', {});
    U.poner(main, [UI.cabecera('Histórico', null, [UI.boton('Apuntar uno', { icono: 'mas', clase: 'btn--fuerte', onclick: apuntar })]), sitio]);
    pintar();
  }
  function pintar() {
    if (!sitio) return;
    const hechos = S.lista('planes').filter(function (p) { return p.hecho; });
    sitio.replaceChildren();
    U.poner(sitio, [PL.sorpresas.recuerdos()]);
    if (!hechos.length) {
      sitio.appendChild(UI.vacio('Aquí irá todo lo que hagáis', 'Cuando hagáis un plan, marcadlo como hecho y ponedle corazones. También podéis apuntar los de antes.', UI.boton('Apuntar uno', { icono: 'mas', onclick: apuntar })));
      return;
    }
    const cuenta = S.lista('moods').map(function (m) { return { id: m.id, nombre: m.emoji + ' ' + m.nombre, n: hechos.filter(function (p) { return p.moods.indexOf(m.id) >= 0; }).length }; })
      .filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
    if (mood && !cuenta.some(function (x) { return x.id === mood; })) mood = '';
    const vistos = mood ? hechos.filter(function (p) { return p.moods.indexOf(mood) >= 0; }) : hechos;
    U.poner(sitio, [
      cuenta.length > 1 && UI.pestanas('Filtrar por mood', [{ id: '', nombre: 'Todos', n: hechos.length }].concat(cuenta), mood, function (x) { mood = x; pintar(); }),
      C.porMeses(vistos).map(function (g) {
        return el('section', { class: 'mes' }, el('h2', { text: g.mes }), el('ul', { class: 'planes tarjeta' }, g.planes.map(function (p) { return PL.planes.fila(p, { historico: true, fecha: true }); })));
      })
    ]);
  }
  return { montar: montar, pintar: pintar, desmontar: function () { sitio = null; } };
})();
