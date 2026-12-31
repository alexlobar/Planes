/* ============================================================
   jugar.js — el juego. Se eligen los moods del día, dos preguntas
   rápidas y luego rondas de cuatro ideas contrarreloj. Lo que gana
   cada ronda llega a la final, y de la final sale el plan.
   Se juega con las ideas de aquí o con las de una partida que llega
   por enlace (invitado); entonces el plan vuelve a quien la mandó.
   ============================================================ */
window.PL = window.PL || {};
PL.jugar = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, C = PL.calc, UI = PL.ui, el = U.el;
  const MAX_MOODS = 3;
  let sitio = null, elegidos = [], para = null;      // para: el día al que irá el plan; null = hoy

  /* ── Pantalla: elegir mood ─────────────────────────────── */
  function montar(main) {
    sitio = el('div', { class: 'jugar' });
    main.appendChild(sitio);
    pintar();
  }
  function pintar() {
    if (!sitio) return;
    if (para && para < U.hoy()) para = null;
    const moods = S.lista('moods');
    elegidos = elegidos.filter(function (id) { return moods.some(function (m) { return m.id === id; }); });

    const dudas = C.agenda(S.lista('planes'), [], U.hoy()).dudas, deHoy = S.lista('planes').filter(function (p) { return p.fecha === U.hoy() && !p.hecho; });
    const jugar = UI.boton('¡A jugar!', { clase: 'btn--fuerte btn--grande', desactivado: !elegidos.length, onclick: function () { empezar(elegidos.slice()); } });

    sitio.replaceChildren();
    U.poner(sitio, [
      dudas.length > 0 && el('section', { class: 'tarjeta' }, el('h2', { text: '¿Lo hicisteis?' }), el('ul', { class: 'planes' }, dudas.slice(0, 2).map(function (p) { return PL.planes.fila(p, { duda: true, fecha: true }); })),
        dudas.length > 2 && el('a', { href: '#dias', text: 'Ver los ' + dudas.length })),
      deHoy.length > 0 && !para && el('section', { class: 'tarjeta' }, el('h2', { text: 'Hoy toca' }), el('ul', { class: 'planes' }, deHoy.map(function (p) { return PL.planes.fila(p); }))),
      el('header', { class: 'jugar__cabeza' }, el('h1', { text: pregunta('', para) }),
        el('p', { class: 'texto', text: 'Elige hasta tres moods y juega aquí, o que elija ' + (S.ajustes.nombre || 'tu pareja') + ' en su móvil.' }),
        el('div', { class: 'fila' }, UI.boton('Mandar partida', { icono: 'compartir', onclick: function () { PL.enlaces.mandarPartida(para); } }),
          para && UI.boton('Mejor para hoy', { onclick: function () { para = null; pintar(); } }))),
      rejilla(moods, S.lista('ideas'), elegidos, function () { jugar.disabled = !elegidos.length; }),
      el('div', { class: 'jugar__pie' }, UI.boton('Sorpréndeme', { icono: 'azar', onclick: function () { empezar(moods.map(function (m) { return m.id; })); } }), jugar),
      PL.copias.aviso()
    ]);
  }
  /** «¿Qué te apetece hoy?», con el nombre y el día si los hay. */
  function pregunta(nombre, dia) {
    const t = dia ? 'ué hacemos ' + U.elDia(dia) + '?' : 'ué te apetece hoy?';
    return nombre ? nombre + ', ¿q' + t : '¿Q' + t;
  }
  /** Los botones de mood. Cambia la lista marcados y avisa con alCambiar. */
  function rejilla(moods, ideas, marcados, alCambiar) {
    const bs = moods.map(function (m) {
      const n = ideas.filter(function (i) { return i.moods.indexOf(m.id) >= 0; }).length;
      return el('button', { type: 'button', class: 'mood tono-' + m.tono, onclick: function () { tocar(m.id); } },
        el('span', { class: 'mood__emoji', 'aria-hidden': 'true', text: m.emoji }), el('span', { class: 'mood__nombre', text: m.nombre }), el('span', { class: 'mood__n', text: U.contar(n, 'idea', 'ideas') }));
    });
    function marcar() {
      bs.forEach(function (b, i) {
        const si = marcados.indexOf(moods[i].id) >= 0;
        b.setAttribute('aria-pressed', String(si));
        b.classList.toggle('es-llena', !si && marcados.length >= MAX_MOODS);
      });
    }
    function tocar(id) {
      const i = marcados.indexOf(id);
      if (i >= 0) marcados.splice(i, 1);
      else if (marcados.length < MAX_MOODS) marcados.push(id);
      else { UI.avisar('Tres moods como mucho. Quita uno para poner otro.'); return; }
      marcar();
      alCambiar();
    }
    marcar();
    return el('div', { class: 'moods', role: 'group', 'aria-label': 'Moods' }, bs);
  }
  /** Desde Días: «Elegir jugando» para un día concreto. */
  function paraElDia(fecha) {
    para = fecha === U.hoy() ? null : fecha;
    if (location.hash === '#jugar') pintar(); else location.hash = '#jugar';
  }

  /* ── Sonido: cuatro pitidos, sin ficheros ──────────────── */
  let audio = null;
  function pitar(notas) {
    if (!S.ajustes.sonido) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      notas.forEach(function (n, i) {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.11;
        o.type = 'triangle';
        o.frequency.value = n;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 0.22);
      });
    } catch (e) { /* sin sonido se juega igual */ }
  }

  /* ── La partida ────────────────────────────────────────── */
  /** Una partida que ha llegado por enlace: la de PL.enlaces.leer. */
  function invitado(mazo) { empezar(null, mazo); }
  function empezar(moods, mazo) {
    const cuerpo = el('div', { class: 'escena' }), dia = mazo ? mazo.fecha : para || U.hoy(), quien = (mazo && mazo.de) || 'tu pareja';
    const tiempo = mazo ? mazo.tiempo : S.ajustes.tiempo, marcados = [], gustan = {};
    function ideas() { return mazo ? mazo.ideas : S.lista('ideas'); }
    function moodsDe(ids) { return mazo ? mazo.moods.filter(function (m) { return ids.indexOf(m.id) >= 0; }) : S.moodsDe(ids); }
    let donde = 'igual', coste = 2, rondas = [], ganadoras = [], ronda = 0, dejar = false, viva = true, reloj = null, teclas = [];

    const v = UI.abrir({
      titulo: 'Planes', clase: 'ventana--juego', cuerpo: cuerpo,
      sucio: function () { return !dejar; },
      salir: { titulo: '¿Dejar la partida?', texto: mazo ? 'Para volver a jugarla, abre otra vez el enlace.' : 'No se apuntará ningún plan.', si: 'Dejarla', no: 'Seguir' },
      alCerrar: function () { viva = false; parar(); document.removeEventListener('keydown', tecla); }
    });
    document.addEventListener('keydown', tecla);
    function tecla(e) {
      const n = Number(e.key) - 1;
      if (!v.capa.inert && !e.ctrlKey && !e.altKey && !e.metaKey && teclas[n]) { e.preventDefault(); teclas[n].click(); }
    }
    function parar() { clearInterval(reloj); reloj = null; }

    /**
     * Una pregunta con sus fichas de colores.
     * op: { titulo, pregunta, fichas: [{ texto, emoji }], alElegir(i), tiempo (segundos), pasar: { texto, hacer } }
     */
    function preguntar(op) {
      parar();
      v.titular(op.titulo);
      let hecho = false;
      const marca = op.tiempo && el('span', { class: 'cuenta', text: op.tiempo, 'aria-hidden': 'true' }), barra = op.tiempo && el('i', {});
      const h = el('h1', { class: 'escena__pregunta', tabindex: '-1', text: op.pregunta });
      const bs = op.fichas.map(function (f, i) {
        return el('button', { type: 'button', class: 'ficha ficha--' + i % 4, style: { '--i': i }, onclick: function () { elegir(i); } },
          PL.iconos.forma(i), el('span', { class: 'ficha__texto', text: f.texto }), f.emoji && el('span', { class: 'ficha__emoji', 'aria-hidden': 'true', text: f.emoji }));
      });
      const pasar = op.pasar && UI.boton(op.pasar.texto, { clase: 'btn--liso', onclick: function () { if (hecho) return; hecho = true; parar(); op.pasar.hacer(); } });
      teclas = bs;
      cuerpo.replaceChildren(el('div', { class: 'escena__cabeza' }, h, marca), el('div', { class: 'tiempo' + (op.tiempo ? '' : ' tiempo--sin') }, barra),
        el('div', { class: 'fichas fichas--' + bs.length }, bs), el('div', { class: 'escena__pie' }, pasar));
      h.focus({ preventScroll: true });

      function elegir(i, azar) {
        if (hecho) return;
        hecho = true;
        parar();
        bs.forEach(function (b, j) { b.classList.add(j === i ? 'es-elegida' : 'es-fuera'); });
        if (azar) h.textContent = '¡Tiempo! Elige el azar';
        pitar(azar ? [330, 262] : [523, 784]);
        setTimeout(function () { if (viva) op.alElegir(i); }, azar ? 1500 : 650);
      }
      if (op.tiempo) {
        const total = op.tiempo * 1000;
        let queda = total, antes = performance.now(), dicho = op.tiempo;
        reloj = setInterval(function () {
          const ahora = performance.now();
          // Con la app en segundo plano o preguntando si se sale, el tiempo no corre.
          if (!document.hidden && !v.capa.inert) queda -= ahora - antes;
          antes = ahora;
          const s = Math.max(0, Math.ceil(queda / 1000));
          barra.style.transform = 'scaleX(' + Math.max(0, queda / total) + ')';
          if (s !== dicho) { dicho = s; marca.textContent = s; marca.classList.toggle('es-poco', s <= 5); if (s <= 3 && s > 0) pitar([440]); }
          if (queda <= 0) elegir(Math.floor(Math.random() * bs.length), true);
        }, 100);
      }
    }
    /** Pantalla con un mensaje y botones. */
    function decir(titulo, hijos) {
      parar();
      teclas = [];
      cuerpo.replaceChildren(el('div', { class: 'escena__centro' }, el('h1', { class: 'escena__pregunta', tabindex: '-1', text: titulo }), hijos));
      cuerpo.querySelector('h1').focus({ preventScroll: true });
    }

    /** Solo en la partida que llega por enlace: el mood se elige aquí dentro. */
    function elegirMood() {
      parar();
      teclas = [];
      v.titular(mazo.de ? 'Partida de ' + mazo.de : 'Te toca elegir');
      function jugar(ids) { moods = ids; sitioDelPlan(); }
      const ya = UI.boton('¡A jugar!', { clase: 'btn--fuerte btn--grande', desactivado: !marcados.length, onclick: function () { jugar(marcados.slice()); } });
      cuerpo.replaceChildren(el('h1', { class: 'escena__pregunta', tabindex: '-1', text: pregunta(mazo.para, dia === U.hoy() ? null : dia) }),
        el('p', { class: 'texto', text: 'Elige hasta tres moods y juega. Al acabar le mandas a ' + quien + ' lo que ha salido.' }),
        rejilla(mazo.moods, mazo.ideas, marcados, function () { ya.disabled = !marcados.length; }),
        el('div', { class: 'jugar__pie' }, UI.boton('Sorpréndeme', { icono: 'azar', onclick: function () { jugar(mazo.moods.map(function (m) { return m.id; })); } }), ya));
      cuerpo.querySelector('h1').focus({ preventScroll: true });
    }
    function sitioDelPlan() {
      const fichas = [{ texto: 'En casa', id: 'casa' }, { texto: 'Salimos', id: 'fuera' }, { texto: 'Me da igual', id: 'igual' }];
      preguntar({ titulo: 'Para empezar', pregunta: '¿Casa o calle?', fichas: fichas, alElegir: function (i) { donde = fichas[i].id; dinero(); } });
    }
    function dinero() {
      preguntar({ titulo: 'Para empezar', pregunta: '¿Cuánto gastamos?', fichas: [{ texto: 'Nada' }, { texto: 'Poquito' }, { texto: 'Hoy, un capricho' }], alElegir: function (i) { coste = i; repartir(); } });
    }
    function repartir() {
      const r = C.candidatas(ideas(), { moods: moods, donde: donde, coste: coste });
      if (r.lista.length < 2) {
        if (mazo) { UI.avisar('Con ese mood no hay ideas para jugar. Elige otro o alguno más.'); elegirMood(); return; }
        dejar = true;
        decir(r.lista.length ? 'Solo hay una idea con ese mood' : 'No hay ideas con ese mood', [el('p', { class: 'texto', text: 'Hacen falta al menos dos para jugar.' }),
          UI.boton('Añadir ideas', { clase: 'btn--fuerte btn--grande', onclick: function () { v.cerrar(true).then(function () { location.hash = '#ideas'; }); } })]);
        return;
      }
      rondas = C.repartir(C.sortear(r.lista, S.lista('planes'), U.hoy()));
      ganadoras = [];
      ronda = 0;
      if (r.aflojado) UI.avisar(r.aflojado === 'coste' ? 'Con ese presupuesto había pocas ideas: entra alguna más cara.' : 'Con todo eso había pocas ideas: entran todas las del mood.', { ms: 6000 });
      if (rondas.length === 1) final(rondas[0]); else siguiente();
    }
    function ficha(i) { const m = moodsDe(i.moods); return { texto: i.texto, emoji: (m.find(function (x) { return moods.indexOf(x.id) >= 0; }) || m[0] || {}).emoji }; }
    function siguiente() {
      if (ronda >= rondas.length) {
        if (!ganadoras.length) nada();
        else if (ganadoras.length === 1) resultado(ganadoras[0], []);
        else final(ganadoras);
        return;
      }
      const l = rondas[ronda];
      preguntar({ titulo: 'Ronda ' + (ronda + 1) + ' de ' + rondas.length, pregunta: '¿Cuál te apetece más?', fichas: l.map(ficha), tiempo: tiempo,
        alElegir: function (i) { ganadoras.push(l[i]); ronda++; siguiente(); },
        pasar: { texto: 'Ninguna de estas', hacer: function () { ronda++; siguiente(); } } });
    }
    function final(l) {
      preguntar({ titulo: 'La final', pregunta: 'Y el plan es…', fichas: l.map(ficha), tiempo: tiempo,
        alElegir: function (i) { resultado(l[i], l.filter(function (x, j) { return j !== i; })); } });
    }
    function nada() {
      decir('Hoy no te convence nada', [el('p', { class: 'texto', text: 'También vale. Podéis barajar otra vez o dejar que decida el azar.' }),
        UI.boton('Barajar otra vez', { clase: 'btn--fuerte btn--grande', onclick: repartir }),
        UI.boton('Que decida el azar', { icono: 'azar', clase: 'btn--grande', onclick: function () { const l = [].concat.apply([], rondas); resultado(l[Math.floor(Math.random() * l.length)], []); } })]);
    }
    function resultado(idea, finalistas) {
      const base = { texto: idea.texto, moods: idea.moods, idea: idea.id, notas: idea.notas, jugado: true };
      let puesto = false;            // un doble toque no lo apunta dos veces
      function apuntado(p) {
        if (mazo) { responder(p); return; }
        dejar = true;
        para = null;
        elegidos = [];
        v.cerrar(true).then(function () { location.hash = '#dias'; PL.planes.apuntado(p); });
      }
      // Los moods de una partida ajena pueden no estar aquí: se añaden antes de apuntar el plan.
      if (mazo) S.recibir({ moods: moodsDe(idea.moods) });
      v.titular('¡Tenemos plan!');
      decir(idea.texto, [
        el('p', { class: 'texto', text: moodsDe(idea.moods).map(function (m) { return m.nombre; }).join(', ') }), idea.notas && el('p', { class: 'nota', text: idea.notas }),
        el('div', { class: 'resultado__botones' },
          UI.boton(dia === U.hoy() ? 'Lo hacemos hoy' : 'Apuntar para ' + U.elDia(dia), { clase: 'btn--fuerte btn--grande', onclick: function () { if (puesto) return; puesto = true; apuntado(S.guardar('planes', Object.assign({ fecha: dia }, base))); } }),
          UI.boton('Otro día', { icono: 'calendario', clase: 'btn--grande', onclick: function () { PL.planes.editar(null, Object.assign({ fecha: U.sumar(dia, 1) }, base), { alGuardar: apuntado }); } }),
          UI.boton('Jugar otra vez', { clase: 'btn--liso', onclick: repartir })),
        finalistas.length > 0 && el('section', { class: 'tarjeta resultado__resto' }, el('h2', { text: 'Se quedaron a las puertas' }),
          el('ul', { class: 'planes' }, finalistas.map(function (i) {
            return PL.ideas.fila(i, mazo ? { corta: true, mood: moodsDe(i.moods)[0], alMarcar: function (si) { if (si) gustan[i.id] = i; else delete gustan[i.id]; } } : { corta: true });
          })))
      ]);
      cuerpo.querySelector('.escena__centro').prepend(el('span', { class: 'resultado__emoji', 'aria-hidden': 'true', text: ficha(idea).emoji || '✨' }));
      pitar([523, 659, 784, 1047]);
      confeti();
    }
    /** Jugada una partida ajena: el plan ya está aquí y falta que lo sepa quien la mandó. */
    function responder(p) {
      const suyas = Object.keys(gustan), todos = moods.length > MAX_MOODS;
      S.recibir({ gustan: suyas.map(function (id) { return gustan[id]; }) });
      if (!S.ajustes.yo && !S.ajustes.nombre) S.ajuste({ yo: mazo.para, nombre: mazo.de });
      v.op.salir = { titulo: '¿Cerrar sin mandarlo?', texto: 'El plan está en tus Días, pero ' + quien + ' no lo sabrá hasta que se lo mandes.', si: 'Cerrar', no: 'Seguir' };
      function mandar(copiar) {
        PL.enlaces.mandarPlan(p, { de: S.ajustes.yo || mazo.para, respuesta: true, moods: todos ? null : moodsDe(moods), gustan: suyas, copiar: copiar }).then(function (si) {
          if (si && viva) { dejar = true; cuerpo.querySelector('h1').textContent = '¡Listo!'; }
        });
      }
      v.titular('Apuntado');
      decir('Díselo a ' + quien, [el('p', { class: 'texto', text: '«' + p.texto + '», para ' + U.elDia(p.fecha) + ', ya está en tus Días. Mándale la respuesta para que lo apunte también en su móvil.' }),
        el('div', { class: 'resultado__botones' }, PL.enlaces.botones(mandar, 'btn--grande').reverse(),
          UI.boton('Ir a Días', { clase: 'btn--liso', onclick: function () { v.cerrar().then(function () { location.hash = '#dias'; }); } }))]);
    }
    function confeti() {
      if (U.sinMovimiento()) return;
      const n = el('div', { class: 'confeti', 'aria-hidden': 'true' });
      for (let i = 0; i < 32; i++) {
        n.appendChild(el('span', { class: 'confeti__uno ficha--' + i % 4, style: { '--x': (Math.random() * 100).toFixed(1) + '%', '--giro': Math.round(Math.random() * 720 - 360) + 'deg', '--tarde': (Math.random() * 0.7).toFixed(2) + 's', '--dura': (1.8 + Math.random() * 1.4).toFixed(2) + 's' } }, PL.iconos.forma(i)));
      }
      cuerpo.appendChild(n);
      setTimeout(function () { n.remove(); }, 4200);
    }

    if (mazo) elegirMood(); else sitioDelPlan();
  }

  return { montar: montar, pintar: pintar, invitado: invitado, desmontar: function () { sitio = null; }, paraElDia: paraElDia };
})();
