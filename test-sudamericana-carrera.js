// La Copa Sudamericana dentro de la carrera realista (PR 9c-2): node test-sudamericana-carrera.js
// Cupos según planteles/fuentes/sudamericana-cupos.md (Wikipedia + ESPN; Uruguay, reglamento del Campeonato Uruguayo).
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const SUD = D.INTL.find(c => c.id === 'sudamericana'), LIB = D.INTL.find(c => c.id === 'libertadores'), TM = D.TM;
const sg = ids => [Object.fromEntries(ids.map((id, i) => [id, { pj: 16, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 4 }]))];
const tbl = ids => ids.map((id, i) => ({ id, pj: 0, gf: 100 - i, ga: i, pts: 1000 - i * 10, g: 50 - i, e: 0, p: 0 }));
const arDe = ids => ids.filter(id => !TM[id].intl && !/^uy_/.test(id)), uyDe = ids => ids.filter(id => /^uy_/.test(id));

console.log('== primera temporada de la carrera (2027): los 32 y los grupos reales de 2026');
let c = E.realNew({ me: { club: 'racing' } });
ok(c.sud && c.sud.y === 2027 && c.sud.st === 'live' && c.sud.R === 15, 'Racing (clasificado real) juega la Sudamericana en la temporada 2027');
ok(JSON.stringify(c.sud.grupos) === JSON.stringify(SUD.grupos), 'con los grupos reales de 2026');
c = E.realNew({ me: { club: 'rosario' } });
ok(c.lib.st === 'live' && c.sud && c.sud.st === 'wait' && !c.sud.champ, 'Rosario juega la Libertadores: la Sudamericana espera (si sale 3.º entra al playoff)');
c = E.realNew({ me: { club: 'huracan' } });
ok(c.sud && c.sud.st === 'done' && c.sud.res === 'No clasificó' && SUD.clubs.concat(c.sud.l3 || []).includes(c.sud.champ), 'un club sin copa: la Sudamericana se simula y hay campeón (' + (c.sud.champ && TM[c.sud.champ].name) + ')');
ok(Array.isArray(c.sud.l3) && c.sud.l3.length === 8 && c.sud.l3.every(id => LIB.clubs.includes(id)), 'el playoff usa los 3.º de la Libertadores simulada');
c = E.realNew({ lg: 'uy', me: { club: 'uy_boston' } });
ok(c.sud && c.sud.st === 'live', 'carrera uruguaya: Boston River juega la Sudamericana 2026');

console.log('\n== cupos de Argentina (los 6 mejores de la tabla general fuera de la Libertadores)');
const anual = ['boca', 'river', 'racing', 'velez', 'lanus', 'talleres', 'belgrano', 'huracan', 'estudiantes', 'independiente', 'sanlorenzo', 'tigre', 'banfield'];
const lib6 = ['velez', 'talleres', 'huracan', 'boca', 'river', 'racing'];
let q = E.sudQual({ season: 2026 }, { anual, prim: anual }, lib6);
ok(JSON.stringify(q) === JSON.stringify(['lanus', 'belgrano', 'estudiantes', 'independiente', 'sanlorenzo', 'tigre']), 'los 6 siguientes de la tabla general: ' + q.join(', '));
ok(!q.some(id => lib6.includes(id)), 'ningún club en las dos copas');
q = E.sudQual({ season: 2026 }, { anual, prim: anual.filter(x => x !== 'lanus') }, lib6);
ok(!q.includes('lanus') && q.length === 6, 'un club que desciende no juega: entra el siguiente');
const libSud = E.libQual({ season: 2026, sud: { champ: 'estudiantes' }, cp: { champ: 'huracan', sub: 'belgrano' } }, { tor: [{ champ: 'velez' }, { champ: 'talleres' }], anual, prim: anual });
ok(libSud.includes('estudiantes') && libSud.length === 6, 'el campeón argentino de la Sudamericana se queda con un lugar en la Libertadores: ' + libSud.join(', '));

