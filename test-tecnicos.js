// Ranking de técnicos de la carrera (Extras): DT reales (D.DTS), puntaje por temporada, despidos y contrataciones de la IA.
// node test-tecnicos.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sg1 = ids => Object.fromEntries(ids.map((id, i) => [id, { pj: 15, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 3 }])), sg = ids => [sg1(ids), sg1(ids)];
const tbl = ids => ids.map((id, i) => ({ id, pj: 29, gf: 60 - i, ga: 10 + i, pts: 80 - i * 2, g: 25 - i, e: 5, p: i }));
const cerrar = car => { const t = E.careerCfg(car).teams.slice(); const r = E.careerClose(car, tbl(t), sg(t)); if (r.error) throw new Error(r.error); return r.car; };
const sinRepetidos = dt => { const n = Object.values(dt).filter(Boolean); return n.length === new Set(n).size; };

console.log('== Datos');
const N = Object.keys(D.DTS).length;
ok(N >= 200 && Object.keys(D.DTS).every(id => D.TM[id]) && Object.values(D.DTS).every(n => typeof n === 'string' && n.length > 2 && !/[|<>{}]/.test(n)), N + ' DT reales, todos de clubes del juego y con nombres limpios');
ok(new Set(Object.values(D.DTS)).size === N, 'ningún DT figura en dos clubes');

console.log('\n== Carrera argentina');
let car = E.realNew({ me: { club: 'racing' } });
car.dtn = 'Profe Test';
const v0 = E.dtView(JSON.parse(JSON.stringify(car)));
ok(v0.dt.aldosivi === D.DTS.aldosivi && v0.dt.racing === null && Object.keys(v0.dtr).length === 0, 'al empezar: DT reales en cada club, tu club sin DT de la IA y el ranking vacío');
ok(!car.dt, 'una carrera nueva no guarda DT hasta el primer cierre (las viejas tampoco: arrancan ahí)');
// Fuerza con los planteles que juegan la temporada: después del cierre ya están cargados los de la siguiente.
const lista = E.careerCfg(car).teams.slice(), fz = Object.fromEntries(lista.map(id => [id, E.preNum(id, E.careerTeamAdj(car))]));
const c1 = cerrar(car);
const yo = c1.dtr['yo:Profe Test'];
ok(yo && yo[0] === 'Profe Test' && yo[1] === 1 && yo[5] === 'racing' && yo[8] === 1, 'vos aparecés en el ranking con tu nombre de DT: ' + JSON.stringify(yo));
const filas = Object.values(c1.dtr);
ok(filas.length > 120 && filas.every(r => r[1] === 1 && Number.isInteger(r[6]) && r[6] >= 0 && r[6] <= 400 && r[2] === r[6] && r[7] === 2027), filas.length + ' técnicos con puntaje de la temporada 2027');
const camp = c1.tit.find(x => x[0] === 2027 && x[3] === 'liga' && c1.dt && D.DTS[x[2]]);
if (camp) { const r = Object.values(c1.dtr).find(q => q[5] === camp[2] && !q[8]); ok(!r || r[3] >= 1 || c1.dtm.l.some(m => m[2] === camp[2]), 'el campeón de ' + camp[1] + ' suma un título a su DT'); }
ok(c1.dtm && c1.dtm.y === 2027 && Array.isArray(c1.dtm.l), 'movimientos del cierre: ' + c1.dtm.l.length + ' (' + c1.dtm.l.filter(m => m[0] === 'd').length + ' despidos, ' + c1.dtm.l.filter(m => m[0] === 'c').length + ' contrataciones)');
ok(sinRepetidos(c1.dt), 'después del cierre ningún DT está en dos clubes');
ok(c1.dt.racing === null, 'tu club sigue sin DT de la IA');
ok(c1.dtm.l.filter(m => m[0] === 'd').every(m => c1.dt[m[2]] !== m[1]), 'un club no vuelve a contratar al DT que acaba de echar');

console.log('\n== Puntaje (caso armado)');
const esp = lista.slice().sort((a, b) => fz[b] - fz[a] || (a < b ? -1 : 1)), id = lista.find(x => x !== 'racing' && D.DTS[x] && !c1.tit.some(t => t[0] === 2027 && t[2] === x)), n = lista.length;
const r = Object.values(c1.dtr).find(q => q[0] === D.DTS[id]);
const rend = Math.max(0, Math.min(10, (esp.indexOf(id) - lista.indexOf(id)) / (n - 1) * 20)), h = c1.ht.ar1.t[id];
const p = Math.round(100 * h[7] / (3 * h[1]) + 3 * rend);
ok(r && r[6] === p && r[2] === p, D.TM[id].name + ' (Primera, sin títulos): ' + h[7] + ' puntos de ' + 3 * h[1] + ', esperado ' + (esp.indexOf(id) + 1) + '.º, terminó ' + (lista.indexOf(id) + 1) + '.º → ' + p + ' (motor: ' + (r && r[6]) + ')');
const prom = div => { const ids = new Set(car.cats.find(x => x.div === div).teams), v = filas.filter(q => ids.has(q[5])).map(q => q[6]); return v.reduce((a, b) => a + b, 0) / v.length; };
ok(prom('ar1') > prom('ar2') && prom('ar2') > prom('ar4'), 'la Primera vale más: promedio ' + ['ar1', 'ar2', 'ar4'].map(x => prom(x).toFixed(0)).join(' > '));

