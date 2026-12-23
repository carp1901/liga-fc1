// Uruguay: formato 2027 (Torneo Inicial, Apertura, Clausura), promedio del descenso con los puntos de 2026, Copa AUF (participantes de la carrera, pases libres por la tabla anterior y en mitades
// opuestas del cuadro) y finales de liga (Competencia/Intermedio) definidas por penales. node test-uruguay-reglas.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
// 1) promedio: arrastra 2026 (dato real) y los ascendidos no traen nada
const car = E.realNew({ lg: 'uy', me: { club: 'uy_central' } });
ok(!car.error && Object.keys(car.uyh).length === 13 && car.uyh.uy_penarol.join() == '69,37' && car.uyh.uy_boston.join() == '40,37' && !['uy_plaza', 'uy_rentistas', 'uy_colon'].some(id => car.uyh[id]), 'carrera nueva: el promedio arrastra los puntos reales de 2026 de los 13 que siguen; los 3 ascendidos promedian solo esta temporada');
// 1 bis) grupos del Torneo Inicial: los oficiales de 2027 y, después, los que salen de la Tabla Anual de la carrera
{ const [A, B] = E.uySeries(E.uySeed(car)), eq = (a, b) => a.slice().sort().join() == b.split(' ').map(x => 'uy_' + x).sort().join();
  ok(eq(A, 'penarol maldonado liverpool albion central juventud boston colon') && eq(B, 'torque racing nacional wanderers defensor cerro plaza rentistas'), 'Torneo Inicial 2027: los dos grupos son los oficiales');
  const c = E.realNew({ lg: 'uy', me: { club: 'uy_danubio' } }); c.pre = c.pre || E.preparePre(c); const cl = E.careerClose(c, c.cats[1].teams.map((id, i) => ({ id, pj: 32, pts: 90 - i * 3, g: 0, e: 0, p: 0, gf: 0, ga: 0 })), []).car, s = E.uySeed(cl), nu = cl.cats[0].teams.filter(id => !cl.uyPrev.includes(id));
  ok(s.length == 16 && new Set(s).size == 16 && s.every(id => cl.cats[0].teams.includes(id)) && nu.length == 3 && s.every((id, i) => nu.includes(id) || cl.uyPrev[i] == id) && s.filter(id => nu.includes(id)).join() == cl.uyAsc.join(), 'temporada siguiente: orden de la Tabla Anual, con los ascendidos en los lugares de los que bajaron');
  delete cl.uyAsc; ok(new Set(E.uySeed(cl)).size == 16, 'carrera guardada antes de este cambio: también arma los grupos'); }
