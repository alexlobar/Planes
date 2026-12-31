/* ============================================================
   sorpresas.js — un mensaje o una foto que le aparece al abrir la app.
     1. Se prepara aquí y sale un fichero cifrado: sorpresa-AAAA-MM-DD.txt
     2. Se sube a GitHub, junto a la app.
     3. Su móvil busca al abrir los ficheros de esos días y, si la
        clave encaja, enseña el sobre. Una vez.
   La clave viaja en un enlace (#clave=…), que se manda una sola vez.
   Va en una base aparte (planes-sorpresas): las fotos pesan y ni ellas
   ni la clave tienen que salir en las copias de seguridad.
   ============================================================ */
window.PL = window.PL || {};
PL.sorpresas = (function () {
  'use strict';
  const U = PL.utils, S = PL.store, UI = PL.ui, E = PL.enlaces, el = U.el;
  const MARCA = 'planes-sorpresa.', FORMATO = 1;
  const LADO = 1400;                 // píxeles del lado largo de la foto
  const MAX_DIAS = 31;               // cuánto espera una sorpresa a que se abra la app
  const SEMANA = 7;                  // los días que se miran siempre, por si se sube tarde
  const HASTA = 'sorpresasHasta';    // hasta qué día se ha mirado (una preferencia)
  const LLUVIAS = [{ id: '❤️', nombre: '❤️ Corazones' }, { id: '🌹', nombre: '🌹 Rosas' }, { id: '⭐', nombre: '⭐ Estrellas' }, { id: '🎉', nombre: '🎉 Fiesta' }, { id: '', nombre: 'Nada' }];

  /* ── Guardar ───────────────────────────────────────────────
     preparadas y recibidas: { fecha, titulo, texto, lluvia, foto: bytes o null, … }
     claves: { id: 'mia', valor, mandada } y las que me han mandado: { id: la clave, valor } */
  const datos = { preparadas: [], recibidas: [], claves: [] };
  let base = null, lista = null, cargado = false;
  function fin(tx) { return new Promise(function (ok, mal) { tx.oncomplete = function () { ok(); }; tx.onabort = function () { mal(tx.error || new Error('Escritura cancelada')); }; }); }
  function iniciar() {
    lista = lista || new Promise(function (ok, mal) {
      const r = indexedDB.open('planes-sorpresas', 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore('preparadas', { keyPath: 'fecha' });
        r.result.createObjectStore('recibidas', { keyPath: 'fecha' });
        r.result.createObjectStore('claves', { keyPath: 'id' });
      };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { mal(r.error); };
    }).then(function (b) {
      base = b;
      // El móvil puede cerrarla con la app de fondo: la próxima vez se abre de nuevo.
      base.onclose = function () { lista = null; };
      base.onversionchange = function () { b.close(); lista = null; };
      const nombres = Object.keys(datos), tx = base.transaction(nombres);
      nombres.forEach(function (n) { tx.objectStore(n).getAll().onsuccess = function (e) { datos[n] = e.target.result; }; });
      return fin(tx);
    }).then(function () { cargado = true; }, function (e) { lista = null; throw e; });
    return lista;
  }
  function claveDe(almacen, x) { return almacen === 'claves' ? x.id : x.fecha; }
  function poner(almacen, x) {
    return iniciar().then(function () {
      const tx = base.transaction(almacen, 'readwrite');
      tx.objectStore(almacen).put(x);
      return fin(tx);
    }).then(function () {
      datos[almacen] = datos[almacen].filter(function (y) { return claveDe(almacen, y) !== claveDe(almacen, x); }).concat(x);
      return x;
    });
  }
  function quitar(almacen, id) {
    return iniciar().then(function () {
      const tx = base.transaction(almacen, 'readwrite');
      tx.objectStore(almacen).delete(id);
      return fin(tx);
    }).then(function () { datos[almacen] = datos[almacen].filter(function (y) { return claveDe(almacen, y) !== id; }); });
  }
  function ver(almacen, fecha) { return datos[almacen].find(function (x) { return x.fecha === fecha; }) || null; }
  function mia() { return datos.claves.find(function (c) { return c.id === 'mia'; }) || null; }
  function suyas() { return datos.claves.filter(function (c) { return c.id !== 'mia'; }); }

  /* ── Cifrar ────────────────────────────────────────────────
     AES-GCM de 256 bits. Dentro: 4 bytes con lo que ocupa el JSON, el
     JSON y la foto. La fecha va atada: el fichero de un día no vale
     para otro aunque se le cambie el nombre. */
  function bytes(t) { return new TextEncoder().encode(t); }
  function puedeCifrar() { return !!(window.crypto && crypto.subtle); }
  function llave(clave) { return crypto.subtle.importKey('raw', E.deTexto(clave), 'AES-GCM', false, ['encrypt', 'decrypt']); }
  function cifrar(s, clave) {
    const cab = bytes(JSON.stringify({ titulo: s.titulo, texto: s.texto, lluvia: s.lluvia, de: S.ajustes.yo, editado: s.editado }));
    const foto = s.foto || new Uint8Array(0), claro = new Uint8Array(4 + cab.length + foto.length), iv = crypto.getRandomValues(new Uint8Array(12));
    new DataView(claro.buffer).setUint32(0, cab.length);
    claro.set(cab, 4);
    claro.set(foto, 4 + cab.length);
    return llave(clave).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: bytes(s.fecha) }, k, claro); }).then(function (b) {
      const t = new Uint8Array(12 + b.byteLength);
      t.set(iv);
      t.set(new Uint8Array(b), 12);
      return MARCA + FORMATO + '.' + E.aTexto(t);
    });
  }
  /** → la sorpresa, o null si esa clave no la abre o ha llegado cortada */
  function descifrar(texto, fecha, clave) {
    const m = /^planes-sorpresa\.(\d+)\.([\w-]+)\s*$/.exec(texto);
    if (!m) return Promise.resolve(null);
    if (Number(m[1]) > FORMATO) return Promise.reject(new Error('Sorpresa de una versión más nueva'));
    return llave(clave).then(function (k) {
      const b = E.deTexto(m[2]);
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: bytes(fecha) }, k, b.subarray(12));
    }).then(function (b) {
      const n = new DataView(b).getUint32(0), o = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), foto = new Uint8Array(b.slice(4 + n));
      function t(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
      return { fecha: fecha, titulo: t(o.titulo, 60), texto: t(o.texto, 2000), lluvia: LLUVIAS.some(function (l) { return l.id === o.lluvia; }) ? o.lluvia : '', de: t(o.de, 30), editado: o.editado, foto: foto.length ? foto : null };
    }).catch(function () { return null; });
  }

  /* ── El fichero publicado ──────────────────────────────── */
  function nombre(fecha) { return 'sorpresa-' + fecha + '.txt'; }
  /** → el texto del fichero de ese día, o null si no hay. Sin conexión, falla. */
  function traer(fecha) {
    return fetch((location.protocol === 'file:' ? U.WEB : './') + nombre(fecha), { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('GitHub contesta ' + r.status);
      return r.text();
    });
  }

  /* ── Conectar los dos móviles ──────────────────────────── */
  function conSuNombre(sin, con) { return S.ajustes.nombre ? con.split('{}').join(S.ajustes.nombre) : sin; }
  /** El móvil que prepara manda su clave. */
  function mandarClave(copia) {
    const url = E.deClave(mia().valor), n = S.ajustes.nombre;
    (copia ? E.copiar(url) : E.dar((n ? n + ', abre' : 'Abre') + ' este enlace una vez y nuestros móviles quedan conectados en Planes:', url)).then(function (si) {
      if (si) poner('claves', Object.assign({}, mia(), { mandada: true })).then(PL.app.repintar).catch(fallo);
    });
  }
  /** El móvil que recibe la guarda. No dice para qué es: sería estropear la sorpresa. */
  function conectar(d) {
    return iniciar().then(function () {
      if (mia() && mia().valor === d.clave) { UI.avisar('Este enlace es para el otro móvil: mándaselo y que lo abra allí.', { ms: 8000 }); return null; }
      return poner('claves', { id: d.clave, valor: d.clave }).then(function () {
        if (!S.ajustes.yo && !S.ajustes.nombre) S.ajuste({ yo: d.para, nombre: d.de });
        ultimaVez = 0;
        UI.avisar('Listo: este móvil ya está conectado con el de ' + (d.de || 'tu pareja') + '.', { ms: 6000 });
        PL.app.repintar();
        mirar();
      });
    }).catch(fallo);
  }
  function fallo(e) { console.error(e); UI.avisar('No se ha podido guardar en este navegador. Vuelve a intentarlo.', { tipo: 'mal' }); }

  /* ── Buscar al abrir ───────────────────────────────────── */
  const saltadas = {};               // cerradas sin abrir el sobre: no se insiste hasta la próxima vez que se abra la app
  let mirando = false, pendiente = null, ultimaVez = 0;
  function mirar() {
    if (!suyas().length || mirando || pendiente || Date.now() - ultimaVez < 30000 || !puedeCifrar()) return;
    mirando = true;
    ultimaVez = Date.now();
    const hoy = U.hoy(), semana = U.sumar(hoy, -SEMANA), hasta = UI.pref(HASTA), dias = [];
    let f = U.fecha(hasta) && hasta < semana ? hasta : semana;
    if (U.entre(f, hoy) > MAX_DIAS) f = U.sumar(hoy, -MAX_DIAS);
    for (; f <= hoy; f = U.sumar(f, 1)) dias.push(f);
    Promise.all(dias.map(deEseDia)).then(function (l) {
      const s = l.find(Boolean);
      if (s) { pendiente = s; asomar(); } else if (!Object.keys(saltadas).length) UI.pref(HASTA, hoy);
    }).catch(function (e) { console.warn('Sorpresas:', e.message); }).then(function () { mirando = false; });
  }
  function deEseDia(fecha) {
    if (ver('recibidas', fecha) || saltadas[fecha]) return null;
    return traer(fecha).then(function (t) {
      return t && suyas().reduce(function (antes, c) { return antes.then(function (ya) { return ya || descifrar(t, fecha, c.valor); }); }, Promise.resolve(null));
    });
  }
  /** Espera a que no haya nada a medias: una partida, un formulario, algo escrito… */
  function asomar() {
    const a = document.activeElement;
    if (UI.ventanas || document.hidden || document.querySelector('dialog[open]') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { setTimeout(asomar, 1500); return; }
    const s = pendiente;
    let abierta = false;
    ensenar(s, { alAbrir: function () {
      abierta = true;
      poner('recibidas', Object.assign({ visto: Date.now() }, s)).catch(fallo);
    }, alCerrar: function () {
      pendiente = null;
      if (!abierta) { saltadas[s.fecha] = true; return; }
      UI.avisar('Se queda guardada en Histórico.');
      PL.app.repintar();
      ultimaVez = 0;
      mirar();                       // por si hay otra de otro día
    } });
  }

  /* ── El sobre y la carta ───────────────────────────────── */
  const urls = {};
  function urlDe(s) {
    const k = s.fecha + '|' + s.editado;
    return urls[k] || (urls[k] = URL.createObjectURL(new Blob([s.foto], { type: 'image/jpeg' })));
  }
  /** op: { directa: sin sobre, alAbrir, alCerrar } */
  function ensenar(s, op) {
    const v = UI.abrir({ titulo: 'Una sorpresa', clase: 'ventana--sorpresa', alCerrar: op.alCerrar });
    if (op.directa) { carta(); return; }
    const sobre = el('button', { type: 'button', class: 'sobre', 'aria-label': 'Abrir el sobre', onclick: function () {
      if (sobre.classList.contains('es-abierto')) return;
      sobre.classList.add('es-abierto');
      if (op.alAbrir) op.alAbrir();
      setTimeout(carta, U.sinMovimiento() ? 0 : 1250);
    } }, el('span', { class: 'sobre__fondo' }), el('span', { class: 'sobre__carta' }), el('span', { class: 'sobre__frente' }), el('span', { class: 'sobre__solapa' }), el('span', { class: 'sobre__sello' }, PL.iconos.icono('corazon', true)));
    v.cuerpo.appendChild(el('div', { class: 'llegada' }, sobre, el('div', {}, el('h1', { text: s.de ? 'Tienes algo de ' + s.de : 'Tienes una sorpresa' }), el('p', { class: 'texto', text: 'Toca el sobre para abrirlo' }))));
    function carta() {
      if (!v.cuerpo.isConnected) return;
      const c = el('div', { class: 'carta', tabindex: '-1' }, s.foto && el('figure', { class: 'carta__foto' }, el('img', { src: urlDe(s), alt: s.de ? 'Foto de ' + s.de : 'La foto' })),
        s.titulo && el('h1', { text: s.titulo }), s.texto && el('p', { class: 'carta__texto', text: s.texto }), s.de && el('p', { class: 'carta__firma', text: s.de }),
        UI.boton('Cerrar', { clase: 'btn--liso', onclick: function () { v.cerrar(); } }));
      v.cuerpo.replaceChildren(c);
      v.cuerpo.scrollTop = 0;
      c.focus({ preventScroll: true });
      if (s.lluvia && !U.sinMovimiento()) llover(v.cuerpo, s.lluvia);
    }
  }
  function llover(sitio, que) {
    const n = el('div', { class: 'confeti', 'aria-hidden': 'true' });
    for (let i = 0; i < 34; i++) {
      n.appendChild(el('span', { class: 'confeti__uno lluvia', text: que, style: { '--x': (Math.random() * 96).toFixed(1) + '%', '--g': (1.1 + Math.random() * 1.5).toFixed(2) + 'rem', '--giro': Math.round(Math.random() * 120 - 60) + 'deg',
        '--tarde': (Math.random() * 3).toFixed(2) + 's', '--dura': (3 + Math.random() * 2.5).toFixed(2) + 's' } }));
    }
    sitio.appendChild(n);
    setTimeout(function () { n.remove(); }, 9000);
  }
  /** Las que ya se han abierto, para el Histórico; null si no hay. */
  function recuerdos() {
    if (!datos.recibidas.length) return null;
    return el('section', { class: 'mes' }, el('h2', { text: 'Sorpresas' }), el('div', { class: 'recuerdos' }, datos.recibidas.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(function (s) {
      return el('button', { type: 'button', class: 'recuerdo', onclick: function () { ensenar(s, { directa: true }); } },
        s.foto ? el('img', { src: urlDe(s), alt: '' }) : el('span', { class: 'recuerdo__sin', text: s.lluvia || '💌' }), el('span', { class: 'recuerdo__pie', text: s.titulo || U.fechaCorta(s.fecha) }));
    })));
  }

  /* ── Prepararlas ───────────────────────────────────────── */
  function estadoDe(s) {
    if (s.fecha < U.hoy()) return 'Ya pasó';
    if (s.publicada) return s.publicada === s.editado ? 'Publicada' : 'Publicada sin los últimos cambios';
    return s.sacada === s.editado ? 'Falta comprobar que está subida' : 'Falta subirla';
  }
  /** La tarjeta de Ajustes. En el móvil que solo recibe no sale nada: daría pistas. */
  function tarjeta() {
    if (!cargado || (suyas().length && !mia())) return null;
    const hoy = U.hoy(), orden = datos.preparadas.slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    const luego = orden.filter(function (s) { return s.fecha >= hoy; }), antes = orden.filter(function (s) { return s.fecha < hoy; }).reverse();
    function fila(s) {
      return el('li', { class: 'fila-plan' }, el('button', { type: 'button', class: 'fila-plan__abrir', onclick: function () { pasos(s.fecha); } }, el('span', { class: 'sello sello--sin', 'aria-hidden': 'true', text: s.lluvia || '💌' }),
        el('span', { class: 'fila-plan__texto' }, el('strong', { text: s.titulo || s.texto.slice(0, 60) || 'Una foto' }), el('span', { class: 'fila-plan__sub', text: U.dia(s.fecha) + ' · ' + estadoDe(s) }))));
    }
    return el('section', { class: 'tarjeta' }, el('h2', { text: 'Sorpresas' }),
      el('p', { class: 'texto', text: conSuNombre('Prepara un mensaje o una foto y le aparecerá al abrir la app el día que elijas.', 'Prepara un mensaje o una foto y le aparecerá a {} al abrir la app el día que elijas.') }),
      luego.length > 0 && el('ul', {}, luego.map(fila)),
      antes.length > 0 && el('details', { class: 'hechas' }, el('summary', { text: U.contar(antes.length, 'anterior', 'anteriores') }), el('ul', {}, antes.map(fila))),
      orden.length > 0 && el('p', { class: 'campo__ayuda', text: 'No van en las copias de seguridad: las fotos y la clave solo están en este navegador.' }),
      mia() && !mia().mandada && conexion(),
      el('div', { class: 'fila' }, UI.boton('Preparar una', { icono: 'mas', clase: 'btn--fuerte', onclick: function () { editar(null); } }),
        mia() && mia().mandada && UI.boton('Volver a conectar su móvil', { onclick: function () { UI.abrir({ titulo: 'Conectar su móvil', clase: 'ventana--corta', cuerpo: conexion() }); } })));
  }
  function conexion() {
    return el('div', { class: 'conexion' }, el('p', { text: 'Su móvil tiene que abrir este enlace una vez. Sin eso no le sale ninguna sorpresa. El mensaje no le cuenta para qué es.' }), el('div', { class: 'fila' }, E.botones(mandarClave)),
      el('p', { class: 'campo__ayuda', text: 'Si tiene la app instalada en un iPhone, que lo copie y lo pegue en Ajustes → Pegar un enlace.' }));
  }

  /** La foto, más pequeña y sin los datos que lleva dentro (como el sitio donde se hizo). → bytes de un JPG */
  function encoger(fichero) {
    const u = URL.createObjectURL(fichero), img = new Image();
    img.src = u;
    return img.decode().then(function () {
      const k = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function (ok, mal) { c.toBlob(function (b) { if (b) ok(b); else mal(new Error('No se ha podido convertir')); }, 'image/jpeg', 0.82); });
    }).then(function (b) { return b.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }).finally(function () { URL.revokeObjectURL(u); });
  }
  function campoFoto(inicial) {
    let foto = inicial || null, ocupado = false, url = '';
    const muestra = el('div', { class: 'foto-puesta' });
    const elegir = el('input', { type: 'file', accept: 'image/*', class: 'oculto', tabindex: '-1', 'aria-hidden': 'true', onchange: function () {
      const f = elegir.files[0];
      elegir.value = '';
      if (!f) return;
      ocupado = true;
      encoger(f).then(function (b) { foto = b; }, function (e) { console.error(e); UI.avisar('No se puede leer esa foto. Prueba con otra en JPG o PNG.', { tipo: 'mal', ms: 7000 }); }).then(function () { ocupado = false; pintar(); });
    } });
    const n = el('div', { class: 'campo', role: 'group', 'aria-label': 'Foto' }, el('span', { class: 'campo__nombre', text: 'Foto' }), elegir, muestra);
    function pintar() {
      if (url) URL.revokeObjectURL(url);
      url = foto ? URL.createObjectURL(new Blob([foto], { type: 'image/jpeg' })) : '';
      muestra.replaceChildren();
      U.poner(muestra, [foto && el('img', { src: url, alt: 'La foto elegida' }), el('div', { class: 'fila' }, UI.boton(foto ? 'Cambiar foto' : 'Elegir foto', { onclick: function () { elegir.click(); } }),
        foto && UI.boton('Quitar', { onclick: function () { foto = null; pintar(); n.dispatchEvent(new Event('input', { bubbles: true })); } }))]);
    }
    pintar();
    n.leer = function () { return foto; };
    n.ocupado = function () { return ocupado; };
    return n;
  }

  /** El primer día libre desde hoy. */
  function libre() { let f = U.hoy(); while (ver('preparadas', f)) f = U.sumar(f, 1); return f; }
  function editar(s, borrador) {
    if (!puedeCifrar()) { UI.avisar('Este navegador no puede cifrar aquí. Abre la app desde ' + U.WEB, { tipo: 'mal', ms: 9000 }); return; }
    const o = borrador || s || { fecha: libre(), titulo: '', texto: '', lluvia: '❤️', foto: null };
    const dia = UI.campoTexto('¿Qué día le aparece?', o.fecha < U.hoy() ? libre() : o.fecha, { tipo: 'date', ayuda: 'La primera vez que abra la app ese día o después. Una por día.' });
    dia.control.min = U.hoy();
    const titulo = UI.campoTexto('Título', o.titulo, { max: 60, ejemplo: 'Para ti' }), texto = UI.campoLargo('Mensaje', o.texto, 'Lo que le quieras decir', { filas: 5, max: 2000 });
    const foto = campoFoto(o.foto), lluvia = UI.opciones('Que lluevan', o.lluvia, LLUVIAS);
    function leer() { return { fecha: dia.leer(), titulo: titulo.leer().trim(), texto: texto.leer().trim(), lluvia: lluvia.leer(), foto: foto.leer(), editado: Date.now() }; }
    function vacia() { const x = leer(); return foto.ocupado() ? { texto: 'La foto se está preparando: espera un momento.' } : x.titulo || x.texto || x.foto ? null : { texto: 'Escribe algo o elige una foto.', campo: titulo }; }
    UI.formulario({
      titulo: s ? 'Cambiar sorpresa' : 'Preparar sorpresa', campos: [dia, titulo, texto, foto, lluvia],
      extra: UI.boton('Ver cómo queda', { onclick: function () { const f = vacia(); if (f) UI.avisar(f.texto, { tipo: 'mal' }); else ensenar(Object.assign(leer(), { de: S.ajustes.yo }), {}); } }),
      revisar: function () {
        const f = dia.leer();
        if (!U.fecha(f) || f < U.hoy()) return { texto: 'Elige un día de hoy en adelante.', campo: dia };
        if ((!s || f !== s.fecha) && ver('preparadas', f)) return { texto: 'Ya hay una sorpresa para ' + U.elDia(f) + '. Elige otro día.', campo: dia };
        return vacia();
      },
      leer: function () {
        const x = leer();
        // Si ya se había subido con otro día, aquel fichero sobra: hay que decirlo.
        if (s) { x.sacada = s.fecha === x.fecha ? s.sacada : 0; x.publicada = s.fecha === x.fecha ? s.publicada : 0; x.sobra = s.fecha !== x.fecha && s.sacada ? s.fecha : s.sobra; if (x.sobra === x.fecha) x.sobra = ''; }
        return x;
      },
      alGuardar: function (x) {
        (mia() ? Promise.resolve() : poner('claves', { id: 'mia', valor: E.aTexto(crypto.getRandomValues(new Uint8Array(32))), mandada: false }))
          .then(function () { return poner('preparadas', x); })
          .then(function () { if (s && s.fecha !== x.fecha) return quitar('preparadas', s.fecha); })
          .then(function () { PL.app.repintar(); pasos(x.fecha); }, function (e) { fallo(e); editar(s, x); });
      }
    });
  }

  /** Lo que falta para que le llegue: bajar el fichero, subirlo y comprobarlo. */
  function pasos(fecha) {
    const dicho = el('p', { class: 'nota', role: 'status', hidden: true });
    let s = ver('preparadas', fecha);
    const pasada = fecha < U.hoy(), fichero = nombre(fecha);
    const v = UI.abrir({
      titulo: 'Sorpresa para ' + U.elDia(fecha), clase: 'ventana--corta', repintar: pintar,
      pie: [UI.boton('Borrar', { icono: 'papelera', onclick: borrar }), UI.boton('Cambiar', { icono: 'editar', onclick: function () { v.cerrar(true).then(function () { editar(s); }); } }),
        UI.boton('Ver cómo queda', { onclick: function () { ensenar(Object.assign({}, s, { de: S.ajustes.yo }), {}); } })]
    });
    function guardar(campos) { return poner('preparadas', Object.assign({}, s, campos)).then(function (x) { s = x; PL.app.repintar(); }).catch(fallo); }
    function enlace(texto, url, clase) { return el('a', { class: 'btn ' + (clase || ''), href: url, target: '_blank', rel: 'noopener' }, texto); }
    function paso(titulo, ayuda, boton) { return el('li', { class: 'paso' }, el('div', {}, el('strong', { text: titulo }), ayuda && el('p', { class: 'texto', text: ayuda })), boton); }
    function pintar() {
      if (pasada) { v.cuerpo.replaceChildren(el('p', { class: 'texto', text: 'El día ya pasó. Si la subiste y aún no ha abierto la app, le saldrá igual hasta un mes después. Si no la subiste, ponle otro día en «Cambiar».' })); return; }
      const lista_ = s.publicada === s.editado;
      v.cuerpo.replaceChildren();
      U.poner(v.cuerpo, [
        lista_ && el('p', { class: 'nota', text: 'Ya está publicada. ' + (mia().mandada ? 'No tienes que hacer nada más.' : 'Solo falta conectar su móvil.') }),
        s.sobra && el('div', { class: 'conexion' }, el('p', { text: 'Le cambiaste el día. Si llegaste a subir ' + nombre(s.sobra) + ', bórralo en GitHub o le saldrán las dos.' }),
          el('div', { class: 'fila' }, enlace('Ver ese fichero', U.REPO + '/blob/main/' + nombre(s.sobra)), UI.boton('Ya está', { onclick: function () { guardar({ sobra: '' }).then(pintar); } }))),
        el('ol', { class: 'pasos' },
          paso('Descarga el fichero', fichero + (s.sacada ? '. Si se baja con un «(1)» en el nombre, quítaselo.' : '. Va cifrado: nadie puede leerlo.'), UI.boton('Descargar', { icono: 'descargar', clase: lista_ ? '' : 'btn--fuerte', onclick: bajar })),
          paso('Súbelo a GitHub', 'Elígelo allí y pulsa «Commit changes».', enlace('Abrir GitHub', U.REPO + '/upload/main')),
          paso('Comprueba que está', 'Tarda unos minutos en publicarse.', UI.boton('Comprobar', { onclick: comprobar }))),
        dicho,
        !mia().mandada && conexion()
      ]);
    }
    function decir(t) { dicho.textContent = t; dicho.hidden = !t; }
    function bajar() {
      cifrar(s, mia().valor).then(function (t) {
        const u = URL.createObjectURL(new Blob([t], { type: 'text/plain' })), a = el('a', { href: u, download: fichero });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
        return guardar({ sacada: s.editado });
      }).then(pintar).catch(fallo);
    }
    function comprobar() {
      decir('Mirando…');
      traer(fecha).then(function (t) {
        if (!t) {
          const no = 'Todavía no está. Si hace más de diez minutos que la subiste, mira que en GitHub se llame justo ' + fichero + '.';
          return s.publicada ? guardar({ publicada: 0 }).then(function () { pintar(); return no; }) : no;
        }
        return descifrar(t, fecha, mia().valor).then(function (x) {
          if (!x) return 'Hay un fichero de ese día, pero no se puede abrir: se hizo en otro dispositivo o llegó cortado. Descárgalo y súbelo otra vez.';
          return guardar({ publicada: x.editado, sacada: s.sacada || x.editado }).then(function () {
            pintar();
            return x.editado === s.editado ? '' : 'Está publicada, pero con lo de antes de tu último cambio. Descarga el fichero y súbelo otra vez.';
          });
        });
      }).then(decir, function (e) { console.error(e); decir('No se ha podido mirar. Comprueba la conexión y vuelve a intentarlo.'); });
    }
    function borrar() {
      UI.confirmar({ titulo: '¿Borrar esta sorpresa?', texto: s.sacada && !pasada ? 'Si ya la has subido, borra también ' + fichero + ' en GitHub, o le saldrá igual.' : 'No se puede deshacer.', si: 'Borrar', peligro: true }).then(function (si) {
        if (!si) return;
        const subida = s.sacada && !pasada;
        v.cerrar(true).then(function () { return quitar('preparadas', fecha); }).then(function () {
          PL.app.repintar();
          UI.avisar(subida ? 'Borrada de aquí. Falta borrarla en GitHub.' : 'Sorpresa borrada.', subida ? { fijo: true, accion: { texto: 'Abrir GitHub', hacer: function () { window.open(U.REPO + '/blob/main/' + fichero, '_blank', 'noopener'); } } } : {});
        }).catch(fallo);
      });
    }
    pintar();
  }

  return { iniciar: iniciar, mirar: mirar, conectar: conectar, tarjeta: tarjeta, recuerdos: recuerdos, cifrar: cifrar, descifrar: descifrar };
})();