console.log('\n== Carreras con el puntaje anterior');
const vieja = JSON.parse(JSON.stringify(c1)); delete vieja.dtv; vieja.dtr = { 'yo:Profe Test': ['Profe Test', 2, 19.5, 1, 1, 'racing', -4.2, 2027, 1], 'Malo': ['Malo', 3, -25.4, 0, 0, 'racing', -8, 2027, 0] };
const kr = { ar1: 1, ar2: .8 }[c1.cats.find(x => x.teams.includes('racing')).div];
const antes = JSON.stringify(vieja.dtr), vv = E.dtView(vieja).dtr;
ok(vv['yo:Profe Test'][2] === Math.round(kr * (100 + 3 * 10.5 + 40 + 30)) && vv['yo:Profe Test'][6] === kr * 50 && vv.Malo[2] === kr * 150, 'se pasan a la escala nueva sin negativos (' + vv['yo:Profe Test'][2] + ' y ' + vv.Malo[2] + ')');
ok(JSON.stringify(vieja.dtr) === antes, 'mirar el ranking no cambia el guardado');
vieja.dtn = 'Profe Test'; const v2 = cerrar(vieja), fy = v2.dtr['yo:Profe Test'];
ok(v2.dtv === 2 && fy[1] === 3 && fy[2] === vv['yo:Profe Test'][2] + fy[6] && E.dtView(v2).dtr['yo:Profe Test'][2] === fy[2], 'al cerrar se convierte una sola vez y suma la temporada nueva');

console.log('\n== Varias temporadas');
let c = c1, desp = c1.dtm.l.filter(m => m[0] === 'd').length, contr = c1.dtm.l.filter(m => m[0] === 'c').length;
for (let i = 0; i < 3; i++) { c.dtn = 'Profe Test'; c = cerrar(c); desp += c.dtm.l.filter(m => m[0] === 'd').length; contr += c.dtm.l.filter(m => m[0] === 'c').length; ok(sinRepetidos(c.dt), 'temporada ' + c.dtm.y + ': ningún DT repetido'); }
ok(desp > 0 && contr > 0, 'en 4 temporadas hubo ' + desp + ' despidos y ' + contr + ' contrataciones');
ok(c.dtr['yo:Profe Test'][1] === 4, 'tu fila suma las 4 temporadas');
ok(Object.values(c.dtr).some(q => !q[8] && q[1] >= 4), 'hay DT de la IA con 4 temporadas acumuladas');
const libres = new Set(c.dtl), enClub = new Set(Object.values(c.dt).filter(Boolean));
ok([...libres].every(x => !enClub.has(x)), 'ningún DT está libre y en un club a la vez');
ok(JSON.stringify({ dt: c.dt, dtr: c.dtr, dtl: c.dtl, dtm: c.dtm }).length < 40000, 'el guardado del ranking queda chico: ' + JSON.stringify({ dt: c.dt, dtr: c.dtr, dtl: c.dtl, dtm: c.dtm }).length + ' bytes');

console.log('\n== Cambio de club');
const m = JSON.parse(JSON.stringify(c)); const nuevo = m.cats[0].teams.find(x => x !== 'racing' && m.dt[x]), suDT = m.dt[nuevo];
E.careerCfg(m); m.me.club = nuevo;   // como si la directiva te hubiera llevado a otro club
const t = E.careerCfg(m).teams.slice(), c5 = E.careerClose(m, tbl(t), sg(t)).car;
ok(c5.dtr['yo:Profe Test'][1] === 5 && c5.dtr['yo:Profe Test'][5] === nuevo, 'tu fila te sigue al nuevo club (' + D.TM[nuevo].name + ')');
ok(c5.dt[nuevo] === null && (c5.dtl.includes(suDT) || Object.values(c5.dt).includes(suDT)), 'el DT que estaba ahí queda libre (o lo contrata otro club)');
ok(sinRepetidos(c5.dt), 'sin repetidos después del cambio');

console.log('\n== Uruguay');
const u0 = E.realNew({ lg: 'uy', me: { club: 'uy_boston' } }), ut = E.careerCfg(u0).teams.slice(), u = E.careerClose(u0, tbl(ut), [sg1(ut), sg1(ut), { iw: 'uy_nacional' }]).car;
ok(u.dt && Object.keys(u.dtr).length >= 20 && Object.values(u.dtr).some(q => q[0] === D.DTS.uy_penarol), 'Uruguay: ranking con ' + Object.keys(u.dtr).length + ' técnicos');
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
