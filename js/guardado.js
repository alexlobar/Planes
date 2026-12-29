/* ============================================================
   guardado.js — los datos de la app, en IndexedDB.
   Es igual en todas las apps: se copia tal cual y cada una lo
   crea con su nombre y sus claves.

   · IndexedDB guarda los datos (cientos de MB o más).
   · localStorage queda para preferencias (tema, pestaña abierta…)
     y para dos cosas de este fichero: la marca de que la app ya se
     mudó, y el último cambio si cierras justo al guardar.

   La app sigue leyendo y escribiendo al momento, porque trabaja
   con una copia en memoria: leer() y escribir() hacen el papel de
   localStorage.getItem() y setItem(). La escritura en el disco va
   por detrás. Lo único que cambia es el arranque: hay que esperar
   a iniciar() antes de leer.
   Guía: Plantillas\Paso-a-IndexedDB.md
   ============================================================ */
(function (global) {
  'use strict';

  var DIA = 86400000;
  var TOPE_ABRIR = 8000;                   // si IndexedDB no contesta en 8 s, se da por fallo
  // copias internas que se quedan de cada tipo; las más viejas se borran. 'otra': antes de importar,
  // restaurar o borrar. 'rescate': lo que se ha salvado de un choque o de un daño
  var CONSERVAR = { semana: 4, otra: 10, rescate: 5 };
  var A_FONDO = { durability: 'strict' };  // para la mudanza y las copias: esperar al disco

  function de(peticion) {
    return new Promise(function (ok, mal) {
      peticion.onsuccess = function () { ok(peticion.result); };
      peticion.onerror = function () { mal(peticion.error); };
    });
  }
  function fin(tx) {
    return new Promise(function (ok, mal) {
      tx.oncomplete = function () { ok(); };
      tx.onabort = function () { mal(tx.error || new Error('Escritura cancelada')); };
      tx.onerror = function () { /* siempre acaba en onabort */ };
    });
  }
  /** localStorage puede fallar (bloqueado, lleno): nunca debe tirar la app. */
  function ls(fn, siFalla) { try { return fn(global.localStorage); } catch (e) { return siFalla; } }
  function tipoError(e) { return e && e.name === 'QuotaExceededError' ? 'lleno' : 'escritura'; }

  /**
   * op.base      nombre de la base de datos. ÚNICO por app: el dominio es compartido.
   * op.prefijo   cómo empiezan sus claves de localStorage, p. ej. 'mis-cuentas.'
   * op.claves    las claves que se mudan a IndexedDB (las grandes)
   * op.alError(tipo, error)          'lleno' | 'escritura' | 'otra-ventana' | 'version' | 'cerrada'
   * op.alCambiarFuera(clave, texto)  otra ventana ha guardado: vuelve a cargar tus datos YA. Si ahora
   *                                  no puedes (algo a medio editar), devuelve false
   * op.mezclar(clave, mio, suyo, base)   opcional: devuelve el texto con los dos cambios juntos.
   *                                  base es lo último que las dos ventanas tenían igual
   * op.valido(clave, texto)          opcional: false si ese texto está dañado. Entonces no se abre ni se
   *                                  guarda nada hasta que se elija qué hacer (estado 'danado')
   */
  function crear(op) {
    var db = null, modo = 'cerrado', parado = null;
    var memoria = {}, revs = {}, base = {}, pendientes = {}, enVuelo = {}, cola = Promise.resolve();
    var canal = null, escondida = false, hayUrgente = false, serie = 0, malas = [];
    var MARCA = op.prefijo + 'almacen', URGENTE = op.prefijo + 'urgente';

    function avisar(tipo, e) {
      if (e) console.error('guardado.js:', tipo, e);
      if (op.alError) try { op.alError(tipo, e); } catch (x) { console.error(x); }
    }
    /** Deja de escribir: mejor no guardar que pisar algo que no es nuestro. */
    function parar(motivo, e) { if (!parado) { parado = motivo; avisar(motivo, e); } }

    /* ---------- Abrir ---------- */
    function abrirBase() {
      return new Promise(function (ok, mal) {
        if (!global.indexedDB) { mal(new Error('Este navegador no tiene IndexedDB')); return; }
        var tarde = false, r = indexedDB.open(op.base, 1);
        var t = setTimeout(function () { tarde = true; mal(new Error('IndexedDB no contesta')); }, TOPE_ABRIR);
        r.onupgradeneeded = function () {
          r.result.createObjectStore('datos', { keyPath: 'clave' });    // {clave, texto, rev}
          r.result.createObjectStore('copias', { keyPath: 'id' });      // {id: 'tipo|fecha', motivo, textos}
          r.result.createObjectStore('ajustes', { keyPath: 'clave' });  // {clave: 'carpeta', valor}
        };
        r.onsuccess = function () { clearTimeout(t); if (tarde) r.result.close(); else ok(r.result); };
        r.onerror = function () { clearTimeout(t); mal(r.error); };
      });
    }
    function leerTodo() { return de(db.transaction('datos').objectStore('datos').getAll()); }
    function leerDe(almacen, clave) { return de(db.transaction(almacen).objectStore(almacen).get(clave)); }
    function idsDe(tipo) {
      return de(db.transaction('copias').objectStore('copias').getAllKeys()).then(function (ids) {
        return ids.filter(function (id) { return id.indexOf(tipo + '|') === 0; });
      });
    }
    /** La mudanza está comprobada: desde aquí manda IndexedDB. */
    function confirmar() {
      var tx = db.transaction('ajustes', 'readwrite', A_FONDO);
      tx.objectStore('ajustes').put({ clave: 'mudada', valor: Date.now() });
      return fin(tx);
    }
    function enLocal() {
      var t = {};
      op.claves.forEach(function (k) { var x = ls(function (l) { return l.getItem(k); }, null); if (x !== null) t[k] = x; });
      return t;
    }
    function cargar(filas) { filas.forEach(function (f) { memoria[f.clave] = base[f.clave] = f.texto; revs[f.clave] = f.rev; }); }
    function marcar() {
      if (ls(function (l) { return l.getItem(MARCA); }, 'x') === null) {
        ls(function (l) { l.setItem(MARCA, JSON.stringify({ en: 'indexeddb', desde: Date.now() })); });
      }
    }

    /**
     * Llamar UNA vez y esperar antes de leer nada. Devuelve { estado }:
     *   'idb'      todo normal
     *   'mudado'   acaba de pasar los datos de localStorage a IndexedDB
     *   'nuevo'    no había datos en ningún sitio
     *   'local'    aquí no hay IndexedDB: sigue en localStorage, como siempre
     *   'perdido'  ya estaba mudada y la base está vacía: NO empezar de cero sin preguntar
     *   'error'    ya estaba mudada y no se puede abrir: NO escribir nada
     *   'danado'   se han leído, pero op.valido dice que están mal ({ claves }): NO escribir nada.
     *              Se sale con restaurar() o con empezarDeCero(), que solo cambian lo dañado
     */
    function iniciar() {
      var marca = ls(function (l) { return l.getItem(MARCA); }, null), habia = false;
      return abrirBase().then(function (d) {
        db = d;
        db.onversionchange = function () { db.close(); parar('version'); };
        db.onclose = function () { parar('cerrada'); };
        return Promise.all([leerTodo(), leerDe('ajustes', 'mudada')]);
      }).then(function (r) {
        var filas = r[0], hecha = !!r[1];
        modo = 'idb';
        if (!filas.length && marca) { parado = 'perdido'; return { estado: 'perdido' }; }
        // sin confirmar = la mudanza se cortó a medias: sigue mandando localStorage y se repite
        if (!filas.length || (!hecha && Object.keys(enLocal()).length)) {
          return mudar().then(function (res) {
            habia = true;
            return recuperarUrgente().then(function (rec) { res.recuperado = rec; return res; });
          });
        }
        habia = true;
        cargar(filas);
        marcar();
        return (hecha ? Promise.resolve() : confirmar()).then(recuperarUrgente).then(function (rec) {
          return mirarVentanaAntigua().then(function (ant) { return { estado: 'idb', recuperado: rec, antiguas: ant }; });
        });
      }).catch(function (e) {
        console.error('guardado.js: no se pudo abrir', e);
        // Ya mudada: lo que quede en localStorage es viejo. Usarlo y guardar encima perdería datos.
        if (marca || habia) { parado = 'error'; return { estado: 'error', error: e }; }
        modo = 'local';
        memoria = enLocal();
        return { estado: 'local', error: e };
      }).then(function (r) { escuchar(); return revisar(r); });
    }
    /** Datos que se leen pero no sirven: se para antes de que la app abra vacía y guarde encima. */
    function revisar(r) {
      if (!op.valido || parado) return r;
      malas = op.claves.filter(function (k) {
        try { return memoria[k] != null && !op.valido(k, memoria[k]); } catch (e) { console.error(e); return true; }
      });
      if (!malas.length) return r;
      parado = 'danado';
      return { estado: 'danado', claves: malas.slice() };
    }

    /* ---------- La mudanza ----------
       Todo o nada: una sola transacción. Después se lee lo escrito y se compara letra a letra.
       Lo de localStorage NO se borra aquí (ver limpiarMudanza). */
    function mudar() {
      var textos = enLocal(), claves = Object.keys(textos);
      if (!claves.length) return confirmar().then(function () { return { estado: 'nuevo' }; });
      var tx = db.transaction(['datos', 'copias'], 'readwrite', A_FONDO), rev = Date.now();
      tx.objectStore('datos').clear(); tx.objectStore('copias').clear();   // restos de un intento cortado
      claves.forEach(function (k) { tx.objectStore('datos').put({ clave: k, texto: textos[k], rev: rev }); });
      tx.objectStore('copias').put({ id: idCopia('mudanza'), motivo: 'Antes de la mudanza', textos: textos });
      return fin(tx).then(leerTodo).then(function (filas) {
        var leido = {};
        filas.forEach(function (f) { leido[f.clave] = f.texto; });
        var igual = claves.every(function (k) { return leido[k] === textos[k]; });
        if (!igual) {
          var t2 = db.transaction(['datos', 'copias'], 'readwrite');
          t2.objectStore('datos').clear(); t2.objectStore('copias').clear();
          return fin(t2).then(function () { throw new Error('Lo copiado no coincide: no se muda'); });
        }
        return confirmar().then(function () {
          cargar(filas);
          marcar();
          return { estado: 'mudado', claves: claves };
        });
      });
    }

    /** Si una ventana con la versión vieja guardó en localStorage después de la mudanza,
        eso no se pierde: pasa a ser una copia que se puede recuperar. */
    function mirarVentanaAntigua() {
      var viejos = enLocal();
      if (!Object.keys(viejos).length) return Promise.resolve([]);
      return idsDe('mudanza').then(function (ids) { return ids.length ? leerDe('copias', ids[0]) : null; }).then(function (m) {
        var distintas = Object.keys(viejos).filter(function (k) { return !m || m.textos[k] !== viejos[k]; });
        if (!distintas.length) return [];
        var t = {};
        distintas.forEach(function (k) { t[k] = viejos[k]; });
        return guardarCopia('De una ventana con la versión antigua', 'rescate', t).then(function () {
          distintas.forEach(function (k) { ls(function (l) { l.removeItem(k); }); });
          return distintas;
        });
      }).catch(function (e) { console.error(e); return []; });   // sigue en localStorage: otra vez será
    }

    /** Borra lo que quedó en localStorage. Solo si han pasado 7 días y hay una copia FUERA
        del navegador posterior a la mudanza. ultimaCopiaFuera: milisegundos, o null. */
    function limpiarMudanza(ultimaCopiaFuera) {
      if (modo !== 'idb' || parado) return false;
      var m = ls(function (l) { return JSON.parse(l.getItem(MARCA)); }, null);
      if (!m || Date.now() - m.desde < 7 * DIA || !(ultimaCopiaFuera > m.desde)) return false;
      op.claves.forEach(function (k) { ls(function (l) { l.removeItem(k); }); });
      return true;
    }

    /* ---------- Leer y escribir ---------- */
    function leer(clave) {
      if (modo === 'cerrado' && !parado) throw new Error('guardado.js: hay que esperar a iniciar()');
      return memoria[clave] == null ? null : memoria[clave];
    }

    /** Devuelve false si no se va a guardar (díselo a quien usa la app). */
    function escribir(clave, texto) {
      if (parado) return false;
      if (modo === 'cerrado') throw new Error('guardado.js: hay que esperar a iniciar()');
      memoria[clave] = texto;
      if (modo === 'local') {
        try { localStorage.setItem(clave, texto); return true; }
        catch (e) { avisar(tipoError(e), e); return false; }
      }
      pendientes[clave] = true;
      encolar(clave);
      if (escondida) urgente();
      return true;
    }
    function encolar(clave) {
      cola = cola.then(function () { return volcar(clave); }).catch(function (e) { avisar('escritura', e); });
    }
    /** Escribe lo último de esa clave. Si entretanto otra ventana guardó, no la pisa. */
    function volcar(clave) {
      if (parado || !pendientes[clave]) return;      // ya salió con una escritura anterior
      var texto = memoria[clave], choque = null, igual = false, nueva = 0, tx;
      try { tx = db.transaction('datos', 'readwrite'); } catch (e) { return fallo(clave, e); }
      delete pendientes[clave];
      enVuelo[clave] = true;
      var st = tx.objectStore('datos'), g = st.get(clave);
      g.onsuccess = function () {
        var hay = g.result;
        if (hay && hay.texto === texto) { igual = true; nueva = hay.rev; return; }   // nada que escribir
        // choque solo si la otra ventana cambió algo desde lo último que vimos
        if (hay && hay.rev > (revs[clave] || 0) && hay.texto !== base[clave]) { choque = hay; return; }
        nueva = Math.max(Date.now(), (hay ? hay.rev : 0) + 1);
        st.put({ clave: clave, texto: texto, rev: nueva });
      };
      return fin(tx).then(function () {
        delete enVuelo[clave];
        if (choque) return resolver(clave, choque);
        revs[clave] = nueva;
        base[clave] = texto;
        marcar();
        if (hayUrgente && !queda().length) { hayUrgente = false; ls(function (l) { l.removeItem(URGENTE); }); }
        if (canal && !igual) canal.postMessage({ clave: clave, rev: nueva });
      }, function (e) { return fallo(clave, e); });
    }
    function fallo(clave, e) {
      delete enVuelo[clave];
      pendientes[clave] = true;                      // sigue en memoria: se reintenta al volver o al guardar
      avisar(tipoError(e), e);
    }
    function queda() { return Object.keys(Object.assign({}, pendientes, enVuelo)); }
    /** Espera a que todo esté escrito. true si no queda nada pendiente. */
    function vaciar() { return cola.then(function () { return !queda().length; }); }

    /* ---------- Dos ventanas a la vez ---------- */
    function resolver(clave, otra) {
      var junto = op.mezclar ? op.mezclar(clave, memoria[clave], otra.texto, base[clave] == null ? null : base[clave]) : null;
      if (typeof junto === 'string') {
        revs[clave] = otra.rev;
        base[clave] = otra.texto;
        memoria[clave] = junto;
        pendientes[clave] = true;
        if (op.alCambiarFuera) op.alCambiarFuera(clave, junto);
        return volcar(clave);
      }
      var t = {};
      t[clave] = memoria[clave];
      delete pendientes[clave];
      return guardarCopia('Cambio de una ventana que no estaba al día', 'rescate', t).then(function () { parar('otra-ventana'); });
    }
    function alMensaje(d) {
      if (parado || !d || !(d.rev > (revs[d.clave] || 0)) || !op.alCambiarFuera) return;
      if (pendientes[d.clave] || enVuelo[d.clave]) return;   // la escritura en marcha verá el choque
      leerDe('datos', d.clave).then(function (f) {
        if (!f || f.rev <= (revs[d.clave] || 0) || pendientes[d.clave] || enVuelo[d.clave]) return;
        var mem = memoria[d.clave], b = base[d.clave], rev = revs[d.clave];
        memoria[d.clave] = base[d.clave] = f.texto;
        revs[d.clave] = f.rev;
        // la app no puede ahora: se deja como estaba, y si guarda se verá que hay un choque
        if (op.alCambiarFuera(d.clave, f.texto) === false) { memoria[d.clave] = mem; base[d.clave] = b; revs[d.clave] = rev; }
      }).catch(function (e) { console.error(e); });
    }

    /* ---------- Cerrar justo al guardar ----------
       IndexedDB no promete terminar si la página se cierra. Si queda algo a medias, se apunta
       en localStorage, que sí es inmediato, y se recoge al volver a abrir. */
    function urgente() {
      var ks = queda();
      if (!ks.length || modo !== 'idb' || parado) return;
      var u = { textos: {}, base: {} };
      ks.forEach(function (k) { u.textos[k] = memoria[k]; u.base[k] = revs[k] || 0; });
      hayUrgente = ls(function (l) { l.setItem(URGENTE, JSON.stringify(u)); return true; }, false);
    }
    function recuperarUrgente() {
      var u = ls(function (l) { return JSON.parse(l.getItem(URGENTE)); }, null);
      if (!u || !u.textos) return Promise.resolve([]);
      var puestas = [], sueltas = {}, tx = db.transaction(['datos', 'copias'], 'readwrite', A_FONDO);
      Object.keys(u.textos).forEach(function (k) {
        if (op.claves.indexOf(k) === -1 || memoria[k] === u.textos[k]) return;   // sí llegó a escribirse
        if ((revs[k] || 0) !== (u.base[k] || 0)) { sueltas[k] = u.textos[k]; return; }
        memoria[k] = u.textos[k];
        revs[k] = Math.max(Date.now(), (revs[k] || 0) + 1);
        tx.objectStore('datos').put({ clave: k, texto: memoria[k], rev: revs[k] });
        puestas.push(k);
      });
      if (Object.keys(sueltas).length) tx.objectStore('copias').put({ id: idCopia('rescate'), motivo: 'Último cambio sin guardar', textos: sueltas });
      return fin(tx).then(function () { ls(function (l) { l.removeItem(URGENTE); }); return puestas; }, function (e) {
        puestas.forEach(function (k) { pendientes[k] = true; });   // en memoria está: se reintenta al guardar
        avisar(tipoError(e), e);
        return puestas;
      });
    }
    function escuchar() {
      if (modo !== 'idb') return;
      if (global.BroadcastChannel) {
        canal = new BroadcastChannel('guardado:' + op.base);
        canal.onmessage = function (e) { alMensaje(e.data); };
      }
      function esconder() { escondida = true; urgente(); }
      function volver() {
        escondida = false;
        Object.keys(pendientes).forEach(encolar);
        // el móvil congela las ventanas de fondo y puede perderse un aviso: se mira al volver
        op.claves.forEach(function (k) { alMensaje({ clave: k, rev: Infinity }); });
      }
      global.addEventListener('pagehide', esconder);
      global.addEventListener('pageshow', volver);
      document.addEventListener('visibilitychange', function () { if (document.hidden) esconder(); else volver(); });
    }

    /* ---------- Copias internas ----------
       Sirven para deshacer un error. NO sustituyen a la copia fuera del navegador: si se borran
       los datos del sitio, se borran con ellos. */
    function idCopia(tipo) { return tipo + '|' + new Date().toISOString() + '|' + (++serie); }
    function todo() { var t = {}; op.claves.forEach(function (k) { t[k] = leer(k); }); return t; }
    function guardarCopia(motivo, tipo, textos) {
      var tx = db.transaction('copias', 'readwrite', A_FONDO), st = tx.objectStore('copias');
      st.put({ id: idCopia(tipo), motivo: motivo, textos: textos });
      st.getAllKeys().onsuccess = function (e) {
        var mias = e.target.result.filter(function (id) { return id.indexOf(tipo + '|') === 0; });
        mias.slice(0, Math.max(0, mias.length - (CONSERVAR[tipo] || 1))).forEach(function (id) { st.delete(id); });
      };
      return fin(tx);
    }
    /** Antes de importar, restaurar, borrar mucho… */
    function copiar(motivo) {
      if (modo !== 'idb' || parado) return Promise.resolve(false);
      return guardarCopia(motivo, 'otra', todo()).then(function () { return true; });
    }
    /** Llamar en cada arranque. 'hecha' | 'reciente' | 'igual' (nada ha cambiado) | 'no' */
    function copiaSemanal() {
      if (modo !== 'idb' || parado) return Promise.resolve('no');
      return idsDe('semana').then(function (ids) {
        var id = ids.pop();
        if (id && Date.now() - Date.parse(id.split('|')[1]) < 7 * DIA) return null;
        return id ? leerDe('copias', id) : {};
      }).then(function (u) {
        if (!u) return 'reciente';
        var t = todo();
        u = u.textos && u;
        if (u && op.claves.every(function (k) { return (u.textos[k] || null) === t[k]; })) return 'igual';
        if (!op.claves.some(function (k) { return t[k] !== null; })) return 'no';
        return guardarCopia('Copia semanal', 'semana', t).then(function () { return 'hecha'; });
      });
    }
    /** [{ id, fecha, motivo, tamano, resumen }], la más reciente primero. resumir(textos) es opcional:
        lo que devuelva sale en resumen (p. ej. «812 movimientos»). */
    function copias(resumir) {
      if (!db) return Promise.resolve([]);
      return de(db.transaction('copias').objectStore('copias').getAll()).then(function (cs) {
        return cs.map(function (c) {
          return { id: c.id, fecha: new Date(c.id.split('|')[1]), motivo: c.motivo, resumen: resumir ? resumir(c.textos) : '',
            tamano: Object.keys(c.textos).reduce(function (s, k) { return s + (c.textos[k] || '').length; }, 0) };
        }).sort(function (a, b) { return b.fecha - a.fecha; });
      });
    }
    /** Borra las copias internas y lo que quede en localStorage de antes de la mudanza. Para apps que
        cifran: al poner contraseña, lo de antes está sin cifrar. */
    function olvidarCopias() {
      if (modo !== 'idb') return Promise.resolve();
      op.claves.forEach(function (k) { ls(function (l) { l.removeItem(k); }); });
      var tx = db.transaction('copias', 'readwrite', A_FONDO);
      tx.objectStore('copias').clear();
      return fin(tx);
    }
    /** Vuelve a una copia interna (lo de ahora se guarda antes). Después, recarga la página.
        Si el estado es 'danado', solo cambia lo dañado: lo demás está bien y es más nuevo. */
    function restaurar(id) {
      return vaciar().then(function () { return leerDe('copias', id); }).then(function (c) {
        if (!c) throw new Error('Esa copia ya no está');
        var nuevos = {};
        Object.keys(c.textos).forEach(function (k) { if (!malas.length || malas.indexOf(k) !== -1) nuevos[k] = c.textos[k]; });
        return (malas.length ? apartarDanado() : guardarCopia('Antes de restaurar', 'otra', todo())).then(function () { return poner(nuevos); });
      });
    }
    /** Lo dañado, tal cual, a una copia de rescate: a veces se puede recuperar algo de ahí. */
    function apartarDanado() {
      var t = {};
      malas.forEach(function (k) { t[k] = memoria[k]; });
      return guardarCopia('Datos dañados', 'rescate', t);
    }
    /** Cambia unos datos por otros de una vez. Si falla, no ha cambiado nada, tampoco en memoria. */
    function poner(textos) {
      var tx = db.transaction('datos', 'readwrite', A_FONDO), r = {};
      Object.keys(textos).forEach(function (k) {
        r[k] = Math.max(Date.now(), (revs[k] || 0) + 1);
        tx.objectStore('datos').put({ clave: k, texto: textos[k], rev: r[k] });
      });
      return fin(tx).then(function () {
        Object.keys(textos).forEach(function (k) { memoria[k] = base[k] = textos[k]; revs[k] = r[k]; });
      });
    }

    /* ---------- Copia fuera: carpeta del ordenador (Chrome y Edge) ----------
       Se elige una vez (mejor una de OneDrive). Cada copia es un fichero nuevo; no se borra ninguno. */
    function puedeCarpeta() { return modo === 'idb' && typeof global.showDirectoryPicker === 'function'; }
    function guardarCarpeta(h) {
      var tx = db.transaction('ajustes', 'readwrite');
      tx.objectStore('ajustes').put({ clave: 'carpeta', valor: h });
      return fin(tx).then(function () { return h.name; });
    }
    /** Nombre de la carpeta elegida, o null. */
    function carpeta() {
      if (!db) return Promise.resolve(null);
      return leerDe('ajustes', 'carpeta').then(function (f) { return f ? f.valor.name : null; }).catch(function () { return null; });
    }
    /** Deja de usarla. Las copias que ya hay en ella se quedan. */
    function quitarCarpeta() {
      var tx = db.transaction('ajustes', 'readwrite');
      tx.objectStore('ajustes').delete('carpeta');
      return fin(tx);
    }
    /** Directamente desde el clic de un botón. */
    function elegirCarpeta() { return global.showDirectoryPicker({ id: op.base, mode: 'readwrite' }).then(guardarCarpeta); }
    /** 'hecha' | 'sin-carpeta' | 'sin-permiso' | 'error'. conClic: se puede pedir permiso. */
    function copiaEnCarpeta(nombre, contenido, conClic) {
      if (!db) return Promise.resolve('sin-carpeta');
      return leerDe('ajustes', 'carpeta').then(function (f) {
        if (!f) return 'sin-carpeta';
        var h = f.valor, modoRW = { mode: 'readwrite' };
        return Promise.resolve(h.queryPermission ? h.queryPermission(modoRW) : 'granted').then(function (p) {
          return p === 'prompt' && conClic ? h.requestPermission(modoRW) : p;
        }).then(function (p) {
          if (p !== 'granted') return 'sin-permiso';
          return h.getFileHandle(nombre, { create: true }).then(function (fh) {
            return fh.createWritable().then(function (w) {
              return w.write(contenido).then(function () { return w.close(); });
            }).then(function () { return fh.getFile(); }).then(function (x) { return x.text(); })
              .then(function (t) { return t === contenido ? 'hecha' : 'error'; });
          });
        });
      }).catch(function (e) { console.error('guardado.js: copia en carpeta', e); return 'error'; });
    }

    /* ---------- Espacio y protección ---------- */
    function tamano() { return op.claves.reduce(function (s, k) { return s + (leer(k) || '').length; }, 0); }
    /** { propio, usado, cuota, pct, nivel } o null si el navegador no lo dice. */
    function espacio() {
      if (!(navigator.storage && navigator.storage.estimate)) return Promise.resolve(null);
      var tope = new Promise(function (r) { setTimeout(function () { r(null); }, 3000); });
      return Promise.race([navigator.storage.estimate(), tope]).then(function (e) {
        if (!e || !e.quota) return null;
        var pct = (e.usage || 0) / e.quota;
        return { propio: tamano(), usado: e.usage || 0, cuota: e.quota, pct: pct, nivel: pct >= 0.9 ? 'mal' : pct >= 0.7 ? 'aviso' : 'bien' };
      }).catch(function () { return null; });
    }
    /** ¿Cabe esto antes de importarlo? Con margen: hasta 2 bytes por letra, y sitio para una copia. */
    function cabe(letras) {
      return espacio().then(function (e) { return !e || e.cuota - e.usado > letras * 4; });
    }
    /** Pide al navegador que no borre los datos si falta espacio. true | false | null (no se sabe). */
    function proteger() {
      if (!(navigator.storage && navigator.storage.persist)) return Promise.resolve(null);
      return navigator.storage.persisted().then(function (s) { return s || navigator.storage.persist(); }).catch(function () { return null; });
    }

    /** Solo tras 'perdido' o 'danado', y solo si quien usa la app lo elige. Al terminar, recarga la página.
        Tras 'danado' se vacía solo lo dañado, que antes se guarda aparte. */
    function empezarDeCero() {
      if (parado === 'perdido') { parado = null; ls(function (l) { l.removeItem(MARCA); }); }
      if (parado !== 'danado') return Promise.resolve();
      if (modo === 'local') return new Promise(function (listo) {   // sin copias internas: se aparta con otro nombre
        malas.forEach(function (k) { localStorage.setItem(k + '.danado', memoria[k]); localStorage.removeItem(k); });
        listo();
      });
      var vacio = {};
      malas.forEach(function (k) { vacio[k] = null; });
      return apartarDanado().then(function () { return poner(vacio); });
    }
    /** Borra datos, copias y carpeta de esta app en este dispositivo. */
    function borrarTodo() {
      op.claves.concat(MARCA, URGENTE).forEach(function (k) { ls(function (l) { l.removeItem(k); }); });
      memoria = {}; revs = {}; base = {}; pendientes = {};
      if (!db) return Promise.resolve();
      var tx = db.transaction(['datos', 'copias', 'ajustes'], 'readwrite');
      ['datos', 'copias', 'ajustes'].forEach(function (s) { tx.objectStore(s).clear(); });
      return fin(tx);
    }

    return {
      iniciar: iniciar, leer: leer, escribir: escribir, vaciar: vaciar,
      copiar: copiar, copiaSemanal: copiaSemanal, copias: copias, restaurar: restaurar, olvidarCopias: olvidarCopias,
      puedeCarpeta: puedeCarpeta, carpeta: carpeta, elegirCarpeta: elegirCarpeta, guardarCarpeta: guardarCarpeta,
      quitarCarpeta: quitarCarpeta, copiaEnCarpeta: copiaEnCarpeta,
      tamano: tamano, espacio: espacio, cabe: cabe, proteger: proteger,
      limpiarMudanza: limpiarMudanza, empezarDeCero: empezarDeCero, borrarTodo: borrarTodo,
      get modo() { return modo; }, get parado() { return parado; }
    };
  }

  global.Guardado = { crear: crear };
})(window);
