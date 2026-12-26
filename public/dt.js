// Puntos y nivel del técnico: UNA sola definición para el motor, la página y los dos servidores (shared/ranking.js, shared/logros.js).
// Pedido del dueño (26/12/2026): cada partido deja una nota del 1 al 10 y la suma de esas notas son los puntos de DT del torneo,
// más un premio por puesto (campeón, final, podio, top 5, top 10) para que terminar en mitad de tabla también valga.
// Aparte, el nivel: parte de 1000 y sube o baja según lo que se esperaba del club en ese torneo.
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => Number(v) || 0, r1 = v => Math.round(v * 10) / 10;

  // Nota del equipo en un partido. o: { gf, gc, pen: 1 ganó por penales | -1 perdió por penales | 0, dif: fuerza del rival − la propia, jug: nota promedio de sus jugadores }
  function nota(o) {
    const gf = num(o.gf), gc = num(o.gc), d = gf - gc, gana = d > 0, pierde = d < 0;
    let v = gana ? 7.6 : pierde ? 4.2 : 5.8 + .6 * num(o.pen);
    v += gana ? .45 * Math.min(4, d - 1) : pierde ? -.45 * Math.min(4, -d - 1) : 0;
    v += gana && !gc ? .3 : 0;                                      // valla invicta en un triunfo
    v += .1 * Math.min(4, gf);                                       // el que ataca suma un poco, aunque pierda
    v += clamp(num(o.dif) * .09, -.9, .9);                           // vale más contra uno más fuerte
    v += clamp((Number.isFinite(o.jug) ? o.jug : 6.4) - 6.4, -1, 1) * .8;
    return r1(clamp(v, 1, 10));
  }

  const esLiga = c => c.formato === 'liga1' || c.formato === 'liga2';
  // Puesto final. En ligas y mixtos es el de la tabla; en mata-mata, el mejor puesto de la ronda en que quedó afuera (semifinal = 3.º, cuartos = 5.º, octavos = 9.º).
  const RONDAS = [['campe', 1], ['finalista', 2], ['perdió la final de su región', 3], ['semifinales de su región', 5], ['cuartos de final de su región', 9], ['octavos de final de su región', 17], ['semifinal', 3], ['cuartos', 5], ['octavos', 9], ['dieciseisavos', 17], ['32avos', 33]];
  function puesto(c) {
    if (c.campeon === true) return 1;
    const n = num(c.participantes), pos = Math.floor(num(c.posicion)), t = String(c.resultado || '').toLowerCase();
    if (c.formato !== 'copa' && pos >= 1 && pos <= n) return esLiga(c) ? pos : Math.max(2, pos);   // con llave final, el 1.º de la tabla que no salió campeón cuenta como 2.º
    const r = RONDAS.find(x => t.includes(x[0])); return r ? Math.min(r[1], n || r[1]) : n || null;
  }
  // Premio por puesto, para un torneo de 20 equipos; se agranda o achica con el tamaño del torneo (de 0,5 a 1,6 veces).
  // [id, nombre en liga, nombre en mata-mata, hasta qué puesto en liga, hasta cuál en mata-mata, puntos, equipos mínimos en liga, en mata-mata]
  const PREMIOS = [['campeon', 'Campeón', 'Campeón', 1, 1, 100, 2, 2], ['final', 'Subcampeón', 'Finalista', 2, 2, 70, 4, 4], ['podio', 'Podio', 'Semifinales', 3, 3, 50, 6, 8], ['top5', 'Top 5', 'Cuartos de final', 5, 5, 35, 10, 16], ['top10', 'Top 10', 'Octavos de final', 10, 9, 20, 18, 32]];
  const factor = n => clamp(num(n) / 20, .5, 1.6);
  function premio(c) {
    const p = puesto(c), n = num(c.participantes), k = c.formato === 'copa' ? 1 : 0;
    const x = p && PREMIOS.find(q => p <= q[3 + k] && n >= q[6 + k]);
    return x ? { id: x[0], n: x[1 + k], pts: Math.round(x[5] * factor(n)) } : null;
  }

  // Torneos jugados antes de que existiera la nota: se estima con sus resultados (triunfo 7,6 · empate 5,9 · derrota 4,4 · 0,4 por gol de diferencia).
  function estimada(c) {
    const pj = num(c.pj);
    if (pj > 0) return clamp(7.6 * num(c.g) + 5.9 * num(c.e) + 4.4 * num(c.p) + .4 * (num(c.gf) - num(c.gc)), pj, 10 * pj);
    const n = num(c.participantes), p = puesto(c); if (n < 2 || !p) return 0;
    const rondas = Math.ceil(Math.log2(n)), pasadas = Math.max(0, rondas - Math.ceil(Math.log2(p)));   // mata-mata: rondas ganadas y, si no fue campeón, una derrota
    return 8 * pasadas + (p === 1 ? 0 : 4.4);
  }
  const CLASICO = 5, INVICTO = 20;
  // Puntos de DT de un torneo, con el detalle para mostrarlo.
  function puntos(c) {
    const hay = c.nota_suma != null && num(c.nota_pj) > 0, notas = Math.round(hay ? num(c.nota_suma) : estimada(c)), pr = premio(c);
    const clasicos = CLASICO * clamp(Math.floor(num(c.clasicos_ganados)), 0, 6), invicto = esLiga(c) && num(c.pj) >= 10 && c.p != null && num(c.p) === 0 ? INVICTO : 0;
    return { notas, estimada: !hay, premio: pr, clasicos, invicto, total: notas + (pr ? pr.pts : 0) + clasicos + invicto };
  }

  // ----- Nivel -----
  const BASE = 1000, PISO = 600, K = 70, NIVELES = [[0, 'Barrio'], [900, 'Regional'], [1050, 'Ascenso'], [1200, 'Primera'], [1400, 'Selección']];
  const nombreNivel = v => NIVELES.reduce((a, x) => v >= x[0] ? x[1] : a, NIVELES[0][1]);
  const siguiente = v => { const x = NIVELES.find(q => q[0] > v); return x ? { n: x[1], desde: x[0] } : null; };
  // Lo que se espera de un club en su torneo (0 último, 1 campeón): su fuerza contra la de cada rival.
  const DIV = 14;
  function esperado(propia, rivales) {
    const R = (rivales || []).filter(Number.isFinite); if (!Number.isFinite(propia) || !R.length) return .5;
    return clamp(R.reduce((a, r) => a + 1 / (1 + Math.pow(10, (r - propia) / DIV)), 0) / R.length, .05, .95);
  }
  // Lo que logró, en la misma escala: el puesto (en mata-mata, el promedio de los puestos de la ronda en que quedó afuera).
  function logrado(c) {
    const n = num(c.participantes), p = puesto(c); if (!p || n < 2) return .5;
    const q = c.formato === 'copa' && p > 2 ? Math.min(n, (p + Math.min(n, (p - 1) * 2)) / 2) : p;
    return clamp((n - q) / (n - 1), 0, 1);
  }
  // Cuánto se mueve el nivel con un torneo. jugados: torneos anteriores (los primeros 5 mueven el doble, para ubicarse rápido).
  function cambio(nivel, jugados, c) {
    const e = c.esperado == null ? .5 : clamp(num(c.esperado), .05, .95), lg = Math.log10(e / (1 - e)) + (nivel - BASE) / 400;
    const x = K * clamp(num(c.participantes) / 20, .6, 1.4) * (jugados < 5 ? 2 : 1) * (logrado(c) - 1 / (1 + Math.pow(10, -lg)));
    return Math.max(PISO, Math.round(nivel + x)) - nivel;
  }
  // rows: torneos que cuentan, en cualquier orden. Devuelve { nivel, nombre, max, ultimo: cambio del último torneo, torneos }.
  function nivel(rows) {
    let v = BASE, max = BASE, ultimo = 0; const R = (rows || []).slice().sort((a, b) => new Date(a.finalizado || 0) - new Date(b.finalizado || 0));
    R.forEach((c, i) => { ultimo = cambio(v, i, c); v += ultimo; max = Math.max(max, v); });
    return { nivel: v, nombre: nombreNivel(v), max, ultimo, torneos: R.length };
  }
  // ----- Mano a mano: Elo entre cuentas -----
  const RANGOS = [[0, 'Potrero'], [950, 'Amateur'], [1050, 'Titular'], [1150, 'Figura'], [1300, 'Crack'], [1450, 'Leyenda']];
  const rango = v => RANGOS.reduce((a, x) => v >= x[0] ? x[1] : a, RANGOS[0][1]), rangoSig = v => { const x = RANGOS.find(q => q[0] > v); return x ? { n: x[1], desde: x[0] } : null; };
  // Una fila por partido y cuenta: { torneo_id, usuario_id, rival_id, campeon, finalizado }. Contra el mismo rival cuentan hasta «tope» victorias por día (hora argentina).
  function eloMano(rows, tope = 3) {
    const vistos = new Set(), cnt = new Map(), J = new Map(), de = id => { const k = String(id); let x = J.get(k); if (!x) J.set(k, x = { elo: BASE, max: BASE, pj: 0, g: 0, p: 0, ultimo: 0 }); return x; };
    (rows || []).filter(c => c.rival_id != null && String(c.rival_id) !== String(c.usuario_id)).sort((a, b) => new Date(a.finalizado) - new Date(b.finalizado)).forEach(c => {
      if (vistos.has(c.torneo_id)) return; vistos.add(c.torneo_id);
      const g = c.campeon === true ? c.usuario_id : c.rival_id, p = c.campeon === true ? c.rival_id : c.usuario_id;
      const d = g + '|' + p + '|' + new Date(new Date(c.finalizado).getTime() - 3 * 3600e3).toISOString().slice(0, 10), n = cnt.get(d) || 0; if (n >= tope) return; cnt.set(d, n + 1);
      const G = de(g), P = de(p), e = 1 / (1 + Math.pow(10, (P.elo - G.elo) / 400)), k = x => x.pj < 10 ? 48 : 28, a = Math.round(k(G) * (1 - e)), b = Math.min(P.elo - PISO, Math.round(k(P) * (1 - e)));
      G.elo += a; G.ultimo = a; G.pj++; G.g++; G.max = Math.max(G.max, G.elo); P.elo -= b; P.ultimo = -b; P.pj++; P.p++;
    });
    return J;
  }
  // Diferencia de nivel aceptada al buscar rival: arranca en 150 y crece con la espera; a los 30 segundos vale cualquiera.
  const brecha = seg => seg >= 30 ? Infinity : 150 + 10 * Math.max(0, seg);
  // Lo que llega de afuera (offline lo informa el dispositivo): suma entre 1 y 10 por partido, tope de partidos y nota más alta posible.
  function valida(c) {
    const pj = Math.floor(num(c && c.dtn)), s = Number(c && c.dts), m = Number(c && c.dtm), e = c && c.dte;
    const ok = pj >= 1 && pj <= 80 && Number.isFinite(s) && s >= pj && s <= pj * 10 && !(c.pj != null && num(c.pj) > 0 && pj > num(c.pj) + 14);
    return { suma: ok ? r1(s) : null, pj: ok ? pj : null, max: ok && Number.isFinite(m) && m >= 1 && m <= 10 ? r1(m) : null, esp: e != null && Number(e) >= 0 && Number(e) <= 1 ? Math.round(Number(e) * 1000) / 1000 : null };
  }
  const columnas = c => { const v = valida(c); return [v.suma, v.pj, v.max, v.esp]; };   // nota_suma, nota_pj, nota_max, esperado
  const API = { columnas, nota, puesto, premio, PREMIOS, puntos, estimada, esperado, logrado, cambio, nivel, nombreNivel, siguiente, NIVELES, BASE, valida, eloMano, rango, rangoSig, RANGOS, brecha };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.DTP = API;
})(typeof window !== 'undefined' ? window : globalThis);
