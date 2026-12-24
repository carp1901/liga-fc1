// Plantel en el motor: cambios automáticos, expulsados, energía, capitán/ejecutor, formaciones y evolución. node test-plantel-motor.js
'use strict';
const assert = require('assert'), E = require('./public/engine'), D = require('./public/data'), DEV = require('./public/player-development');
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
D.setMix(false);
const T = D.DIVS.find(d => d.id == 'ar1').teams.map(t => t.id), linea = (P, i) => D.squad(P.team)[i].p;
const sala = (a, b, ta = {}, tb = {}) => {
  const r = { pl: { A: { name: 'A', team: a, tac: { ...E.newTac(a), f: 0, auto: 1, ...ta }, ft: {} }, B: { name: 'B', team: b, tac: { ...E.newTac(b), f: 0, auto: 0, ...tb }, ft: {} } }, order: ['A', 'B'], cfg: {}, offline: true, eid: 0 };
  for (const p of 'AB') r.pl[p].tac.xi = D.autoXI(D.squad(r.pl[p].team), r.pl[p].tac.f, null, 1);
  return { r, m: E._newMatch('A', 'B'), P: r.pl.A };
};
const correr = (r, m, de, a) => { const v = new Set(); for (let min = de; min <= a; min++) { const s = m.sb[0]; E._autoSub(r, m, min); if (m.sb[0] > s) v.add(min); } return v; };

// 1. Hasta 5 cambios en 2 o 3 ventanas, sin repetidos, nadie vuelve a entrar y el equipo del usuario sin la opción no cambia solo.
let vent = 0, n = 0;
for (let g = 0; g < 40; g++) {
  const { r, m, P } = sala(T[g % T.length], T[(g + 7) % T.length]); P.tac.xi.forEach((i, k) => { P.ft[i] = 25; m.pr[0][i] = 6 + (k % 5 - 2) * .4; }); m.injd = [[], []];
  const v = correr(r, m, 50, 90); vent += v.size; n++;
  assert(m.sb[0] <= 5 && new Set(P.tac.xi).size == 11, 'hasta 5 cambios y once sin repetidos');
  assert(P.tac.xi.every(i => !m.used[0].has(i)), 'el que salió no vuelve');
}
assert(vent / n >= 2 && vent / n <= 3.6, 'los cambios se reparten en 2 o 3 ventanas (' + vent / n + ')');
{ let ch = 0; for (let g = 0; g < 20; g++) { const { r, m } = sala(T[g], T[g + 1]); for (let min = 50; min <= 90; min++) E._autoSub(r, m, min); ch += m.sb[1] - ((m.injd && m.injd[1].length) || 0); } assert.strictEqual(ch, 0, 'sin la opción activada no hay cambios automáticos'); }

// 2. Sale el que peor está jugando y el más cansado.
{ let peor = 0, cans = 0; const N = 40;
  for (let g = 0; g < N; g++) { const { r, m, P } = sala(T[g % T.length], T[(g + 3) % T.length]), sq = D.squad(P.team), hay = k => sq.some((x, i) => !P.tac.xi.includes(i) && x.p == linea(P, P.tac.xi[k]) && x.r >= sq[P.tac.xi[k]].r - 8), ks = [2, 3, 5, 6, 7, 8, 9].filter(hay); if (ks.length < 2) { peor++; cans++; continue; }
    const a = P.tac.xi[ks[0]], b = P.tac.xi[ks[1]]; P.tac.xi.forEach(i => { m.pr[0][i] = 6.6; }); m.pr[0][a] = 4.2; P.ft[b] = 60; correr(r, m, 50, 62); if (m.used[0].has(a)) peor++; if (m.used[0].has(b)) cans++; }
  assert(peor >= N * .9, 'sale el de peor nota (' + peor + '/' + N + ')'); assert(cans >= N * .9, 'sale el más cansado (' + cans + '/' + N + ')'); }

