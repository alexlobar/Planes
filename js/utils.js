/* ============================================================
   utils.js — versión, catálogos, ideas de partida y utilidades.
   No conoce el estado ni toca el almacenamiento.
   ============================================================ */
window.PL = window.PL || {};
PL.utils = (function () {
  'use strict';

  /* La versión va en TRES sitios que deben coincidir:
     aquí, en sw.js (CACHE) y en index.html (data-build). */
  const VERSION = '0.2.0';
  const BUILD_DATE = '2026-12-29';
  const CACHE_PREFIX = 'planes-v';
  const WEB = 'https://alexlobar.github.io/Planes/';     // para los enlaces hechos desde el archivo del PC

  /* ── Catálogos ─────────────────────────────────────────────
     Los moods de aquí son solo los de partida: luego se cambian
     desde la app (Ideas → Moods). tono: color de css (0 a 7). */
  const TONOS = 8;
  const MOODS = [
    { id: 'm_romantico', nombre: 'Romántico', emoji: '❤️', tono: 0 },
    { id: 'm_ocio', nombre: 'Ocio', emoji: '🎉', tono: 2 },
    { id: 'm_tranqui', nombre: 'Tranqui', emoji: '🛋️', tono: 1 },
    { id: 'm_comer', nombre: 'Comer rico', emoji: '🍝', tono: 5 },
    { id: 'm_aventura', nombre: 'Aventura', emoji: '⛰️', tono: 3 },
    { id: 'm_cultura', nombre: 'Cultura', emoji: '🎭', tono: 4 },
    { id: 'm_escapada', nombre: 'Escapada', emoji: '🧳', tono: 6 },
    { id: 'm_picarse', nombre: 'Picarse', emoji: '🎲', tono: 7 }
  ];
  const DONDE = [
    { id: 'casa', nombre: 'En casa' }, { id: 'fuera', nombre: 'Fuera' }, { id: 'igual', nombre: 'En los dos sitios' }
  ];
  const COSTES = [
    { id: '0', nombre: 'Gratis' }, { id: '1', nombre: 'Barato' }, { id: '2', nombre: 'Un capricho' }
  ];

  // Ideas de partida, para poder jugar desde el primer minuto: [texto, moods, dónde, coste]
  // Los enlaces de partida las nombran por su puesto: solo se añade al final, sin cambiar ni quitar.
  const SEMILLA = [
    ['Cena con velas en casa', 'romantico tranqui', 'casa', 1],
    ['Ver el atardecer desde un sitio alto', 'romantico', 'fuera', 0],
    ['Escribirnos una carta y leerla juntos', 'romantico tranqui', 'casa', 0],
    ['Repetir nuestra primera cita', 'romantico', 'fuera', 1],
    ['Masaje con música suave', 'romantico tranqui', 'casa', 0],
    ['Ver estrellas con una manta', 'romantico aventura', 'fuera', 0],
    ['Hacer un álbum con nuestras fotos', 'romantico tranqui', 'casa', 1],
    ['Tarde de spa', 'romantico tranqui', 'fuera', 2],
    ['Ir al cine', 'ocio', 'fuera', 1],
    ['Bolera', 'ocio picarse', 'fuera', 1],
    ['Karaoke', 'ocio', 'igual', 1],
    ['Ir de compras y elegirle un conjunto al otro', 'ocio', 'fuera', 2],
    ['Salir a bailar', 'ocio', 'fuera', 1],
    ['Concierto o música en directo', 'ocio cultura', 'fuera', 2],
    ['Parque de atracciones', 'ocio aventura', 'fuera', 2],
    ['Maratón de una serie con palomitas', 'tranqui', 'casa', 0],
    ['Peli y manta: elige quien pierda a piedra, papel o tijera', 'tranqui', 'casa', 0],
    ['Desayuno largo en la cama', 'tranqui romantico', 'casa', 0],
    ['Hacer un puzle', 'tranqui picarse', 'casa', 1],
    ['Paseo sin rumbo y un café', 'tranqui', 'fuera', 1],
    ['Tarde de lectura, cada uno con su libro', 'tranqui', 'igual', 0],
    ['Probar un restaurante nuevo', 'comer', 'fuera', 2],
    ['Cocinar una receta de otro país', 'comer', 'casa', 1],
    ['Ruta de tapas', 'comer ocio', 'fuera', 1],
    ['Pizza casera con lo que haya en la nevera', 'comer tranqui', 'casa', 0],
    ['Hacer un postre entre los dos', 'comer', 'casa', 1],
    ['Brunch', 'comer', 'fuera', 1],
    ['Cata a ciegas en casa', 'comer picarse', 'casa', 1],
    ['Pícnic en el parque', 'comer romantico', 'fuera', 0],
    ['Ruta de senderismo', 'aventura', 'fuera', 0],
    ['Salir en bici', 'aventura', 'fuera', 0],
    ['Kayak o pádel surf', 'aventura', 'fuera', 2],
    ['Rocódromo', 'aventura picarse', 'fuera', 1],
    ['Coger un autobús y bajarnos en una parada al azar', 'aventura', 'fuera', 0],
    ['Hacer un curso de algo que no sepamos', 'aventura cultura', 'fuera', 2],
    ['Visitar un museo', 'cultura', 'fuera', 1],
    ['Teatro o monólogo', 'cultura ocio', 'fuera', 2],
    ['Hacer de turistas en nuestra ciudad', 'cultura', 'fuera', 0],
    ['Ver un documental y comentarlo', 'cultura tranqui', 'casa', 0],
    ['Taller de cerámica', 'cultura romantico', 'fuera', 2],
    ['Excursión a un pueblo cercano', 'escapada', 'fuera', 1],
    ['Noche de hotel sin salir de la ciudad', 'escapada romantico', 'fuera', 2],
    ['Fin de semana en una casa rural', 'escapada tranqui', 'fuera', 2],
    ['Día de playa o de río', 'escapada', 'fuera', 0],
    ['Viaje sorpresa: uno elige y el otro hace la maleta', 'escapada aventura', 'fuera', 2],
    ['Planear nuestro próximo viaje', 'escapada tranqui', 'casa', 0],
    ['Noche de juegos de mesa', 'picarse tranqui', 'casa', 0],
    ['Sala de escape', 'picarse aventura', 'fuera', 2],
    ['Torneo de videojuegos', 'picarse ocio', 'casa', 0],
    ['Minigolf', 'picarse ocio', 'fuera', 1],
    ['Concurso de cocina con los mismos ingredientes', 'picarse comer', 'casa', 1],
    ['Hacernos un examen sobre el otro', 'picarse romantico', 'casa', 0]
  ];
  /** Las ideas de partida con id fijo: al juntar copias de dos móviles no se duplican. */
  function semilla() {
    return SEMILLA.map(function (x, i) {
      return { id: 'i_base' + String(i + 1).padStart(2, '0'), texto: x[0], moods: x[1].split(' ').map(function (m) { return 'm_' + m; }), donde: x[2], coste: x[3], creado: 1, editado: 1 };
    });
  }

  /** El elemento del catálogo con ese id; si no existe, el último. */
  function de(catalogo, id) {
    return catalogo.find(function (x) { return x.id === id; }) || catalogo[catalogo.length - 1];
  }
  function ids(catalogo) { return catalogo.map(function (x) { return x.id; }); }

  /* ── Fechas: siempre "AAAA-MM-DD" en hora local ────────────
     Nunca toISOString(): convierte a UTC y de madrugada guarda
     el día equivocado. */
  function clave(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hoy() { return clave(new Date()); }
  function fecha(k) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return clave(d) === k ? d : null;      // descarta 2025-02-30
  }
  function sumar(k, n) { const d = fecha(k); return clave(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  /** Días de a hasta b (negativo si b es antes). */
  function entre(a, b) { return Math.round((fecha(b) - fecha(a)) / 86400000); }
  function diasDesde(k) { return fecha(k) ? entre(k, hoy()) : null; }
  function hace(k) {
    const n = diasDesde(k);
    if (n === null) return '';
    if (n < 0) return fechaCorta(k);
    if (n === 0) return 'hoy';
    if (n === 1) return 'ayer';
    if (n < 60) return 'hace ' + n + ' días';
    if (n < 730) return 'hace ' + Math.round(n / 30.4) + ' meses';
    return 'hace ' + Math.floor(n / 365) + ' años';
  }
  function fechaCorta(k) {
    const d = typeof k === 'number' ? new Date(k) : fecha(k);
    return d ? d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }
  /** «sábado, 3 de enero» (con el año solo si no es este) */
  function diaLargo(k) {
    const d = fecha(k), op = { weekday: 'long', day: 'numeric', month: 'long' };
    if (d.getFullYear() !== new Date().getFullYear() && Math.abs(entre(hoy(), k)) > 180) op.year = 'numeric';
    return d.toLocaleDateString('es-ES', op);
  }
  /** «Hoy», «Mañana» o «Sábado, 3 de enero» */
  function dia(k) { const n = entre(hoy(), k); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : mayuscula(diaLargo(k)); }
  /** Para meter en una frase: «hoy», «mañana» o «el sábado, 3 de enero» */
  function elDia(k) { const n = entre(hoy(), k); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : 'el ' + diaLargo(k); }
  function mes(k) { return mayuscula(fecha(k).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })); }

  /* ── Texto y números ───────────────────────────────────── */
  function mayuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function sinAcentos(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function contar(n, uno, varios) { return n.toLocaleString('es-ES') + ' ' + (n === 1 ? uno : varios); }
  /** Solo el primer emoji de lo que se escriba. Algunos son varios caracteres pegados: se corta por lo que se ve. */
  function primerEmoji(t) {
    const s = String(t || '').trim();
    if (!s) return '';
    if (window.Intl && Intl.Segmenter) { for (const x of new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(s)) return x.segment.slice(0, 24); }
    return Array.from(s).slice(0, 2).join('');
  }
  function tamano(n) {
    if (n >= 1048576) return (n / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' MB';
    return Math.max(n ? 1 : 0, Math.round(n / 1024)).toLocaleString('es-ES') + ' KB';
  }
  let serie = 0;
  function id(prefijo) {
    return prefijo + '_' + Date.now().toString(36) + (++serie).toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ── DOM ───────────────────────────────────────────────── */
  /**
   * el('button', { class: 'btn', onclick: fn }, 'Texto', otroNodo)
   * El texto va siempre como texto, nunca como HTML: así nada de lo que
   * se escriba o se importe puede colar código en la página.
   */
  function el(tag, attrs) {
    const n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k === 'value') n.value = v;
      else if (k === 'style') Object.keys(v).forEach(function (p) { n.style.setProperty(p, v[p]); });
      else if (k === 'data') Object.keys(v).forEach(function (p) { if (v[p] != null) n.dataset[p] = v[p]; });
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    poner(n, [].slice.call(arguments, 2));
    return n;
  }
  function poner(n, hijos) {
    hijos.forEach(function (h) {
      if (Array.isArray(h)) poner(n, h);
      else if (h !== null && h !== undefined && h !== false && h !== '') n.appendChild(h instanceof Node ? h : document.createTextNode(String(h)));
    });
    return n;
  }
  function esTactil() { return window.matchMedia('(pointer: coarse)').matches; }
  function sinMovimiento() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  return {
    VERSION: VERSION, BUILD_DATE: BUILD_DATE, CACHE_PREFIX: CACHE_PREFIX, WEB: WEB,
    TONOS: TONOS, MOODS: MOODS, DONDE: DONDE, COSTES: COSTES, semilla: semilla, de: de, ids: ids,
    clave: clave, hoy: hoy, fecha: fecha, sumar: sumar, entre: entre, diasDesde: diasDesde, hace: hace, fechaCorta: fechaCorta, dia: dia, elDia: elDia, mes: mes,
    sinAcentos: sinAcentos, contar: contar, primerEmoji: primerEmoji, tamano: tamano, id: id,
    el: el, poner: poner, esTactil: esTactil, sinMovimiento: sinMovimiento
  };
})();