console.log('\n== cupos de Uruguay (reglamento: Apertura/Clausura, Intermedio, 3.º y 4.º de la anual)');
const an = ['uy_penarol', 'uy_nacional', 'uy_defensor', 'uy_liverpool', 'uy_danubio', 'uy_wanderers', 'uy_racing', 'uy_cerro'];
const nextH = Object.fromEntries(an.map(id => [id, [10, 30]]));
const uyr = (info) => ({ order: ['uy_penarol', ...an.filter(x => x !== 'uy_penarol')], nextH, info: { def: { rds: [{ n: 'Final', a: 'uy_nacional', b: 'uy_penarol', w: 'uy_penarol' }] }, ...info } });
q = E.sudQual({ lg: 'uy', season: 2026 }, { uyr: uyr({ ap: 'uy_danubio', cl: 'uy_penarol', int: 'uy_wanderers' }), prim: an }, ['uy_penarol', 'uy_nacional']);
// campeón Peñarol, vice Nacional, Uruguay 3 de la Libertadores = Defensor (2.º de la anual sin campeón ni vice): ninguno juega la Sudamericana
ok(JSON.stringify(q) === JSON.stringify(['uy_danubio', 'uy_wanderers', 'uy_liverpool']), 'campeón del Apertura, del Intermedio y el 4.º de la anual (el 3.º, Defensor, juega la Libertadores como Uruguay 3): ' + q.join(', '));
q = E.sudQual({ lg: 'uy', season: 2026 }, { uyr: uyr({ ap: 'uy_penarol', cl: 'uy_racing', int: 'uy_nacional' }), prim: an }, ['uy_penarol', 'uy_nacional']);
ok(q[0] === 'uy_racing' && q.length === 3 && !q.includes('uy_nacional'), 'si el campeón del Apertura ya clasificó va el del Clausura; un Intermedio ya clasificado deja lugar a la anual: ' + q.join(', '));

console.log('\n== simulaciones');
const T = E.libSimT(LIB.grupos);
ok(LIB.clubs.includes(T.champ) && T.l3.length === 8 && T.l3.every((id, i) => LIB.grupos[i].includes(id)), 'la Libertadores simulada da campeón y un 3.º por grupo');
ok(SUD.clubs.concat(T.l3).includes(E.sudSimAll(SUD.grupos, T.l3)), 'la Sudamericana simulada da un campeón válido (puede ser un 3.º de la Libertadores)');

console.log('\n== de la Libertadores al playoff');
c = E.realNew({ me: { club: 'rosario' } });
const l3 = LIB.grupos.map(z => z[2]); l3[LIB.grupos.findIndex(z => z.includes('rosario'))] = 'rosario';
E.sudTrasLib(c, l3);
ok(c.sud.st === 'live' && c.sud.rd === 6 && c.sud.po === 1 && c.sud.l3.includes('rosario'), 'Rosario 3.º en su grupo de la Libertadores: entra al playoff de la Sudamericana (fecha 7 de 15)');
c = E.realNew({ me: { club: 'rosario' } }); E.sudTrasLib(c, LIB.grupos.map(z => z.find(id => id !== 'rosario' && z.indexOf(id) === 2) || z[3]));
ok(c.sud.st === 'done' && SUD.clubs.concat(c.sud.l3).includes(c.sud.champ), 'si no sale 3.º, la Sudamericana se resuelve sola con los terceros reales de su Libertadores');
let e = E.copaPlayoff({ room: 'sudpo', pid: 'yo', name: 'Yo', grp: SUD.grupos, l3, team: 'rosario', lbl: 'Copa Sudamericana 2026' });
const R = E.rooms.sudpo;
ok(!e && R && R.cfg.fmt === 'copa' && R.br && R.br[0].length === 16 && R.order.length === 40, 'la sala arranca en el playoff con 40 clubes' + (e ? ': ' + e : ''));
ok(R && R.pl.yo && !R.pl.yo.bot && R.pl.yo.team === 'rosario' && R.br[0].some(t => t.a === 'rosario' || t.b === 'rosario'), 'Rosario lo maneja el jugador y está en un cruce del playoff');
ok(R && R.hist.length === 6 && R.hist.every(rd => rd.length === 16) && SUD.clubs.every(id => R.table[id] && R.table[id].pj === 6), 'la fase de grupos quedó jugada: 6 fechas de 16 partidos y 6 partidos por club');
let v = null; E.listen('sudpo', 'yo', x => { v = x; });
ok(v && v.rn === 'Playoffs' && v.me && v.me.team === 'rosario', 'la vista muestra la ronda «Playoffs»');
ok(JSON.stringify(E.grpThirds('sudpo')) === JSON.stringify(SUD.grupos.map(z => z.map(id => ({ id, ...R.table[id] })).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.g - a.g)[2].id)), 'grpThirds lee el 3.º de cada grupo');
ok(E.copaPlayoff({ room: 'sudpo2', pid: 'yo', name: 'Yo', grp: SUD.grupos, l3, team: 'huracan' }) === 'Playoff inválido', 'el club tiene que estar entre los terceros');

