// La Copa Libertadores dentro de la carrera realista (PR 9b): node test-libertadores-carrera.js
// Cupos según planteles/fuentes/libertadores-cupos.md (Wikipedia + ESPN).
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const LIB = D.INTL.find(c => c.id === 'libertadores'), TM = D.TM;
const ext = LIB.clubs.filter(id => TM[id].intl), uyIds = LIB.clubs.filter(id => /^uy_/.test(id));
const sg = ids => [Object.fromEntries(ids.map((id, i) => [id, { pj: 16, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 4 }]))];
const tbl = ids => ids.map((id, i) => ({ id, pj: 0, gf: 100 - i, ga: i, pts: 1000 - i * 10, g: 50 - i, e: 0, p: 0 }));

console.log('== primera temporada de la carrera (2027): los 32 y los grupos reales de 2026');
const c = E.realNew({ me: { club: 'rosario' } });
ok(c.season === 2027 && c.lib && c.lib.y === 2027 && c.lib.st === 'live' && c.lib.R === 13, 'Rosario Central (clasificado real) juega la Libertadores en la temporada 2027');
ok(JSON.stringify(c.lib.grupos) === JSON.stringify(LIB.grupos), 'con los grupos reales de 2026');
const nq = E.realNew({ me: { club: 'huracan' } });
ok(nq.lib && nq.lib.st === 'done' && nq.lib.res === 'No clasificó' && LIB.clubs.includes(nq.lib.champ), 'un club no clasificado: la copa se simula y hay campeón (' + (nq.lib.champ && TM[nq.lib.champ].name) + ')');
const u = E.realNew({ lg: 'uy', me: { club: 'uy_penarol' } });
ok(u.lib && u.lib.st === 'live', 'carrera uruguaya: Peñarol juega la Libertadores 2026');

console.log('\n== cupos de Argentina (Apertura, Clausura, Copa Argentina y tabla general)');
const anual = ['boca', 'river', 'racing', 'velez', 'lanus', 'talleres', 'belgrano', 'huracan', 'estudiantes'], prim = new Set(anual);
const base = { season: 2026, lib: null, cp: { champ: 'huracan', sub: 'belgrano' } };
let q = E.libQual(base, { tor: [{ champ: 'velez' }, { champ: 'talleres' }], anual, prim: [...prim] });
ok(JSON.stringify(q) === JSON.stringify(['velez', 'talleres', 'huracan', 'boca', 'river', 'racing']), 'Apertura, Clausura, Copa y los 3 primeros de la tabla general: ' + q.join(', '));
q = E.libQual(base, { tor: [{ champ: 'velez' }, { champ: 'velez' }], anual, prim: [...prim] });
ok(q[1] === 'boca' && q.length === 6 && new Set(q).size === 6, 'mismo campeón en Apertura y Clausura: el 2.º cupo pasa al mejor de la tabla general');
q = E.libQual({ ...base, cp: { champ: 'velez', sub: 'belgrano' } }, { tor: [{ champ: 'velez' }, { champ: 'talleres' }], anual, prim: [...prim] });
ok(q[2] === 'belgrano', 'campeón de Copa ya clasificado: el cupo pasa al subcampeón');
q = E.libQual(base, { tor: [{ champ: 'velez' }, { champ: 'talleres' }], anual, prim: [...prim].filter(x => x !== 'velez') });
ok(!q.includes('velez') && q.length === 6, 'un campeón que desciende no juega: lo reemplaza la tabla general');
q = E.libQual({ ...base, lib: { champ: 'estudiantes' } }, { tor: [{ champ: 'velez' }, { champ: 'talleres' }], anual, prim: [...prim] });
ok(q[0] === 'estudiantes' && q.length === 6, 'el campeón de la Libertadores (argentino) ocupa una plaza y el resto se corre');

console.log('\n== cupos de Uruguay (campeón, vicecampeón y Uruguay 3)');
const uyO = { uyr: { order: ['uy_penarol', 'uy_defensor', 'uy_nacional'], info: { def: { rds: [{ n: 'Final', a: 'uy_nacional', b: 'uy_penarol', w: 'uy_penarol' }] } } }, prim: ['uy_penarol', 'uy_nacional', 'uy_defensor'] };
q = E.libQual({ lg: 'uy', season: 2026 }, uyO);
ok(JSON.stringify(q) === JSON.stringify(['uy_penarol', 'uy_nacional', 'uy_defensor']), 'el campeón, el perdedor de la final y el mejor de la anual después de ellos: ' + q.join(', '));
q = E.libQual({ lg: 'uy', season: 2026 }, { ...uyO, uyr: { order: uyO.uyr.order, info: { def: { rds: [] } } } });
ok(JSON.stringify(q) === JSON.stringify(['uy_penarol', 'uy_defensor', 'uy_nacional']), 'sin final: el vice es el mejor de la tabla anual sin el campeón');