// 1 ter) temporada completa con cada formato: el nuevo y el anterior (temporadas ya empezadas)
for (const f of [2, 1]) { const c = E.realNew({ lg: 'uy', me: { club: 'uy_wanderers' } }), room = 'uyf' + f, A = o => E.act({ room, pid: 'yo', name: 'Yo', ...o }), F = f == 2 ? 7 : 22;
  A({ a: 'create', off: 1, speed: 100, cfg: { ...E.careerCfg(c), uy: f } }); A({ a: 'pick', team: 'uy_wanderers' }); A({ a: 'skipend', auto: 1 }); const R = E.rooms[room], et = {}, pj = {}; let mk = [];
  for (let i = 0; i < 400000 && R.phase != 'end'; i++) { if (['pre', 'lobby'].includes(R.phase)) { if (!et[R.round]) { let v; E.listen(room, 'yo', x => { v = x; }); et[R.round] = v && v.ug; pj[R.round] = Object.values(R.table).map(q => q.pj); if (E.mkWindow({ phase: R.phase, round: R.round, total: R.total, cfg: R.cfg }) == 'rec') mk.push(R.round); } A({ a: 'ready', v: true }); } if (R.phase == 'cer' || R.phase == 'ht') A({ a: 'skip' }); if ((R.phase == 'psel' || R.phase == 'pso') && R.ps) R.ps.items.forEach(it => { it.ok = [true, true]; }); E.tickRoom(room); }
  const T = R.table, ids = Object.keys(T), n = f == 2 ? 'Torneo Inicial' : 'Intermedio', d = (a, b) => ids.map(id => a[id].pj - (b ? b[id].pj : 0));
  ok(R.phase == 'end' && R.total == 38 && ids.every(id => T[id].pj == 37), n + ': 38 fechas y 37 partidos para cada club');
  ok(et[F] == 'Final del ' + n && (f == 2 ? et[0] == n && et[6] == n && et[8] == 'Apertura' && et[22] == 'Apertura' : et[0] == 'Apertura' && et[15] == n) && et[23] == 'Clausura', n + ': las etapas salen en orden');
  ok(d(R.segT[0]).every(x => x == (f == 2 ? 7 : 15)) && d(R.segT[1], R.segT[0]).every(x => x == (f == 2 ? 15 : 7)) && d(T, R.segT[1]).every(x => x == 15), n + ': la final no suma puntos y cada tramo queda separado');
  ok(R.uyF && R.uyG.every((g, j) => g.includes([R.uyF.a, R.uyF.b][j])) && [R.uyF.a, R.uyF.b].includes(R.uyF.w), n + ': lo define el 1.º de cada grupo');
  ok(mk.join() == (f == 2 ? '23' : '19'), n + ': el mercado abre en el receso (' + mk + ')');
  const l = E.careerClose(c, ids.map(id => ({ id, ...T[id] })), R.segT, R.champ), u = l.summary && l.summary.uy, S = R.segT, best = (a, b) => ids.slice().sort((x, y) => (a[y].pts - b(y).pts) - (a[x].pts - b(x).pts) || ((a[y].gf - a[y].ga) - (b(y).gf - b(y).ga)) - ((a[x].gf - a[x].ga) - (b(x).gf - b(x).ga)))[0], Z = () => ({ pts: 0, gf: 0, ga: 0 }), ap = f == 2 ? best(S[1], id => S[0][id]) : best(S[0], Z), P = (id, a, b) => a[id].pts - b(id).pts;
  ok(!l.error && u.int == R.uyF.w && !!u.ini == (f == 2) && (f == 2 ? P(u.ap, S[1], id => S[0][id]) == P(ap, S[1], id => S[0][id]) : P(u.ap, S[0], Z) == P(ap, S[0], Z)) && u.cl && l.car.cats.map(x => x.teams.length).join() == '16,14', n + ': el cierre reconoce a los campeones de cada torneo');
  const pr = id => { const h = c.uyh[id] || [0, 0]; return (T[id].pts + h[0]) / (37 + h[1]); }, peor = u.desc.map(pr), resto = ids.filter(id => !u.desc.includes(id)).map(pr);
  ok(u.desc.length == 3 && Math.max(...peor) <= Math.min(...resto) + 1e-9, n + ': bajan los 3 peores promedios contando 2026');
  ok(l.car.tit.some(t => t[1].endsWith(n)), n + ': el título queda en el historial con su nombre'); clearInterval(R.timer); delete E.rooms[room]; }
