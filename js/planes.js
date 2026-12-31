/* ============================================================
   planes.js — un plan: su formulario, «¿qué tal fue?» y la fila
   con la que se ve en Días y en Histórico.
   ============================================================ */
window.PL = window.PL || {};
PL.planes = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, el = U.el, icono = PL.iconos.icono;

  /** Los moods, listos para UI.opciones. */
  function opcionesMood() { return S.lista('moods').map(function (m) { return { id: m.id, nombre: m.emoji + ' ' + m.nombre }; }); }
  function campoMoods(ids, etiqueta) {
    return UI.opciones(etiqueta || 'Mood', S.moodsDe(ids || []).map(function (m) { return m.id; }), opcionesMood(), { varios: true });
  }
  /** El cuadro de color con el emoji del primer mood. m: el mood, si no es de los guardados. */
  function sello(moods, m) {
    m = m || S.moodsDe(moods)[0];
    return el('span', { class: 'sello ' + (m ? 'tono-' + m.tono : 'sello--sin'), 'aria-hidden': 'true', text: m ? m.emoji : '✨' });
  }
  function nombresMood(moods) { return S.moodsDe(moods).map(function (m) { return m.nombre; }).join(', '); }

  /**
   * Crear o cambiar un plan. base: valores de partida si es nuevo.
   * Con hecho a true pregunta qué tal fue en vez de la hora.
   * op: { alGuardar(plan) }
   */
  function editar(plan, base, op) {
    op = op || {};
    const p = Object.assign({ texto: '', moods: [], fecha: U.hoy(), hora: '', notas: '', nota: null, hecho: false }, base, plan);
    const texto = UI.campoTexto('Plan', p.texto, { max: 140, ejemplo: 'Cena en el italiano' });
    const fecha = UI.campoTexto('Día', p.fecha, { tipo: 'date' });
    const hora = UI.campoTexto('Hora (si la sabes)', p.hora, { tipo: 'time' });
    const moods = campoMoods(p.moods);
    const nota = campoNota(p.nota);
    const notas = UI.campoLargo(p.hecho ? 'Qué recordar' : 'Notas', p.notas, p.hecho ? 'Lo mejor fue…' : 'Reservar, qué llevar, dirección…');
    const extra = plan ? [UI.boton('Borrar', { icono: 'papelera', onclick: function () { v.cerrar(true).then(function () { borrar(plan); }); } }),
      p.hecho && UI.boton('Repetir', { icono: 'deshacer', onclick: function () { v.cerrar(true).then(function () { repetir(plan); }); } }),
      !p.hecho && UI.boton('Mandar', { icono: 'compartir', onclick: function () { v.enviar(PL.enlaces.mandarPlan); } })] : null;
    const v = UI.formulario({
      titulo: plan ? (p.hecho ? 'Plan hecho' : 'Cambiar plan') : (p.hecho ? 'Apuntar algo que hicimos' : 'Nuevo plan'),
      campos: p.hecho ? [texto, fecha, nota, notas, moods] : [texto, el('div', { class: 'dos' }, fecha, hora), moods, notas],
      extra: extra,
      revisar: function () {
        if (!texto.leer().trim()) return { texto: 'Escribe cuál es el plan.', campo: texto };
        if (!U.fecha(fecha.leer())) return { texto: 'Elige el día.', campo: fecha };
        if (p.hecho && fecha.leer() > U.hoy()) return { texto: 'Si ya está hecho, el día no puede ser futuro.', campo: fecha };
        return null;
      },
      leer: function () {
        return S.guardar('planes', Object.assign({}, p, { texto: texto.leer(), fecha: fecha.leer(), moods: moods.leer(), notas: notas.leer() },
          p.hecho ? { nota: nota.leer() } : { hora: hora.leer() }));
      },
      alGuardar: op.alGuardar || function (x) { if (!plan) { if (x.hecho) UI.avisar('Guardado en el histórico.'); else apuntado(x); } }
    });
    return v;
  }
  /** Aviso de plan nuevo, con el botón para mandárselo a la otra persona. */
  function apuntado(p) {
    UI.avisar('«' + p.texto + '», apuntado para ' + U.elDia(p.fecha) + '.', { accion: { texto: 'Mandárselo', hacer: function () { PL.enlaces.mandarPlan(p); } } });
  }
  function campoNota(valor) {
    const n = el('div', { class: 'campo' }, el('span', { class: 'campo__nombre', text: '¿Qué tal fue?' }), UI.corazones(valor, function (x) { valor = x; }));
    n.leer = function () { return valor; };
    return n;
  }

  function borrar(p) {
    S.tirar('planes', p.id);
    UI.avisar('«' + p.texto + '» borrado.', { accion: { texto: 'Deshacer', hacer: function () { S.sacar('planes', p.id); } } });
  }
  /** Lo hecho vuelve a la lista para la próxima (crea la idea si no existía). */
  function repetir(p) {
    const i = p.idea && S.ver('ideas', p.idea);
    if (i && !i.borrado) S.cambiar('ideas', i.id, { proxima: true });
    else S.guardar('ideas', { texto: p.texto, moods: p.moods, notas: p.notas, proxima: true });
    UI.avisar('«' + p.texto + '» está en ideas, para la próxima.');
  }

  /** Marcar como hecho y, si se quiere, ponerle corazones. */
  function queTal(p) {
    const nota = campoNota(p.nota), notas = UI.campoLargo('Qué recordar', p.notas, 'Lo mejor fue…');
    UI.formulario({ titulo: p.texto, clase: 'ventana--corta', campos: [nota, notas], boton: 'Al histórico',
      leer: function () { return S.hacer(p.id, { nota: nota.leer(), notas: notas.leer() }); },
      alGuardar: function () { UI.avisar('Un plan más en vuestro histórico.', { accion: { texto: 'Verlo', hacer: function () { location.hash = '#historico'; } } }); } });
  }
  /** El día pasó y no se hizo: otro día o de vuelta a ideas. */
  function noSalio(p) {
    const v = UI.abrir({ titulo: 'No pasa nada', clase: 'ventana--corta', cuerpo: el('p', { class: 'texto', text: '¿Qué hacemos con «' + p.texto + '»?' }),
      pie: [UI.boton('Guardar para la próxima', { onclick: function () { v.cerrar().then(function () { S.devolver(p.id); UI.avisar('Está en ideas, para la próxima.'); }); } }),
        UI.boton('Otro día', { clase: 'btn--fuerte', onclick: function () { v.cerrar().then(function () { editar(Object.assign({}, p, { fecha: U.hoy() })); }); } })] });
  }

  /** Una fila. op: { duda: preguntar si se hizo, fecha: enseñar el día } */
  function fila(p, op) {
    op = op || {};
    const sub = [op.fecha && U.dia(p.fecha), !p.hecho && p.hora, op.moods && nombresMood(p.moods)].filter(Boolean).join(' · ');
    const abrir = el('button', { type: 'button', class: 'fila-plan__abrir', onclick: function () { editar(p); } }, sello(p.moods),
      el('span', { class: 'fila-plan__texto' }, el('strong', { text: p.texto }), sub && el('span', { class: 'fila-plan__sub', text: sub }),
        p.notas && el('span', { class: 'fila-plan__sub fila-plan__notas', text: p.notas }), p.hecho && p.nota && UI.notaFija(p.nota)));
    let mandos = null;
    if (op.duda) mandos = el('div', { class: 'fila fila-plan__duda' }, UI.boton('Sí', { clase: 'btn--fuerte btn--chico', onclick: function () { queTal(p); } }), UI.boton('No', { clase: 'btn--chico', onclick: function () { noSalio(p); } }));
    else if (!p.hecho && p.fecha <= U.hoy()) mandos = UI.boton('Hecho', { icono: 'bien', clase: 'btn--chico', onclick: function () { queTal(p); } });
    else if (p.hecho && !op.historico) mandos = el('span', { class: 'fila-plan__hecho', title: 'Hecho' }, icono('bien'));
    return el('li', { class: 'fila-plan' }, abrir, mandos);
  }

  return { editar: editar, apuntado: apuntado, queTal: queTal, fila: fila, sello: sello, nombresMood: nombresMood, campoMoods: campoMoods, borrar: borrar };
})();
