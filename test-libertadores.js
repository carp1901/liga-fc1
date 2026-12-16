// Copa Libertadores 2026 (PR 9a): participantes, grupos reales, planteles de los extranjeros y un torneo completo simulado.
// node test-libertadores.js
'use strict';
const fs = require('fs'), path = require('path');
const E = require('./public/engine'), D = require('./public/data'), { DIVS, TM, INTL } = D;
const SQ = JSON.parse(fs.readFileSync(path.join(__dirname, 'public/squads.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;

// ---- Datos ----
const L = INTL.find(c => c.id === 'libertadores'), cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'planteles/fuentes/libertadores-2026.json'), 'utf8'));
ok(L && L.clubs.length === 32 && new Set(L.clubs).size === 32, '32 clubes distintos');
ok(L.grupos.length === 8 && L.grupos.every(g => g.length === 4), '8 grupos de 4');
ok(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].every((g, i) => JSON.stringify(cfg.grupos[g]) === JSON.stringify(L.grupos[i])), 'los grupos del juego son los de planteles/fuentes/libertadores-2026.json');
ok(L.clubs.every(id => TM[id]), 'todos los ids existen en TM');
ok(JSON.stringify(L.grupos[0]) === JSON.stringify(['br_flamengo', 'estudiantes', 'co_medellin', 'pe_cusco']) && L.grupos[7].includes('rosario') && L.grupos[4].includes('uy_penarol'), 'casos fijos: grupo A, Rosario en el H y Peñarol en el E');
const ext = Object.keys(cfg.extranjeros), enDivs = new Set(DIVS.flatMap(d => d.teams.map(t => t.id)));
ok(ext.length === 24 && ext.every(id => TM[id].intl && TM[id].hid && TM[id].country && !enDivs.has(id)), 'los 24 extranjeros: intl, ocultos, con país y fuera de DIVS');
ok(L.clubs.filter(id => !ext.includes(id)).every(id => enDivs.has(id)), 'los 8 argentinos y uruguayos son los del juego');

// ---- Planteles ----
const malos = [];
for (const id of ext) {
  const s = SQ[id] || [], arq = s.filter(p => p.p === 'POR').length;
  if (!(s.length >= 11 && s.length <= 32 && arq >= 2 && s.every(p => p.ratingSource && p.r >= 45 && p.r <= 88))) malos.push(id + ' (' + s.length + ' jug., ' + arq + ' arq.)');
}
ok(!malos.length, 'cada extranjero: 11–32 jugadores, ≥2 arqueros, media 45–88 con rating_source' + (malos.length ? ': ' + malos.join(', ') : ''));
const cortos = ext.filter(id => (SQ[id] || []).length < 20);
console.log('     planteles con menos de 20 jugadores (falta segunda fuente): ' + (cortos.join(', ') || 'ninguno'));
ok(ext.every(id => (SQ[id] || []).every(p => /valor de mercado|mediana de la línea/.test(p.ratingSource))), 'todas las medias rotuladas como estimadas');

// ---- Motor ----
ok(E.legsAt({ legs: 2, fu: 1 }, 3, 4) === 1 && E.legsAt({ legs: 2, fu: 1 }, 2, 4) === 2 && E.legsAt({ legs: 2 }, 3, 4) === 2, 'legsAt: final única solo con fu');
ok(E.cupOf('cup:libertadores') === L && E.cupOf('cup:sur').id === 'sur', 'cupOf encuentra copas internacionales y regionales');

let e = E.act({ a: 'create', pid: 'p0', name: 'Yo', room: 'lib1', uid: 'u0', off: 1, cfg: { div: 'cup:libertadores', fmt: 'liga1', n: 8 } });
if (!e) e = E.act({ a: 'pick', room: 'lib1', pid: 'p0', team: 'rosario' });
ok(!e, 'se crea la sala y se elige Rosario Central' + (e ? ': ' + e : ''));
const R = E.rooms.lib1;
ok(R && R.cfg.fmt === 'grupos' && R.cfg.n === 32 && R.cfg.legs === 2 && R.cfg.fu === 1 && R.cfg.gl2 === 1, 'el formato se fuerza: grupos de 32, ida y vuelta, final única');
ok(E.compName(R.cfg) === 'Copa Libertadores 2026', 'nombre de la competición');
let grupos = null, jugadas = 0, ko = [], ultimaFinal = null;
for (let t = 0; t < 4e6 && R.phase !== 'end'; t++) {
  if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: 'lib1', pid: 'p0', v: true });
  if (!grupos && R.grp) grupos = R.grp.map(g => g.slice());
  for (const m of R.ms || []) { const p = m.pend; if (p && p.id != null) { p.sh = p.sh || 'C'; p.dv = p.dv || 'L' } }
  if (R.cfg.fmt === 'copa' && R.br && !ko.length) ko = R.br.map(rd => rd.length);
  const antes = R.phase; E.tickRoom('lib1');
  if (antes !== 'end' && R.phase === 'end' && R.br) ultimaFinal = R.br[R.br.length - 1][0];
}
ok(R.phase === 'end' && R.champ && L.clubs.includes(R.champ), 'el torneo termina con campeón: ' + (R.champ && TM[R.champ].name));
ok(grupos && JSON.stringify(grupos) === JSON.stringify(L.grupos), 'se jugaron los grupos reales, sin sorteo');
ok(Array.isArray(R.hist) && R.hist.length === 13, '13 fechas: 6 de grupos y 7 de playoffs (octavos, cuartos y semis a ida y vuelta, final única) — ' + (R.hist && R.hist.length));
const grp = R.hist.slice(0, 6).flat(); ok(grp.length === 96, 'fase de grupos: 96 partidos (cada equipo juega 6)');
ok(JSON.stringify(ko) === JSON.stringify([8, 4, 2, 1]), 'playoffs: octavos (8), cuartos, semis y final');
ok(ultimaFinal && ultimaFinal.l && ultimaFinal.l.length === 1, 'la final se jugó a partido único');
ok(R.br.slice(0, 3).every(rd => rd.every(t => t.l.length === 2)), 'octavos, cuartos y semis a ida y vuelta');

console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
