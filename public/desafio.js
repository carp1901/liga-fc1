// Desafío del día (10/12/2026): un torneo con nombre propio por día, el mismo para todos.
// Lo usan el navegador (tarjeta del inicio y arranque) y los dos servidores (server.js y el Worker), que validan que
// la carrera informada coincida con el desafío de esa fecha antes de guardarla como 'desafio:AAAA-MM-DD'.
// Reglas: copas regionales en mata-mata de 8 o 16 (o liga a 1 rueda si la copa no se juega en mata-mata); divisiones reales habilitadas en mata-mata de 16 o 32 o en liga a 1
// rueda de 10 o 12. Siempre 8 equipos o más (MIN_EQUIPOS, para que cuente como carrera) y nunca la misma competición
// dos días seguidos. La fecha es la de Argentina (UTC−3). Los campeonatos del modo historia (historicos.js) van reducidos a 10 clubes, a 1 rueda.
(function (root) {
  'use strict';
  const HIST = () => typeof module !== 'undefined' && module.exports ? require('./historicos.js') : root.HISTORICOS, N_HIST = 10;
  const DIA = 86400000, BASE = Date.UTC(2026, 0, 1);
  const hoyAR = (ahora = Date.now()) => new Date(ahora - 3 * 3600000).toISOString().slice(0, 10);
  const valida = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(Date.parse(f + 'T00:00:00Z'));
  const diaN = f => Math.round((Date.parse(f + 'T00:00:00Z') - BASE) / DIA);
  const sumar = (f, d) => new Date(Date.parse(f + 'T00:00:00Z') + d * DIA).toISOString().slice(0, 10);
  // generador pseudoaleatorio con semilla (mulberry32): el orden es el mismo en el navegador y en el servidor
  const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // Ciclos con fecha de inicio: cambiar el grupo (p. ej. una copa que pasa a cumplir las reglas) no mueve los desafíos ya
  // anunciados. Cada ciclo nuevo arranca en su fecha y no repite la competición del último día del ciclo anterior.
  //  0: desde el inicio (Cuyo afuera: tenía un club sin ficha)  ·  1: desde el 13/12/2026, con la Copa de Cuyo (9 clubes)
  //  2: desde el 28/12/2026, con los campeonatos del modo historia  ·  3: desde el 1/1/2027, con los clubes y torneos del interior
  //  4: desde el 8/1/2027, con los clubes del Regional también en la copa de su zona
  // antes: cantidad de clubes que tenían las copas en ese ciclo (0 = no existía)
  const T26 = { cuyo: 9, litoral: 19, noa: 11, patagonia: 7, cordoba: 8, bonaerense: 25, regional: 0, interior: 0 };
  const T27 = { sur: 26, oeste: 27, norte: 16, cuyo: 12, litoral: 23, noa: 14, patagonia: 9, cordoba: 10, bonaerense: 29 };
  const CICLOS = [{ desde: '2026-01-01', excluir: ['cuyo'], antes: T26 }, { desde: '2026-12-13', excluir: [], antes: T26 }, { desde: '2026-12-28', excluir: [], hist: true, antes: T26 }, { desde: '2027-01-01', excluir: [], hist: true, antes: T27 }, { desde: '2027-01-08', excluir: [], hist: true }];
  function grupo(D, excluir, hist, antes) {
    const min = Number(D.MIN_EQUIPOS) || 8, L = [], fuera = excluir || [];
    // copas: solo si todos sus clubes tienen ficha (TM) y con los formatos que la copa ofrece en su pantalla (CUP_META.fmts)
    (D.CUPS || []).forEach(c => {
      if (fuera.includes(c.id) || (D.TM && !c.clubs.every(id => D.TM[id]))) return;
      const t = antes && c.id in antes ? antes[c.id] : c.clubs.length, fm = (D.CUP_META && D.CUP_META[c.id] && D.CUP_META[c.id].fmts) || ['liga1', 'liga2', 'copa'];
      if (fm.includes('copa')) [8, 16].forEach(n => { if (n >= min && n <= t) L.push({ comp: c.id, nombre: c.name, fmt: 'copa', n, copa: true }); });
      else if (fm.includes('liga1') && t >= min) L.push({ comp: c.id, nombre: c.name, fmt: 'liga1', n: Math.min(t, 10), copa: true });
    });
    // el orden de la mezcla es fijo (Federal A antes que la B Metro), sin importar cómo se muestren: si no, cambiarían los desafíos ya definidos
    const ord = d => d.id === 'ar5' ? 1.5 : (D.DIVS || []).filter(x => x.id !== 'ar5').indexOf(d);
    (D.DIVS || []).filter(d => d.ok).sort((a, b) => ord(a) - ord(b)).forEach(d => {
      const t = d.teams.length;
      [16, 32].forEach(n => { if (n >= min && n <= t) L.push({ comp: d.id, nombre: d.name, fmt: 'copa', n, copa: false }); });
      [10, 12].forEach(n => { if (n >= min && n <= t) L.push({ comp: d.id, nombre: d.name, fmt: 'liga1', n, copa: false }); });
    });
    if (hist && HIST()) HIST().lista().forEach(t => { if (!fuera.includes(t.id) && t.ids.length >= N_HIST && N_HIST >= min) L.push({ comp: t.id, nombre: t.nombre, fmt: 'liga1', n: N_HIST, copa: true, hist: true }); });
    return L;
  }
  // orden fijo del ciclo: mezclado con semilla y corregido para que dos días seguidos (también al dar la vuelta) no repitan competición
  const CACHE = new WeakMap();
  function ciclo(D, v) {
    const C = CACHE.get(D) || {}; CACHE.set(D, C);
    if (C[v]) return C[v];
    const L = grupo(D, CICLOS[v].excluir, CICLOS[v].hist, CICLOS[v].antes), r = rnd(20261210 + v);
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    for (let pasada = 0; pasada < 4; pasada++) for (let i = 0; i < L.length; i++) {
      const sig = (i + 1) % L.length;
      if (L[i].comp !== L[sig].comp) continue;
      const k = L.findIndex((x, j) => j !== i && j !== sig && x.comp !== L[i].comp && L[(j + L.length - 1) % L.length].comp !== L[sig].comp && L[(j + 1) % L.length].comp !== L[sig].comp);
      if (k >= 0) [L[sig], L[k]] = [L[k], L[sig]];
    }
    C[v] = L;
    return L;
  }
  const verDe = f => { let v = 0; CICLOS.forEach((c, i) => { if (f >= c.desde) v = i; }); return v; };
  // desfase de un ciclo nuevo: el primer día no repite la competición del último día del ciclo anterior
  function desfase(D, v) {
    if (!v) return 0;
    const L = ciclo(D, v), prev = desafioDe(sumar(CICLOS[v].desde, -1), D);
    let k = 0; while (k < L.length - 1 && prev && L[k].comp === prev.comp) k++;
    return k;
  }
  // desafioDe('2026-12-10', DATA) → { fecha, comp, nombre, fmt, n, copa }
  function desafioDe(fecha, D) {
    if (!valida(fecha)) return null;
    const v = verDe(fecha), L = ciclo(D, v);
    if (!L.length) return null;
    const d0 = diaN(fecha) - (v ? diaN(CICLOS[v].desde) - desfase(D, v) : 0), i = ((d0 % L.length) + L.length) % L.length;
    return { fecha, ...L[i] };
  }
  // ¿la carrera informada es el desafío de esa fecha? (hoy o ayer en Argentina: se puede terminar pasada la medianoche)
  // Se juega con planteles parejos (mix = 1, como el online): un torneo suelto sin equilibrar no cuenta.
  function coincide(rec, fecha, D, ahora = Date.now()) {
    if (!valida(fecha)) return false;
    const hoy = hoyAR(ahora);
    if (fecha !== hoy && fecha !== sumar(hoy, -1)) return false;
    const d = desafioDe(fecha, D);
    return !!d && !!rec && String(rec.comp) === d.comp && String(rec.fmt) === d.fmt && Number(rec.n) === d.n && Number(rec.mix) === 1;
  }
  // Datos para validar una carrera en el servidor. Un campeonato histórico solo vale como desafío del día; el cliente informa el club
  // de hoy («river», no «h97_river»), así el historial y los rankings usan los clubes de siempre.
  function datosPara(rec, D) {
    const t = rec && HIST() && HIST().lista().find(x => x.id === String(rec.comp));
    return t && coincide(rec, rec.desafio, D) ? { ...D, INTL: [...(D.INTL || []).filter(c => c.id !== t.id), { id: t.id, name: t.nombre, title: 'Torneo ' + t.nombre, clubs: t.clubes }] } : D;
  }
  // racha: días seguidos cumplidos que terminan hoy o ayer (si hoy todavía no lo jugaste, la racha sigue viva)
  function racha(fechas, ahora = Date.now()) {
    const S = new Set((fechas || []).filter(valida)), hoy = hoyAR(ahora);
    let f = S.has(hoy) ? hoy : sumar(hoy, -1), n = 0;
    while (S.has(f)) { n++; f = sumar(f, -1); }
    return n;
  }
  // racha más larga de toda la historia (para el logro «Semana perfecta»)
  function rachaMax(fechas) {
    const L = [...new Set((fechas || []).filter(valida))].sort();
    let best = 0, cur = 0, prev = null;
    L.forEach(f => { cur = prev && sumar(prev, 1) === f ? cur + 1 : 1; best = Math.max(best, cur); prev = f; });
    return best;
  }
  const API = { hoyAR, desafioDe, coincide, datosPara, racha, rachaMax, sumar, grupo, valida, CICLOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.DESAFIO = API;
})(typeof window !== 'undefined' ? window : globalThis);
