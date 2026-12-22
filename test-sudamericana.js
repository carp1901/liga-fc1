// Copa Sudamericana 2026 (PR 9c): participantes, grupos reales, planteles de los extranjeros y un torneo completo simulado
// con el playoff real (los 2.º de cada grupo contra los 3.º de los grupos de la Libertadores).
// node test-sudamericana.js
'use strict';
const fs = require('fs'), path = require('path');
const E = require('./public/engine'), D = require('./public/data'), { DIVS, TM, INTL } = D;
const SQ = JSON.parse(fs.readFileSync(path.join(__dirname, 'public/squads.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;

// ---- Datos ----
const S = INTL.find(c => c.id === 'sudamericana'), L = INTL.find(c => c.id === 'libertadores');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'planteles/fuentes/sudamericana-2026.json'), 'utf8'));
ok(S && S.clubs.length === 32 && new Set(S.clubs).size === 32, '32 clubes distintos');
ok(S.grupos.length === 8 && S.grupos.every(g => g.length === 4), '8 grupos de 4');
ok(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].every((g, i) => JSON.stringify(cfg.grupos[g]) === JSON.stringify(S.grupos[i])), 'los grupos del juego son los de planteles/fuentes/sudamericana-2026.json');
ok(S.clubs.every(id => TM[id]), 'todos los ids existen en TM');
ok(S.clubs.every(id => !L.clubs.includes(id)), 'ningún club juega las dos copas');
ok(S.grupos[0].includes('tigre') && S.grupos[7].includes('river') && S.grupos[4].includes('racing') && S.grupos[5].includes('uy_torque'), 'casos fijos: Tigre en el A, River en el H, Racing en el E y Torque en el F');
const ext = Object.keys(cfg.extranjeros), enDivs = new Set(DIVS.flatMap(d => d.teams.map(t => t.id)));
ok(ext.length === 23 && ext.every(id => TM[id].intl && TM[id].hid && TM[id].country && !enDivs.has(id)), 'los 23 extranjeros: intl, ocultos, con país y fuera de DIVS');
ok(S.clubs.filter(id => !ext.includes(id)).length === 9 && S.clubs.filter(id => !ext.includes(id)).every(id => enDivs.has(id)), 'los 9 argentinos y uruguayos son los del juego');
ok(S.l3 === 1, 'la copa lleva el playoff contra los terceros de la Libertadores');

// ---- Planteles ----
const malos = [];
for (const id of ext) {
  const s = SQ[id] || [], arq = s.filter(p => p.p === 'POR').length;
  if (!(s.length >= 20 && s.length <= 32 && arq >= 2 && s.every(p => p.ratingSource && p.r >= 35 && p.r <= 78))) malos.push(id + ' (' + s.length + ' jug., ' + arq + ' arq.)');
}
ok(!malos.length, 'cada extranjero: 20–32 jugadores, ≥2 arqueros, media 35–78 (escala real) con rating_source' + (malos.length ? ': ' + malos.join(', ') : ''));
ok(ext.every(id => (SQ[id] || []).every(p => /valor de mercado|mediana de la línea/.test(p.ratingSource))), 'todas las medias rotuladas como estimadas');
ok(ext.every(id => new Set((SQ[id] || []).map(p => p.n.toLowerCase())).size === (SQ[id] || []).length), 'sin nombres repetidos dentro de un club (los homónimos llevan el año)');