// 2) Copa: pases libres por la Tabla Anual 2026 real y participantes de la carrera
ok(car.cp && car.cp.teams.length == 30 && car.cp.teams[0] == 'uy_penarol' && car.cp.teams[1] == 'uy_torque', 'Copa 2027: pases libres a Peñarol y Torque (1.º y 2.º de la Tabla Anual 2026)');
ok(car.cp.teams.slice(2).every((id, i) => (i % 2 == 0) == car.cats[1].teams.includes(id)), 'ronda preliminar: 14 cruces Segunda (local) contra Primera');
const c2 = JSON.parse(JSON.stringify(car)); c2.cats[0].teams = c2.cats[0].teams.filter(x => x != 'uy_torque').concat('uy_paysandu'); c2.cats[1].teams = c2.cats[1].teams.filter(x => x != 'uy_paysandu').concat('uy_torque'); c2.uyPrev = ['uy_liverpool', 'uy_paysandu', 'uy_nacional'];
const t2 = E.copaInit(c2).teams;
ok(t2[0] == 'uy_liverpool' && t2[1] == 'uy_paysandu', 'temporadas siguientes: los pases libres salen de la tabla anterior de la carrera, no de la valoración');
ok(t2.slice(2).every((id, i) => (i % 2 == 0) == c2.cats[1].teams.includes(id)) && t2.includes('uy_torque') && t2.includes('uy_paysandu'), 'temporadas siguientes: la Copa usa las divisiones de la carrera (ascendidos y descendidos en su lugar)');
{ const cs = E.realNew({ lg: 'uy', me: { club: 'uy_danubio' } }); cs.pre = cs.pre || E.preparePre(cs);
  const cl = E.careerClose(cs, cs.cats[1].teams.map((id, i, a) => ({ id, pj: 34, pts: (a.length - i) * 3, g: 0, e: 0, p: 0, gf: 0, ga: 0 })), []);
  ok(!cl.error && cl.car.uyPrev && cl.car.uyPrev.length == 16 && cl.car.cp.teams[0] == cl.car.uyPrev.find(id => cl.car.cats[0].teams.includes(id)), 'al cerrar la temporada: la Tabla Anual queda guardada y define los pases libres de la Copa siguiente');
  ok(Object.values(cl.car.uyh).every(([, pj]) => pj == 37), 'al cerrar la temporada: el promedio arrastra los 37 partidos jugados (y nada inventado)'); }
// El campeón puede descender por promedio: antes aparecía dos veces en el orden final y la temporada no cerraba (1 de cada 300, más o menos).
{ const cs = E.realNew({ lg: 'uy', me: { club: 'uy_danubio' } }), ids = cs.cats[0].teams, medio = Object.fromEntries(ids.map(id => [id, [60, 37]])); let u, c;
  // Se le da a un club una historia pésima (0 puntos en 370 partidos) y se repite hasta que justo ese club sale campeón.
  for (let k = 0; k < 600; k++) { c = ids[k % ids.length]; u = E.uyClose({ ...cs, uyh: { ...medio, [c]: [0, 370] }, pre: null }, [], [], 1); if (u.info.def.champ === c) break; }
  ok(u.info.def.champ === c && u.info.desc.includes(c) && u.order.length === 16 && new Set(u.order).size === 16 && u.order.slice(-3).includes(c), 'campeón que desciende por promedio: 16 clubes sin repetir y baja igual'); }
const ts = E.copaLiga('uy').teams;
ok(ts.length == 30 && ts[0] == 'uy_penarol' && ts[1] == 'uy_torque', 'Copa suelta: mismos pases libres (Tabla Anual 2026)');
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
// 4 bis) la Primera que se simula de fondo (jugando en Segunda) respeta el nivel de los planteles como los partidos del motor
{ const c = E.realNew({ lg: 'uy', me: { club: 'uy_oriental' } }), ids = c.cats[0].teams, P = {}; let ult = 0; const N = 300; ids.forEach(i => { P[i] = 0; });
  for (let k = 0; k < N; k++) { const T = {}; for (let j = 0; j < 2; j++) { c.pre = null; E.preTab(E.preparePre(c)[0].z[0], ids).forEach(q => { T[q.id] = (T[q.id] || 0) + q.pts; P[q.id] += q.pts / q.pj / 2 / N; }); } if (ids.slice().sort((a, b) => T[a] - T[b]).slice(0, 3).some(i => i == 'uy_nacional' || i == 'uy_penarol')) ult++; }
  const v = ids.map(i => P[i]), m = v.reduce((a, b) => a + b) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
  ok(sd > .13 && sd < .26, 'Primera simulada: los puntos por partido se separan entre clubes como en el motor (desvío ' + sd.toFixed(3) + '; motor 0,19; antes 0,06)');
  ok(ult / N < .03, 'Primera simulada: Nacional y Peñarol casi nunca terminan entre los 3 últimos (' + (100 * ult / N).toFixed(1) + '% de las temporadas)'); }
