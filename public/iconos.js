// Íconos dibujados por código (reemplazan a los emojis): se ven iguales en todos los dispositivos y respetan la paleta.
// ico('copa') → <svg> en línea (1em, toma el color del texto salvo los que tienen color propio).
// icoCanvas(cx,'choque',x,y,tam) → el mismo dibujo en un <canvas> (Path2D).
// bandera('Argentina') → bandera simplificada en SVG (proporción 3:2).
(function (g) {
  'use strict';
  // Cada ícono: lista de capas [path (24×24), color o null = currentColor], y 'e' si usa la regla evenodd (huecos).
  const C = null, ORO = '#f2b705', ROJO = '#e0584f', VERDE = '#3ddc84', AMA = '#f5c518', BCO = '#ffffff', NEG = '#1b1b1b', GRIS = '#c9d3cc';
  const nube = 'M7 17a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 17.8 8.6 4.2 4.2 0 0 1 17.5 17z';
  const altavoz = 'M3 9h4l5-4v14l-5-4H3z';
  const I = {
    copa: { c: ORO, e: 1, d: ['M7 2h10v2h3.5v3c0 2.6-1.9 4.6-4.3 4.9A5.2 5.2 0 0 1 13 15V17h3v2H8v-2h3v-2a5.2 5.2 0 0 1-3.2-3.1C5.4 11.6 3.5 9.6 3.5 7V4H7z M5.5 6v1c0 1.2.7 2.2 1.8 2.6A9.5 9.5 0 0 1 7 6z M18.5 6H17c0 1.3-.1 2.5-.3 3.6 1.1-.4 1.8-1.4 1.8-2.6z', 'M6.5 20h11v2h-11z'] },
    pelota: { L: [['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', BCO], ['M12 7.6l3.6 2.6-1.4 4.2H9.8L8.4 10.2z M12 2.1V4.6l3 1.2 3-2.2A10 10 0 0 0 12 2.1z M21.9 11.2l-2.4-1.4-.6 3.2 2.2 2.6a10 10 0 0 0 .8-4.4z M16.6 20.9l.6-2.9-2.6-1.8H9.4L6.8 18l.6 2.9a10 10 0 0 0 9.2 0z M2.9 15.6l2.2-2.6-.6-3.2-2.4 1.4a10 10 0 0 0 .8 4.4z M6 3.6l3 2.2 3-1.2V2.1A10 10 0 0 0 6 3.6z', NEG]] },
    amarilla: { c: AMA, d: ['M7.5 3h9A1.5 1.5 0 0 1 18 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3z'] },
    roja: { c: ROJO, d: ['M7.5 3h9A1.5 1.5 0 0 1 18 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3z'] },
    check: { d: ['M9.5 16.2 5.3 12l-1.5 1.5L9.5 19.2 21 7.6l-1.5-1.5z'] },
    ok: { c: VERDE, e: 1, d: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M10.5 16.4 6.3 12.2l1.4-1.4 2.8 2.8 5.8-5.8 1.4 1.4z'] },
    reloj: { e: 1, d: ['M6 2h12v2h-1v2.5c0 2-1.2 3.7-3 4.6v1.8c1.8.9 3 2.6 3 4.6V20h1v2H6v-2h1v-2.5c0-2 1.2-3.7 3-4.6v-1.8C8.2 10.2 7 8.5 7 6.5V4H6z M9 4v2.5c0 1.7 1.3 3 3 3s3-1.3 3-3V4z M12 14.5c-1.7 0-3 1.3-3 3V20h6v-2.5c0-1.7-1.3-3-3-3z', 'M10 18h4v2h-4z'] },
    alerta: { c: ORO, e: 1, d: ['M12 2.5 1.5 21h21z M11 9h2v6h-2z M11 16.5h2v2h-2z'] },
    compartir: { d: ['M12 2l5 5h-3.5v7h-3V7H7z M4 12h3v7h10v-7h3v10H4z'] },
    mano: { d: ['M1 9.5 5 6.5l4 1.5 2.2-1.2h3.3L23 11v2.6l-2.2 1L15.7 10.2 12.8 12 10.6 11l-1.7.8 6.2 5.4-1.6 1.6L5.6 13.6 1 12.5z M6.5 16.8 8 15.4l2 1.7-1.5 1.4z M9.3 19l1.5-1.4 1.8 1.6-1.5 1.4z'] },
    medalla: { c: ORO, e: 1, d: ['M6.5 2h4l1.5 4.5L13.5 2h4l-3.2 7.6A6.5 6.5 0 1 1 9.7 9.6z M12 11.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z'] },
    arco: { d: ['M1.5 5h21v14h-2V7h-17v12h-2z', 'M5 9h14v1H5z M5 12h14v1H5z M5 15h14v1H5z M7.5 7h1v12h-1z M11.5 7h1v12h-1z M15.5 7h1v12h-1z'] },
    ubicacion: { c: ROJO, e: 1, d: ['M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z M12 6.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5z'] },
    ojo: { e: 1, d: ['M12 5C6.5 5 2.7 9 1.5 12 2.7 15 6.5 19 12 19s9.3-4 10.5-7C21.3 9 17.5 5 12 5z M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M12 10.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6z'] },
    casa: { d: ['M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z'] },
    avion: { d: ['M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z'] },
    saltar: { d: ['M3 5l8 7-8 7z M11 5l8 7-8 7z M19 5h2v14h-2z'] },
    robot: { e: 1, d: ['M11 2h2v3h4a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h4z M8.5 9.5a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z M15.5 9.5a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z M8.5 15h7v1.6h-7z', 'M1 10h2v5H1z M21 10h2v5h-2z'] },
    sube: { c: VERDE, d: ['M12 3 3.5 13.5H9V21h6v-7.5h5.5z'] },
    baja: { c: ROJO, d: ['M12 21 3.5 10.5H9V3h6v7.5h5.5z'] },
    pulgar: { d: ['M2 10h4v11H2z M8 10.5 11.6 2.6c1.5 0 2.7 1.2 2.6 2.7L13.9 9H20a2 2 0 0 1 2 2.4l-1.4 7.4A2.7 2.7 0 0 1 18 21H8z'] },
    pulgarabajo: { d: ['M2 14h4V3H2z M8 13.5 11.6 21.4c1.5 0 2.7-1.2 2.6-2.7L13.9 15H20a2 2 0 0 0 2-2.4l-1.4-7.4A2.7 2.7 0 0 0 18 3H8z'] },
    guante: { d: ['M7 22v-4.5L4 13V7.5a1.5 1.5 0 0 1 3 0V11h1V4.5a1.5 1.5 0 0 1 3 0V10h1V3.5a1.5 1.5 0 0 1 3 0V10h1V5.5a1.5 1.5 0 0 1 3 0v8L17 17.5V22z'] },
    play: { d: ['M7 4v16l13-8z'] },
    pausa: { d: ['M6 4h4v16H6z M14 4h4v16h-4z'] },
    lesion: { c: ROJO, d: ['M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'] },
    plantel: { d: ['M9 4a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7z M2 20c0-3.9 3.1-7 7-7s7 3.1 7 7z M16.5 5a3 3 0 1 1 0 6a3 3 0 1 1 0-6z M17.5 13c2.6.4 4.5 2.6 4.5 5.3V20h-4.3c0-2.6-1-5-2.7-6.6.8-.3 1.6-.4 2.5-.4z'] },
    persona: { d: ['M12 3a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z'] },
    guardar: { e: 1, d: ['M4 3h13l4 4v14H4z M7 5v5h9V5z M12.5 13a3 3 0 1 0 0 6a3 3 0 1 0 0-6z'] },
    cruz: { c: ROJO, d: ['M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z'] },
    cambio: { d: ['M7 7h10V4l4.5 4.5L17 13V10H7v3H5V9a2 2 0 0 1 2-2z M17 17H7v3l-4.5-4.5L7 11v3h10v-3h2v4a2 2 0 0 1-2 2z'] },
    objetivo: { c: ROJO, e: 1, d: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 5a7 7 0 1 1 0 14a7 7 0 1 1 0-14z M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3z'] },
    banderin: { L: [['M5 2h2v20H5z', null], ['M7 3h12l-3 4.5 3 4.5H7z', ROJO]] },
    rayo: { c: ORO, d: ['M13 2 4 14h6l-1 8 9-12h-6z'] },
    silencio: { d: [altavoz, 'M15.3 9.1l1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z'] },
    sonido: { d: [altavoz, 'M15 8.5a5 5 0 0 1 0 7l-1.4-1.4a3 3 0 0 0 0-4.2z M17.8 5.7a9 9 0 0 1 0 12.6l-1.4-1.4a7 7 0 0 0 0-9.8z'] },
    banderablanca: { L: [['M5 2h2v20H5z', null], ['M7 3h12v9H7z', BCO]] },
    rebobinar: { d: ['M11 5v14l-9-7z M21 5v14l-9-7z'] },
    estrella: { c: ORO, d: ['M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z'] },
    stats: { d: ['M3 19h18v2H3z M5 10h3v8H5z M10.5 4h3v14h-3z M16 13h3v5h-3z'] },
    micro: { d: ['M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z M5.5 10h2a4.5 4.5 0 0 0 9 0h2a6.5 6.5 0 0 1-5.5 6.4V19h3v2h-8v-2h3v-2.6A6.5 6.5 0 0 1 5.5 10z'] },
    lupa: { e: 1, d: ['M10 3a7 7 0 1 0 4.2 12.6l5.6 5.6 1.4-1.4-5.6-5.6A7 7 0 0 0 10 3z M10 5a5 5 0 1 1 0 10a5 5 0 1 1 0-10z'] },
    corona: { c: ORO, d: ['M3 7.5l4.5 4L12 4.5l4.5 7 4.5-4L19 19H5z M5 20.5h14V22H5z'] },
    candado: { e: 1, d: ['M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10z M9 10h6V7a3 3 0 0 0-6 0z'] },
    descanso: { d: ['M14 2a9.5 9.5 0 1 0 8 13.5A7.5 7.5 0 0 1 14 2z'] },
    calendario: { e: 1, d: ['M3 5h18v16H3z M5 10v9h14v-9z M7 12h3v3H7z M11 12h3v3h-3z M15 12h3v3h-3z', 'M7 2h2v4H7z M15 2h2v4h-2z'] },
    fuerza: { d: ['M1 10h2V8h3v8H3v-2H1z M18 8h3v2h2v4h-2v2h-3z M6 11h12v2H6z'] },
    botin: { d: ['M2 13.5 3 7h5l2 3.5 6 1.5c2.6.7 5 1.9 6 3.6V18H2z M3 19h3v2H3z M9 19h3v2H9z M15 19h3v2h-3z'] },
    sorteo: { e: 1, d: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M12 6.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M11 9h2v4h-2z'] },
    choque: { c: ORO, d: ['M12 1l2.2 6.2L19 3l-1.8 6.3L23 11l-5.6 2.6L21 19l-6-2.2L13 23l-2-6.2L5 20l2.6-5.6L1 13l6-2.6L4 4.5l6 2.5z'] },
    festejo: { d: ['M12 2a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5z M4 2.5l2 .5 2.5 5.5h7L18 3l2-.5-2.5 8L15 12v10h-2.5v-6h-1v6H9V12l-2.5-1.5z'] },
    sol: { c: ORO, d: ['M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z M11 0h2v4h-2z M11 20h2v4h-2z M0 11h4v2H0z M20 11h4v2h-4z M3.5 4.9l1.4-1.4 2.8 2.8-1.4 1.4z M16.3 17.7l1.4-1.4 2.8 2.8-1.4 1.4z M3.5 19.1l2.8-2.8 1.4 1.4-2.8 2.8z M16.3 6.3l2.8-2.8 1.4 1.4-2.8 2.8z'] },
    nublado: { c: GRIS, d: [nube] },
    lluvia: { L: [[nube, GRIS], ['M8 18.5h1.6l-1 3H7z M12 18.5h1.6l-1 3H11z M16 18.5h1.6l-1 3H15z', '#75aadb']] },
    tormenta: { L: [[nube, GRIS], ['M12.5 16 9 21h2.5l-1 3 4-5.5H12l1.2-2.5z', ORO]] },
    nieve: { c: '#dfefff', d: ['M11 2h2v20h-2z M2 11h20v2H2z M4.2 5.6l1.4-1.4 14.2 14.2-1.4 1.4z M4.2 18.4 18.4 4.2l1.4 1.4L5.6 19.8z'] },
    viento: { c: GRIS, d: ['M3 8h11.5a2.5 2.5 0 1 0-2.5-2.5h2a.5.5 0 1 1 .5.5H3z M3 12h15.5a3 3 0 1 1-3 3h2a1 1 0 1 0 1-1H3z M3 16h7v2H3z'] },
  };
  const capas = n => { const i = I[n]; if (!i) return []; return i.L ? i.L : i.d.map(d => [d, i.c || null]); };
  function ico(n, cls) {
    const i = I[n]; if (!i) return '';
    const p = capas(n).map(([d, c]) => `<path d="${d}"${c ? ` fill="${c}"` : ''}/>`).join('');
    return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="currentColor"${i.e ? ' fill-rule="evenodd"' : ''} aria-hidden="true" focusable="false">${p}</svg>`;
  }
  // En canvas: centrado en (x,y), con lado `tam` px. Los de color «currentColor» usan `color`.
  function icoCanvas(cx, n, x, y, tam, color) {
    const i = I[n]; if (!i || typeof Path2D === 'undefined') return;
    cx.save(); cx.translate(x - tam / 2, y - tam / 2); cx.scale(tam / 24, tam / 24);
    for (const [d, c] of capas(n)) { cx.fillStyle = c || color || '#fff'; cx.fill(new Path2D(d), i.e ? 'evenodd' : 'nonzero'); }
    cx.restore();
  }

  // ---- Banderas simplificadas (sin escudos): franjas h(orizontales) o v(erticales), con pesos opcionales, y extras.
  const AZ = '#0038a8', RJ = '#d52b1e', BL = '#ffffff', VD = '#009b3a', AM = '#fcd116', NG = '#000000', CE = '#75aadb';
  const B = {
    Argentina: { h: [CE, BL, CE], x: [['c', 15, 10, 2.6, '#f6b40e']] },
    Uruguay: { h: [BL, AZ, BL, AZ, BL, AZ, BL, AZ, BL], x: [['r', 0, 0, 12, 11.1, BL], ['c', 6, 5.5, 2.8, '#f6b40e']] },
    Paraguay: { h: [RJ, BL, AZ] },
    Chile: { h: [BL, RJ], x: [['r', 0, 0, 10, 10, AZ], ['s', 5, 5, 2.6, BL]] },
    Brasil: { h: [VD], x: [['p', '15 2 28 10 15 18 2 10', AM], ['c', 15, 10, 4.3, '#002776']] },
    Colombia: { h: [AM, AZ, RJ], w: [2, 1, 1] },
    Ecuador: { h: [AM, AZ, RJ], w: [2, 1, 1], x: [['c', 15, 9, 2, '#6b4f2a']] },
    'Perú': { v: [RJ, BL, RJ] },
    Bolivia: { h: [RJ, AM, VD] },
    Venezuela: { h: [AM, AZ, RJ], x: [['c', 11, 10, .7, BL], ['c', 13, 9.3, .7, BL], ['c', 15, 9, .7, BL], ['c', 17, 9.3, .7, BL], ['c', 19, 10, .7, BL]] },
    Siria: { h: [RJ, BL, NG], x: [['s', 11, 10, 1.6, VD], ['s', 19, 10, 1.6, VD]] },
    'México': { v: ['#006847', BL, '#ce1126'], x: [['c', 15, 10, 2.2, '#8c5a2b']] },
    'Estados Unidos': { h: Array.from({ length: 13 }, (_, i) => i % 2 ? BL : '#b22234'), x: [['r', 0, 0, 12, 10.8, '#3c3b6e']] },
    'España': { h: ['#aa151b', '#f1bf00', '#aa151b'], w: [1, 2, 1] },
    Portugal: { v: ['#006600', '#ff0000'], w: [2, 3], x: [['c', 12, 10, 3, '#ffcc00']] },
    Francia: { v: ['#0055a4', BL, '#ef4135'] },
    Italia: { v: ['#009246', BL, '#ce2b37'] },
    Alemania: { h: [NG, '#dd0000', '#ffce00'] },
    'Hungría': { h: ['#ce2939', BL, '#477050'] },
    Irlanda: { v: ['#169b62', BL, '#ff883e'] },
    Malasia: { h: Array.from({ length: 14 }, (_, i) => i % 2 ? BL : '#cc0001'), x: [['r', 0, 0, 15, 11.4, '#010066'], ['c', 6.5, 5.7, 3, '#ffcc00'], ['c', 7.6, 5.7, 2.6, '#010066'], ['s', 11.5, 5.7, 1.8, '#ffcc00']] },
    'Costa de Marfil': { v: ['#f77f00', BL, '#009e60'] },
    'Japón': { h: [BL], x: [['c', 15, 10, 6, '#bc002d']] },
    'Puerto Rico': { h: [RJ, BL, RJ, BL, RJ], x: [['p', '0 0 13 10 0 20', '#0050f0'], ['s', 4.5, 10, 2, BL]] },
    Eslovenia: { h: [BL, '#005da4', '#ed1c24'], x: [['r', 6, 4, 4, 5, '#005da4']] },
    Armenia: { h: ['#d90012', '#0033a0', '#f2a800'] },
    Suiza: { h: ['#d52b1e'], x: [['r', 13, 4, 4, 12, BL], ['r', 9, 8, 12, 4, BL]] },
    'Camerún': { v: ['#007a5e', '#ce1126', '#fcd116'], x: [['s', 15, 10, 2.6, '#fcd116']] },
    'Panamá': { h: [BL], x: [['r', 15, 0, 15, 10, '#da121a'], ['r', 0, 10, 15, 10, '#072357'], ['s', 7.5, 5, 2.2, '#072357'], ['s', 22.5, 15, 2.2, '#da121a']] },
    'Costa Rica': { h: ['#002b7f', BL, '#ce1126', BL, '#002b7f'], w: [1, 1, 2, 1, 1] },
    Honduras: { h: ['#0073cf', BL, '#0073cf'], x: [['s', 15, 10, 1.4, '#0073cf']] },
    Guatemala: { v: ['#4997d0', BL, '#4997d0'] },
    'República Dominicana': { h: [BL], x: [['r', 0, 0, 13, 8.5, '#002d62'], ['r', 17, 0, 13, 8.5, '#ce1126'], ['r', 0, 11.5, 13, 8.5, '#ce1126'], ['r', 17, 11.5, 13, 8.5, '#002d62']] },
    Cuba: { h: ['#002a8f', BL, '#002a8f', BL, '#002a8f'], x: [['p', '0 0 13 10 0 20', '#cf142b'], ['s', 4.5, 10, 2, BL]] },
    'Haití': { h: ['#00209f', '#d21034'] },
    Inglaterra: { h: [BL], x: [['r', 13, 0, 4, 20, '#ce1124'], ['r', 0, 8, 30, 4, '#ce1124']] },
    Croacia: { h: ['#ff0000', BL, '#171796'], x: [['r', 12.5, 5.5, 5, 6, '#ff0000'], ['r', 13.75, 5.5, 1.25, 1.5, BL], ['r', 16.25, 5.5, 1.25, 1.5, BL], ['r', 15, 7, 1.25, 1.5, BL], ['r', 12.5, 7, 1.25, 1.5, BL], ['r', 13.75, 8.5, 1.25, 1.5, BL], ['r', 16.25, 8.5, 1.25, 1.5, BL], ['r', 15, 10, 1.25, 1.5, BL], ['r', 12.5, 10, 1.25, 1.5, BL]] },
    Israel: { h: [BL], x: [['r', 0, 2, 30, 3, '#0038b8'], ['r', 0, 15, 30, 3, '#0038b8'], ['p', '15 6.5 18 11.7 12 11.7', '#0038b8'], ['p', '15 13.5 18 8.3 12 8.3', '#0038b8']] },
    'Líbano': { h: ['#ee161f', BL, '#ee161f'], w: [1, 2, 1], x: [['p', '15 6 19 13 11 13', '#00a651']] },
    Nigeria: { v: ['#008751', BL, '#008751'] },
    Senegal: { v: ['#00853f', '#fdef42', '#e31b23'], x: [['s', 15, 10, 2.2, '#00853f']] },
    Ghana: { h: ['#ce1126', '#fcd116', '#006b3f'], x: [['s', 15, 10, 2.2, NG]] },
    'Canadá': { v: ['#d52b1e', BL, '#d52b1e'], w: [1, 2, 1], x: [['p', '15 5 17 9 19.5 8.5 18 12 19 13 15.6 13 15.6 16 14.4 16 14.4 13 11 13 12 12 10.5 8.5 13 9', '#d52b1e']] },
    'Países Bajos': { h: ['#ae1c28', BL, '#21468b'] },
    'Bélgica': { v: [NG, '#fdda24', '#ef3340'] },
    Polonia: { h: [BL, '#dc143c'] },
    Grecia: { h: Array.from({ length: 9 }, (_, i) => i % 2 ? BL : '#0d5eaf'), x: [['r', 0, 0, 11.1, 11.1, '#0d5eaf'], ['r', 4.4, 0, 2.2, 11.1, BL], ['r', 0, 4.4, 11.1, 2.2, BL]] },
    Rusia: { h: [BL, '#0039a6', '#d52b1e'] },
    Ucrania: { h: ['#0057b7', '#ffd700'] },
    China: { h: ['#de2910'], x: [['s', 5.5, 5.5, 3, '#ffde00'], ['s', 10.5, 2.5, 1, '#ffde00'], ['s', 12.5, 4.5, 1, '#ffde00'], ['s', 12.5, 7.5, 1, '#ffde00'], ['s', 10.5, 9.5, 1, '#ffde00']] },
    'Corea del Sur': { h: [BL], x: [['c', 15, 10, 5, '#0047a0'], ['h', 15, 10, 5, '#cd2e3a']] },
  };
  const estrella = (cx, cy, r) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .45 : r; return (cx + q * Math.cos(a)).toFixed(2) + ' ' + (cy + q * Math.sin(a)).toFixed(2); }).join(' ');
  function bandera(pais, cls) {
    const b = B[pais]; let s = '';
    if (!b) return ico('banderablanca', cls);
    const fr = b.h || b.v, w = b.w || fr.map(() => 1), tot = w.reduce((a, c) => a + c, 0); let acc = 0;
    fr.forEach((col, k) => { const a = acc / tot, z = w[k] / tot; acc += w[k]; s += b.h ? `<rect x="0" y="${(a * 20).toFixed(3)}" width="30" height="${(z * 20 + .05).toFixed(3)}" fill="${col}"/>` : `<rect x="${(a * 30).toFixed(3)}" y="0" width="${(z * 30 + .05).toFixed(3)}" height="20" fill="${col}"/>`; });
    for (const [t, ...a] of b.x || []) {
      if (t === 'c') s += `<circle cx="${a[0]}" cy="${a[1]}" r="${a[2]}" fill="${a[3]}"/>`;
      else if (t === 'r') s += `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" fill="${a[4]}"/>`;
      else if (t === 'p') s += `<polygon points="${a[0]}" fill="${a[1]}"/>`;
      else if (t === 's') s += `<polygon points="${estrella(a[0], a[1], a[2])}" fill="${a[3]}"/>`;
      else if (t === 'h') s += `<path d="M${a[0] - a[2]} ${a[1]}a${a[2]} ${a[2]} 0 0 1 ${a[2] * 2} 0z" fill="${a[3]}"/>`;
    }
    return `<svg class="ic ic-flag${cls ? ' ' + cls : ''}" viewBox="0 0 30 20" aria-hidden="true" focusable="false">${s}</svg>`;
  }
  const API = { ico, icoCanvas, bandera, nombres: Object.keys(I), paises: Object.keys(B) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  g.ICO = API; g.ico = ico; g.bandera = bandera; g.icoCanvas = icoCanvas;
})(typeof window !== 'undefined' ? window : globalThis);