console.log('\n== grupos desde 2027');
const q6 = ['velez', 'talleres', 'huracan', 'boca', 'river', 'racing'], G = E.libGrupos({ season: 2027 }, q6);
ok(G && G.flat().length === 32 && new Set(G.flat()).size === 32, '32 clubes distintos');
ok(ext.every(id => G.flat().includes(id)) && uyIds.every(id => G.flat().includes(id)), 'siguen los 24 extranjeros y los 2 uruguayos de 2026');
const PD = id => D.TM[id].intl ? D.TM[id].country : /^uy_/.test(id) ? 'Uruguay' : 'Argentina';
const fz = id => D.TM[id].r || 0, ordF = G.flat().slice().sort((a, b) => fz(b) - fz(a) || (a < b ? -1 : 1)), bombo = id => Math.floor(ordF.indexOf(id) / 8);
ok(G.every(z => z.length === 4 && [0, 1, 2, 3].every(b => z.filter(id => bombo(id) === b).length === 1)), 'sorteo por bombos: un club de cada bombo (por fuerza) en cada grupo');
ok(G.every(z => new Set(z.map(PD)).size === 4), 'ningún grupo repite país');
ok(JSON.stringify(G.map(z => z.slice().sort())) !== JSON.stringify(LIB.grupos.map(z => z.slice().sort())), 'los grupos 2027 no son los de 2026');
// carrera uruguaya 2027: entran 3 uruguayos y sale el extranjero más flojo
const q3 = ['uy_defensor', 'uy_liverpool', 'uy_danubio'], GU = E.libGrupos({ season: 2027, lg: 'uy' }, q3), flojo = ext.slice().sort((a, b) => fz(a) - fz(b) || (a < b ? -1 : 1))[0];
ok(GU && GU.flat().length === 32 && new Set(GU.flat()).size === 32 && q3.every(id => GU.flat().includes(id)) && !GU.flat().includes(flojo) && ext.filter(id => id !== flojo).every(id => GU.flat().includes(id)), 'Uruguay con 3 cupos: 32 clubes, los 3 uruguayos adentro y sale solo el extranjero más flojo (' + flojo + ')');
ok(!E.libGrupos({ season: 2027, lg: 'uy' }, q3, flojo).flat().includes(ext.slice().sort((a, b) => fz(a) - fz(b) || (a < b ? -1 : 1))[1]) && E.libGrupos({ season: 2027, lg: 'uy' }, q3, flojo).flat().includes(flojo), 'el campeón vigente nunca sale: si es el más flojo, sale el siguiente');
const Gc = E.libGrupos({ season: 2027 }, q6, 'pe_cusco');
ok(Gc && Gc.some(z => z.includes('pe_cusco') && z.every(id => id === 'pe_cusco' || fz(id) <= 1e3)) && Gc.flat().slice().sort((a, b) => (b === 'pe_cusco' ? 1e3 : 0) + fz(b) - ((a === 'pe_cusco' ? 1e3 : 0) + fz(a)) || (a < b ? -1 : 1)).slice(0, 8).includes('pe_cusco'), 'el campeón vigente va al bombo 1');
ok(Gc.every(z => z.filter(id => ['pe_cusco', ...ordF.slice(0, 7).filter(x => x !== 'pe_cusco')].includes(id)).length === 1), 'con el campeón en el bombo 1 sigue habiendo un cabeza de serie por grupo');

console.log('\n== fechas de las copas sin superposición');
for (let T = 10; T <= 38; T++) {
  const f = E.copaFechas(T, 6, 13), f0 = E.copaFechas(T, 6, 0), crec = a => a.every((x, i) => x >= 1 && x <= T && (!i || x > a[i - 1]));
  if (f0.cp.join() !== Array.from({ length: 6 }, (_, k) => Math.max(1, Math.floor(T * (k + 1) / 7))).join()) { ok(false, 'sin Libertadores, las fechas de la Copa Argentina no cambian (' + T + ')'); break; }
  if (T >= 20 && (f.cp.some(x => f.lib.includes(x)) || !crec(f.cp))) { ok(false, 'con ' + T + ' fechas, Copa Argentina y Libertadores no coinciden: ' + JSON.stringify(f)); break; }
  if (T === 38) ok(true, 'de 20 a 38 fechas de liga, la Copa Argentina y la Libertadores nunca caen en la misma semana; sin Libertadores, nada cambia');
}
ok(JSON.stringify(E.copaFechas(32, 6, 13)) === JSON.stringify({ cp: [5, 10, 14, 19, 23, 28], lib: [2, 4, 6, 9, 11, 13, 16, 18, 20, 22, 25, 27, 29] }), 'Primera (32 fechas): Copa Argentina tras las fechas 5, 10, 14, 19, 23 y 28');

