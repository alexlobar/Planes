/* ============================================================
   dias.js — lo que queremos hacer y cuándo: planes con día y
   grupos de días (un puente, unas vacaciones…).
   ============================================================ */
window.PL = window.PL || {};
PL.dias = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, C = PL.calc, UI = PL.ui, el = U.el;
  let sitio = null;

  function montar(main) {
    sitio = el('div', { class: 'dias' });
    U.poner(main, [UI.cabecera('Días', null, [UI.boton('Varios días', { icono: 'calendario', onclick: function () { editarBloque(null); } }),
      UI.boton('Plan', { icono: 'mas', clase: 'btn--fuerte', titulo: 'Nuevo plan', onclick: function () { PL.planes.editar(null); } })]), sitio]);
    pintar();
  }
  function pintar() {
    if (!sitio) return;
    const a = C.agenda(S.lista('planes'), S.lista('bloques'), U.hoy());
    sitio.replaceChildren();
    U.poner(sitio, [
      a.dudas.length > 0 && el('section', { class: 'tarjeta' }, el('h2', { text: '¿Lo hicisteis?' }), el('ul', { class: 'planes' }, a.dudas.map(function (p) { return PL.planes.fila(p, { duda: true, fecha: true }); }))),
      a.grupos.map(function (g) { return g.bloque ? grupo(g) : suelto(g); }),
      !a.grupos.length && UI.vacio('No hay nada a la vista', 'Jugad una partida y el plan que gane aparecerá aquí. O preparad varios días de golpe: un puente, un finde, las vacaciones.',
        [UI.boton('Jugar', { clase: 'btn--fuerte', onclick: function () { location.hash = '#jugar'; } }), UI.boton('Varios días', { icono: 'calendario', onclick: function () { editarBloque(null); } })])
    ]);
  }
  function suelto(g) {
    return el('section', { class: 'tarjeta' }, el('h2', { text: U.dia(g.dias[0].fecha) }), el('ul', { class: 'planes' }, g.dias[0].planes.map(function (p) { return PL.planes.fila(p); })));
  }
  function grupo(g) {
    const b = g.bloque, falta = U.entre(U.hoy(), b.desde);
    return el('section', { class: 'tarjeta tarjeta--dias' },
      el('header', { class: 'tarjeta__cabeza' }, el('div', {}, el('h2', { text: b.nombre }),
        el('p', { class: 'texto', text: U.contar(b.dias, 'día', 'días') + (falta > 1 ? ' · faltan ' + falta : falta === 1 ? ' · empieza mañana' : falta === 0 ? ' · empieza hoy' : ' · en marcha') })),
      UI.botonIcono('editar', 'Cambiar «' + b.nombre + '»', function () { editarBloque(b); })),
      b.notas && el('p', { class: 'nota', text: b.notas }),
      el('ol', { class: 'calendario' }, g.dias.map(function (d) {
        return el('li', { class: 'calendario__dia' }, el('div', { class: 'calendario__cabeza' }, el('h3', { text: U.dia(d.fecha) }),
          el('div', {}, UI.botonIcono('jugar', 'Elegir jugando para ' + U.elDia(d.fecha), function () { PL.jugar.paraElDia(d.fecha); }),
            UI.botonIcono('mas', 'Añadir plan para ' + U.elDia(d.fecha), function () { PL.planes.editar(null, { fecha: d.fecha }); }))),
        d.planes.length ? el('ul', { class: 'planes' }, d.planes.map(function (p) { return PL.planes.fila(p); })) : el('p', { class: 'calendario__libre', text: 'Libre' }));
      })));
  }

  function editarBloque(b) {
    const o = b || { nombre: '', desde: U.hoy(), dias: 2, notas: '' };
    const nombre = UI.campoTexto('Nombre', o.nombre, { max: 60, ejemplo: 'Puente de mayo' });
    const desde = UI.campoTexto('Primer día', o.desde, { tipo: 'date' });
    const dias = UI.campoTexto('Cuántos días', o.dias, { tipo: 'number', modo: 'numeric' });
    dias.control.min = 1;
    dias.control.max = 60;
    const notas = UI.campoLargo('Notas', o.notas, 'Presupuesto, transporte, dónde dormimos…');
    const v = UI.formulario({
      titulo: b ? 'Cambiar días' : 'Varios días', campos: [nombre, el('div', { class: 'dos' }, desde, dias), notas],
      extra: b && UI.boton('Borrar', { icono: 'papelera', onclick: function () {
        v.cerrar(true).then(function () {
          S.tirar('bloques', b.id);
          UI.avisar('«' + b.nombre + '» borrado. Sus planes siguen en su día.', { accion: { texto: 'Deshacer', hacer: function () { S.sacar('bloques', b.id); } } });
        });
      } }),
      revisar: function () {
        const n = Number(dias.leer());
        if (!nombre.leer().trim()) return { texto: 'Ponle un nombre: «Finde», «Vacaciones»…', campo: nombre };
        if (!U.fecha(desde.leer())) return { texto: 'Elige el primer día.', campo: desde };
        if (!Number.isInteger(n) || n < 1 || n > 60) return { texto: 'Pon entre 1 y 60 días.', campo: dias };
        if (U.sumar(desde.leer(), n - 1) < U.hoy()) return { texto: 'Esos días ya han pasado.', campo: desde };
        return null;
      },
      leer: function () { return S.guardarBloque(Object.assign({}, o, { nombre: nombre.leer(), desde: desde.leer(), dias: Number(dias.leer()), notas: notas.leer() })); },
      alGuardar: function (movidos) { if (movidos) UI.avisar(U.contar(movidos, 'plan se ha movido', 'planes se han movido') + ' con los días.'); }
    });
  }

  return { montar: montar, pintar: pintar, desmontar: function () { sitio = null; } };
})();