// 5) definición del Campeonato jugable: si el club del jugador está en la definición, la sala de la liga no fija campeón (queda pendiente)
{ const ids = D.DIVS.find(d => d.id == 'uy1').teams.map(x => x.id), z = () => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0 });
  const S0 = {}, S1 = {}, T = {}; ids.forEach((id, i) => { S0[id] = { ...z(), pts: i == 0 ? 40 : 10 + i % 5 }; S1[id] = { ...S0[id], pts: S0[id].pts + (i == 2 ? 60 : 3) }; T[id] = { ...S1[id], pts: S1[id].pts + (i == 1 ? 30 : 2) } });
  const mk = (code, me) => { let e = E.act({ a: 'create', pid: 'h', name: 'x', room: code, uid: 'u', off: 1, cfg: { div: 'custom', fmt: 'liga1', n: 16, teams: ids, real: 1, uy: 1 } }); if (!e) e = E.act({ a: 'pick', room: code, pid: 'h', team: me }); const r = E.rooms[code]; r.table = JSON.parse(JSON.stringify(T)); r.segT = [JSON.parse(JSON.stringify(S0)), JSON.parse(JSON.stringify(S1))]; return r };
  const r1 = mk('uydef1', ids[0]), c1 = E._uyEnd(r1);
  ok(c1 === null && r1.uyDefPend && r1.uyDefPend.ca == ids[0] && r1.uyDefPend.cc == ids[1] && r1.uyDefPend.ta == ids[2] && r1.segT[2].pend, 'definición con el club del jugador: queda pendiente (sin campeón simulado) con Apertura, Clausura y 1.º de la Anual');
  const r2 = mk('uydef2', ids[9]), c2 = E._uyEnd(r2);
  ok(typeof c2 == 'string' && [ids[0], ids[1], ids[2]].includes(c2) && !r2.uyDefPend, 'definición sin el club del jugador: se simula como antes');
  [r1, r2].forEach(r => { clearInterval(r.timer); delete E.rooms[r.code] });
  // cierre con la definición jugada
  const cu = E.realNew({ lg: 'uy', me: { club: ids[1] } }); cu.pre = cu.pre || E.preparePre(cu); const P = cu.cats[0].teams, Tt = {}, A0 = {}, A1 = {};
  P.forEach(id => { const k = ids.indexOf(id); A0[id] = S0[id] || z(); A1[id] = S1[id] || z(); Tt[id] = T[id] || z(); void k });
  const jug = { champ: ids[1], rds: [{ n: 'Semifinal', a: ids[0], b: ids[1], w: ids[1] }, { n: 'Final', a: ids[1], b: ids[2], w: ids[1] }], why: 'Semifinal entre campeones y final contra el 1.º de la Anual' };
  cu.uyd = { def: jug };
  const cl = E.careerClose(cu, P.map(id => ({ id, ...Tt[id] })), [A0, A1, { def: { champ: ids[2], rds: [] }, pend: 1 }], 0);
  ok(!cl.error && cl.summary.uy.def.champ == ids[1] && cl.summary.uy.played && cl.summary.me.champ, 'cierre: el campeón uruguayo es el de la definición jugada (no el simulado)');
  ok(!cl.error && cl.car.uyd === undefined && cl.car.po === undefined, 'cierre: la definición jugada no pasa a la temporada siguiente'); }