// ---- Motor: torneo suelto completo ----
ok(E.cupOf('cup:sudamericana') === S, 'cupOf encuentra la Sudamericana');
let e = E.act({ a: 'create', pid: 'p0', name: 'Yo', room: 'sud1', uid: 'u0', off: 1, cfg: { div: 'cup:sudamericana', fmt: 'liga1', n: 8 } });
if (!e) e = E.act({ a: 'pick', room: 'sud1', pid: 'p0', team: 'tigre' });
ok(!e, 'se crea la sala y se elige Tigre' + (e ? ': ' + e : ''));
const R = E.rooms.sud1;
ok(R && R.cfg.fmt === 'grupos' && R.cfg.n === 32 && R.cfg.legs === 2 && R.cfg.fu === 1 && R.cfg.gl2 === 1, 'el formato se fuerza: grupos de 32, ida y vuelta, final única');
ok(Array.isArray(R.cfg.l3) && R.cfg.l3.length === 8 && R.cfg.l3.every((id, i) => L.grupos[i].includes(id)), 'los 8 terceros salen de una Libertadores simulada, uno por grupo: ' + (R.cfg.l3 || []).map(i => TM[i].name).join(', '));
ok(E.compName(R.cfg) === 'Copa Sudamericana 2026', 'nombre de la competición');
let grupos = null, primeraLlave = null, tabla = null, rn = null, ultimaFinal = null, ko = [];
for (let t = 0; t < 4e6 && R.phase !== 'end'; t++) {
  if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: 'sud1', pid: 'p0', v: true });
  if (!grupos && R.grp) grupos = R.grp.map(g => g.slice());
  for (const m of R.ms || []) { const p = m.pend; if (p && p.id != null) { p.sh = p.sh || 'C'; p.dv = p.dv || 'L' } }
  if (R.cfg.fmt === 'copa' && R.br && !primeraLlave) {
    primeraLlave = R.br[0].map(t => ({ a: t.a, b: t.b, bye: t.bye })); ko = R.br.map(rd => rd.length);
    tabla = R.grp.map(g => g.slice().sort((a, b) => { const x = R.table[a] || {}, y = R.table[b] || {}; return (y.pts || 0) - (x.pts || 0) }));
    E.listen('sud1', 'p0', v => { rn = v.rn }); E.listen('sud1', 'p0', null);
  }
  const antes = R.phase; E.tickRoom('sud1');
  if (antes !== 'end' && R.phase === 'end' && R.br) ultimaFinal = R.br[R.br.length - 1][0];
}
ok(R.phase === 'end' && R.champ, 'el torneo termina con campeón: ' + (R.champ && TM[R.champ].name));
ok(grupos && JSON.stringify(grupos) === JSON.stringify(S.grupos), 'se jugaron los grupos reales, sin sorteo');
ok(Array.isArray(R.hist) && R.hist.length === 15, '15 fechas: 6 de grupos y 9 de playoffs (playoff, octavos, cuartos y semis a ida y vuelta, final única) — ' + (R.hist && R.hist.length));
ok(R.hist.slice(0, 6).flat().length === 96, 'fase de grupos: 96 partidos');
ok(JSON.stringify(ko) === JSON.stringify([16, 8, 4, 2, 1]), 'llave: playoff (16 lugares), octavos, cuartos, semis y final — ' + ko.join(','));
const byes = (primeraLlave || []).filter(t => t.bye), ties = (primeraLlave || []).filter(t => !t.bye);
ok(byes.length === 8 && ties.length === 8, 'playoff: 8 cruces y 8 que pasan directo');
ok(byes.every(t => R.grp.some(g => g.includes(t.a))) && new Set(byes.map(t => R.grp.findIndex(g => g.includes(t.a)))).size === 8, 'pasan directo los primeros, uno por grupo');
ok(ties.every(t => R.cfg.l3.includes(t.a) && R.grp.some(g => g.includes(t.b))), 'cada playoff: un 3.º de la Libertadores contra un 2.º de grupo (el 2.º define de local)');
ok(primeraLlave && primeraLlave.every((t, i) => i % 2 === 0 ? !t.bye : t.bye), 'cada 1.º espera al ganador de un playoff en octavos');
const grupoDe = id => R.grp.findIndex(g => g.includes(id));
ok(primeraLlave && [0, 2, 4, 6, 8, 10, 12, 14].every(i => grupoDe(primeraLlave[i].b) !== grupoDe(primeraLlave[i + 1].a)), 'un 2.º no puede cruzarse en octavos con el 1.º de su propio grupo');
ok(R.order.length === 40 && R.cfg.l3.every(id => R.order.some(p => R.pl[p].team === id && R.pl[p].bot)), 'los terceros entran a la sala como IA (40 equipos)');
ok(rn === 'Playoffs', 'la primera ronda se llama «Playoffs» — ' + rn);
ok(ultimaFinal && ultimaFinal.l && ultimaFinal.l.length === 1, 'la final se jugó a partido único');
ok(R.br.slice(0, 4).every(rd => rd.every(t => t.bye || t.l.length === 2)), 'playoff, octavos, cuartos y semis a ida y vuelta');

// ---- Terceros dados por la carrera (offline) ----
const l3 = L.grupos.map(g => g[2]);
e = E.act({ a: 'create', pid: 'p1', name: 'Yo', room: 'sud2', uid: 'u1', off: 1, cfg: { div: 'cup:sudamericana', fmt: 'grupos', l3 } });
ok(!e && JSON.stringify(E.rooms.sud2.cfg.l3) === JSON.stringify(l3), 'offline se pueden pasar los terceros (los de la Libertadores de la carrera)');
e = E.act({ a: 'create', pid: 'p2', name: 'Yo', room: 'sud3', uid: 'u2', off: 1, cfg: { div: 'cup:sudamericana', fmt: 'grupos', l3: ['tigre', ...l3.slice(1)] } });
ok(!e && E.rooms.sud3.cfg.l3.every((id, i) => L.grupos[i].includes(id)), 'unos terceros inválidos (un club de la propia Sudamericana) se reemplazan por los simulados');
e = E.act({ a: 'create', pid: 'p3', name: 'Yo', room: 'lib9', uid: 'u3', off: 1, cfg: { div: 'cup:libertadores', fmt: 'grupos' } });
ok(!e && E.rooms.lib9.cfg.l3 === undefined, 'la Libertadores no lleva terceros');

console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
