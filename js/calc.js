/* ============================================================
   calc.js — las reglas: qué ideas entran en la partida, cómo se
   reparten en rondas y cómo se ordenan los días y el histórico.
   Solo cuentas: ni pantalla ni almacenamiento.
   ============================================================ */
window.PL = window.PL || {};
PL.calc = (function () {
  'use strict';
  const U = PL.utils;
  const POR_RONDA = 4, MAX_RONDAS = 4, MIN = 4, RECIENTE = 30;

  /**
   * Las ideas que encajan. Si con todo lo pedido salen menos de 4, se
   * afloja primero el dinero y luego el sitio, y se dice; el mood, nunca.
   * → { lista, aflojado: '' | 'coste' | 'todo' }
   */
  function candidatas(ideas, op) {
    const deMood = ideas.filter(function (i) { return i.moods.some(function (m) { return op.moods.indexOf(m) >= 0; }); });
    const deSitio = deMood.filter(function (i) { return op.donde === 'igual' || i.donde === 'igual' || i.donde === op.donde; });
    const justas = deSitio.filter(function (i) { return i.coste <= op.coste; });
    if (justas.length >= MIN || justas.length === deMood.length) return { lista: justas, aflojado: '' };
    if (deSitio.length >= MIN || deSitio.length === deMood.length) return { lista: deSitio, aflojado: 'coste' };
    return { lista: deMood, aflojado: 'todo' };
  }

  /** Las ideas hechas en los últimos 30 días: { id: true } */
  function hechasHacePoco(planes, hoy) {
    const r = {};
    planes.forEach(function (p) { if (p.hecho && p.idea && U.entre(p.fecha, hoy) < RECIENTE) r[p.idea] = true; });
    return r;
  }
  /** Baraja, con ventaja para «para la próxima» y dejando para el final lo hecho hace poco. */
  function sortear(ideas, planes, hoy, azar) {
    azar = azar || Math.random;
    const poco = hechasHacePoco(planes, hoy);
    return ideas.map(function (i) {
      // reciente: lo dice la partida que llega por enlace, con el histórico de quien la manda.
      return { i: i, peso: azar() + (i.proxima ? 0.6 : 0) - (poco[i.id] || i.reciente ? 2 : 0) };
    }).sort(function (a, b) { return b.peso - a.peso; }).slice(0, POR_RONDA * MAX_RONDAS).map(function (x) { return x.i; });
  }

  /** Reparte en rondas de 2 a 4. Con 4 o menos hay una sola: la final. */
  function repartir(lista) {
    if (lista.length <= POR_RONDA) return [lista.slice()];
    const n = Math.min(MAX_RONDAS, Math.ceil(lista.length / POR_RONDA)), rondas = [];
    for (let i = 0; i < n; i++) rondas.push([]);
    lista.forEach(function (x, i) { rondas[i % n].push(x); });
    return rondas;
  }

  function porHora(a, b) { return (a.hora || '99') < (b.hora || '99') ? -1 : (a.hora || '99') > (b.hora || '99') ? 1 : a.creado - b.creado; }
  function finDe(b) { return U.sumar(b.desde, b.dias - 1); }

  /**
   * Lo que viene. → { dudas: planes pasados sin confirmar, grupos }
   * grupos: { bloque | null, orden, dias: [{ fecha, planes }] }, por fecha.
   * Un plan es de un grupo de días si su fecha cae dentro.
   */
  function agenda(planes, bloques, hoy) {
    const dudas = planes.filter(function (p) { return !p.hecho && p.fecha < hoy; }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    const vivos = planes.filter(function (p) { return p.fecha >= hoy; }), puestos = {}, grupos = [];
    bloques.filter(function (b) { return finDe(b) >= hoy; }).sort(function (a, b) { return a.desde < b.desde ? -1 : 1; }).forEach(function (b) {
      const dias = [];
      for (let i = 0; i < b.dias; i++) {
        const f = U.sumar(b.desde, i);
        if (f < hoy) continue;
        const suyos = vivos.filter(function (p) { return p.fecha === f && !puestos[p.id]; }).sort(porHora);
        suyos.forEach(function (p) { puestos[p.id] = 1; });
        dias.push({ fecha: f, planes: suyos });
      }
      grupos.push({ bloque: b, orden: b.desde, dias: dias });
    });
    const sueltos = {};
    vivos.forEach(function (p) { if (!puestos[p.id]) (sueltos[p.fecha] = sueltos[p.fecha] || []).push(p); });
    Object.keys(sueltos).forEach(function (f) { grupos.push({ bloque: null, orden: f, dias: [{ fecha: f, planes: sueltos[f].sort(porHora) }] }); });
    grupos.sort(function (a, b) { return a.orden < b.orden ? -1 : a.orden > b.orden ? 1 : 0; });
    return { dudas: dudas, grupos: grupos };
  }

  /** Lo hecho, por meses y de lo último a lo primero: [{ mes: 'Diciembre de 2026', planes }] */
  function porMeses(hechos) {
    const r = [];
    hechos.slice().sort(function (a, b) { return a.fecha === b.fecha ? b.creado - a.creado : a.fecha < b.fecha ? 1 : -1; }).forEach(function (p) {
      const k = p.fecha.slice(0, 7);
      if (!r.length || r[r.length - 1].k !== k) r.push({ k: k, mes: U.mes(p.fecha), planes: [] });
      r[r.length - 1].planes.push(p);
    });
    return r;
  }

  return { MIN: MIN, candidatas: candidatas, hechasHacePoco: hechasHacePoco, sortear: sortear, repartir: repartir, agenda: agenda, finDe: finDe, porMeses: porMeses };
})();
