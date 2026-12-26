// Cantera (reserva) en las carreras: plantel inicial, subir y bajar, cierre de temporada y carreras viejas. node test-cantera.js
'use strict';
const E = require('./public/engine.js'), D = require('./public/data.js'), REG = require('./public/player-regens.js'), R = require('./public/reservas.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true;
const med = l => l.reduce((a, p) => a + p.r, 0) / l.length, forma = l => l.length >= 18 && l.length <= 30 && new Set(l.map(p => p.uid)).size === l.length && new Set(l.map(p => REG.nomN(p.n))).size === l.length && l.every(p => p.age >= 16 && p.age <= 22 && p.r >= 30 && p.pt >= p.r && ['POR', 'DEF', 'MED', 'DEL'].includes(p.p) && p.specificRole && p.foot);
// datos: ids del juego, puestos válidos y nadie repetido con los planteles
const reales = Object.entries(R), todos = new Set(D.DIVS.flatMap(d => d.teams.flatMap(t => D.squad(t.id).map(p => REG.nomN(p.n)))));
ok(reales.length >= 3 && reales.every(([id, l]) => D.TM[id] && l.every(x => x[0] && D.normalizeRole(x[1]) && x[2] >= 16 && x[2] <= 22 && !todos.has(REG.nomN(x[0])))), 'reservas reales de ' + reales.length + ' clubes, de 16 a 22 años y sin repetir jugadores del primer equipo');
// carrera nueva: todos los clubes de Argentina y Uruguay tienen cantera (real o generada), por debajo de su primer equipo
let mal = [], n = 0, conReal = 0;
for (const d of D.DIVS) for (const t of d.teams) { const car = { mode: 'real', cats: [{ div: d.id, name: d.name, teams: [t.id] }], me: { club: t.id, cat: 0 }, season: 2027 }, r = E.resInit(car); n++; if (r.l.some(p => p.real)) conReal++; if (!forma(r.l) || med(r.l) >= med(car.rosters[t.id]) || r.l.filter(p => p.p === 'POR').length < 2) mal.push(t.id + ':' + r.l.length + ':' + med(r.l).toFixed(1) + '/' + med(car.rosters[t.id]).toFixed(1)); }
ok(!mal.length, n + ' clubes con cantera completa y por debajo del primer equipo (' + conReal + ' con jugadores reales) ' + mal.slice(0, 5));
const car = E.realNew({ me: { club: 'river' } }), c2 = E.realNew({ me: { club: 'river' } });
ok(JSON.stringify(E.resInit(car).l) === JSON.stringify(E.resInit(c2).l), 'la misma carrera arma siempre la misma cantera');
ok(car.res.l.some(p => p.real), 'River tiene juveniles reales');
// subir
const p = car.res.l[3], a0 = car.rosters.river.length; while (car.rosters.river.length >= 32) car.rosters.river.pop();
const a1 = car.rosters.river.length, l0 = car.res.l.length, r = E.resSubir(car, p.uid);
ok(r.ok && car.rosters.river.length === a1 + 1 && car.res.l.length === l0 - 1 && D.squad('river').some(x => x.n === p.n && x.r === p.r), 'subir: sale de la reserva y queda en el plantel');
ok(typeof E.resSubir(car, p.uid) === 'string', 'no se puede subir dos veces');
while (car.rosters.river.length < 32) car.rosters.river.push({ ...car.rosters.river[1], uid: 'x' + car.rosters.river.length, age: 28 });
ok(/completo/.test(E.resSubir(car, car.res.l[0].uid)), 'con 32 en el plantel no se puede subir');
// bajar
const viejo = car.rosters.river.find(x => x.age >= 25);
ok(/21/.test(E.resBajar(car, viejo.uid)), 'no se puede bajar a un mayor de 21');
car.mk.venta = [p.uid]; const b = E.resBajar(car, p.uid);
ok(b.ok && car.res.l.some(x => x.uid === p.uid) && !car.rosters.river.some(x => x.uid === p.uid) && !car.mk.venta.length, 'bajar: vuelve a la reserva y deja de estar en venta');
// cierre: diez temporadas
let c = E.realNew({ me: { club: 'quilmes' } }); E.resInit(c); const antes = c.res.l.map(x => ({ ...x })); let forms = true, sube = 0, mr = [];
for (let y = 0; y < 10; y++) {
  const t = E.careerCfg(c).teams.slice(), sg = Object.fromEntries(t.map((id, i) => [id, { pj: 17, gf: 20, ga: 15, pts: 30 - (i % 12), g: 8, e: 6, p: 3 }]));
  const x = E.careerClose(c, t.map((id, i) => ({ id, pj: 34, gf: 60 - i, ga: 20 + i, pts: 80 - i * 2, g: 20, e: 5, p: 9 })), [sg, sg]); if (x.error) { ok(false, 'cierre: ' + x.error); break; }
  const prev = c.res; c = x.car; if (!y) { const m = new Map(prev.l.map(q => [q.uid, q])); sube = c.res.l.filter(q => m.has(q.uid) && q.r > m.get(q.uid).r && q.age === m.get(q.uid).age + 1).length; ok(prev.l.every((q, i) => q.age === antes[i].age && q.r === antes[i].r), 'el cierre no toca la carrera anterior'); ok(c.res.nov.y === 2028 && c.res.nov.altas >= 3 && c.res.nov.libres.length === prev.l.filter(q => q.age >= 22).length, 'novedades: ' + c.res.nov.altas + ' altas y ' + c.res.nov.libres.length + ' libres por edad'); }
  if (!forma(c.res.l)) forms = false; mr.push([Math.round(med(c.res.l)), Math.round(med(c.rosters[c.me.club]))]);
}
ok(sube >= 8, 'los juveniles crecen con la temporada (' + sube + ' subieron la media)');
ok(forms && mr.every(([x, y]) => x < y), 'diez temporadas con la cantera completa y por debajo del primer equipo ' + JSON.stringify(mr));
// carrera vieja, empezada antes de la cantera: los reales entran con la edad que ya tendrían
const v = E.realNew({ me: { club: 'river' } }); v.season = 2030; const rv = E.resInit(v), ed = Object.fromEntries(R.river.map(x => [REG.nomN(x[0]), x[2]]));
ok(forma(rv.l) && rv.l.filter(q => q.real).every(q => q.age === ed[REG.nomN(q.n)] + 3), 'carrera en 2030: ' + rv.l.filter(q => q.real).length + ' reales con tres años más y el resto generado');
console.log(fails ? fails + ' fallas' : 'todo bien'); process.exit(fails ? 1 : 0);
