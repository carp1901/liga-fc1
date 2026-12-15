// Confianza de la hinchada, calendario del juego, cambio de club en la sala y ofertas de despido (public/engine.js).
// node test-hinchada.js
'use strict';
const E = require('./public/engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };

// 1) hinchaUpd: ganar, empatar y perder, con el clásico y la pica pesando más
ok(E.hinchaUpd(50, 2, 0, null, true) === 56 && E.hinchaUpd(50, 1, 0, 'p', false) === 59 && E.hinchaUpd(50, 1, 0, 'c', true) === 62, 'ganar: +6, +9 en una pica y +12 en un clásico');
ok(E.hinchaUpd(50, 1, 1, null, false) === 50 && E.hinchaUpd(50, 1, 1, null, true) === 47, 'empatar: igual de visitante, −3 de local');
ok(E.hinchaUpd(50, 0, 1, null, false) === 42 && E.hinchaUpd(50, 0, 1, null, true) === 40, 'perder: −8, y −2 más de local');
ok(E.hinchaUpd(50, 0, 1, 'c', true) === 33 && E.hinchaUpd(50, 0, 1, 'p', false) === 39, 'perder un clásico de local −17, una pica de visitante −11');
ok(E.hinchaUpd(98, 3, 0, 'c', true) === 100 && E.hinchaUpd(5, 0, 4, 'c', true) === 0, 'siempre entre 0 y 100');
ok(E.hinchaIni(null) === 60 && E.hinchaIni(20) === 40 && E.hinchaIni(100) === 80, 'al empezar la temporada vuelve a mitad de camino hacia 60 (club nuevo: 60)');

// 2) calDia: domingos consecutivos desde el último domingo de enero, la copa el miércoles anterior
const dia = s => new Date(s + 'T12:00:00Z').getUTCDay();
const f = [1, 2, 3, 10, 27].map(n => E.calDia(2026, n));
ok(f[0] === '2026-01-25' && f.every(s => dia(s) === 0), 'las fechas caen en domingo y la primera es el último domingo de enero (' + f.join(', ') + ')');
ok(E.calDia(2026, 2) === '2026-02-01' && E.calDia(2026, 10) === '2026-03-29', 'una fecha por fin de semana');
ok(E.calDia(2027, 1) === '2027-01-31' && dia(E.calDia(2026, 5, 1)) === 3, 'otra temporada y la copa en miércoles');

// 3) swapTeam: el DT pasa a dirigir un club de la IA en la misma sala; la IA toma el viejo
const room = 'hin1', yo = 'yo';
let e = E.act({ a: 'create', off: 1, speed: 1, room, pid: yo, name: 'Yo', cfg: { div: 'ar1', fmt: 'liga1', n: 6 } }); ok(!e, 'sala creada ' + (e || ''));
const r = E.rooms[room], T = require('./public/data').DIVS.find(d => d.id == 'ar1').teams.map(t => t.id);
e = E.act({ a: 'pick', room, pid: yo, team: T.find(id => id != 'boca') });
ok(!!r.pl[yo].team, 'elegí club: ' + r.pl[yo].team);
e = E.act({ a: 'startnow', room, pid: yo, mode: 'ai' }); ok(!e && r.phase === 'pre', 'la sala arranca con IA ' + (e || ''));
const viejo = r.pl[yo].team, bot = r.order.find(p => r.pl[p].bot), nuevo = r.pl[bot].team;
r.pl[yo].sus = { x: 1 }; r.pl[bot].sus = {};
const tabla = JSON.stringify(r.table);
ok(E.swapTeam('nada', yo, nuevo) === 'Sala inexistente' && E.swapTeam(room, yo, viejo) === 'Ese club no está en la sala', 'rechaza sala o club inválidos');
ok(E.swapTeam(room, yo, nuevo) === null, 'cambia de club');
ok(r.pl[yo].team === nuevo && r.pl[bot].team === viejo && r.pl[bot].tac.auto === 1 && !r.pl[yo].tac.auto, 'el DT dirige el club nuevo y la IA toma el viejo');
ok(JSON.stringify(r.pl[bot].sus) === '{"x":1}' && JSON.stringify(r.pl[yo].sus) === '{}', 'las sanciones quedan con cada club');
ok(JSON.stringify(r.table) === tabla, 'la tabla no se toca');
r.phase = 'play'; ok(E.swapTeam(room, yo, viejo) === 'Solo entre fechas', 'durante el partido no se puede'); r.phase = 'pre';

// 4) hinchaOffers: 3 clubes más chicos de la misma categoría
const car = E.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: 'racing', cat: 0 } });
const adj = E.careerTeamAdj(car), teams = car.cats[0].teams, top = teams.slice().sort((a, b) => E.preNum(b, adj) - E.preNum(a, adj))[0];
car.me = { club: top, cat: 0 };
const of = E.hinchaOffers(car, top);
ok(of.length === 3 && new Set(of).size === 3 && of.every(id => teams.includes(id) && id !== top), 'tres ofertas distintas de la misma categoría (' + of.join(', ') + ')');
ok(of.every(id => E.preNum(id, adj) < E.preNum(top, adj)), 'todas de clubes más chicos');

console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
