/* ============================================================
   app.js — arranque, navegación, instalación y avisos generales.
   ============================================================ */
window.PL = window.PL || {};
PL.app = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el;

  const VISTAS = [
    { id: 'jugar', nombre: 'Jugar', icono: 'jugar' },
    { id: 'dias', nombre: 'Días', icono: 'dias' },
    { id: 'historico', nombre: 'Histórico', icono: 'historico' },
    { id: 'ideas', nombre: 'Ideas', icono: 'ideas' },
    { id: 'notas', nombre: 'Notas', icono: 'notas' },
    { id: 'ajustes', nombre: 'Ajustes', sinMenu: true }      // con el botón de arriba a la derecha
  ];
  let actual = null, aviso = null, nav = null, main = null, yaVisto = '', anterior = 'jugar';

  /* ── Navegación: cada pantalla es un #nombre ───────────── */
  function pedida() { const h = location.hash.slice(1); return VISTAS.find(function (v) { return v.id === h; }) || VISTAS[0]; }
  /**
   * Un enlace de los de enlaces.js (#partida=…, #plan=… o #clave=…). Se quita de la
   * dirección antes de abrirlo: así recargar no lo repite.
   */
  function enlace() {
    const t = location.hash;
    if (!PL.enlaces.hay(t)) return false;
    function limpiar() { history.replaceState(history.state, '', '#jugar'); }
    function entrar() { limpiar(); navegar(); PL.enlaces.abrir(t); }
    // Abierto encima de otra ventana, el historial vuelve a pasar por él al cerrarla (dos veces, si se pregunta).
    if (t === yaVisto) { limpiar(); setTimeout(function () { if (!UI.ventanas) yaVisto = ''; }, 800); return false; }
    if (UI.ventanas) UI.avisar('Te ha llegado un enlace de Planes.', { fijo: true, accion: { texto: 'Abrirlo', hacer: function () { if (UI.ventanas) yaVisto = t; entrar(); } } });
    else entrar();
    return true;
  }
  function navegar() {
    if (enlace()) return;
    const v = pedida();
    if (actual === v) return;
    if (actual && v.id === 'ajustes') anterior = actual.id;
    actual = v;
    volverAMontar();
    window.scrollTo(0, 0);
  }
  function volverAMontar() {
    VISTAS.forEach(function (v) { PL[v.id].desmontar(); });
    document.title = actual.id === 'jugar' ? 'Planes' : actual.nombre + ' · Planes';
    [].forEach.call(nav.querySelectorAll('a'), function (a) { if (a.dataset.vista === actual.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    // En Ajustes, el mismo botón vuelve a la pantalla de antes.
    const b = document.getElementById('ir-ajustes'), dentro = actual.id === 'ajustes', titulo = dentro ? 'Cerrar ajustes' : 'Ajustes';
    b.href = '#' + (dentro ? anterior : 'ajustes');
    b.title = titulo;
    b.setAttribute('aria-label', titulo);
    b.replaceChildren(PL.iconos.icono(dentro ? 'cerrar' : 'ajustes'));
    main.replaceChildren();
    PL[actual.id].montar(main);
  }
  function repintar() { if (actual) PL[actual.id].pintar(); UI.repintarVentanas(); }

  /* ── Tema ──────────────────────────────────────────────── */
  function tema() {
    const t = UI.pref('tema') || 'auto', oscuro = t === 'oscuro' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
    document.querySelector('meta[name="theme-color"]').content = oscuro ? '#1d0e16' : '#fff1f3';
  }

  /* ── Instalar ──────────────────────────────────────────────
     Chrome para Android dice «ya está instalada» en su menú si hay
     otra app del mismo dominio. Este aviso sí mira la carpeta, así
     que se guarda y se ofrece con un botón propio. */
  function escucharInstalar() {
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); aviso = e; repintar(); });
    window.addEventListener('appinstalled', function () { aviso = null; S.datos.proteger(); repintar(); UI.avisar('Planes ya está instalado.'); });
  }
  function instalar() { if (!aviso) return; const e = aviso; aviso = null; e.prompt(); repintar(); }
  /** El manifest y el service worker, solo por http(s): abierta con doble clic dan error y no hacen falta. */
  function web() {
    if (!/^https?:$/.test(location.protocol)) return;
    document.head.appendChild(el('link', { rel: 'manifest', href: 'manifest.json' }));
    if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
    if (navigator.serviceWorker.controller) {
      let recargando = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (recargando) return;
        // Con algo a medio escribir no se recarga: se avisa.
        if (UI.ventanas) { UI.avisar('Hay una versión nueva de Planes. Se aplicará cuando recargues.', { fijo: true, accion: { texto: 'Recargar', hacer: function () { location.reload(); } } }); return; }
        recargando = true;
        location.reload();
      });
    }
    navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Sin service worker:', e); });
  }

  /* ── Fallos al guardar ─────────────────────────────────── */
  function falloAlGuardar(tipo) {
    const t = {
      lleno: 'No queda espacio: lo último no se ha guardado. Guarda una copia y libera sitio.',
      escritura: 'No se ha podido guardar lo último. Se volverá a intentar con el próximo cambio.',
      'otra-ventana': 'Otra ventana de Planes ha guardado antes. Recarga para seguir; lo tuyo está en las copias internas.',
      version: 'Planes se ha actualizado en otra ventana. Recarga para seguir.', cerrada: 'El navegador ha cerrado el almacén. Recarga para seguir.'
    }[tipo] || 'Esta ventana ya no puede guardar. Recárgala.';
    const seguir = tipo === 'lleno' || tipo === 'escritura';
    UI.avisar(t, { tipo: 'mal', fijo: true, accion: seguir ? null : { texto: 'Recargar', hacer: function () { location.reload(); } } });
  }

  /* ── Arranque ──────────────────────────────────────────── */
  function arrancar(r) {
    // Al recargar con una ventana abierta queda su marca en el historial: se quita.
    if (history.state) history.replaceState(null, '');
    nav = document.getElementById('nav');
    main = document.getElementById('main');
    main.replaceChildren();
    VISTAS.forEach(function (v) { if (!v.sinMenu) nav.appendChild(el('a', { href: '#' + v.id, data: { vista: v.id } }, PL.iconos.icono(v.icono), el('span', { text: v.nombre }))); });
    S.alFallar = falloAlGuardar;
    S.cargar();
    S.suscribir(repintar);
    window.addEventListener('hashchange', navegar);
    navegar();
    escucharInstalar();
    web();
    S.datos.proteger();

    // Y sin prisa, cuando ya se ve la app:
    if (r.estado !== 'local') S.datos.copiaSemanal().catch(function (e) { console.error(e); });
    if (S.nuevas) UI.avisar('Hay ' + U.contar(S.nuevas, 'idea nueva', 'ideas nuevas') + ' en el juego, de Madrid y de toda España.', { ms: 9000, accion: { texto: 'Verlas', hacer: function () { location.hash = '#ideas'; } } });
    PL.sorpresas.iniciar().then(function () { repintar(); PL.sorpresas.mirar(); }).catch(function (e) { console.warn('Sin sorpresas:', e); });
    // Medianoche o volver al día siguiente: «hoy» ya es otro día.
    let dia = U.hoy();
    document.addEventListener('visibilitychange', function () { if (document.hidden) return; if (U.hoy() !== dia) { dia = U.hoy(); repintar(); } PL.sorpresas.mirar(); });
    if (document.documentElement.dataset.build !== U.VERSION) {
      UI.avisar('El navegador ha mezclado dos versiones de Planes. Recarga la página.', { tipo: 'mal', fijo: true, accion: { texto: 'Recargar', hacer: function () { location.reload(); } } });
    }
  }

  /** Pantalla única cuando no se puede seguir. Nunca se empieza de cero sin preguntar. */
  function parada(titulo, parrafos, botones, extra) {
    const m = document.getElementById('main');
    m.replaceChildren(el('div', { class: 'parada' }, el('h1', { text: titulo }), parrafos.map(function (p) { return el('p', { class: 'texto', text: p }); }), extra, el('div', { class: 'fila' }, botones)));
  }
  const recargar = function () { location.reload(); };
  const otraVez = function () { return UI.boton('Volver a intentarlo', { clase: 'btn--fuerte', onclick: recargar }); };
  function sinDatos(estado) {
    if (estado === 'perdido') {
      parada('No encuentro tus datos en este navegador', ['Los tenías aquí, pero el almacén está vacío. Vuelve a intentarlo; si sigue igual, empieza de nuevo e importa tu última copia desde Ajustes.'],
        [otraVez(), UI.boton('Empezar de nuevo', { onclick: function () { S.datos.empezarDeCero().then(recargar); } })]);
    } else {
      parada('No se han podido abrir tus datos', ['No se ha borrado ni cambiado nada. Cierra las demás ventanas de Planes y vuelve a intentarlo. No borres los datos del navegador.'], [otraVez()]);
    }
  }
  function danados() {
    S.datos.copias(PL.copias.resumir).catch(function () { return []; }).then(function (l) {
      const sirven = l.filter(function (c) { return c.resumen; });
      const aviso = el('p', { class: 'texto', role: 'alert' });
      function hacer(p) { p.then(recargar, function (e) { console.error(e); aviso.textContent = 'No se ha podido. No se ha cambiado nada.'; }); }
      parada('Tus datos están dañados', ['No se ha borrado ni cambiado nada, y la app no va a guardar hasta que elijas. Lo dañado se guarda aparte.',
        sirven.length ? 'Puedes volver a una de estas copias internas:' : 'No hay ninguna copia interna que sirva. Empieza de nuevo e importa tu última copia desde Ajustes.'],
      [otraVez(), UI.boton('Empezar de nuevo', { onclick: function () { hacer(S.datos.empezarDeCero()); } })],
      [el('ul', { class: 'lista' }, sirven.map(function (c) {
        return el('li', { class: 'lista__fila' }, el('div', {}, el('strong', { text: c.motivo }), el('p', { class: 'texto', text: c.fecha.toLocaleString('es-ES') + ' · ' + c.resumen })), UI.boton('Volver a esta', { onclick: function () { hacer(S.datos.restaurar(c.id)); } }));
      })), aviso]);
    });
  }
  function noArranca(e) {
    console.error('Fallo al arrancar:', e);
    parada('Planes no ha podido arrancar', ['Tus datos siguen guardados: no borres los datos del navegador. Recarga la página y, si se repite, copia este error:', String((e && e.stack) || e)], [otraVez()]);
  }

  function empezar() {
    try {
      tema();
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tema);
      S.datos.iniciar().then(function (r) {
        if (r.estado === 'error' || r.estado === 'perdido') sinDatos(r.estado);
        else if (r.estado === 'danado') danados();
        else arrancar(r);
      }).catch(noArranca);
    } catch (e) { noArranca(e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar);
  else empezar();

  return { volverAMontar: volverAMontar, repintar: repintar, tema: tema, instalar: instalar, sePuedeInstalar: function () { return !!aviso; } };
})();
