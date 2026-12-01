// Fase 1 del motor 2D (P0-7): los atributos que el 2D de la página le da a cada jugador son los mismos con los que juega
// el motor. Offline los toma de ENG.squadOf (que incluye la evolución de la carrera realista); online usa la misma regla
// que el servidor (planteles normalizados, sin comprimir). node test-atributos-2d.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.externalClock = true;
const near = (a, b) => Math.abs(a - b) < 1e-9;

// 1) Offline normal (sin mezcla): el motor comprime con NORMAL, igual que hacía el cliente
E.CFG.offline = true;
E.act({ a: 'create', off: 1, speed: 100, room: 'at1', pid: 'yo', name: 'Yo', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
const raw = D.squad('boca')[0], comp = E.squadOf('at1', 'boca')[0];
ok(Object.keys(raw.at).every(a => near(comp.at[a], D.NORMAL.C + (raw.at[a] - D.NORMAL.C) * D.NORMAL.K)), 'offline normal: squadOf = atributos crudos comprimidos con NORMAL (lo mismo que el cliente calculaba)');
ok(E.squadOf('at1', 'no-existe') === null && E.squadOf('sala-inexistente', 'boca') === null, 'squadOf devuelve null con equipo o sala inexistentes');

// 2) Carrera realista: la evolución del jugador (r.dev) llega al 2D
const car = E.realNew({ me: { club: 'boca' } }), cfg = E.careerCfg(car), sq = D.squad('boca'), p0 = sq[0], key = String(p0.uid || p0.id || 'legacy:0');
cfg.dev = { boca: { [key]: { r: p0.r, at: { ...p0.at, pas: 99 }, profile: {} } } };
E.act({ a: 'create', off: 1, speed: 100, room: 'at2', pid: 'yo', name: 'Yo', cfg });
const dev = E.squadOf('at2', 'boca')[0];
ok(near(dev.at.pas, D.NORMAL.C + (99 - D.NORMAL.C) * D.NORMAL.K), 'carrera realista: el pase evolucionado (99) es el que ve el 2D (' + dev.at.pas.toFixed(1) + ')');

// 3) Online: el motor usa planteles normalizados sin comprimir (lo que ahora replica el cliente con mixE)
E.CFG.offline = false;
E.act({ a: 'create', pid: 'p1', name: 'Uno', room: 'at3', uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4, mix: 0 } });
D.setMix(true); const nrm = D.squad('boca')[0]; D.setMix(false);
const onl = E.squadOf('at3', 'boca')[0];
ok(Object.keys(nrm.at).every(a => near(onl.at[a], nrm.at[a])), 'online: squadOf = plantel normalizado (squadN) sin comprimir, igual que la regla del cliente');

for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
