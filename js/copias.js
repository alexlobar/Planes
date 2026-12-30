/* ============================================================
   copias.js — sacar y meter copias de seguridad.
   El fichero es un JSON: { app: 'planes', formato: 1, version, fecha, datos }
   ============================================================ */
window.PL = window.PL || {};
PL.copias = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el;
  const FORMATO = 1;
  const ULTIMA = 'planes.ultimaCopia';      // milisegundos de la última copia fuera del navegador

  function ultima() { try { return Number(localStorage.getItem(ULTIMA)) || 0; } catch (e) { return 0; } }
  function apuntar() {
    try { localStorage.setItem(ULTIMA, String(Date.now())); } catch (e) { /* solo es la fecha del aviso */ }
    PL.app.repintar();
  }

  /* ── Sacar ─────────────────────────────────────────────── */
  /**
   * En el móvil se comparte (a Drive, por ejemplo) y en el PC se descarga.
   * Tiene que llamarse en el mismo toque, sin esperar a nada antes, o el
   * navegador no deja compartir. En el móvil siempre .txt y sin título ni
   * texto: Android rechaza .json, y con texto Drive tira el fichero.
   */
  function guardar() {
    const datos = JSON.stringify({ app: 'planes', formato: FORMATO, version: U.VERSION, fecha: new Date().toISOString(), datos: S.estado }, null, 1), nombre = 'planes-' + U.hoy();
    function bajar() {
      const u = URL.createObjectURL(new Blob([datos], { type: 'application/json' })), a = el('a', { href: u, download: nombre + '.json' });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      apuntar();
      UI.avisar('Copia descargada: ' + nombre + '.json.');
    }
    let fichero = null;
    if (U.esTactil() && navigator.share && navigator.canShare) {
      try {
        fichero = new File([datos], nombre + '.txt', { type: 'text/plain' });
        if (!navigator.canShare({ files: [fichero] })) fichero = null;
      } catch (e) { fichero = null; }
    }
    if (!fichero) { bajar(); return; }
    navigator.share({ files: [fichero] }).then(function () { apuntar(); UI.avisar('Copia compartida.'); },
      function (e) { if (!e || e.name !== 'AbortError') bajar(); });     // AbortError: la has cancelado tú
  }

  /* ── Meter ─────────────────────────────────────────────── */
  /** Comprueba el texto ANTES de tocar nada. Devuelve la copia o explica qué le pasa. */
  function comprobar(t) {
    let o = null;
    try { o = JSON.parse(t); } catch (e) { throw new Error('Este fichero no es una copia de Planes, o está cortado. No se ha cambiado nada.'); }
    if (!o || o.app !== 'planes' || !o.datos) throw new Error('Este fichero no es una copia de Planes.');
    if (o.formato > FORMATO || o.datos.version > S.ESQUEMA) throw new Error('Esta copia es de una versión más nueva de Planes. Actualiza la app y vuelve a intentarlo.');
    if (!S.leerTexto(JSON.stringify(o.datos))) throw new Error('La copia está dañada. No se ha cambiado nada.');
    return o;
  }
  function importar() {
    const i = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', class: 'oculto' });
    i.addEventListener('change', function () { const x = i.files[0]; i.remove(); if (x) empezar(x); });
    document.body.appendChild(i);
    i.click();
  }
  function empezar(fichero) {
    fichero.text().then(comprobar).then(function (o) {
      function boton(texto, juntar, fuerte) { return UI.boton(texto, { clase: fuerte ? 'btn--fuerte' : '', onclick: function () { v.cerrar(true).then(function () { meter(o.datos, juntar); }); } }); }
      const v = UI.abrir({ titulo: 'Importar una copia', clase: 'ventana--corta', cuerpo: [
        el('p', { class: 'texto', text: 'Copia del ' + U.fechaCorta(Date.parse(o.fecha)) + ': ' + S.resumen(o.datos) + '. Ahora tienes ' + S.resumen() + '.' }),
        el('p', { class: 'texto', text: 'Juntar añade lo que falte y, si algo está en los dos sitios, se queda con lo editado más tarde. Reemplazar deja solo lo de la copia. Antes se guarda una copia interna de lo que hay ahora.' })],
      pie: [boton('Reemplazar', false), boton('Juntar', true, true)] });
    }).catch(function (e) { UI.avisar(e.message || 'No se ha podido leer el fichero.', { tipo: 'mal', ms: 9000 }); });
  }
  function meter(datos, juntar) {
    return copiaAntes('Antes de importar una copia').then(function (sigue) {
      if (sigue && (juntar ? S.juntar(datos) : S.reemplazar(datos))) UI.avisar('Copia importada: ' + S.resumen() + '.', { ms: 7000 });
    });
  }

  /* ── Copias internas ───────────────────────────────────── */
  /** Espera a que la copia interna esté hecha. Si no se puede, pregunta. → ¿seguimos? */
  function copiaAntes(motivo) {
    return S.datos.vaciar().then(function () { return S.datos.copiar(motivo); }).catch(function (e) { console.error(e); return false; }).then(function (hecha) {
      return hecha || UI.confirmar({ titulo: 'No se ha podido guardar una copia de lo que hay ahora', texto: 'Si sigues, no se podrá deshacer.', si: 'Seguir igualmente', peligro: true });
    });
  }
  function resumir(textos) { const o = S.leerTexto(textos[S.KEY]); return o ? S.resumen(o) : ''; }
  function internas() {
    S.datos.copias(resumir).then(function (l) {
      l = l.filter(function (c) { return c.resumen; });
      UI.abrir({ titulo: 'Copias internas', cuerpo: [
        el('p', { class: 'texto', text: 'La app guarda una cada semana y otra antes de importar. Sirven para deshacer un error, pero están en este mismo navegador: no sustituyen a la copia que guardas fuera.' }),
        l.length ? el('ul', { class: 'lista' }, l.map(function (c) {
          return el('li', { class: 'lista__fila' }, el('div', {}, el('strong', { text: c.motivo }), el('p', { class: 'texto', text: c.fecha.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + c.resumen })),
            UI.boton('Volver a esta', { onclick: function () {
              UI.confirmar({ titulo: '¿Volver a esta copia?', texto: 'Tus datos pasarán a ser los de «' + c.motivo + '». Lo de ahora queda guardado como otra copia interna.', si: 'Volver a esta' }).then(function (si) {
                if (si) S.datos.restaurar(c.id).then(function () { location.reload(); }, function (e) { console.error(e); UI.avisar('No se ha podido. No se ha cambiado nada.', { tipo: 'mal' }); });
              });
            } }));
        })) : el('p', { class: 'nota', text: 'Todavía no hay ninguna. La primera se hace sola al abrir la app cuando ya tengas algo guardado.' })] });
    });
  }

  /* ── Recordatorio ──────────────────────────────────────── */
  /** El recado de la pantalla de inicio cuando toca hacer copia; null si no toca. */
  function aviso() {
    // Lo de partida sin tocar (editado: 1) no cuenta: sin nada propio no hay nada que salvar.
    const cada = S.ajustes.avisoCopia, l = S.lista('planes').concat(S.lista('ideas'), S.lista('bloques'), S.lista('notas')).map(function (x) { return x.creado > 1 ? x.creado : x.editado; }).filter(function (t) { return t > 1; });
    if (!cada || !l.length) return null;
    const desde = ultima() || Math.min.apply(null, l);
    if (Date.now() - desde <= cada * 86400000) return null;
    return el('div', { class: 'recado' }, el('p', { text: ultima() ? 'La última copia fuera del navegador es de ' + U.hace(U.clave(new Date(ultima()))) + '.' : 'Todavía no has guardado ninguna copia fuera del navegador.' }),
      UI.boton('Guardar copia', { icono: U.esTactil() ? 'compartir' : 'descargar', onclick: guardar }));
  }

  return { guardar: guardar, comprobar: comprobar, importar: importar, meter: meter, internas: internas, resumir: resumir, ultima: ultima, aviso: aviso };
})();
