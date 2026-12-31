/* ============================================================
   store.js — los datos: moods, ideas, planes, grupos de días y notas.
   Es la ÚNICA capa que los lee y los escribe. Van en IndexedDB
   (guardado.js), como un solo texto JSON.
   ============================================================ */
window.PL = window.PL || {};
PL.store = (function () {
  'use strict';
  const U = PL.utils;

  const KEY = 'planes.v1';
  const ESQUEMA = 2;                 // forma de los datos, no la versión de la app
  const DIAS_BORRADO = 30;           // lo borrado se guarda un tiempo para que juntar copias no lo resucite
  const DIA = 86400000;
  const BASICAS = ['moods', 'ideas', 'planes', 'bloques'];      // las que tiene cualquier versión: sin ellas, está dañado
  const COLECCIONES = BASICAS.concat('notas');                    // desde el esquema 2
  const SEMILLA_1 = 52;              // ideas de partida que había antes de apuntar cuántas se han puesto ya
  const NOTA = { id: 'n_juntos', titulo: 'Cosas que hacer juntos', creado: 1, editado: 1 };
  const TIEMPOS = [0, 10, 20, 30];

  let estado = null, nuevas = 0;
  const oyentes = [];
  let alFallar = function () {};

  const Datos = window.Guardado.crear({
    base: 'planes', prefijo: 'planes.', claves: [KEY],
    valido: function (clave, texto) { return !!leerTexto(texto); },
    alError: function (tipo) { alFallar(tipo); },
    // Los formularios guardan por id: se puede cargar lo de la otra ventana aunque haya uno abierto.
    alCambiarFuera: function (clave, texto) { estado = limpiar(leerTexto(texto)); emitir('fuera'); return true; },
    mezclar: function (clave, mio, suyo) {
      const a = leerTexto(mio), b = leerTexto(suyo);
      return a && b ? JSON.stringify(juntarEstados(limpiar(a), limpiar(b))) : null;
    }
  });

  /* ── Saneado ───────────────────────────────────────────────
     Todo lo que entra (disco, copia, formulario) pasa por aquí.
     Un campo nuevo se añade SOLO en su función: lo que falte coge
     el valor por defecto y no hace falta migrar nada. */
  function texto(v, max) { return typeof v === 'string' ? v.trim().slice(0, max || 200) : ''; }
  function numero(v, min, max) { return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null; }
  function entero(v, min, max) { const n = numero(v, min, max); return n === null ? null : Math.round(n); }
  function idsDe(v, max) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (x, i) { return typeof x === 'string' && /^[\w-]{3,60}$/.test(x) && v.indexOf(x) === i; }).slice(0, max);
  }
  function comunes(o, prefijo) {
    const creado = numero(o.creado, 1, 1e14) || Date.now();
    return {
      id: idsDe([o.id], 1)[0] || U.id(prefijo),
      creado: creado,
      editado: numero(o.editado, 1, 1e14) || creado,
      borrado: numero(o.borrado, 1, 1e14) || 0
    };
  }
  const SANEAR = {
    moods: function (o) {
      return Object.assign(comunes(o, 'm'), { nombre: texto(o.nombre, 24) || 'Sin nombre', emoji: texto(o.emoji, 24) || '✨', tono: entero(o.tono, 0, U.TONOS - 1) || 0 });
    },
    ideas: function (o) {
      const coste = entero(o.coste, 0, 2);
      return Object.assign(comunes(o, 'i'), {
        texto: texto(o.texto, 140),
        moods: idsDe(o.moods, 8),
        donde: U.ids(U.DONDE).indexOf(o.donde) >= 0 ? o.donde : 'igual',
        coste: coste === null ? 1 : coste,
        notas: texto(o.notas, 2000),
        proxima: o.proxima === true          // la queréis hacer pronto: sale antes en el juego
      });
    },
    // Un plan es una idea con día. Si hecho es true, está en el histórico.
    planes: function (o) {
      return Object.assign(comunes(o, 'p'), {
        texto: texto(o.texto, 140),
        moods: idsDe(o.moods, 8),
        idea: idsDe([o.idea], 1)[0] || '',
        fecha: U.fecha(o.fecha) ? o.fecha : U.hoy(),
        hora: /^([01]\d|2[0-3]):[0-5]\d$/.test(o.hora) ? o.hora : '',
        notas: texto(o.notas, 2000),
        jugado: o.jugado === true,           // salió del juego
        hecho: o.hecho === true,
        nota: entero(o.nota, 1, 5)
      });
    },
    // «Los x días»: un puente, unas vacaciones… Los planes caen dentro por su fecha.
    bloques: function (o) {
      return Object.assign(comunes(o, 'b'), {
        nombre: texto(o.nombre, 60) || 'Unos días', desde: U.fecha(o.desde) ? o.desde : U.hoy(), dias: entero(o.dias, 1, 60) || 1, notas: texto(o.notas, 2000)
      });
    },
    // Un título, un texto libre y cosas que se tachan.
    notas: function (o) {
      const vistas = {};
      return Object.assign(comunes(o, 'n'), {
        titulo: texto(o.titulo, 60) || 'Sin título', texto: texto(o.texto, 4000),
        cosas: (Array.isArray(o.cosas) ? o.cosas : []).slice(0, 500).filter(function (c) { return c && typeof c === 'object'; })
          .map(function (c) { return { id: idsDe([c.id], 1)[0] || U.id('c'), texto: texto(c.texto, 200), hecho: c.hecho === true }; })
          .filter(function (c) { if (!c.texto || vistas[c.id]) return false; vistas[c.id] = 1; return true; })
      });
    }
  };

  function limpiar(o) {
    // Sin datos: moods e ideas de partida.
    if (!o) o = { moods: U.MOODS.map(function (m) { return Object.assign({ creado: 1, editado: 1 }, m); }), ideas: U.semilla(), semilla: U.semilla().length };
    const a = o.ajustes || {};
    if (!Array.isArray(o.notas)) o = Object.assign({}, o, { notas: [NOTA] });
    const s = { version: ESQUEMA, semilla: entero(o.semilla, 0, 9999) || SEMILLA_1, ajustes: {
      avisoCopia: [0, 7, 14, 30].indexOf(a.avisoCopia) >= 0 ? a.avisoCopia : 7,
      yo: texto(a.yo, 30),                   // firma lo que se manda
      nombre: texto(a.nombre, 30),           // la otra persona
      tiempo: TIEMPOS.indexOf(a.tiempo) >= 0 ? a.tiempo : 20,
      sonido: a.sonido !== false
    } };
    COLECCIONES.forEach(function (c) {
      const vistos = {};
      s[c] = (Array.isArray(o[c]) ? o[c] : [])
        .filter(function (x) { return x && typeof x === 'object'; })
        .map(SANEAR[c])
        .filter(function (x) { if (vistos[x.id]) return false; vistos[x.id] = 1; return true; });
    });
    return s;
  }

  /**
   * Mete las ideas de partida que haya traído una versión nueva. Se cuenta
   * hasta cuál se han puesto, en vez de mirar cuáles faltan: así las borradas
   * no vuelven. → cuántas han entrado
   */
  function ponerAlDia(s) {
    const todas = U.semilla(), por = {};
    let n = 0;
    // Las que nadie ha tocado (editado: 1) siguen a la versión: así llegan los retoques.
    todas.forEach(function (i) { por[i.id] = i; });
    s.ideas = s.ideas.map(function (i) { return i.editado === 1 && por[i.id] ? SANEAR.ideas(por[i.id]) : i; });
    todas.slice(s.semilla).forEach(function (i) { if (!s.ideas.some(function (x) { return x.id === i.id; })) { s.ideas.push(SANEAR.ideas(i)); n++; } });
    s.semilla = Math.max(s.semilla, todas.length);
    return n;
  }

  /** El texto guardado, ya como objeto; null si está dañado o no es de esta app. */
  function leerTexto(t) {
    try {
      const o = JSON.parse(t);
      return o && typeof o === 'object' && BASICAS.every(function (c) { return Array.isArray(o[c]); }) ? o : null;
    } catch (e) { return null; }
  }

  /* ── Carga, avisos y escritura ─────────────────────────── */
  function cargar() {
    const t = Datos.leer(KEY);
    estado = limpiar(t ? leerTexto(t) : null);
    nuevas = ponerAlDia(estado);
    const tope = Date.now() - DIAS_BORRADO * DIA;
    let quitados = 0;
    COLECCIONES.forEach(function (c) {
      const antes = estado[c].length;
      estado[c] = estado[c].filter(function (x) { return !x.borrado || x.borrado > tope; });
      quitados += antes - estado[c].length;
    });
    if (quitados || nuevas) escribir();
  }
  function suscribir(fn) { oyentes.push(fn); }
  function emitir(que) { oyentes.forEach(function (fn) { fn(que); }); }
  function escribir() {
    const ok = Datos.escribir(KEY, JSON.stringify(estado));
    if (!ok) alFallar(Datos.parado || 'escritura');
    return ok;
  }
  /** Guarda y avisa a la pantalla. Devuelve false si no se ha podido guardar. */
  function commit(que) { const ok = escribir(); emitir(que); return ok; }

  /* ── Consultas ─────────────────────────────────────────── */
  function lista(col) { return estado[col].filter(function (x) { return !x.borrado; }); }
  function ver(col, id) { return estado[col].find(function (x) { return x.id === id; }) || null; }
  /** Los moods que existen de una lista de ids (los borrados se saltan). */
  function moodsDe(ids) { return lista('moods').filter(function (m) { return ids.indexOf(m.id) >= 0; }); }

  /* ── Cambios ───────────────────────────────────────────── */
  function meter(col, o) {
    const x = SANEAR[col](o);
    x.editado = Math.max(Date.now(), x.editado + 1);
    const i = estado[col].findIndex(function (y) { return y.id === x.id; });
    if (i >= 0) estado[col][i] = x; else estado[col].push(x);
    return x;
  }
  /** Crea o cambia una cosa entera. Devuelve cómo ha quedado. */
  function guardar(col, o) { const x = meter(col, o); commit(col); return x; }
  /** Cambia solo algunos campos. */
  function cambiar(col, id, campos) {
    const x = ver(col, id);
    return x ? guardar(col, Object.assign({}, x, campos)) : null;
  }
  function tirar(col, id) { return cambiar(col, id, { borrado: Date.now() }); }
  function sacar(col, id) { return cambiar(col, id, { borrado: 0 }); }
  function ajuste(campos) { Object.assign(estado.ajustes, campos); estado = limpiar(estado); commit('ajustes'); }

  /** Marca un plan como hecho; su idea deja de estar en «para la próxima». */
  function hacer(id, campos) {
    const p = ver('planes', id);
    if (!p) return null;
    const i = p.idea && ver('ideas', p.idea);
    if (i && i.proxima) meter('ideas', Object.assign({}, i, { proxima: false }));
    return guardar('planes', Object.assign({}, p, campos, { hecho: true }));
  }
  /** Quita el plan del calendario y deja su idea en «para la próxima». */
  function devolver(id) {
    const p = ver('planes', id);
    if (!p) return;
    const i = p.idea && ver('ideas', p.idea);
    if (i && !i.borrado) meter('ideas', Object.assign({}, i, { proxima: true }));
    else meter('ideas', { texto: p.texto, moods: p.moods, notas: p.notas, proxima: true });
    meter('planes', Object.assign({}, p, { borrado: Date.now() }));
    commit('planes');
  }
  /**
   * Lo que llega por un enlace. r: { plan, moods, gustan: ideas }, todo opcional.
   * No pisa lo que ya había: del plan conserva si está hecho y su nota, y los
   * moods e ideas solo se añaden si faltan (los borrados siguen borrados).
   */
  function recibir(r) {
    (r.moods || []).forEach(function (m) { if (!ver('moods', m.id)) meter('moods', m); });
    (r.gustan || []).forEach(function (i) {
      const y = ver('ideas', i.id);
      if (!y || !y.borrado) meter('ideas', Object.assign({}, y || i, { proxima: true }));
    });
    let p = null;
    if (r.plan) {
      const y = ver('planes', r.plan.id), n = r.plan;
      p = meter('planes', y ? Object.assign({}, y, { texto: n.texto, moods: n.moods, idea: n.idea, fecha: n.fecha, hora: n.hora, notas: n.notas, jugado: n.jugado, borrado: 0 }) : n);
    }
    commit('todo');
    return p;
  }
  /** Guarda un grupo de días. Si cambia el primer día, sus planes sin hacer se mueven con él. → cuántos se han movido */
  function guardarBloque(o) {
    const antes = o.id && ver('bloques', o.id), nuevo = meter('bloques', o);
    const salto = antes ? U.entre(antes.desde, nuevo.desde) : 0;
    let n = 0;
    if (salto) {
      const fin = U.sumar(antes.desde, antes.dias - 1);
      lista('planes').forEach(function (p) {
        if (p.hecho || p.fecha < antes.desde || p.fecha > fin) return;
        meter('planes', Object.assign({}, p, { fecha: U.sumar(p.fecha, salto) }));
        n++;
      });
    }
    commit('bloques');
    return n;
  }

  /* ── Juntar y reemplazar (copias y dos ventanas a la vez) ─
     Por id: gana lo editado más tarde. */
  function juntarEstados(mio, suyo) {
    const r = { version: ESQUEMA, semilla: Math.max(mio.semilla, suyo.semilla), ajustes: mio.ajustes };
    COLECCIONES.forEach(function (c) {
      const por = {}, orden = [];
      mio[c].concat(suyo[c]).forEach(function (x) {
        const y = por[x.id];
        if (!y) { por[x.id] = x; orden.push(x.id); return; }
        const gana = x.editado > y.editado ? x : y;
        por[x.id] = c === 'notas' ? juntarNota(gana, gana === x ? y : x) : gana;
      });
      r[c] = orden.map(function (id) { return por[id]; });
    });
    return r;
  }
  /** La misma lista en dos sitios: gana la última, más lo que solo estaba en la otra. Perder algo apuntado es peor que repetirlo. */
  function juntarNota(gana, otra) {
    if (gana.borrado || otra.borrado) return gana;
    return Object.assign({}, gana, { texto: gana.texto || otra.texto, cosas: gana.cosas.concat(otra.cosas.filter(function (a) { return !gana.cosas.some(function (b) { return b.id === a.id || b.texto === a.texto; }); })) });
  }
  function juntar(datos) { estado = juntarEstados(estado, limpiar(datos)); ponerAlDia(estado); return commit('todo'); }
  function reemplazar(datos) { estado = limpiar(datos); ponerAlDia(estado); return commit('todo'); }

  /** «52 ideas · 3 planes con día · 14 hechos · 8 cosas en notas» */
  function resumen(datos) {
    const s = limpiar(datos || estado), vivos = function (c) { return s[c].filter(function (x) { return !x.borrado; }); };
    const hechos = vivos('planes').filter(function (p) { return p.hecho; }).length;
    const cosas = vivos('notas').reduce(function (n, x) { return n + x.cosas.length + (x.texto ? 1 : 0); }, 0);
    return [U.contar(vivos('ideas').length, 'idea', 'ideas'), U.contar(vivos('planes').length - hechos, 'plan con día', 'planes con día'), U.contar(hechos, 'hecho', 'hechos'), cosas && U.contar(cosas, 'cosa en notas', 'cosas en notas')].filter(Boolean).join(' · ');
  }

  return {
    KEY: KEY, ESQUEMA: ESQUEMA, TIEMPOS: TIEMPOS, datos: Datos,
    cargar: cargar, suscribir: suscribir, leerTexto: leerTexto, limpiar: limpiar, sanear: function (col, o) { return SANEAR[col](o); }, resumen: resumen,
    get estado() { return estado; }, get nuevas() { return nuevas; }, get ajustes() { return estado.ajustes; },
    lista: lista, ver: ver, moodsDe: moodsDe, guardar: guardar, cambiar: cambiar, tirar: tirar, sacar: sacar, ajuste: ajuste,
    hacer: hacer, devolver: devolver, guardarBloque: guardarBloque, recibir: recibir, juntar: juntar, reemplazar: reemplazar,
    set alFallar(fn) { alFallar = fn; }
  };
})();
