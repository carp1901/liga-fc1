// Regla del juego (10/12/2026): ningún plantel sin laterales. Mínimo 1 LD, 1 LI y 3 en total; al completar no se pasa
// de 2 por lado y a los clubes con más no se les quita nada. Orden: secundaria → central con pie → volante/extremo de banda
// → central de menor media. Nunca arqueros. node test-laterales.js
'use strict';
const assert = require('assert'), fs = require('fs');
const REG = require('./public/player-regens.js'), ENG = require('./public/engine.js');
const L = REG.asegurarLaterales;
const j = (n, p, role, extra = {}) => ({ n, p, specificRole: role, r: 60, ...extra });
const cuenta = (sq, l) => sq.filter(x => x.specificRole === l).length;
const cumple = sq => cuenta(sq, 'LD') >= 1 && cuenta(sq, 'LI') >= 1 && cuenta(sq, 'LD') + cuenta(sq, 'LI') >= 3;
const base = () => [j('Arquero', 'POR', 'POR'), j('Arquero2', 'POR', 'POR'),
  j('C1', 'DEF', 'DFC', { r: 70 }), j('C2', 'DEF', 'DFC', { r: 65 }), j('C3', 'DEF', 'DFC', { r: 62 }), j('C4', 'DEF', 'DFC', { r: 61 }), j('C5', 'DEF', 'DFC', { r: 59 }),
  j('M1', 'MED', 'MC'), j('M2', 'MED', 'MCD'), j('D1', 'DEL', 'DC')];

// 0/0 → queda con 3, sin tocar arqueros
{ const r = L(base()); assert(cumple(r.plantel), '0/0 se completa'); assert.equal(cuenta(r.plantel, 'LD') + cuenta(r.plantel, 'LI'), 3, '0/0 queda en 3');
  assert(r.plantel.filter(x => x.p === 'POR').every(x => x.specificRole === 'POR'), 'nunca arqueros');
  assert(r.plantel.filter(x => x.roleRule).every(x => /^Regla del juego: lateral por defecto/.test(x.roleSource) && x.roleOrig), 'rotulado como regla del juego'); }
// 3/2 → no se toca (sobrantes según la fuente se respetan)
{ const sq = [...base(), j('a', 'DEF', 'LD'), j('b', 'DEF', 'LD'), j('c', 'DEF', 'LD'), j('d', 'DEF', 'LI'), j('e', 'DEF', 'LI')];
  const r = L(sq); assert.equal(r.eventos.length, 0, '3/2 no se toca'); assert.deepStrictEqual(r.plantel, sq); }
// 2/0 → agrega un LI y no más
{ const r = L([...base(), j('a', 'DEF', 'LD'), j('b', 'DEF', 'LD')]); assert.equal(cuenta(r.plantel, 'LI'), 1); assert.equal(r.eventos.length, 1, '2/0 suma un solo LI'); }
// 1/1 → suma un tercero
{ const r = L([...base(), j('a', 'DEF', 'LD'), j('b', 'DEF', 'LI')]); assert.equal(r.eventos.length, 1); assert(cumple(r.plantel)); }
// Prioridad 1: secundaria con fuente
{ const sq = base(); sq.push(j('Volante', 'MED', 'MC', { alt: ['LI'], r: 80 }));
  const r = L(sq); assert.equal(r.plantel.find(x => x.n === 'Volante').specificRole, 'LI', 'la secundaria LI va primero'); }
// Prioridad 2: central con el pie del lado
{ const sq = base(); sq.find(x => x.n === 'C2').foot = 'Izquierdo'; sq.push(j('MI', 'MED', 'MI', { r: 40 }));
  const r = L(sq); assert.equal(r.plantel.find(x => x.n === 'C2').specificRole, 'LI', 'central zurdo antes que el volante'); }
// Prioridad 3: volante/extremo de la banda, y pasa a la línea DEF
{ const sq = base(); sq.push(j('ED', 'DEL', 'ED', { role: 'Delantero' }));
  const r = L(sq), x = r.plantel.find(y => y.n === 'ED'); assert.equal(x.specificRole, 'LD'); assert.equal(x.p, 'DEF'); assert.equal(x.role, 'Defensor'); assert.equal(x.roleOrig, 'ED'); }
// Prioridad 4: central de menor media, sin dejar menos de 3 centrales mientras haya otra opción
{ const r = L(base()), movidos = r.plantel.filter(x => x.roleRule).map(x => x.n);
  assert.deepStrictEqual(movidos.sort(), ['C3', 'C4', 'C5'].filter(n => movidos.includes(n)).sort(), 'se mueven los centrales de menor media');
  assert(!movidos.includes('C1'), 'el mejor central no se mueve'); }