// 3. Perdiendo entran delanteros, ganando defensores.
{ const c = { g: {}, p: {} };
  for (let g = 0; g < 80; g++) for (const [k, ga, gb] of [['g', 1, 0], ['p', 0, 1]]) { const { r, m, P } = sala(T[g % T.length], T[(g + 5) % T.length]); m.ga = ga; m.gb = gb; P.tac.xi.forEach(i => { P.ft[i] = 25; }); E._autoSub(r, m, 60); for (let min = 66; min <= 90; min++) { const antes = new Set(m.subIn ? m.subIn[0] : []); E._autoSub(r, m, min); (m.subIn ? [...m.subIn[0]] : []).filter(i => !antes.has(i)).forEach(i => { const l = linea(P, i); c[k][l] = (c[k][l] || 0) + 1; }); } }
  const t = o => Object.values(o).reduce((a, b) => a + b, 0);
  assert(c.p.DEL / t(c.p) > .32 /* solo hay dos lugares de delantero */ && (c.p.DEF || 0) / t(c.p) < .15, 'perdiendo: delanteros ' + JSON.stringify(c.p)); assert(c.g.DEF / t(c.g) > .5 && (c.g.DEL || 0) / t(c.g) < .15, 'ganando: defensores ' + JSON.stringify(c.g)); }

// 4. Expulsión: se cubre el puesto, siguen diez y el expulsado no vuelve; sin cambios disponibles lo cubre uno de los que están.
const echar = (m, P, k, min) => { const i = P.tac.xi[k]; m.off[0].add(i); (m.ex = m.ex || [{}, {}])[0][i] = min; m.rj = [[{ i, min }], []]; return i; };
for (const [k, sb] of [[2, 0], [0, 0], [2, 5], [0, 5]]) for (let g = 0; g < 10; g++) {
  const { r, m, P } = sala(T[g], T[g + 9]); m.sb[0] = sb; const x = echar(m, P, k, 30); E._autoSub(r, m, 31); assert.strictEqual(P.tac.xi[k], x, 'espera a que salga'); E._autoSub(r, m, 32); const sl = D.slots(0), en = P.tac.xi[k];
  assert(en !== x && !m.off[0].has(en), 'el puesto ' + k + ' queda cubierto'); if (!sb) assert.strictEqual(linea(P, en), sl[k], 'con un suplente de su puesto');
  assert(P.tac.xi.includes(x) && P.tac.xi.filter(i => !m.off[0].has(i)).length == 10 && new Set(P.tac.xi).size == 11, 'siguen diez'); assert(sl[P.tac.xi.indexOf(x)] != 'POR' && P.tac.xi.indexOf(x) != k, 'el lugar vacío queda más arriba'); assert.strictEqual(m.sb[0], sb ? 5 : 1); assert(!m.off[0].has(P.tac.cap));
}

// 5. Energía: baja con los minutos, el que entra está más entero, el arquero gasta menos, y el cansancio previo resta fuerza.
{ const { r, m, P } = sala('boca', 'river'); const i = P.tac.xi[6], e0 = E.energia(P, m, 0, i, 0), e90 = E.energia(P, m, 0, i, 90), gk = E.energia(P, m, 0, P.tac.xi[0], 90); assert(e0 == 100 && e90 < 85 && e90 > 55 && gk > e90, 'gasto en 90 minutos ' + [e0, e90, gk]); P.ft[i] = 60; assert(E.energia(P, m, 0, i, 0) == 40);
  const f = ft => { const q = sala('boca', 'river'); q.P.tac.xi.forEach(j => { q.P.ft[j] = ft; }); const s = E._strength(q.r, 'boca', q.P.tac); return s.a + s.m + s.d; }; assert(f(60) < f(24) && f(24) < f(2) && f(60) / f(2) > .9, 'cansados rinden menos, sin romper el equilibrio'); }

