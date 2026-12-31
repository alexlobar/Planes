/* ============================================================
   notas.js — listas de cosas que hacer juntos y notas sueltas.
   Una nota tiene título, un texto libre y cosas que se tachan.
   Cada cosa puede acabar en Días, en el juego o en el histórico.
   ============================================================ */
window.PL = window.PL || {};
PL.notas = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el, icono = PL.iconos.icono;
  let sitio = null, quieto = false;

  function montar(main) {
    sitio = el('div', { class: 'dias' });
    U.poner(main, [UI.cabecera('Notas', null, [UI.boton('Nota', { icono: 'mas', clase: 'btn--fuerte', titulo: 'Nueva nota', onclick: function () { editar(null); } })]), sitio]);
    pintar();
  }
  function pintar() {
    if (!sitio || quieto) return;
    const l = S.lista('notas').sort(function (a, b) { return a.creado - b.creado; }), medias = {};
    // Lo que se está escribiendo no se pierde si la pantalla se rehace por otra cosa.
    entradas(function (e) { if (e.value || e === document.activeElement) medias[e.dataset.nota] = { texto: e.value, foco: e === document.activeElement }; });
    sitio.replaceChildren();
    U.poner(sitio, l.length ? l.map(tarjeta) : [UI.vacio('No hay ninguna nota', 'Haz una lista de cosas que queréis hacer juntos y ve tachándolas.', [UI.boton('Nueva nota', { clase: 'btn--fuerte', onclick: function () { editar(null); } })])]);
    entradas(function (e) { const m = medias[e.dataset.nota]; if (m) { e.value = m.texto; if (m.foco) e.focus({ preventScroll: true }); } });
  }
  function entradas(hacer) { [].forEach.call(sitio.querySelectorAll('.rapido--nota .entrada'), hacer); }
  /** Guarda las cosas de una nota sin rehacer la pantalla: se cerraría el teclado al apuntar varias seguidas. */
  function poner(id, cosas) { quieto = true; try { S.cambiar('notas', id, { cosas: cosas }); } finally { quieto = false; } }
  /** Las cosas de la nota, con una cambiada (campos) o quitada (null). */
  function con(id, cual, campos) {
    return S.ver('notas', id).cosas.map(function (c) { return c.id !== cual ? c : campos && Object.assign({}, c, campos); }).filter(Boolean);
  }

  function tarjeta(n) {
    const lista = el('div', {});
    const entrada = el('input', { type: 'text', class: 'entrada', data: { nota: n.id }, maxlength: 200, placeholder: 'Añadir…', 'aria-label': 'Añadir a «' + n.titulo + '»', autocomplete: 'off', enterkeyhint: 'done' });
    function dibujar() {
      const cosas = S.ver('notas', n.id).cosas, faltan = cosas.filter(function (c) { return !c.hecho; }), hechas = cosas.filter(function (c) { return c.hecho; });
      const abierta = lista.querySelector('details[open]');
      lista.replaceChildren();
      U.poner(lista, [faltan.length > 0 && el('ul', { class: 'cosas' }, faltan.map(fila)),
        hechas.length > 0 && el('details', { class: 'hechas', open: !!abierta }, el('summary', { text: U.contar(hechas.length, 'hecha', 'hechas') }), el('ul', { class: 'cosas' }, hechas.map(fila)))]);
    }
    function fila(c) {
      return el('li', { class: 'cosa' + (c.hecho ? ' es-hecha' : '') },
        el('button', { type: 'button', class: 'cosa__marca', role: 'checkbox', 'aria-checked': String(c.hecho), 'aria-label': c.texto, onclick: function () { tachar(c); } }, icono('bien')),
        el('button', { type: 'button', class: 'cosa__texto', title: 'Cambiar, ponerle día o meterla en el juego', text: c.texto, onclick: function () { abrirCosa(n.id, c); } }));
    }
    function tachar(c) {
      poner(n.id, con(n.id, c.id, { hecho: !c.hecho }));
      dibujar();
      if (!c.hecho) UI.avisar('«' + c.texto + '», hecha.', { accion: { texto: 'Al histórico', hacer: function () { PL.planes.editar(null, { texto: c.texto, hecho: true }); } } });
    }
    dibujar();
    return el('section', { class: 'tarjeta' },
      el('header', { class: 'tarjeta__cabeza' }, el('h2', { text: n.titulo }), UI.botonIcono('editar', 'Cambiar «' + n.titulo + '»', function () { editar(S.ver('notas', n.id)); })),
      n.texto && el('p', { class: 'nota', text: n.texto }), lista,
      el('form', { class: 'rapido rapido--nota', onsubmit: function (e) {
        e.preventDefault();
        const t = entrada.value.trim();
        if (!t) return;
        poner(n.id, S.ver('notas', n.id).cosas.concat({ texto: t }));
        entrada.value = '';
        dibujar();
      } }, entrada, el('button', { type: 'submit', class: 'btn', 'aria-label': 'Añadir', title: 'Añadir' }, icono('mas'))));
  }

  /** Una cosa de la lista: cambiarla o llevarla a otro apartado. */
  function abrirCosa(id, c) {
    const texto = UI.campoTexto('Qué', c.texto, { max: 200 });
    function llevar(hacer) { return function () { const t = texto.leer().trim() || c.texto; v.cerrar(true).then(function () { hacer({ texto: t.slice(0, 140) }); }); }; }
    const v = UI.formulario({
      titulo: 'Cosa de la lista', clase: 'ventana--corta',
      campos: [texto, el('div', { class: 'fila' }, UI.boton('Ponerle día', { icono: 'calendario', onclick: llevar(function (b) { PL.planes.editar(null, b); }) }),
        UI.boton('Meter en el juego', { icono: 'jugar', onclick: llevar(function (b) { PL.ideas.editar(null, b); }) }))],
      extra: UI.boton('Borrar', { icono: 'papelera', onclick: function () {
        v.cerrar(true).then(function () {
          const antes = S.ver('notas', id).cosas;
          S.cambiar('notas', id, { cosas: con(id, c.id, null) });
          UI.avisar('«' + c.texto + '» borrada.', { accion: { texto: 'Deshacer', hacer: function () { S.cambiar('notas', id, { cosas: antes }); } } });
        });
      } }),
      revisar: function () { return texto.leer().trim() ? null : { texto: 'Escribe qué es, o bórrala.', campo: texto }; },
      leer: function () { return S.cambiar('notas', id, { cosas: con(id, c.id, { texto: texto.leer() }) }); }
    });
  }

  /** La nota entera. La lista se escribe con una cosa por línea: así se pega o se reordena de golpe. */
  function editar(n) {
    const o = n || { titulo: '', texto: '', cosas: [] };
    const titulo = UI.campoTexto('Título', o.titulo, { max: 60, ejemplo: 'Cosas que hacer juntos' });
    const cosas = UI.campoLargo('Lista, una cosa por línea', o.cosas.map(function (c) { return c.texto; }).join('\n'), 'Aprender a bailar salsa\nVer amanecer en la playa', { filas: 6, max: 30000, ayuda: n && 'Lo que ya estaba tachado sigue tachado.' });
    const texto = UI.campoLargo('Texto', o.texto, 'Lo que quieras apuntar');
    const v = UI.formulario({
      titulo: n ? 'Cambiar nota' : 'Nueva nota', campos: [titulo, cosas, texto],
      extra: n && UI.boton('Borrar', { icono: 'papelera', onclick: function () {
        v.cerrar(true).then(function () {
          S.tirar('notas', n.id);
          UI.avisar('«' + n.titulo + '» borrada.', { accion: { texto: 'Deshacer', hacer: function () { S.sacar('notas', n.id); } } });
        });
      } }),
      revisar: function () {
        const lineas = cosas.leer().split('\n'), larga = lineas.find(function (t) { return t.trim().length > 200; });
        if (larga) return { texto: 'Hay una línea demasiado larga: «' + larga.trim().slice(0, 30) + '…». Pártela en varias o ponla en Texto.', campo: cosas };
        if (lineas.length > 500) return { texto: 'Son más de 500 cosas. Repártelas en dos notas.', campo: cosas };
        return titulo.leer().trim() || cosas.leer().trim() || texto.leer().trim() ? null : { texto: 'La nota está vacía.', campo: titulo };
      },
      leer: function () {
        const viejas = o.cosas.slice();
        return S.guardar('notas', Object.assign({}, o, { titulo: titulo.leer(), texto: texto.leer(), cosas: cosas.leer().split('\n').map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) {
          const i = viejas.findIndex(function (c) { return c.texto === t; });
          return i >= 0 ? viejas.splice(i, 1)[0] : { texto: t };
        }) }));
      }
    });
  }

  return { montar: montar, pintar: pintar, desmontar: function () { sitio = null; } };
})();