console.log('\n== calendario con 15 fechas');
let bad = 0;
for (let tot = 23; tot <= 38; tot++)   // solo clubes de Primera juegan la Sudamericana: 32 fechas en Argentina, 37 en Uruguay
  { const f = E.copaFechas(tot, 6, 15), L = E.copaFechas(tot, 6, 13).lib; if (new Set([...f.cp, ...f.lib]).size !== f.cp.length + f.lib.length || f.lib[6] < L[5]) bad++; }
ok(!bad, 'con 23 a 38 fechas (Primera): la Copa Argentina nunca en la semana de la Sudamericana y el playoff no se adelanta a la fecha 6 de la Libertadores');

console.log('\n== cierre de temporada');
let car = E.realNew({ me: { club: 'lanus' } });
car.sud = { ...car.sud, st: 'done', res: 'Octavos de final', champ: 'br_vasco' };
const t = E.careerCfg(car).teams.filter(x => x !== 'lanus'); t.splice(7, 0, 'lanus');
let r = E.careerClose(car, tbl(t), sg(t));
ok(!r.error && r.car.sud && r.car.sud.y === 2028 && r.car.sud.grupos.flat().length === 32 && new Set(r.car.sud.grupos.flat()).size === 32, 'la temporada 2028 tiene su Sudamericana con 32 clubes' + (r.error ? ': ' + r.error : ''));
const s27 = r.car.sud.grupos.flat(), l27 = r.car.lib.grupos.flat();
ok(!s27.some(id => l27.includes(id)), 'ningún club juega las dos copas en 2028');
ok(arDe(s27).length === 6 && arDe(s27).every(id => r.car.cats[0].teams.includes(id)) && uyDe(s27).length === uyDe(SUD.clubs).length, '6 argentinos de Primera 2028; los uruguayos, como en 2026');
ok(s27.filter(id => TM[id].intl).sort().join() === SUD.clubs.filter(id => TM[id].intl).sort().join(), 'los 23 extranjeros son los de 2026');
const h = r.car.hist[r.car.hist.length - 1];
ok(h.sud && h.sud.res === 'Octavos de final' && h.sud.champ === 'br_vasco', 'el historial guarda el resultado de la Sudamericana de la primera temporada');
ok(JSON.stringify(E.intlGrupos({ season: 2028 }, 'sudamericana', arDe(s27), 'br_vasco')) === JSON.stringify(r.car.sud.grupos), 'el sorteo es fijo por temporada');
car = E.realNew({ me: { club: 'lanus' } }); delete car.sud;
r = E.careerClose(car, tbl(t), sg(t));
ok(!r.error && r.car.sud && r.car.sud.y === 2028, 'una carrera vieja sin Sudamericana cierra bien y la arranca la temporada siguiente');

console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
