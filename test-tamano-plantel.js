// E5: tamaño de plantel en carrera (mínimo 20, objetivo 30, máximo 32), aplicado al cerrar la temporada. node test-tamano-plantel.js
'use strict';
const assert = require('assert');
const REG = require('./public/player-regens');
const ENG = require('./public/engine');

// 1) Regla pura, con planteles de prueba
const mk = (n, p, r, age) => ({ n, p, r, age, uid: n });
const grande = Array.from({ length: 40 }, (_, i) => mk('J' + i, i < 4 ? 'POR' : i < 16 ? 'DEF' : i < 30 ? 'MED' : 'DEL', 50 + i, i < 2 ? 18 : 25));
const chico = Array.from({ length: 15 }, (_, i) => mk('S' + i, i < 1 ? 'POR' : 'MED', 60, 25));
const medio = grande.slice(0, 25);
const o = REG.ajustarTamano({ grande, chico, medio }, 2027);
assert.equal(o.rosters.grande.length, 32, 'más de 32: se recorta a 32');
assert(o.rosters.grande.filter(p => p.p === 'POR').length >= 3, 'nunca baja de 3 arqueros');
assert(o.rosters.grande.some(p => p.n === 'J0') && o.rosters.grande.some(p => p.n === 'J1'), 'no libera juveniles (18 años o menos)');
const liberados = o.events.filter(e => e.club === 'grande' && e.released).map(e => e.released);
assert.equal(liberados.length, 8, 'libera exactamente los 8 sobrantes');
assert(!liberados.includes('J39'), 'libera a los de menor media, no a los mejores');
assert.equal(o.rosters.chico.length, 30, 'menos de 20: se completa con juveniles hasta 30');
assert(o.rosters.chico.filter(p => p.youth).every(p => p.age >= 17 && p.age <= 18 && p.r >= 42 && p.r <= 54), 'los juveniles de relleno son de 17-18 años y media modesta');
assert.equal(o.rosters.medio.length, 25, 'entre 20 y 32: no se toca');
assert.deepStrictEqual(REG.ajustarTamano({ grande, chico }, 2027), REG.ajustarTamano({ grande, chico }, 2027), 'determinista');
const uids = o.rosters.chico.map(p => p.uid); assert.equal(new Set(uids).size, uids.length, 'sin UID duplicados');

// 2) Carrera real con Ciudad de Bolívar (34 en 2026). Tigre (46, datos sin tocar) está en la misma carrera.
//    Tras el primer cierre, todos los clubes quedan entre 20 y 32.
const car = ENG.realNew({ me: { club: 'ciudadbolivar' } });
assert(!car.error && car.rosters.ciudadbolivar.length > 32 && car.rosters.tigre.length > 32, 'Bolívar y Tigre arrancan con más de 32 (dato real 2026)');
car.pre = ENG.preparePre(car);
const table = car.cats[car.me.cat].teams.map((id, i, a) => ({ id, pts: a.length - i, g: 0, gf: 0, ga: 0 }));
const closed = ENG.careerClose(car, table);
assert(!closed.error && closed.car, 'cierra la temporada');
const fuera = Object.entries(closed.car.rosters).filter(([, sq]) => sq.length < 20 || sq.length > 32).map(([id, sq]) => id + ':' + sq.length);
assert.deepStrictEqual(fuera, [], 'todos los clubes de la carrera quedan entre 20 y 32');
assert.equal(closed.car.rosters.tigre.length, 32, 'Tigre queda en 32');
assert.equal(closed.car.rosters.ciudadbolivar.length, 32, 'Bolívar queda en 32');
assert(closed.car.regenLog.some(e => e.club === 'tigre' && e.released), 'se registran las liberaciones');
console.log('Tamaño de plantel OK: regla 20/30/32, arqueros, juveniles, determinismo y carrera real (' + Object.keys(closed.car.rosters).length + ' clubes).');