// 6. Todas las formaciones, opciones, capitán y ejecutor, antes y durante el partido.
{ const car = E.realNew({ me: { club: 'lanus' } }), A = p => E.act({ a: 'tac', room: 'plm1', pid: 'yo', p }); assert(!E.act({ a: 'create', off: 1, speed: 100, room: 'plm1', pid: 'yo', name: 'Yo', cfg: E.careerCfg(car) })); assert(!E.act({ a: 'pick', room: 'plm1', pid: 'yo', team: 'lanus' }));
  const R = E.rooms.plm1, P = R.pl.yo, sq = D.squad('lanus'), ok11 = d => { assert(P.tac.xi.length == 11 && new Set(P.tac.xi).size == 11 && P.tac.xi.every(i => i >= 0) && P.tac.xi.includes(P.tac.cap) && P.tac.xi.includes(P.tac.pk), d + ': once, capitán y ejecutor válidos'); };
  const ronda = d => { const cap = P.tac.xi[4]; A({ cap }); assert.strictEqual(P.tac.cap, cap); for (let f = 0; f < D.FM.length; f++) { assert(!A({ f })); assert.strictEqual(P.tac.f, f); ok11(d + ' ' + D.FN[f]); if (d == 'durante') assert.strictEqual(P.tac.cap, cap, 'el capitán elegido sigue si está en cancha'); } A({ f: 0 }); for (const [k, v] of [['st', 3], ['pr', 3], ['wing', 2], ['sal', 3], ['mk', 2], ['ld', 3]]) for (let x = 0; x < v; x++) { assert(!A({ [k]: x })); assert.strictEqual(P.tac[k], x, k); } A({ st: 1, pr: 1, ld: 1 }); };
  ronda('antes'); for (const fill of ['a', 'e', 'f']) { assert(!A({ fill })); ok11('formar ' + fill); }
  for (let i = 0; i < 50 && R.phase != 'm1'; i++) { E.act({ a: 'ready', room: 'plm1', pid: 'yo', v: true }); if (R.phase == 'cer') E.act({ a: 'skip', room: 'plm1', pid: 'yo' }); E.tickRoom('plm1'); } assert.strictEqual(R.phase, 'm1'); ronda('durante'); A({ auto: 1 });
  for (let i = 0; i < 400 && R.round < 1; i++) { if (R.phase == 'ht') E.act({ a: 'skip', room: 'plm1', pid: 'yo' }); E.tickRoom('plm1'); } assert.strictEqual(R.round, 1); assert.strictEqual(P.tac.auto, 1, 'la opción activada en pleno partido queda');
  const en = sq.map((_, i) => 100 - (P.ft[i] || 0)); assert(P.tac.xi.some(i => en[i] < 95) && en.some(e => e == 100), 'los que jugaron quedan cansados');
  // la IA recupera su once después de los cambios
  assert(R.order.filter(p => R.pl[p].bot).every(p => new Set(R.pl[p].tac.xi).size == 11 && R.pl[p].tac.auto == 1 && !R.pl[p].base), 'los once de la IA se restauran');
  // evolución: lo que cambia en la sala pasa a los planteles de la carrera, y al cerrar se conserva en todos los clubes
  const d = R.dev.lanus[car.rosters.lanus[3].uid]; d.r += 2; d.profile.ca += 2; assert(E.evoSync(car, 'plm1') >= 1 && car.rosters.lanus[3].r === d.r, 'la media nueva se ve en la carrera'); delete E.rooms.plm1; }
{ const car = E.realNew({ lg: 'uy', me: { club: 'uy_penarol' } }), cfg = E.careerCfg(car); assert(cfg.dev && cfg.season == car.season && cfg.ros, 'Uruguay también lleva la evolución'); const s = E._evoCierre(car), dif = (a, b) => Object.keys(car.rosters).flatMap(id => car.rosters[id].map((p, i) => [p.age, s[id][i].r - p.r])).filter(x => x[0] >= a && x[0] <= b), prom = q => q.reduce((t, x) => t + x[1], 0) / q.length;
  assert(prom(dif(16, 20)) > 1 && prom(dif(21, 23)) > .4 && prom(dif(37, 45)) < -.8, 'los pibes suben y los veteranos bajan'); assert(Object.values(s).flat().every(p => p.pt >= 20 && p.r <= 94)); }

// 7. Potencial: rango para los pibes, punto máximo para los grandes.
{ const q = DEV.rango({ r: 62, age: 18, p: 'MED', pt: 80 }, 'x'); assert(!q.techo && q.lo > 62 && q.lo <= 80 && q.hi >= 80 && q.hi - q.lo >= 8 && q.hi - q.lo <= 18, 'rango amplio ' + JSON.stringify(q)); assert(DEV.rango({ r: 74, age: 33, p: 'DEF', pt: 80 }, 'x').techo == 2); assert(DEV.rango({ r: 74, age: 30, p: 'DEF', pt: 74 }, 'x').techo == 1); const w = a => { const z = DEV.rango({ r: 60, age: a, p: 'DEL', pt: 72 }, 'y'); return z.hi - z.lo; }; assert(w(18) > w(22) && w(22) > w(25), 'el rango se achica con la edad'); }
console.log('OK: cambios automáticos (ventanas, peor nota, cansancio, resultado, expulsiones), energía, 14 formaciones y opciones, evolución y potencial.');
process.exit(0);
