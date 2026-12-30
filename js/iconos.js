/* ============================================================
   iconos.js — iconos de la interfaz y las cuatro formas del juego
   (corazón, luna, sol y trébol), una por color de respuesta.
   ============================================================ */
window.PL = window.PL || {};
PL.iconos = (function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  // Trazos en una rejilla de 24 × 24.
  const ICONOS = {
    jugar: 'M4 4.500h7v7H4zM13 4.500h7v7h-7zM4 13.500h7v7H4zM13 13.500h7v7h-7z',
    dias: 'M4.500 6h15v14h-15zM4.500 10.500h15M8.500 3.500V8M15.500 3.500V8M9 15.200l2.200 2.200L15.300 13',
    historico: 'M12 20.500a8.500 8.500 0 1 0-8.500-8.500M3.500 6.500V12H9M12 7.500V12l3 2',
    ideas: 'M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.500 10.900c.4.3.5.700.5 1.100h6c0-.4.1-.8.5-1.100A6 6 0 0 0 12 3.500z',
    notas: 'M4 6.800l1.500 1.500L8.300 5.300M4 15.800l1.500 1.500 2.800-3M12 7h8M12 16h8',
    mas: 'M12 5v14M5 12h14', cerrar: 'M6 6l12 12M18 6 6 18', bien: 'M5 12.500 10 17.500 19.500 7',
    buscar: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20.500 20.500',
    editar: 'M5 19l.8-3.800L16 5l3 3L8.800 18.200zM14 7l3 3', papelera: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7M10.300 10.500v6M13.700 10.500v6',
    corazon: 'M12 20C5 15.500 3.500 12 3.500 9.200 3.500 6.500 5.500 5 7.600 5 9.500 5 11 6 12 7.700 13 6 14.500 5 16.400 5c2.100 0 4.100 1.500 4.100 4.200C20.500 12 19 15.500 12 20z',
    azar: 'M4 7h3.500L16 17h4M4 17h3.500l2-2.400M13.500 9.400 16 7h4M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500',
    reloj: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2', deshacer: 'M5 9h9.500a5 5 0 0 1 0 10H8M8.500 5 4.500 9l4 4',
    descargar: 'M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14', subir: 'M12 15.500V4M7.500 8.500 12 4l4.500 4.500M5 20h14',
    compartir: 'M12 14V3.500M8 7l4-3.500L16 7M7 11H5v9.500h14V11h-2', instalar: 'M7 3.500h10v17H7zM12 7v6.500M9.500 11.200 12 13.700l2.500-2.500M11 17.700h2',
    copiar: 'M9 8.500h10.500v12H9zM15 8.500v-5H4.500v12H9',
    calendario: 'M4.500 6h15v14h-15zM4.500 10.500h15M8.500 3.500V8M15.500 3.500V8', otro: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM8.500 12h.1M12 12h.1M15.500 12h.1'
  };

  function redonda(x, y, r) { return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0z'; }
  function picos(n, fuera, dentro) {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? dentro : fuera, a = Math.PI * i / n;
      d += (i ? 'L' : 'M') + (12 + r * Math.sin(a)).toFixed(2) + ' ' + (12 - r * Math.cos(a)).toFixed(2);
    }
    return d + 'z';
  }
  /** Rueda de ocho dientes con su agujero. */
  function rueda() {
    let d = '';
    for (let i = 0; i < 8; i++) {
      [[-0.25, 6.800], [-0.16, 9.300], [0.16, 9.300], [0.25, 6.800]].forEach(function (p) {
        const a = Math.PI * i / 4 + p[0];
        d += (d ? 'L' : 'M') + (12 + p[1] * Math.sin(a)).toFixed(2) + ' ' + (12 - p[1] * Math.cos(a)).toFixed(2);
      });
    }
    return d + 'z' + redonda(12, 12, 2.700);
  }
  ICONOS.ajustes = rueda();
  // El orden es el de los colores de respuesta: rojo, azul, amarillo y verde.
  const FORMAS = [
    { nombre: 'corazón', d: ICONOS.corazon },
    { nombre: 'luna', d: 'M15 3a9 9 0 1 0 6 15.500A8 8 0 0 1 15 3z' },
    { nombre: 'sol', d: picos(8, 10, 6.6) },
    { nombre: 'trébol', d: redonda(8, 8, 4.6) + redonda(16, 8, 4.6) + redonda(8, 16, 4.6) + redonda(16, 16, 4.6) + redonda(12, 12, 3) }
  ];

  function nodo(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function dibujo(d, clase) {
    const s = nodo('svg', { viewBox: '0 0 24 24', class: clase, 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(nodo('path', { d: d }));
    return s;
  }
  /** Icono decorativo: el nombre accesible lo pone el botón. lleno: relleno de su color. */
  function icono(nombre, lleno) { return dibujo(ICONOS[nombre] || ICONOS.otro, 'ico' + (lleno ? ' ico--lleno' : '')); }
  function forma(i) { return dibujo(FORMAS[i % FORMAS.length].d, 'forma'); }

  return { icono: icono, forma: forma };
})();
