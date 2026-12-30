/* ============================================================
   ideas.js — el bote de ideas del que tira el juego, lo que se
   guarda «para la próxima» y los moods.
   ============================================================ */
window.PL = window.PL || {};
PL.ideas = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el;
  let sitio = null, busca = '', mood = '';

  function montar(main) {
    sitio = el('div', {});
    const c = el('input', { type: 'text', class: 'entrada', maxlength: 140, placeholder: 'Se me ocurre…', 'aria-label': 'Nueva idea', autocomplete: 'off', enterkeyhint: 'done' });
    U.poner(main, [
      UI.cabecera('Ideas', null, [UI.boton('Moods', { icono: 'editar', onclick: verMoods })]),
      el('form', { class: 'rapido', onsubmit: function (e) { e.preventDefault(); const t = c.value; c.value = ''; c.blur(); editar(null, { texto: t, moods: mood ? [mood] : [] }); } }, c, el('button', { type: 'submit', class: 'btn btn--fuerte' }, PL.iconos.icono('mas'), el('span', { text: 'Añadir' }))),
      UI.buscador(busca, 'Buscar una idea', function (t) { busca = t; pintar(); }), sitio
    ]);
    pintar();
  }
  function pintar() {
    if (!sitio) return;
    const todas = S.lista('ideas'), q = U.sinAcentos(busca);
    if (mood && !S.moodsDe([mood]).length) mood = '';
    const vistas = todas.filter(function (i) { return (!mood || i.moods.indexOf(mood) >= 0) && (!q || U.sinAcentos(i.texto + ' ' + i.notas).indexOf(q) >= 0); })
      .sort(function (a, b) { return a.texto.localeCompare(b.texto, 'es'); });
    const proximas = vistas.filter(function (i) { return i.proxima; }), resto = vistas.filter(function (i) { return !i.proxima; });
    sitio.replaceChildren();
    U.poner(sitio, [
      UI.pestanas('Filtrar por mood', [{ id: '', nombre: 'Todas', n: todas.length }].concat(S.lista('moods').map(function (m) {
        return { id: m.id, nombre: m.emoji + ' ' + m.nombre, n: todas.filter(function (i) { return i.moods.indexOf(m.id) >= 0; }).length };
      })), mood, function (x) { mood = x; pintar(); }),
      proximas.length > 0 && el('section', { class: 'mes' }, el('h2', { text: 'Para la próxima' }), el('ul', { class: 'planes tarjeta' }, proximas.map(function (i) { return fila(i); }))),
      resto.length > 0 && el('section', { class: 'mes' }, proximas.length > 0 && el('h2', { text: 'Todas las demás' }), el('ul', { class: 'planes tarjeta' }, resto.map(function (i) { return fila(i); }))),
      !vistas.length && UI.vacio(q ? 'Nada con «' + busca.trim() + '»' : 'No hay ideas aquí', 'Escribe una arriba y saldrá en la próxima partida.')
    ]);
  }

  function ultimaVez(i) {
    return S.lista('planes').reduce(function (f, p) { return p.hecho && p.idea === i.id && p.fecha > f ? p.fecha : f; }, '');
  }
  /** Una idea con su corazón de «para la próxima». op.corta: sin datos debajo ni edición (final del juego).
      op.mood y op.alMarcar(si): cuando la idea viene en una partida ajena y no está guardada aquí. */
  function fila(i, op) {
    op = op || {};
    const vez = ultimaVez(i);
    const sub = [i.donde !== 'igual' && U.de(U.DONDE, i.donde).nombre, U.de(U.COSTES, String(i.coste)).nombre, vez && 'hecho ' + U.hace(vez)].filter(Boolean).join(' · ');
    const dentro = [PL.planes.sello(i.moods, op.mood), el('span', { class: 'fila-plan__texto' }, el('strong', { text: i.texto }), !op.corta && el('span', { class: 'fila-plan__sub', text: sub }),
      !op.corta && i.notas && el('span', { class: 'fila-plan__sub fila-plan__notas', text: i.notas }))];
    const b = UI.botonIcono('corazon', '', function () {
      const si = b.getAttribute('aria-pressed') !== 'true';
      if (op.alMarcar) op.alMarcar(si); else S.cambiar('ideas', i.id, { proxima: si });
      marcar(si);
    }, 'para-proxima');
    function marcar(si) { const t = si ? 'Quitar de «para la próxima»' : 'Guardar para la próxima'; b.setAttribute('aria-pressed', String(si)); b.title = t; b.setAttribute('aria-label', t); }
    marcar(i.proxima && !op.alMarcar);
    return el('li', { class: 'fila-plan' }, op.corta ? el('div', { class: 'fila-plan__abrir' }, dentro) : el('button', { type: 'button', class: 'fila-plan__abrir', onclick: function () { editar(i); } }, dentro), b);
  }

  function editar(idea, base) {
    const i = Object.assign({ texto: '', moods: [], donde: 'igual', coste: 1, notas: '', proxima: false }, base, idea);
    const texto = UI.campoTexto('Idea', i.texto, { max: 140, ejemplo: 'Ver las luces de Navidad' });
    const moods = PL.planes.campoMoods(i.moods, '¿Con qué mood pega?');
    const donde = UI.opciones('Dónde', i.donde, U.DONDE), coste = UI.opciones('Cuánto cuesta', String(i.coste), U.COSTES);
    const notas = UI.campoLargo('Notas', i.notas, 'Dirección, con quién hablar, qué hace falta…');
    const proxima = UI.opciones('', i.proxima ? ['si'] : [], [{ id: 'si', nombre: 'Para la próxima', icono: 'corazon' }], { varios: true });
    function dejarla() { return Object.assign({}, i, { texto: texto.leer(), moods: moods.leer(), donde: donde.leer(), coste: Number(coste.leer()), notas: notas.leer(), proxima: proxima.leer().length > 0 }); }
    const v = UI.formulario({
      titulo: idea ? 'Cambiar idea' : 'Nueva idea', campos: [texto, moods, donde, coste, proxima, notas],
      extra: idea && [UI.boton('Borrar', { icono: 'papelera', onclick: function () {
        v.cerrar(true).then(function () {
          S.tirar('ideas', idea.id);
          UI.avisar('«' + idea.texto + '» borrada.', { accion: { texto: 'Deshacer', hacer: function () { S.sacar('ideas', idea.id); } } });
        });
      } }), UI.boton('Ponerle día', { icono: 'calendario', onclick: function () {
        const x = dejarla();
        v.cerrar(true).then(function () { PL.planes.editar(null, { texto: x.texto, moods: x.moods, notas: x.notas, idea: idea.id }); });
      } })],
      revisar: function () {
        if (!texto.leer().trim()) return { texto: 'Escribe la idea.', campo: texto };
        if (!moods.leer().length) return { texto: 'Elige al menos un mood, o no saldrá en el juego.' };
        return null;
      },
      leer: function () { return S.guardar('ideas', dejarla()); },
      alGuardar: function (x) { if (!idea) UI.avisar('«' + x.texto + '» ya entra en el juego.'); }
    });
  }

  /* ── Moods ─────────────────────────────────────────────── */
  function verMoods() {
    function cuerpo() {
      return el('ul', { class: 'planes' }, S.lista('moods').map(function (m) {
        const n = S.lista('ideas').filter(function (i) { return i.moods.indexOf(m.id) >= 0; }).length;
        return el('li', { class: 'fila-plan' }, el('button', { type: 'button', class: 'fila-plan__abrir', onclick: function () { editarMood(m); } }, PL.planes.sello([m.id]),
          el('span', { class: 'fila-plan__texto' }, el('strong', { text: m.nombre }), el('span', { class: 'fila-plan__sub', text: U.contar(n, 'idea', 'ideas') }))));
      }));
    }
    UI.abrir({ titulo: 'Moods', cuerpo: cuerpo(), repintar: function (v) { v.cuerpo.replaceChildren(cuerpo()); }, pie: UI.boton('Nuevo mood', { icono: 'mas', clase: 'btn--fuerte', onclick: function () { editarMood(null); } }) });
  }
  function editarMood(m) {
    const usados = S.lista('moods').map(function (x) { return x.tono; });
    let libre = 0;
    while (libre < U.TONOS - 1 && usados.indexOf(libre) >= 0) libre++;
    const o = m || { nombre: '', emoji: '', tono: libre };
    const nombre = UI.campoTexto('Nombre', o.nombre, { max: 24, ejemplo: 'Navideño' }), emoji = UI.campoTexto('Emoji', o.emoji, { max: 24, ejemplo: '🎄' });
    const tonos = [];
    for (let i = 0; i < U.TONOS; i++) tonos.push({ id: String(i), nombre: ['Rojo', 'Azul', 'Amarillo', 'Verde', 'Violeta', 'Naranja', 'Turquesa', 'Rosa'][i], hex: 'var(--tono-' + i + ')' });
    const tono = UI.opciones('Color', String(o.tono), tonos, { color: true });
    const v = UI.formulario({
      titulo: m ? 'Cambiar mood' : 'Nuevo mood', campos: [el('div', { class: 'dos' }, nombre, emoji), tono],
      extra: m && UI.boton('Borrar', { icono: 'papelera', onclick: function () {
        if (S.lista('moods').length < 2) { UI.avisar('Tiene que quedar al menos un mood.', { tipo: 'mal' }); return; }
        const solas = S.lista('ideas').filter(function (i) { return i.moods.indexOf(m.id) >= 0 && S.moodsDe(i.moods).length === 1; }).length;
        v.cerrar(true).then(function () {
          S.tirar('moods', m.id);
          UI.avisar('«' + m.nombre + '» borrado.' + (solas ? ' ' + U.contar(solas, 'idea se queda sin mood y no saldrá', 'ideas se quedan sin mood y no saldrán') + ' en el juego.' : ''),
            { ms: 9000, accion: { texto: 'Deshacer', hacer: function () { S.sacar('moods', m.id); } } });
        });
      } }),
      revisar: function () { return nombre.leer().trim() ? null : { texto: 'Ponle un nombre.', campo: nombre }; },
      leer: function () { return S.guardar('moods', Object.assign({}, o, { nombre: nombre.leer(), emoji: U.primerEmoji(emoji.leer()), tono: Number(tono.leer()) })); }
    });
  }

  return { montar: montar, pintar: pintar, desmontar: function () { sitio = null; }, fila: fila, editar: editar };
})();
