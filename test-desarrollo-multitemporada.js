// REA-01: el desarrollo individual (player-development, el mismo que usa developRound en las carreras) se valida
// a lo largo de varias temporadas sobre los planteles reales de Primera: sin inflación ni deflación de la media de la
// liga, medias siempre en rango, juveniles que en promedio crecen y veteranos que en promedio bajan.
// Las apariciones se reparten como en un torneo real (titulares 90', suplentes 30', resto sin minutos) y el rendimiento
// sale de una distribución fija con semilla. node test-desarrollo-multitemporada.js
'use strict';
let seed = 20261210;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const D = require('./public/data'), DEV = require('./public/player-development');
const TEMPORADAS = Number(process.env.TEMPORADAS || 10), PARTIDOS = 27;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const normal = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const equipos = D.DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);
const jug = [];
for (const club of equipos) {
  const sq = D.squad(club) || [];
  sq.forEach((x, i) => jug.push({ club, orden: i, x: { ...x, at: { ...(x.at || {}) } }, prof: DEV.createProfile(x, club + ':' + (x.n || i)), r0: x.r, age0: x.age || 25 }));
}
ok(jug.length > 500, `planteles de Primera cargados (${jug.length} jugadores)`);
const media = () => jug.reduce((s, j) => s + j.x.r, 0) / jug.length;
const m0 = media();
for (let t = 0; t < TEMPORADAS; t++) {
  for (const club of equipos) {
    const suyos = jug.filter(j => j.club === club).sort((a, b) => b.x.r - a.x.r);
    for (let p = 0; p < PARTIDOS; p++) suyos.forEach((j, k) => {
      const minutes = k < 11 ? 90 : k < 16 ? 30 : 0;
      if (minutes < 15) return;
      const out = DEV.recordAppearance(j.prof, j.x, { minutes, performance: Math.max(3, Math.min(10, 6.6 + normal() * 0.9)) });
      j.prof = out.profile; j.x = { ...j.x, r: out.player.r, at: out.player.at || j.x.at };
    });
  }
  jug.forEach(j => { j.x = { ...j.x, age: (j.x.age || 25) + 1 }; });
}
const m1 = media(), rs = jug.map(j => j.x.r);
console.log(`media de la liga: ${m0.toFixed(2)} → ${m1.toFixed(2)} en ${TEMPORADAS} temporadas`);
ok(Math.abs(m1 - m0) <= 4, `sin inflación ni deflación fuerte de la media (Δ ${(m1 - m0).toFixed(2)}, tope ±4)`);
ok(rs.every(r => Number.isFinite(r) && r >= 30 && r <= 99), `todas las medias en rango 30–99 (mín ${Math.min(...rs)}, máx ${Math.max(...rs)})`);
const prom = l => l.length ? l.reduce((s, j) => s + (j.x.r - j.r0), 0) / l.length : 0;
const jovenes = jug.filter(j => j.age0 <= 21), veteranos = jug.filter(j => j.age0 >= 32);
ok(prom(jovenes) > 0, `los juveniles (≤21 al empezar, ${jovenes.length}) crecen en promedio (${prom(jovenes).toFixed(2)})`);
ok(prom(veteranos) < 0, `los veteranos (≥32 al empezar, ${veteranos.length}) bajan en promedio (${prom(veteranos).toFixed(2)})`);
const sd = l => { const m = l.reduce((s, x) => s + x, 0) / l.length; return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / l.length); };
const sd0 = sd(jug.map(j => j.r0)), sd1 = sd(rs);
ok(sd1 > sd0 * 0.6 && sd1 < sd0 * 1.6, `la dispersión de medias no colapsa ni explota (${sd0.toFixed(2)} → ${sd1.toFixed(2)})`);
console.log(fails ? fails + ' FALLAS' : 'Todo OK');
process.exit(fails ? 1 : 0);