// Determinista y sin mutar la entrada
{ const a = base(), copia = JSON.stringify(a); assert.deepStrictEqual(L(a), L(base())); assert.equal(JSON.stringify(a), copia, 'no muta el plantel de entrada'); }

// Datos publicados: todos los clubes cumplen y los sobrantes no se tocan
const S = JSON.parse(fs.readFileSync('public/squads.json', 'utf8'));
const fuera = Object.entries(S).filter(([, sq]) => !cumple(sq)).map(([id]) => id);
assert.deepStrictEqual(fuera, [], 'todos los clubes publicados tienen laterales');
for (const [id, sq] of Object.entries(S)) {
  const rr = sq.filter(x => x.roleRule);
  assert(rr.every(x => x.p !== 'POR' && x.roleOrig !== 'POR' && ['LD', 'LI'].includes(x.specificRole)), id + ': cambio inválido');
  for (const l of ['LD', 'LI']) if (rr.some(x => x.specificRole === l)) assert(cuenta(sq, l) <= REG.LAT.porLado, id + ': la regla pasó de 2 en ' + l);
}
assert(S.ferro.some(x => x.specificRole === 'LI'), 'Ferro tiene LI');

// Carrera: después de cerrar una temporada todos los clubes siguen cumpliendo
const car = ENG.realNew({ me: { club: 'ferro' } });
car.pre = ENG.preparePre(car);
const table = car.cats[car.me.cat].teams.map((id, i, a) => ({ id, pts: a.length - i, g: 0, gf: 0, ga: 0 }));
const closed = ENG.careerClose(car, table);
const fueraCarrera = Object.entries(closed.car.rosters).filter(([, sq]) => !cumple(sq)).map(([id]) => id);
assert.deepStrictEqual(fueraCarrera, [], 'la regla se sostiene en la carrera');
// Regla del pie: quien no tiene pie en las fuentes recibe uno, determinista; los que tienen fuente no cambian
{
  const base = [{ n: 'A', p: 'DEF', specificRole: 'LI', r: 60 }, { n: 'B', p: 'MED', specificRole: 'MC', r: 60, foot: 'Izquierdo' }];
  const a = REG.asegurarPies(base, 'x'), b = REG.asegurarPies(base, 'x');
  assert.deepStrictEqual(a, b, 'pie determinista');
  assert.strictEqual(a.asignados, 1); assert.strictEqual(base[0].foot, undefined, 'no muta la entrada');
  assert.strictEqual(a.plantel[1].foot, 'Izquierdo'); assert(!a.plantel[1].footRule, 'el pie con fuente no se toca');
  assert(a.plantel[0].footRule && /^Regla del juego/.test(a.plantel[0].footSource), 'pie por regla rotulado');
  // Muchos casos: por la banda izquierda la mayoría es zurda; en el resto, la mayoría es diestra
  const muchos = rol => REG.asegurarPies(Array.from({ length: 400 }, (_, i) => ({ n: 'J' + i, p: 'MED', specificRole: rol })), 'z').plantel;
  const prop = (xs, f) => xs.filter(x => x.foot === f).length / xs.length;
  for (const rol of ['LI', 'MI', 'EI']) assert(prop(muchos(rol), 'Izquierdo') > 0.65, rol + ': mayoría zurda');
  for (const rol of ['LD', 'MD', 'ED', 'MC', 'DC', 'DFC']) assert(prop(muchos(rol), 'Derecho') > 0.65, rol + ': mayoría diestra');
}
const sinPie = Object.values(S).flat().filter(x => !x.foot).length;
assert.strictEqual(sinPie, 0, 'todos los jugadores publicados tienen pie');
const izq = Object.values(S).flat().filter(x => x.footRule && ['LI', 'MI', 'EI'].includes(x.specificRole));
assert(izq.length === 0 || izq.filter(x => x.foot === 'Izquierdo').length / izq.length > 0.6, 'pie por regla: la banda izquierda es mayormente zurda');
assert(Object.values(closed.car.rosters).flat().every(x => x.foot), 'en la carrera nadie queda sin pie (juveniles y regens incluidos)');
console.log(`OK: regla de laterales — ${Object.keys(S).length} clubes cumplen, ${Object.values(S).flat().filter(x => x.roleRule).length} laterales por regla, y se sostiene al cerrar temporada; pie al azar para ${Object.values(S).flat().filter(x => x.footRule).length} sin dato`);
