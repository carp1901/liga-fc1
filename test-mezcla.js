// E6 · SRV-08: la mezcla de planteles (setMix) es global al proceso; cada punto de entrada del motor la restaura al salir. node test-mezcla.js
'use strict';
const assert = require('assert');
const E = require('./public/engine'), D = require('./public/data');
D.setMix(false); E.teamStrength('boca', { mix: true });
assert.strictEqual(D.getMix(), false, 'teamStrength con mezcla no deja la mezcla activada');
D.setMix(true); E.simGame('boca', 'river', { mix: false });
assert.strictEqual(D.getMix(), true, 'simGame sin mezcla no pisa el valor previo');
// Una sala online (offline===false fuerza la mezcla) no contamina lo que viene después
E.CFG.externalClock = true;
D.setMix(false);
const err = E.act({ a: 'create', pid: 'mx1', name: 'Mx', room: 'mezcla1', uid: 'umx1', cfg: { div: 'ar1', fmt: 'liga1', n: 4, mix: 1 } });
assert(!err || typeof err !== 'string', 'crea la sala: ' + err);
E.tickRoom('mezcla1'); E.view && E.listen('mezcla1', 'mx1', () => {});
assert.strictEqual(D.getMix(), false, 'act/tickRoom/view de una sala con mezcla restauran el valor previo');
const a = E.teamStrength('boca'), b = (D.setMix(true), E.teamStrength('boca'));
D.setMix(false);
assert.deepStrictEqual(a, E.teamStrength('boca'), 'la fuerza sin mezcla es la misma antes y después de usar salas');
void b;
console.log('Mezcla de planteles OK: teamStrength, simGame, act, tickRoom y view restauran el valor previo.');
process.exit(0);