console.log('\n== cansancio entre salas');
E.act({ a: 'create', pid: 'pf', name: 'Yo', room: 'fta1', off: 1, cfg: { div: 'custom', fmt: 'liga1', n: 4, teams: ['rosario', 'boca', 'river', 'racing'] } });
ok(E.ftSet('fta1', 'pf', { 0: 40, 3: 120, x: 'no' }) && JSON.stringify(E.ftGet('fta1', 'pf')) === JSON.stringify({ 0: 40, 3: 100 }), 'ftSet/ftGet guardan el cansancio acotado a 0–100');
ok(!E.ftSet('nohay', 'pf', {}) && JSON.stringify(E.ftGet('nohay', 'pf')) === '{}', 'sala inexistente: no falla');
ok(q6.every(id => G.flat().includes(id)), 'entran los 6 argentinos clasificados');
ok(JSON.stringify(E.libGrupos({ season: 2027 }, q6)) === JSON.stringify(G) && JSON.stringify(E.libGrupos({ season: 2028 }, q6)) !== JSON.stringify(G), 'el sorteo es fijo por temporada');
ok(E.libGrupos({ season: 2027 }, q6.slice(0, 5)) === null, 'con cupos incompletos no arma grupos (no inventa)');

console.log('\n== sala con grupos propios');
let e = E.act({ a: 'create', pid: 'p1', name: 'Yo', room: 'lib27', off: 1, cfg: { div: 'cup:libertadores', grp: G, lbl: 'Copa Libertadores 2027' } });
if (!e) e = E.act({ a: 'pick', room: 'lib27', pid: 'p1', team: 'velez' });
const R = E.rooms.lib27;
ok(!e && R && JSON.stringify(R.cfg.grp) === JSON.stringify(G) && E.compName(R.cfg) === 'Copa Libertadores 2027', 'la sala usa los grupos de la carrera y se llama «Copa Libertadores 2027»' + (e ? ': ' + e : ''));
for (let t = 0; t < 2e5 && !R.grp; t++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: 'lib27', pid: 'p1', v: true }); E.tickRoom('lib27'); }
const r2 = R.grp;
ok(r2 && JSON.stringify(r2) === JSON.stringify(G), 'los grupos de la sala son los de la carrera');
e = E.act({ a: 'create', pid: 'p2', name: 'Yo', room: 'libmal', off: 1, cfg: { div: 'cup:libertadores', grp: [['boca', 'river', 'racing', 'velez']] } });
ok(!e && JSON.stringify(E.rooms.libmal.cfg.grp) === undefined, 'grupos inválidos: se ignoran y se usan los reales');

console.log('\n== cierre de temporada');
let car = E.realNew({ me: { club: 'rosario' } });
car.lib.st = 'done'; car.lib.res = 'Cuartos de final'; car.lib.champ = 'br_flamengo';
const t = E.careerCfg(car).teams.filter(x => x !== 'rosario'); t.unshift('rosario');
let r = E.careerClose(car, tbl(t), sg(t));
ok(!r.error && r.car.lib && r.car.lib.y === 2028 && r.car.lib.grupos.flat().length === 32 && new Set(r.car.lib.grupos.flat()).size === 32, 'la temporada 2028 tiene su Libertadores con 32 clubes' + (r.error ? ': ' + r.error : ''));
ok(r.car.lib.st === 'live' && r.car.lib.grupos.flat().includes('rosario'), 'Rosario, 1.º de la tabla, clasificó a la 2028');
const h = r.car.hist[r.car.hist.length - 1];
ok(h.lib && h.lib.res === 'Cuartos de final' && h.lib.champ === 'br_flamengo', 'el historial guarda el resultado de la Libertadores de la primera temporada');
const ar27 = r.car.lib.grupos.flat().filter(id => !TM[id].intl && !/^uy_/.test(id));
ok(ar27.length === 6 && ar27.every(id => r.car.cats[0].teams.includes(id)), '6 argentinos, todos de Primera 2028');
car = E.realNew({ me: { club: 'rosario' } }); delete car.lib;
r = E.careerClose(car, tbl(t), sg(t));
ok(!r.error && r.car.lib && r.car.lib.y === 2028, 'una carrera vieja sin Libertadores cierra bien y arranca a jugarla la temporada siguiente');

console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
