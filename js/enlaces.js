/* ============================================================
   enlaces.js — cada uno en su móvil, sin servidor. Hay tres enlaces:
     #partida=…  las ideas y los moods de uno, para que elija el otro
     #plan=…     un plan: la respuesta a una partida o una propuesta
     #clave=…    conecta los dos móviles, para las sorpresas (sorpresas.js)
   Todo va detrás de «#», que el navegador no manda a ninguna parte:
   solo lo ve quien tiene el enlace.
   Forma: 1 (formato) + c|p (comprimido o no) + base64url + z (final,
   para notar si ha llegado cortado).
   ============================================================ */
window.PL = window.PL || {};
PL.enlaces = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, C = PL.calc, UI = PL.ui, el = U.el;
  const FORMATO = 1, FIN = 'z', ENLACE = /#(partida|plan|clave)=(\d+)([cp])([\w-]+)/;
  // Marcas de una idea dentro de la partida. Se suman.
  const VA = 1, PROXIMA = 2, RECIENTE = 4;

  /* ── Texto ⇄ enlace ────────────────────────────────────── */
  /** La dirección de la app. Abierta con doble clic no vale para otro móvil: se usa la publicada. */
  function casa() { return location.protocol === 'file:' ? U.WEB : location.origin + location.pathname.replace(/index\.html$/, ''); }
  function aBytes(o) { return new TextEncoder().encode(JSON.stringify(o)); }
  /** Bytes ⇄ base64url */
  function aTexto(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deTexto(t) { return Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
  function componer(tipo, modo, bytes) { return casa() + '#' + tipo + '=' + FORMATO + modo + aTexto(bytes) + FIN; }
  function pasarPor(bytes, Clase) {
    return new Response(new Blob([bytes]).stream().pipeThrough(new Clase('deflate'))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function hay(texto) { return ENLACE.test(texto || ''); }
  /** Busca el enlace en un texto (vale el mensaje entero) y lo abre. → promesa con la partida o el plan, ya saneados */
  function leer(texto) {
    const m = ENLACE.exec(texto || '');
    function mal(t) { return Promise.reject(new Error(t)); }
    const roto = 'El enlace ha llegado cortado. Pide que te lo mande otra vez.';
    if (!m) return mal('Ahí no hay ningún enlace de Planes.');
    if (Number(m[2]) > FORMATO) return mal('Este enlace es de una versión más nueva de Planes. Recarga la app y vuelve a abrirlo.');
    if (m[4].slice(-1) !== FIN) return mal(roto);
    if (m[3] === 'c' && !window.DecompressionStream) return mal('Este navegador es demasiado antiguo para abrir la partida. Actualízalo.');
    return Promise.resolve().then(function () {
      const b = deTexto(m[4].slice(0, -1));
      return m[3] === 'c' ? pasarPor(b, window.DecompressionStream) : b;
    }).then(function (b) {
      const o = JSON.parse(new TextDecoder().decode(b));
      return m[1] === 'partida' ? leerPartida(o) : m[1] === 'plan' ? leerPlan(o) : leerClave(o);
    }).catch(function (e) { console.error(e); throw new Error(roto); });
  }

  /* ── Moods: los de partida van solo con su id ──────────── */
  function lista(v) { return Array.isArray(v) ? v : []; }
  function nombre(v) { return typeof v === 'string' ? v.trim().slice(0, 30) : ''; }
  function deMood(m) {
    const b = U.MOODS.find(function (x) { return x.id === m.id; });
    return b && b.nombre === m.nombre && b.emoji === m.emoji && b.tono === m.tono ? m.id : [m.id, m.nombre, m.emoji, m.tono];
  }
  function aMood(x) {
    const b = Array.isArray(x) ? { id: x[0], nombre: x[1], emoji: x[2], tono: x[3] } : U.MOODS.find(function (m) { return m.id === x; });
    return b ? S.sanear('moods', b) : null;
  }

  /* ── La partida ────────────────────────────────────────────
     Las ideas de partida sin tocar son una cifra cada una, porque los
     dos móviles las tienen: por eso no se pueden reordenar ni cambiar
     en utils.js, solo añadir al final. Las demás van enteras, menos
     las notas. */
  function jugables() { return S.lista('ideas').filter(function (i) { return S.moodsDe(i.moods).length; }); }
  function igual(a, b) { return a.texto === b.texto && a.donde === b.donde && a.coste === b.coste && a.moods.join() === b.moods.join(); }
  /** op: { fecha, de, para } → promesa con el enlace */
  function dePartida(op) {
    const moods = S.lista('moods'), semilla = U.semilla(), marcas = semilla.map(function () { return 0; }), sueltas = [];
    const poco = C.hechasHacePoco(S.lista('planes'), U.hoy());
    jugables().forEach(function (i) {
      const marca = VA + (i.proxima ? PROXIMA : 0) + (poco[i.id] ? RECIENTE : 0), n = semilla.findIndex(function (s) { return s.id === i.id; });
      if (n >= 0 && igual(semilla[n], i)) marcas[n] = marca;
      else sueltas.push([i.id, i.texto, S.moodsDe(i.moods).map(function (m) { return moods.indexOf(m); }), U.ids(U.DONDE).indexOf(i.donde), i.coste, marca]);
    });
    const b = aBytes({ f: op.fecha, de: op.de, pa: op.para, t: S.ajustes.tiempo, m: moods.map(deMood), b: marcas.join(''), i: sueltas });
    return window.CompressionStream ? pasarPor(b, window.CompressionStream).then(function (c) { return componer('partida', 'c', c); }) : Promise.resolve(componer('partida', 'p', b));
  }
  function leerPartida(o) {
    const moods = lista(o.m).map(aMood), marcas = String(o.b || ''), ideas = [], hoy = U.hoy();
    function meter(x, marca) {
      x = S.sanear('ideas', x);
      x.moods = x.moods.filter(function (id) { return moods.some(function (m) { return m && m.id === id; }); });
      if (!(marca & VA) || !x.texto || !x.moods.length) return;
      x.proxima = !!(marca & PROXIMA);
      x.reciente = !!(marca & RECIENTE);
      ideas.push(x);
    }
    U.semilla().forEach(function (s, n) { meter(s, Number(marcas.charAt(n)) || 0); });
    lista(o.i).filter(Array.isArray).forEach(function (x) {
      meter({ id: x[0], texto: x[1], moods: lista(x[2]).map(function (n) { return moods[n] && moods[n].id; }), donde: (U.DONDE[x[3]] || {}).id, coste: x[4] }, Number(x[5]) || 0);
    });
    return { tipo: 'partida', fecha: U.fecha(o.f) && o.f > hoy ? o.f : hoy, de: nombre(o.de), para: nombre(o.pa), tiempo: S.TIEMPOS.indexOf(o.t) >= 0 ? o.t : 20, moods: moods.filter(Boolean), ideas: ideas };
  }

  /* ── El plan ───────────────────────────────────────────────
     Va sin comprimir: así el enlace sale en el mismo toque. Lleva el
     id del plan, que es el mismo en los dos móviles. */
  /** op: { de, respuesta: viene de una partida, moods: los que eligió, gustan: ids de ideas } */
  function dePlan(p, op) {
    return componer('plan', 'p', aBytes({ i: p.id, x: p.texto, m: S.moodsDe(p.moods).map(deMood), f: p.fecha, h: p.hora || undefined, n: p.notas || undefined, a: p.idea || undefined,
      j: p.jugado ? 1 : undefined, de: op.de || undefined, r: op.respuesta ? 1 : undefined, q: op.moods && op.moods.map(deMood), g: op.gustan }));
  }
  function leerPlan(o) {
    const moods = lista(o.m).map(aMood).filter(Boolean);
    const p = S.sanear('planes', { id: o.i, texto: o.x, moods: moods.map(function (m) { return m.id; }), fecha: o.f, hora: o.h, notas: o.n, idea: o.a, jugado: o.j === 1 });
    if (!p.texto || p.id !== o.i) throw new Error('Plan sin texto o sin id');
    return { tipo: 'plan', plan: p, moods: moods, de: nombre(o.de), respuesta: o.r === 1, elegidos: lista(o.q).map(aMood).filter(Boolean), gustan: lista(o.g).filter(function (id) { return typeof id === 'string'; }).slice(0, 8) };
  }

  /* ── La clave de las sorpresas ─────────────────────────── */
  function deClave(clave) { return componer('clave', 'p', aBytes({ k: clave, de: S.ajustes.yo || undefined, pa: S.ajustes.nombre || undefined })); }
  function leerClave(o) {
    if (!/^[\w-]{43}$/.test(o.k)) throw new Error('Clave rota');
    return { tipo: 'clave', clave: o.k, de: nombre(o.de), para: nombre(o.pa) };
  }

  /* ── Mandar ────────────────────────────────────────────── */
  function comparte() { return U.esTactil() && !!navigator.share; }
  /** En el móvil abre el menú de compartir; en el PC copia. Llamar en el mismo toque. → promesa: ¿ha salido? */
  function dar(texto, url) {
    if (!comparte()) return copiar(url);
    // Mensaje y enlace en un solo texto: por separado, algunas apps se quedan solo con uno.
    return navigator.share({ text: texto + '\n' + url }).then(function () { return true; }, function (e) { return e && e.name === 'AbortError' ? false : copiar(url); });
  }
  function copiar(url) {
    return Promise.resolve().then(function () { return navigator.clipboard.writeText(url); })
      .then(function () { UI.avisar('Enlace copiado. Pégalo en vuestro chat.'); return true; }, function () { return aMano(url); });
  }
  /** Si el navegador no deja copiar, el enlace a la vista. */
  function aMano(url) {
    return new Promise(function (ok) {
      const t = el('textarea', { class: 'entrada', rows: 5, readonly: true, 'aria-label': 'Enlace', value: url, onfocus: function () { t.select(); } });
      UI.abrir({ titulo: 'Copia el enlace', clase: 'ventana--corta', cuerpo: t, alCerrar: function () { ok(true); } });
      t.focus();
    });
  }
  /** Los botones de mandar. hacer(solo copiar) */
  function botones(hacer, clase) {
    const si = comparte();
    return [UI.boton('Copiar enlace', { icono: 'copiar', clase: (clase || '') + (si ? '' : ' btn--fuerte'), onclick: function () { hacer(true); } }),
      si && UI.boton('Mandar', { icono: 'compartir', clase: (clase || '') + ' btn--fuerte', onclick: function () { hacer(false); } })];
  }

  /** La ventana para mandarle la partida. */
  function mandarPartida(fecha) {
    if (jugables().length < 2) { UI.avisar('Hacen falta al menos dos ideas con mood. Añádelas en Ideas.', { tipo: 'mal' }); return; }
    let url = '', turno = 0;
    const dia = UI.campoTexto('¿Para qué día?', fecha || U.hoy(), { tipo: 'date' }), yo = UI.campoTexto('Tu nombre', S.ajustes.yo, { max: 30 }), suyo = UI.campoTexto('Su nombre', S.ajustes.nombre, { max: 30 });
    dia.control.min = U.hoy();
    const bs = botones(mandar).filter(Boolean);
    const f = el('div', { class: 'formulario', oninput: preparar }, el('p', { class: 'texto', text: 'Se abre en su móvil con tus ' + jugables().length + ' ideas, elige según su mood y te manda lo que ha salido. No hace falta que tenga la app.' }),
      dia, el('div', { class: 'dos' }, yo, suyo), location.protocol === 'file:' && el('p', { class: 'nota', text: 'La has abierto como archivo: el enlace lleva a la versión publicada, así que antes hay que publicarla.' }));
    const v = UI.abrir({ titulo: 'Mandar partida', clase: 'ventana--corta', cuerpo: f, pie: bs });
    function listo(si) { bs.forEach(function (b) { b.disabled = !si; }); }
    // El enlace se prepara antes: al tocar «Mandar» ya no se puede esperar a nada.
    function preparar() {
      const n = ++turno, d = dia.leer();
      if (!U.fecha(d) || d < U.hoy()) { url = ''; listo(false); return; }
      dePartida({ fecha: d, de: yo.leer().trim(), para: suyo.leer().trim() }).then(function (u) { if (n === turno) { url = u; listo(true); } });
    }
    function mandar(copia) {
      if (!url) return;
      const n = suyo.leer().trim(), t = (n ? n + ', ¿qué' : '¿Qué') + ' te apetece hacer ' + U.elDia(dia.leer()) + '? Elige tú el plan:';
      (copia ? copiar(url) : dar(t, url)).then(function (si) { if (si) v.cerrar(true); });
      if (yo.leer().trim() !== S.ajustes.yo || n !== S.ajustes.nombre) S.ajuste({ yo: yo.leer(), nombre: suyo.leer() });
    }
    listo(false);
    preparar();
  }

  /** Manda un plan. op: lo de dePlan y además copiar: true. → promesa: ¿ha salido? */
  function mandarPlan(p, op) {
    op = Object.assign({ de: S.ajustes.yo }, op);
    const url = dePlan(p, op), que = '«' + p.texto + '», para ' + U.elDia(p.fecha);
    return op.copiar ? copiar(url) : dar(op.respuesta ? 'Ya he elegido: ' + que + '. Apúntalo:' : '¿Qué te parece? ' + que + ':', url);
  }

  /* ── Recibir ───────────────────────────────────────────── */
  /** Abre lo que venga en el enlace: juega la partida o enseña el plan. */
  function abrir(texto) {
    return leer(texto).then(function (d) { if (d.tipo === 'partida') PL.jugar.invitado(d); else if (d.tipo === 'plan') recibirPlan(d); else PL.sorpresas.conectar(d); return true; },
      function (e) { UI.avisar(e.message, { tipo: 'mal', ms: 9000 }); return false; });
  }
  function recibirPlan(d) {
    const p = d.plan, mio = S.ver('planes', p.id), esta = mio && !mio.borrado, idea = S.ver('ideas', p.idea);
    const mismo = esta && mio.texto === p.texto && mio.fecha === p.fecha && mio.hora === p.hora && (!p.notas || mio.notas === p.notas);
    const nada = esta && (mio.hecho || mismo), quien = d.de || 'Tu pareja';
    const gustan = d.gustan.map(function (id) { return S.ver('ideas', id); }).filter(function (i) { return i && !i.borrado; });
    if (!p.notas) p.notas = (mio && mio.notas) || (idea && idea.notas) || '';
    function ir() { v.cerrar(true).then(function () { location.hash = nada && mio.hecho ? '#historico' : '#dias'; }); }
    const v = UI.abrir({
      titulo: quien + (d.respuesta ? ' ha elegido' : ' te propone un plan'), clase: 'ventana--corta',
      cuerpo: el('div', { class: 'llega' }, el('span', { class: 'resultado__emoji', 'aria-hidden': 'true', text: (d.elegidos.concat(d.moods).find(function (m) { return p.moods.indexOf(m.id) >= 0; }) || {}).emoji || '✨' }),
        el('h1', { text: p.texto }), el('p', { class: 'llega__dia', text: U.dia(p.fecha) + (p.hora ? ', a las ' + p.hora : '') }),
        d.elegidos.length > 0 && el('p', { class: 'texto', text: 'Su mood: ' + d.elegidos.map(function (m) { return m.nombre; }).join(', ') }),
        p.notas && el('p', { class: 'nota', text: p.notas }),
        gustan.length > 0 && el('p', { class: 'texto', text: 'Para la próxima le gustan: ' + gustan.map(function (i) { return i.texto; }).join(' · ') }),
        esta && el('p', { class: 'nota', text: mio.hecho ? 'Este plan ya está en vuestro histórico.' : mismo ? 'Ya lo tienes apuntado.' : 'Lo tienes apuntado de otra forma: «' + mio.texto + '», ' + U.dia(mio.fecha).toLowerCase() + (mio.hora ? ', a las ' + mio.hora : '') + '.' })),
      pie: nada ? UI.boton('Verlo', { clase: 'btn--fuerte', onclick: ir }) : [UI.boton('Ahora no', { onclick: function () { v.cerrar(); } }),
        UI.boton(esta ? 'Cambiarlo' : 'Apuntar', { clase: 'btn--fuerte', onclick: function () {
          S.recibir({ plan: p, moods: d.moods, gustan: gustan });
          UI.avisar('Apuntado para ' + U.elDia(p.fecha) + '.');
          ir();
        } })]
    });
  }

  return { hay: hay, leer: leer, abrir: abrir, dePartida: dePartida, dePlan: dePlan, mandarPartida: mandarPartida, mandarPlan: mandarPlan, botones: botones,
    deClave: deClave, dar: dar, copiar: copiar, aTexto: aTexto, deTexto: deTexto };
})();
