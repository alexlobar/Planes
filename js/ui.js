/* ============================================================
   ui.js — piezas de interfaz que usan todas las pantallas:
   avisos, ventanas y campos de formulario. Viene de Armario.
   ============================================================ */
window.PL = window.PL || {};
PL.ui = (function () {
  'use strict';
  const U = PL.utils, el = U.el, icono = PL.iconos.icono;

  /* ── Botones ───────────────────────────────────────────── */
  /** op: { icono, clase, titulo, onclick, ...atributos } */
  function boton(texto, op) {
    op = op || {};
    const a = { type: 'button', class: 'btn ' + (op.clase || ''), onclick: op.onclick, title: op.titulo, 'aria-label': texto ? null : op.titulo };
    if (op.desactivado) a.disabled = true;
    return el('button', a, op.icono && icono(op.icono, op.lleno), texto && el('span', { text: texto }));
  }
  function botonIcono(nombre, titulo, onclick, clase, lleno) {
    return el('button', { type: 'button', class: 'btn-ico ' + (clase || ''), title: titulo, 'aria-label': titulo, onclick: onclick }, icono(nombre, lleno));
  }

  /* ── Avisos ────────────────────────────────────────────── */
  /** op: { tipo: 'mal', accion: { texto, hacer }, fijo, ms } */
  function avisar(texto, op) {
    op = op || {};
    const zona = document.getElementById('avisos');
    const n = el('div', { class: 'aviso' + (op.tipo === 'mal' ? ' aviso--mal' : ''), role: op.tipo === 'mal' ? 'alert' : 'status' },
      el('span', { class: 'aviso__texto', text: texto }));
    let reloj = null;
    function quitar() { clearTimeout(reloj); n.remove(); }
    if (op.accion) n.appendChild(el('button', { type: 'button', class: 'aviso__accion', text: op.accion.texto, onclick: function () { quitar(); op.accion.hacer(); } }));
    n.appendChild(botonIcono('cerrar', 'Cerrar aviso', quitar, 'aviso__cerrar'));
    // Uno a la vez, salvo los que se quedan fijos porque avisan de algo serio.
    [].slice.call(zona.children).forEach(function (h) { if (!h.dataset.fijo) h.remove(); });
    if (op.fijo) n.dataset.fijo = '1';
    else reloj = setTimeout(quitar, op.ms || (op.accion ? 8000 : 4000));
    zona.appendChild(n);
    return quitar;
  }

  /* ── Ventanas ──────────────────────────────────────────────
     Se apilan (ficha → editar → confirmar) y cada una añade una
     entrada al historial: así el botón «atrás» del móvil cierra la
     de arriba en vez de salir de la app. Cerrar es siempre «volver
     atrás»; quien de verdad las quita es el aviso popstate. */
  const pila = [];
  let sinPreguntar = false;

  /**
   * op: { titulo, clase, cuerpo, pie, sucio(): ¿hay cambios sin guardar?, salir: textos de esa pregunta (los de confirmar),
   *   alCerrar(), repintar(ventana) }
   * Devuelve la ventana: { cuerpo, pie, titular(t), cerrar(sinPreguntar) → promesa }
   */
  function abrir(op) {
    const h = el('h2', { class: 'ventana__titulo', text: op.titulo });
    const cuerpo = el('div', { class: 'ventana__cuerpo' }, op.cuerpo);
    const pie = el('div', { class: 'ventana__pie' }, op.pie);
    const v = { op: op, cuerpo: cuerpo, pie: pie, foco: document.activeElement, esperan: [], cerrando: false };
    v.cerrar = function (forzar) { return cerrar(v, forzar); };
    v.titular = function (t) { h.textContent = t; caja.setAttribute('aria-label', t); };
    const caja = el('section', { class: 'ventana ' + (op.clase || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': op.titulo, tabindex: '-1' },
      el('header', { class: 'ventana__cabeza' }, h, botonIcono('cerrar', 'Cerrar', function () { v.cerrar(); })), cuerpo, pie);
    v.capa = el('div', { class: 'capa' }, caja);
    v.capa.addEventListener('pointerdown', function (e) { v.fuera = e.target === v.capa; });
    v.capa.addEventListener('click', function (e) { if (e.target === v.capa && v.fuera) v.cerrar(); });
    debajo(true);
    document.body.appendChild(v.capa);
    pila.push(v);
    history.pushState({ nivel: pila.length }, '');
    document.documentElement.classList.add('con-ventana');
    caja.focus({ preventScroll: true });
    return v;
  }
  /** Lo que queda debajo de la ventana de arriba no se puede tocar ni leer. */
  function debajo(quieto) {
    const n = pila.length ? pila[pila.length - 1].capa : document.getElementById('app');
    n.inert = quieto;
  }
  function cerrar(v, forzar) {
    const i = pila.indexOf(v);
    if (i < 0) return Promise.resolve();
    return new Promise(function (ok) {
      v.esperan.push(ok);
      if (v.cerrando) return;             // doble toque: con un «atrás» basta
      v.cerrando = true;
      sinPreguntar = !!forzar;
      history.go(-(pila.length - i));
    });
  }
  function quitar(v) {
    pila.pop();
    v.capa.remove();
    debajo(false);
    if (!pila.length) document.documentElement.classList.remove('con-ventana');
    if (v.foco && v.foco.isConnected) v.foco.focus({ preventScroll: true });
    if (v.op.alCerrar) v.op.alCerrar();
    v.esperan.forEach(function (ok) { ok(); });
  }
  window.addEventListener('popstate', function () {
    const nivel = (history.state && history.state.nivel) || 0;
    while (pila.length > nivel) {
      const v = pila[pila.length - 1];
      if (!sinPreguntar && v.op.sucio && v.op.sucio()) {
        // Hay cambios: se vuelve a poner la entrada y se pregunta.
        history.pushState({ nivel: pila.length }, '');
        v.cerrando = false;
        confirmar(v.op.salir || { titulo: '¿Salir sin guardar?', texto: 'Se perderán los cambios que has hecho.', si: 'Salir sin guardar', no: 'Seguir editando', peligro: true })
          .then(function (si) { if (si) v.cerrar(true); else v.esperan = []; });
        return;
      }
      quitar(v);
    }
    sinPreguntar = false;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && pila.length && !document.querySelector('dialog[open]')) { e.preventDefault(); pila[pila.length - 1].cerrar(); }
  });
  /** Han cambiado los datos: las ventanas que enseñan algo se ponen al día. */
  function repintarVentanas() { pila.slice().forEach(function (v) { if (v.op.repintar) v.op.repintar(v); }); }

  /** op: { titulo, texto, si, no, peligro } → promesa con true o false */
  function confirmar(op) {
    return new Promise(function (ok) {
      let r = false;
      const v = abrir({
        titulo: op.titulo, clase: 'ventana--corta', cuerpo: el('p', { class: 'texto', text: op.texto }), alCerrar: function () { ok(r); },
        pie: [boton(op.no || 'Cancelar', { onclick: function () { v.cerrar(); } }),
          boton(op.si || 'Aceptar', { clase: op.peligro ? 'btn--peligro' : 'btn--fuerte', onclick: function () { r = true; v.cerrar(); } })]
      });
    });
  }

  /* ── Campos de formulario ──────────────────────────────────
     Cada uno devuelve su nodo, y leer() da el valor. */
  let serie = 0;
  function campo(etiqueta, control, ayuda, clase) {
    const id = 'c' + (++serie);
    control.id = id;
    const n = el('div', { class: 'campo ' + (clase || '') }, el('label', { class: 'campo__nombre', for: id, text: etiqueta }), control,
      ayuda && el('p', { class: 'campo__ayuda', id: id + 'a', text: ayuda }));
    if (ayuda) control.setAttribute('aria-describedby', id + 'a');
    n.control = control;
    n.leer = function () { return control.value; };
    return n;
  }
  /** op: { tipo, modo (inputmode), max, sugerencias: [], ayuda, ejemplo, clase } */
  function campoTexto(etiqueta, valor, op) {
    op = op || {};
    const c = el('input', { type: op.tipo || 'text', class: 'entrada', value: valor == null ? '' : String(valor), inputmode: op.modo, maxlength: op.max || 200,
      placeholder: op.ejemplo, autocomplete: 'off' });
    const n = campo(etiqueta, c, op.ayuda, op.clase);
    if (op.sugerencias && op.sugerencias.length) {
      const idl = c.id + 'l';
      c.setAttribute('list', idl);
      n.appendChild(el('datalist', { id: idl }, op.sugerencias.map(function (s) { return el('option', { value: s }); })));
    }
    return n;
  }
  /** op: { filas, max, ayuda } */
  function campoLargo(etiqueta, valor, ejemplo, op) {
    op = op || {};
    return campo(etiqueta, el('textarea', { class: 'entrada', rows: op.filas || 3, maxlength: op.max || 4000, placeholder: ejemplo, value: valor || '' }), op.ayuda);
  }
  /** grupos: [{ nombre, opciones: [{id, nombre}] }] u opciones sueltas */
  function campoLista(etiqueta, valor, opciones, op) {
    op = op || {};
    const c = el('select', { class: 'entrada' }, opciones.map(function (o) {
      return o.opciones ? el('optgroup', { label: o.nombre }, o.opciones.map(una)) : una(o);
    }));
    function una(o) { return el('option', { value: o.id, text: o.nombre }); }
    c.value = valor;
    if (op.alCambiar) c.addEventListener('change', function () { op.alCambiar(c.value); });
    return campo(etiqueta, c, op.ayuda, op.clase);
  }
  /** Botones que se marcan. op: { varios, color: true (puntos de color), vacio: se puede dejar sin nada, alCambiar } */
  function opciones(etiqueta, valor, lista, op) {
    op = op || {};
    let marcado = op.varios ? (valor || []).slice() : valor;
    const id = 'o' + (++serie);
    const bs = lista.map(function (o) {
      return el('button', { type: 'button', class: op.color ? 'color' : 'opcion', data: { id: o.id }, title: op.color ? o.nombre : null, 'aria-label': op.color ? o.nombre : null,
        style: op.color ? { '--c': o.hex } : null, onclick: function () { tocar(o.id); } }, op.color ? icono('bien') : o.icono && icono(o.icono), !op.color && o.nombre);
    });
    function esta(x) { return op.varios ? marcado.indexOf(x) >= 0 : marcado === x; }
    function pintar() { bs.forEach(function (b) { b.setAttribute('aria-pressed', String(esta(b.dataset.id))); }); }
    function tocar(x) {
      if (op.varios) marcado = esta(x) ? marcado.filter(function (y) { return y !== x; }) : marcado.concat(x);
      else marcado = esta(x) && op.vacio ? '' : x;
      pintar();
      if (op.alCambiar) op.alCambiar(marcado);
    }
    const n = el('div', { class: 'campo ' + (op.clase || ''), role: 'group', 'aria-labelledby': etiqueta ? id : null },
      etiqueta && el('span', { class: 'campo__nombre', id: id, text: etiqueta }), el('div', { class: op.color ? 'colores' : 'opciones' }, bs));
    n.leer = function () { return marcado; };
    n.poner = function (x) { marcado = x; pintar(); };
    pintar();
    return n;
  }
  /** Cinco corazones; tocar el que ya está quita la nota. */
  function corazones(valor, alCambiar) {
    const bs = [1, 2, 3, 4, 5].map(function (i) {
      return el('button', { type: 'button', class: 'corazon', 'aria-label': i + ' de 5', onclick: function () { valor = valor === i ? null : i; pintar(); alCambiar(valor); } }, icono('corazon'));
    });
    function pintar() {
      bs.forEach(function (b, i) { b.setAttribute('aria-pressed', String(valor === i + 1)); b.classList.toggle('es-lleno', valor > i); });
    }
    pintar();
    return el('div', { class: 'corazones', role: 'group', 'aria-label': 'Nota' }, bs);
  }
  /** La nota ya puesta, solo para verla. */
  function notaFija(n) {
    return el('span', { class: 'nota-fija', role: 'img', 'aria-label': n + ' de 5 corazones' }, [1, 2, 3, 4, 5].map(function (i) { return icono('corazon', i <= n); }));
  }
  /** Buscador. alEscribir(texto) se llama con una pausa corta. */
  function buscador(valor, ejemplo, alEscribir) {
    let reloj = null;
    const c = el('input', { type: 'search', class: 'entrada', placeholder: ejemplo, 'aria-label': ejemplo, value: valor || '', autocomplete: 'off', enterkeyhint: 'search',
      oninput: function () { clearTimeout(reloj); reloj = setTimeout(function () { alEscribir(c.value); }, 140); } });
    return el('div', { class: 'buscador' }, icono('buscar'), c);
  }

  /**
   * Ventana con formulario. op: { titulo, clase, campos: [nodos], revisar() → null o { texto, campo },
   *   leer() guarda y devuelve lo guardado, boton, extra: [nodos del pie], alGuardar(lo guardado) }
   * La ventana lleva además enviar(fn): guarda igual que el botón, pero al cerrar llama a fn.
   */
  function formulario(op) {
    let tocado = false, guardando = false;
    const f = el('form', { class: 'formulario', novalidate: true, onsubmit: function (e) { e.preventDefault(); enviar(); } }, op.campos);
    f.addEventListener('input', function () { tocado = true; });
    f.addEventListener('click', function (e) { if (e.target.closest('.opcion, .color, .corazon')) tocado = true; });
    const ok = boton(op.boton || 'Guardar', { clase: 'btn--fuerte', onclick: function () { enviar(); } });
    const v = abrir({ titulo: op.titulo, clase: op.clase, cuerpo: f, pie: [op.extra, ok], sucio: function () { return tocado; } });
    // Sin ningún botón de tipo «submit» dentro, Intro no envía si hay más de un campo.
    f.appendChild(el('button', { type: 'submit', class: 'oculto', tabindex: '-1', 'aria-hidden': 'true' }));
    v.enviar = enviar;
    function enviar(luego) {
      if (guardando) return;
      const fallo = op.revisar && op.revisar();
      if (fallo) { avisar(fallo.texto, { tipo: 'mal' }); if (fallo.campo) fallo.campo.control.focus(); return; }
      guardando = true;
      ok.disabled = true;
      let x;
      try { x = op.leer(); } catch (e) {
        console.error(e);
        guardando = false;
        ok.disabled = false;
        avisar('No se ha podido guardar. Vuelve a intentarlo.', { tipo: 'mal' });
        return;
      }
      luego = luego || op.alGuardar;
      v.cerrar(true).then(function () { if (luego) luego(x); });
    }
    return v;
  }

  function vacio(titulo, texto, botones) {
    return el('div', { class: 'vacio' }, el('p', { class: 'vacio__titulo', text: titulo }), texto && el('p', { class: 'texto', text: texto }), botones && el('div', { class: 'fila' }, botones));
  }
  function cabecera(titulo, sub, acciones) {
    return el('header', { class: 'cabecera' }, el('div', {}, el('h1', { text: titulo }), sub), el('div', { class: 'fila' }, acciones));
  }
  /** Tira de botones para filtrar: [{ id, nombre, n }] */
  function pestanas(etiqueta, lista, activa, alElegir) {
    return el('div', { class: 'pestanas', role: 'group', 'aria-label': etiqueta }, lista.map(function (o) {
      return el('button', { type: 'button', class: 'pestana', 'aria-pressed': String(o.id === activa), onclick: function () { alElegir(o.id); } },
        o.icono && icono(o.icono), o.nombre, o.n != null && el('span', { class: 'pestana__n', text: o.n }));
    }));
  }

  /* ── Preferencias de pantalla ──────────────────────────────
     Tema y último filtro: pequeñas y sin importancia, en localStorage. */
  const PREFS = 'planes.prefs';
  function prefs() { try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch (e) { return {}; } }
  function pref(k, v) {
    const p = prefs();
    if (arguments.length < 2) return p[k];
    p[k] = v;
    try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch (e) { /* lleno o bloqueado: solo es una preferencia */ }
  }

  return {
    boton: boton, botonIcono: botonIcono, avisar: avisar, abrir: abrir, confirmar: confirmar, repintarVentanas: repintarVentanas,
    campoTexto: campoTexto, campoLargo: campoLargo, campoLista: campoLista, opciones: opciones, corazones: corazones, notaFija: notaFija, buscador: buscador,
    formulario: formulario, vacio: vacio, cabecera: cabecera, pestanas: pestanas, pref: pref,
    get ventanas() { return pila.length; }
  };
})();
