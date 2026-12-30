/* ============================================================
   utils.js — versión, catálogos, ideas de partida y utilidades.
   No conoce el estado ni toca el almacenamiento.
   ============================================================ */
window.PL = window.PL || {};
PL.utils = (function () {
  'use strict';

  /* La versión va en TRES sitios que deben coincidir:
     aquí, en sw.js (CACHE) y en index.html (data-build). */
  const VERSION = '0.4.0';
  const BUILD_DATE = '2026-12-30';
  const CACHE_PREFIX = 'planes-v';
  const WEB = 'https://alexlobar.github.io/Planes/';     // para los enlaces hechos desde el archivo del PC
  const REPO = 'https://github.com/alexlobar/Planes';    // donde se suben las sorpresas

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

  // Ideas de partida, para poder jugar desde el primer minuto: [texto, moods, dónde, coste, notas]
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
    ['Hacernos un examen sobre el otro', 'picarse romantico', 'casa', 0],

    // Desde la 0.3.0: planes de Madrid, sacados de las guías que se citan en el README. El quinto dato son las notas.
    ['Atardecer en el Templo de Debod', 'romantico tranqui', 'fuera', 0, 'Parque del Cuartel de la Montaña. Con manta y algo de picar.'],
    ['Atardecer en el Cerro del Tío Pío', 'romantico tranqui', 'fuera', 0, 'En Vallecas, con todo Madrid delante.'],
    ['Remar en el estanque del Retiro', 'romantico ocio', 'fuera', 1, 'Entre semana hay mucha menos cola.'],
    ['Barca y pícnic en el lago de la Casa de Campo', 'romantico comer', 'fuera', 1, 'Más tranquilo que el Retiro.'],
    ['Perdernos en el parque de El Capricho', 'romantico tranqui', 'fuera', 0, 'Alameda de Osuna. Solo abre fines de semana y festivos.'],
    ['Vistas escondidas en la Dalieda de San Francisco', 'romantico tranqui', 'fuera', 0, 'Jardín pequeño junto a la basílica de San Francisco el Grande.'],
    ['Una copa en una azotea', 'romantico ocio', 'fuera', 2, 'Círculo de Bellas Artes, Riu Plaza de España, Ginkgo o la Terraza de Sabatini. En finde, mejor con reserva.'],
    ['Subir al Faro de Moncloa', 'ocio romantico', 'fuera', 1, 'Mirador a 92 metros. Cierra los lunes y cuando hay niebla o viento fuerte.'],
    ['Madrid desde lo alto del Palacio de Cibeles', 'cultura romantico', 'fuera', 1, 'El mirador va por pases y cierra los lunes.'],
    ['Merendar con la Gran Vía a los pies', 'comer romantico', 'fuera', 1, 'Terraza de la planta 9 de El Corte Inglés de Callao. Subir es gratis.'],
    ['Baños árabes', 'romantico tranqui', 'fuera', 2, 'Hammam Al Ándalus, en el centro. Con reserva.'],
    ['Noche de flamenco', 'romantico cultura', 'fuera', 2, 'En un tablao o en el Teatro Flamenco Madrid, en la calle del Pez. Reservad con días.'],
    ['Musical en la Gran Vía', 'cultura ocio', 'fuera', 2],
    ['Autocine', 'ocio romantico', 'fuera', 1, 'Autocine Madrid, en Chamartín. Mirad antes la cartelera.'],
    ['Museo del Romanticismo y merienda en su café', 'cultura romantico', 'fuera', 1, 'Un palacete con jardín en la calle San Mateo.'],
    ['Andén 0, la estación fantasma de Chamberí', 'cultura aventura', 'fuera', 0, 'Es gratis, pero hay que reservar en la web de los Museos de Metro. De viernes a domingo.'],
    ['El Prado en sus horas gratis', 'cultura', 'fuera', 0, 'Las dos últimas horas de cada día. Elegid tres cuadros cada uno y ya está.'],
    ['El Guernica y el Reina Sofía', 'cultura', 'fuera', 1, 'Cierra los martes. Tiene horas gratis con reserva.'],
    ['Elegir nuestro cuadro favorito en el Thyssen', 'cultura romantico', 'fuera', 1, 'Los lunes de 12 a 16 h es gratis.'],
    ['Casa de Lope de Vega y vinos por Las Letras', 'cultura comer', 'fuera', 1, 'Mirad antes cómo reservar la visita.'],
    ['Palacio Real y jardines de Sabatini', 'cultura romantico', 'fuera', 1, 'Entre semana tiene horas gratis para ciudadanos de la UE.'],
    ['Peli en versión original en un cine pequeño', 'cultura tranqui', 'fuera', 1],
    ['Regalarnos un libro en una librería con café', 'tranqui romantico', 'fuera', 1, 'Cada uno elige el del otro.'],
    ['Chocolate con churros', 'comer tranqui', 'fuera', 1],
    ['Tarde en un café de los de toda la vida', 'tranqui comer', 'fuera', 1, 'El Comercial o el Manuela, por ejemplo.'],
    ['Café con juegos de mesa', 'picarse tranqui', 'fuera', 1, 'Café Manuela o Estar Café en Malasaña; Replay o El Tren en Argüelles.'],
    ['Merendar rodeados de gatos', 'tranqui ocio', 'fuera', 1, 'La Gatoteca, un café con gatos en adopción.'],
    ['Máquinas recreativas de los 80', 'picarse ocio', 'fuera', 1, 'Rockade, en la calle del Almendro, La Latina.'],
    ['Realidad virtual los dos a la vez', 'picarse ocio', 'fuera', 2, 'Virtual Arena, en Delicias.'],
    ['Patinar y cenar una hamburguesa', 'ocio picarse', 'fuera', 1, 'Rolling Dance & Burger, por Plaza de Castilla.'],
    ['Crear nuestro propio perfume', 'romantico cultura', 'fuera', 2, 'Taller de unas dos horas en Le Secret du Marais, calle Hortaleza 75.'],
    ['Taller de velas', 'romantico tranqui', 'fuera', 1, 'Oh Lala Candles, con café incluido.'],
    ['Convertir un trasto en una lámpara', 'cultura ocio', 'fuera', 2, 'Taller de Luciolé, calle Hortaleza 106.'],
    ['Aprender a hacer cócteles', 'comer ocio', 'igual', 1, 'En casa con un vídeo o en un taller con barman. También los hay sin alcohol.'],
    ['El Rastro y tapas por La Latina', 'ocio comer', 'fuera', 1, 'Domingos y festivos por la mañana.'],
    ['Buscar grafitis por Lavapiés y cenar allí', 'cultura comer', 'fuera', 1],
    ['Picoteo en el Mercado de San Miguel', 'comer', 'fuera', 2],
    ['Cenar en una cueva de ladrillo', 'comer romantico', 'fuera', 2, 'Hay varias en el Barrio de las Letras.'],
    ['Ver las estrellas en el Planetario', 'cultura romantico', 'fuera', 1, 'Mirad antes el horario de las sesiones.'],
    ['Tour del Bernabéu o del Metropolitano', 'ocio', 'fuera', 2],
    ['Trenes antiguos en el Museo del Ferrocarril', 'cultura', 'fuera', 1, 'En la vieja estación de Delicias.'],
    ['Los frescos de Goya y paseo por Madrid Río', 'cultura tranqui', 'fuera', 0, 'Ermita de San Antonio de la Florida. Gratis; cierra los lunes.'],

    // A un paso de Madrid, para ir y volver en el día.
    ['La Pedriza y la Charca Verde', 'aventura escapada', 'fuera', 0, 'Manzanares el Real. Hay cupo de coches: madrugad o id en el 724 desde Plaza de Castilla.'],
    ['Cascada del Purgatorio', 'aventura escapada', 'fuera', 0, 'Rascafría, 10 o 12 km. Mejor después de lluvias. Aparcar en Las Presillas se paga.'],
    ['Laguna Grande de Peñalara', 'aventura escapada', 'fuera', 0, 'Desde el puerto de Cotos. Abrigo también en verano.'],
    ['Calzada romana de la Fuenfría', 'aventura', 'fuera', 0, 'En Cercedilla, se llega en Cercanías. En Las Dehesas se aparca con reserva.'],
    ['Camino Schmid entre pinos', 'aventura', 'fuera', 0, 'Del puerto de Navacerrada a la Fuenfría, unos 12 km.'],
    ['Hayedo de Montejo', 'aventura romantico escapada', 'fuera', 0, 'Solo con guía y pase gratuito, que va por sorteo. Lo mejor, de mediados de octubre a noviembre.'],
    ['Chorrera de Mojonavalle', 'aventura', 'fuera', 0, 'Puerto de Canencia. Circular de unas dos horas con cascada.'],
    ['Bosque Finlandés de Rascafría', 'romantico aventura', 'fuera', 0, 'Paseo fácil de 6 km. Muy bonito en otoño e invierno.'],
    ['Pontón de la Oliva y comer en Patones de Arriba', 'aventura comer', 'fuera', 1, 'Paseo fácil junto al Lozoya y pueblo de piedra.'],
    ['Las cárcavas de Valdepeñas de la Sierra', 'aventura', 'fuera', 0, 'Guadalajara. Tierra roja con forma de chimeneas de hadas.'],
    ['Ruta de las Caras de Buendía', 'aventura cultura escapada', 'fuera', 0, 'Cuenca. Caras talladas en la roca, a unos 130 km.'],
    ['Comer en la plaza de Chinchón', 'comer escapada', 'fuera', 1, 'Soportales y balcones de madera, a 45 km.'],
    ['Buitrago del Lozoya', 'escapada cultura', 'fuera', 1, 'Pueblo amurallado en un meandro del río.'],
    ['Segovia: acueducto y buena comida', 'escapada comer', 'fuera', 2, 'Muy a mano en tren.'],
    ['Toledo sin prisas', 'escapada cultura', 'fuera', 1, 'Muy a mano en tren. Quedaos hasta que anochezca.'],
    ['Aranjuez: palacio y jardines', 'escapada romantico', 'fuera', 1, 'Se llega en Cercanías.'],
    ['El Escorial y subir al monte Abantos', 'escapada cultura aventura', 'fuera', 1],

    // Para un finde por España.
    ['Finde en Cuenca', 'escapada romantico', 'fuera', 2, 'Casas Colgadas y hoces. A menos de dos horas.'],
    ['Finde en Sigüenza', 'escapada romantico', 'fuera', 2, 'Guadalajara. Castillo y casco medieval, a menos de dos horas.'],
    ['Finde en Alcalá del Júcar', 'escapada aventura', 'fuera', 2, 'Albacete. Un pueblo subido a la roca, con el río alrededor.'],
    ['Finde en Salamanca', 'escapada comer', 'fuera', 2, 'La piedra dorada al atardecer y tapas de noche.'],
    ['Finde en León', 'escapada comer', 'fuera', 2, 'Catedral, callejones y tapas.'],
    ['La Alberca y Mogarraz', 'escapada tranqui', 'fuera', 2, 'Pueblos de piedra y madera en la Sierra de Francia, Salamanca.'],
    ['Puebla de Sanabria', 'escapada tranqui', 'fuera', 2, 'Zamora. Castillo en lo alto, calles de piedra y el lago cerca.'],
    ['Finde en Córdoba', 'escapada cultura', 'fuera', 2, 'La Mezquita, el Alcázar y tapas.'],
    ['Finde en Sevilla', 'escapada comer', 'fuera', 2, 'Tapas de día y flamenco de noche.'],
    ['Finde en Granada', 'escapada cultura romantico', 'fuera', 2, 'Primero las entradas de la Alhambra, que se agotan, y luego el viaje.'],
    ['Ronda y el Puente Nuevo', 'escapada romantico', 'fuera', 2, 'Málaga. Miradores sobre el tajo y viñedos cerca.'],
    ['Tarifa, con África enfrente', 'escapada aventura', 'fuera', 2, 'Cádiz. Playas, callejuelas y viento.'],
    ['Finde en Cartagena', 'escapada cultura', 'fuera', 2, 'Murcia. Casco histórico y playa.'],
    ['San Sebastián de pintxos', 'escapada comer', 'fuera', 2, 'Paseo por la playa y de bar en bar.'],
    ['Laguardia y una bodega', 'escapada comer romantico', 'fuera', 2, 'Álava. Pueblo amurallado sin coches, entre viñas.'],
    ['Potes y los Picos de Europa', 'escapada aventura', 'fuera', 2, 'Cantabria. Queserías, puentes medievales y cena junto al río.'],
    ['Santillana del Mar y San Vicente de la Barquera', 'escapada tranqui', 'fuera', 2, 'Cantabria.'],
    ['Marisco en el puerto de Cudillero', 'escapada comer', 'fuera', 2, 'Asturias. Casas de colores sobre el puerto.'],
    ['Ribadeo y la playa de las Catedrales', 'escapada aventura', 'fuera', 2, 'Lugo. Se ve con marea baja: mirad la hora y si hace falta reserva.'],
    ['Cadaqués y la casa de Dalí', 'escapada cultura', 'fuera', 2, 'Girona. La casa está en Portlligat y se visita con reserva.'],
    ['Besalú y Castellfollit de la Roca', 'escapada romantico', 'fuera', 2, 'Girona. Un puente medieval y un pueblo al borde de un barranco.'],
    ['Valldemossa y el tranvía de Sóller', 'escapada romantico', 'fuera', 2, 'Mallorca.']
  ];
  /** Las ideas de partida con id fijo: al juntar copias de dos móviles no se duplican. */
  function semilla() {
    return SEMILLA.map(function (x, i) {
      return { id: 'i_base' + String(i + 1).padStart(2, '0'), texto: x[0], moods: x[1].split(' ').map(function (m) { return 'm_' + m; }), donde: x[2], coste: x[3], notas: x[4] || '', creado: 1, editado: 1 };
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
    VERSION: VERSION, BUILD_DATE: BUILD_DATE, CACHE_PREFIX: CACHE_PREFIX, WEB: WEB, REPO: REPO,
    TONOS: TONOS, MOODS: MOODS, DONDE: DONDE, COSTES: COSTES, semilla: semilla, de: de, ids: ids,
    clave: clave, hoy: hoy, fecha: fecha, sumar: sumar, entre: entre, diasDesde: diasDesde, hace: hace, fechaCorta: fechaCorta, dia: dia, elDia: elDia, mes: mes,
    sinAcentos: sinAcentos, contar: contar, primerEmoji: primerEmoji, tamano: tamano, id: id,
    el: el, poner: poner, esTactil: esTactil, sinMovimiento: sinMovimiento
  };
})();