// 6) playoffs del 3.er ascenso jugados y Segunda sin descensos
{ const cs = E.realNew({ lg: 'uy', me: { club: 'uy_danubio' } }); cs.pre = cs.pre || E.preparePre(cs); const T2 = cs.cats[1].teams, tab = T2.map((id, i, a) => ({ id, pj: 34, pts: (a.length - i) * 3, g: 0, e: 0, p: 0, gf: 0, ga: 0 }));
  const sd = E.uy2Seeds(tab, []);
  ok(sd.pool.join() == T2.slice(2, 6).join(), 'playoffs del 3.er ascenso: 3.º a 6.º de la Tabla Anual');
  ok(E.uy2Seeds(tab, [{ cw: T2[9] }]).pool[3] == T2[9], 'playoffs: el campeón del Competencia fuera de los 6 desplaza al 6.º');
  cs.uy2po = { pool: sd.pool, rds: [{ n: 'Final', a: T2[3], b: T2[5], w: T2[5] }], third: T2[5] };
  const cl = E.careerClose(cs, tab, []);
  ok(!cl.error && cl.summary.uy2.third == T2[5] && cl.summary.uy2.played && [T2[0], T2[1], T2[5]].every(id => cl.car.cats[0].teams.includes(id)), 'cierre: asciende el ganador del playoff jugado (junto al 1.º y 2.º)');
  ok(!cl.error && cl.car.cats[0].teams.length == 16 && cl.car.cats[1].teams.length == 14 && cl.car.uy2po === undefined, 'Segunda sin descensos: 3 suben y 3 bajan desde Primera, Segunda sigue con 14');
  ok(!cl.error && T2.filter(id => ![T2[0], T2[1], T2[5]].includes(id)).every(id => cl.car.cats[1].teams.includes(id)), 'Segunda sin descensos: ningún club de Segunda queda afuera de la carrera'); }
// 7) salas chicas de la definición (3 equipos, pase libre del 1.º de la Anual a la final; sede Centenario) y del playoff (4)
{ const u = D.DIVS.find(d => d.id == 'uy1').teams.map(x => x.id), run = (code, cfg, me) => { let e = E.act({ a: 'create', pid: 'h', name: 'x', room: code, uid: 'u', off: 1, cfg }); if (!e) e = E.act({ a: 'pick', room: code, pid: 'h', team: me }); const R = E.rooms[code]; for (let i = 0; i < 80 && R && !(R.ms && R.ms.length && R.br); i++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: code, pid: 'h', v: true }); E.tickRoom(code) } return { e, R } };
  const d3 = run('uyx3', { div: 'custom', fmt: 'copa', n: 3, teams: [u[2], u[0], u[1]], rk: { [u[2]]: 1, [u[0]]: 2, [u[1]]: 3 }, fixed: 1, legs: 1, uyx: 1, sede: 'uy:def', sy: 2027 }, u[0]);
  ok(!d3.e && d3.R.br[0][0].bye && d3.R.br[0][0].a == u[2] && [d3.R.br[0][1].a, d3.R.br[0][1].b].join() == [u[0], u[1]].join(), 'definición de 3: semifinal Apertura-Clausura y pase libre a la final del 1.º de la Anual');
  ok(!d3.e && d3.R.ms.every(m => m.vn && /Centenario/.test(m.vn.n)), 'definición: se juega en el Estadio Centenario (cancha neutral)');
  if (!d3.e) { E.copaFast('uyx3'); const x = E.uyFromRoom('uyx3'); ok(x && x.rds.length == 2 && x.rds[1].n == 'Final' && [x.rds[1].a, x.rds[1].b].includes(u[2]) && x.champ == x.rds[1].w, 'definición de 3: resultado con semifinal y final contra el 1.º de la Anual') }
  ok(!!E.act({ a: 'create', pid: 'h', name: 'x', room: 'uyx3b', uid: 'u', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 3, teams: [u[2], u[0], u[1]], fixed: 1, legs: 1 } }), 'sin la marca uyx no se aceptan copas de 3');
  const p4 = run('uyx4', { div: 'custom', fmt: 'copa', n: 4, teams: [u[3], u[6], u[4], u[5]], rk: { [u[3]]: 1, [u[4]]: 2, [u[5]]: 3, [u[6]]: 4 }, fixed: 1, legs: 1, uyx: 1 }, u[4]);
  ok(!p4.e && [p4.R.br[0][0].a, p4.R.br[0][0].b].join() == [u[3], u[6]].join() && [p4.R.br[0][1].a, p4.R.br[0][1].b].join() == [u[4], u[5]].join(), 'playoff de 4: semifinales 3.º-6.º y 4.º-5.º con localía del mejor ubicado');
  ['uyx3', 'uyx4', 'uyx3b'].forEach(k => { if (E.rooms[k]) { clearInterval(E.rooms[k].timer); delete E.rooms[k] } }); }
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
