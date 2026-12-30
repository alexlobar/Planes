/* ============================================================
   ajustes.js — nombres, sorpresas, la partida, copias, aspecto, espacio y versión.
   ============================================================ */
window.PL = window.PL || {};
PL.ajustes = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el;
  let sitio = null, quieto = false;

  function montar(main) {
    sitio = el('div', { class: 'ajustes' });
    U.poner(main, [UI.cabecera('Ajustes', null, []), sitio]);
    pintar();
  }
  function tarjeta(titulo, hijos) { return el('section', { class: 'tarjeta' }, el('h2', { text: titulo }), hijos); }

  function pintar() {
    if (!sitio || quieto) return;
    // Mientras se escribe el nombre tampoco: se cerraría el teclado.
    if (sitio.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const ult = PL.copias.ultima(), dibujo = U.esTactil() ? 'compartir' : 'descargar';
    const protegidos = el('dd', { text: '…' }), version = el('dd', { text: 'v' + U.VERSION + ' · ' + U.fechaCorta(U.BUILD_DATE) }), nota = el('p', { class: 'nota', hidden: true });
    const yo = UI.campoTexto('Tu nombre', S.ajustes.yo, { max: 30 }), nombre = UI.campoTexto('Su nombre', S.ajustes.nombre, { max: 30 });
    [yo, nombre].forEach(function (c) {
      c.control.addEventListener('change', function () {
        // Sin rehacer la pantalla: se perdería el toque con el que se sale del campo.
        quieto = true;
        S.ajuste({ yo: yo.leer(), nombre: nombre.leer() });
        quieto = false;
      });
    });
    const pegado = UI.campoTexto('Pegar un enlace', '', { max: 60000, ejemplo: 'El enlace o el mensaje entero', ayuda: 'Por si al tocarlo se te abre en el navegador y no en la app, como pasa en el iPhone.' });
    sitio.replaceChildren();
    U.poner(sitio, [
      PL.app.sePuedeInstalar() && tarjeta('Instalar', [el('p', { class: 'texto', text: 'Ponla en tu pantalla de inicio: se abre como una app y funciona sin conexión.' }),
        UI.boton('Instalar Planes', { icono: 'instalar', clase: 'btn--fuerte', onclick: PL.app.instalar })]),

      tarjeta('Cada uno en su móvil', [el('p', { class: 'texto', text: 'Los nombres firman lo que os mandáis. Se quedan en este dispositivo y en vuestros enlaces.' }), el('div', { class: 'dos' }, yo, nombre), pegado,
        el('div', { class: 'fila' }, UI.boton('Abrir enlace', { onclick: function () { if (pegado.leer().trim()) PL.enlaces.abrir(pegado.leer()).then(function (si) { if (si) pegado.control.value = ''; }); else pegado.control.focus(); } }))]),

      PL.sorpresas.tarjeta(),

      tarjeta('La partida', [
        UI.opciones('Tiempo por ronda', String(S.ajustes.tiempo), [{ id: '0', nombre: 'Sin prisa' }, { id: '10', nombre: '10 s' }, { id: '20', nombre: '20 s' }, { id: '30', nombre: '30 s' }],
          { alCambiar: function (v) { S.ajuste({ tiempo: Number(v) }); } }),
        UI.opciones('Sonido', S.ajustes.sonido ? 'si' : 'no', [{ id: 'si', nombre: 'Con sonido' }, { id: 'no', nombre: 'En silencio' }], { alCambiar: function (v) { S.ajuste({ sonido: v === 'si' }); } })]),

      tarjeta('Copias de seguridad', [
        el('p', { class: 'texto', text: 'Los planes solo están en este dispositivo. ' + (ult ? 'Última copia fuera del navegador: ' + U.hace(U.clave(new Date(ult))) + '.' : 'Aún no has guardado ninguna copia.') }),
        el('div', { class: 'fila' }, UI.boton('Guardar copia', { icono: dibujo, clase: 'btn--fuerte', onclick: PL.copias.guardar }), UI.boton('Importar copia', { icono: 'subir', onclick: PL.copias.importar }),
          UI.boton('Copias internas', { icono: 'reloj', onclick: PL.copias.internas })),
        UI.opciones('Recordármelo', String(S.ajustes.avisoCopia), [{ id: '7', nombre: 'Cada 7 días' }, { id: '14', nombre: 'Cada 14' }, { id: '30', nombre: 'Cada 30' }, { id: '0', nombre: 'Nunca' }],
          { alCambiar: function (v) { S.ajuste({ avisoCopia: Number(v) }); } })]),

      tarjeta('Aspecto', UI.opciones('Tema', UI.pref('tema') || 'auto', [{ id: 'auto', nombre: 'Como el dispositivo' }, { id: 'claro', nombre: 'Claro' }, { id: 'oscuro', nombre: 'Oscuro' }],
        { alCambiar: function (t) { UI.pref('tema', t); PL.app.tema(); } })),

      tarjeta('Espacio y versión', [
        el('dl', { class: 'datos' }, el('div', {}, el('dt', { text: 'Guardado' }), el('dd', { text: S.resumen() + ' · ' + U.tamano(S.datos.tamano()) })),
          el('div', {}, el('dt', { text: 'Protección' }), protegidos), el('div', {}, el('dt', { text: 'Versión' }), version)), nota,
        el('div', { class: 'fila' }, el('button', { type: 'button', class: 'btn', 'data-almacen': true }, 'Espacio de todas tus apps'))])
    ]);

    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(function (si) {
        protegidos.replaceChildren(si ? 'El navegador no los borrará' : 'Sin proteger: el navegador podría borrarlos si le falta espacio ', si ? '' : UI.boton('Proteger', { clase: 'btn--chico', onclick: function () {
          S.datos.proteger().then(function (ok) { UI.avisar(ok ? 'Tus datos ya están protegidos.' : 'El navegador dice que no de momento. Instala la app y úsala unos días: suele concederlo solo.', { ms: 7000 }); pintar(); });
        } }));
      }).catch(function () { protegidos.textContent = 'No se sabe'; });
    } else protegidos.textContent = 'No se sabe';
    mirarCache(version, nota);
  }

  /** ¿La copia sin conexión es de esta versión? */
  function mirarCache(version, nota) {
    if (location.protocol === 'file:' || !window.caches) return;
    caches.keys().then(function (ks) {
      const mias = ks.filter(function (k) { return k.indexOf(U.CACHE_PREFIX) === 0; });
      if (!mias.length) nota.textContent = 'Todavía no se ha guardado la app para usarla sin conexión.';
      else if (mias.indexOf(U.CACHE_PREFIX + U.VERSION) < 0) nota.textContent = 'Lo guardado para usar sin conexión es de otra versión (' + mias.join(', ').replace(new RegExp(U.CACHE_PREFIX, 'g'), 'v') + '). Cierra la app del todo y ábrela otra vez.';
      else version.textContent += ' · funciona sin conexión';
      nota.hidden = !nota.textContent;
    }).catch(function () { /* sin acceso a la caché: no se dice nada */ });
  }

  return { montar: montar, pintar: pintar, desmontar: function () { sitio = null; } };
})();
