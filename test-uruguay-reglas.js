// Uruguay: promedio del descenso desde cero, Copa AUF (participantes de la carrera, pases libres por la tabla anterior y en mitades
// opuestas del cuadro) y finales de liga (Competencia/Intermedio) definidas por penales. node test-uruguay-reglas.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
// 1) promedio desde cero
const car = E.realNew({ lg: 'uy', me: { club: 'uy_central' } });
ok(!car.error && car.uyh && Object.keys(car.uyh).length === 0, 'carrera nueva: la tabla del descenso (promedios) arranca sin partidos de una temporada anterior');
// 2) Copa: pases libres por la Tabla Anual 2025 real y participantes de la carrera
ok(car.cp && car.cp.teams.length == 30 && car.cp.teams[0] == 'uy_nacional' && car.cp.teams[1] == 'uy_penarol', 'Copa 2026: pases libres a Nacional y Peñarol (1.º y 2.º de la Tabla Anual 2025)');
ok(car.cp.teams.slice(2).every((id, i) => (i % 2 == 0) == car.cats[1].teams.includes(id)), 'ronda preliminar: 14 cruces Segunda (local) contra Primera');
const c2 = JSON.parse(JSON.stringify(car)); c2.cats[0].teams = c2.cats[0].teams.filter(x => x != 'uy_torque').concat('uy_paysandu'); c2.cats[1].teams = c2.cats[1].teams.filter(x => x != 'uy_paysandu').concat('uy_torque'); c2.uyPrev = ['uy_liverpool', 'uy_paysandu', 'uy_nacional'];
const t2 = E.copaInit(c2).teams;
ok(t2[0] == 'uy_liverpool' && t2[1] == 'uy_paysandu', 'temporadas siguientes: los pases libres salen de la tabla anterior de la carrera, no de la valoración');
ok(t2.slice(2).every((id, i) => (i % 2 == 0) == c2.cats[1].teams.includes(id)) && t2.includes('uy_torque') && t2.includes('uy_paysandu'), 'temporadas siguientes: la Copa usa las divisiones de la carrera (ascendidos y descendidos en su lugar)');
{ const cs = E.realNew({ lg: 'uy', me: { club: 'uy_cerrito' } }); cs.pre = cs.pre || E.preparePre(cs);
  const cl = E.careerClose(cs, cs.cats[1].teams.map((id, i, a) => ({ id, pj: 34, pts: (a.length - i) * 3, g: 0, e: 0, p: 0, gf: 0, ga: 0 })), []);
  ok(!cl.error && cl.car.uyPrev && cl.car.uyPrev.length == 16 && cl.car.cp.teams[0] == cl.car.uyPrev.find(id => cl.car.cats[0].teams.includes(id)), 'al cerrar la temporada: la Tabla Anual queda guardada y define los pases libres de la Copa siguiente');
  ok(Object.values(cl.car.uyh).every(([, pj]) => pj == 37), 'al cerrar la temporada: el promedio arrastra los 37 partidos jugados (y nada inventado)'); }
const ts = E.copaLiga('uy').teams;
ok(ts.length == 30 && ts[0] == 'uy_nacional' && ts[1] == 'uy_penarol', 'Copa suelta: mismos pases libres (Tabla Anual 2025)');
// cuadro: los 2 pases libres en mitades opuestas, solo pueden cruzarse en la final
let separados = true, finales = 0;
for (let k = 0; k < 40; k++) {
  const room = 'copauy' + k, teams = E.copaLiga('uy').teams;
  let e = E.act({ a: 'create', pid: 'p', name: 'x', room, uid: 'u', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 30, teams, fixed: 1, legs: 1, uyc: 1 } });
  if (!e) e = E.act({ a: 'pick', room, pid: 'p', team: teams[5] });
  const R = E.rooms[room]; for (let i = 0; i < 50 && !R.br; i++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p', v: true }); E.tickRoom(room); }
  const r0 = R.br[0]; if (!(r0[0].bye && r0[0].a == teams[0] && r0[8].bye && r0[8].a == teams[1] && r0.filter(x => x.bye).length == 2)) separados = false;
  E.copaFast(room); for (let rd = 1; rd < R.br.length - 1; rd++) if (R.br[rd].some(t => [t.a, t.b].includes(teams[0]) && [t.a, t.b].includes(teams[1]))) separados = false;
  const f = R.br[R.br.length - 1][0]; if ([f.a, f.b].includes(teams[0]) && [f.a, f.b].includes(teams[1])) finales++;
  clearInterval(R.timer); E.removeRoom ? E.removeRoom(room) : delete E.rooms[room];
}
ok(separados, 'en 40 cuadros los 2 pases libres quedan en mitades opuestas (lugares 1 y 9 de octavos) y nunca se cruzan antes de la final (' + finales + ' finales entre ellos)');
// 4) final del Competencia empatada: se define por penales (no al azar)
const u2 = D.DIVS.find(d => d.id == 'uy2').teams.map(x => x.id); let visto = null;
for (let s = 0; s < 30 && !visto; s++) {
  const room = 'segfin' + s; let e = E.act({ a: 'create', pid: 'q', name: 'y', room, uid: 'v', off: 1, cfg: { div: 'custom', fmt: 'liga2', n: 14, teams: u2, real: 1, uy2: 1 } });
  if (!e) e = E.act({ a: 'pick', room, pid: 'q', team: u2[0] }); const S = E.rooms[room]; E.act({ a: 'skipend', room, pid: 'q', auto: 1 }); let pso = false;
  for (let i = 0; i < 200000 && S.round <= 7; i++) { if (['pre', 'lobby'].includes(S.phase)) E.act({ a: 'ready', room, pid: 'q', v: true }); if (S.phase == 'cer' || S.phase == 'ht') E.act({ a: 'skip', room, pid: 'q' }); if (S.phase == 'psel' || S.phase == 'pso') { pso = true; if (S.ps) S.ps.items.forEach(it => { it.ok = [true, true]; }); } E.tickRoom(room); }
  const f = (S.hist || [])[7] && S.hist[7][0], cw = ((S.segT || []).find(x => x && x.cw) || {}).cw;
  if (f && f.ga == f.gb) visto = { f, cw, pso, tabla: S.table };
  clearInterval(S.timer); delete E.rooms[room];
}
ok(!!visto, 'se encontró una final del Competencia empatada para probar');
if (visto) ok(visto.pso && !!visto.f.pen && visto.cw == visto.f.pen, 'final empatada: tanda de penales y campeón = ganador de los penales (' + visto.f.a + ' ' + visto.f.ga + '-' + visto.f.gb + ' ' + visto.f.b + ', penales: ' + visto.f.pen + ')');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
