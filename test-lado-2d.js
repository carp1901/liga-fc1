// Fase 2 del motor 2D: el lado de la cancha no da ventaja. Antes el local (siempre lado 0 en el 2D alojado) ganaba
// 43,8% contra 27,7%: (1) el 2D alojado sacaba con el lado 0 en los dos tiempos y (2) en una pelota dividida ganaba el
// primer jugador del arreglo, que siempre es del lado 0. node test-lado-2d.js
'use strict';
const { Sim, X0, Y0, FW, FH } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };

// 1) Pelota dividida: la gana el más cercano, sea del lado que sea
function dividida(cercano) {
  const S = new Sim(); S.mseed = 5; S.noRp = 1; S.setup(0, 0, 'div'); S.frozen = false; S.kickoff(0); for (let i = 0; i < 5; i++) S.step();
  S.sc = null; S.q.length = 0; S.pre = null;
  const B = S.B, cx = X0 + FW / 2, cy = Y0 + FH / 2;
  S.P.forEach((p, i) => { p.x = X0 + 30 + (i % 11) * 12; p.y = Y0 + 10 + (p.s ? FH - 20 : 0); p.vx = p.vy = 0; p.cool = 0; p.tg = null; });
  const a = S.P.find(p => p.s === 0 && p.k === 5), b = S.P.find(p => p.s === 1 && p.k === 5);
  B.own = null; B.recv = null; B.free = true; B.vx = B.vy = 0; B.x = cx; B.y = cy;
  const [cerca, lejos] = cercano === 0 ? [a, b] : [b, a];
  cerca.x = cx - 6; cerca.y = cy; lejos.x = cx + 16; lejos.y = cy;
  S.step();
  return B.own ? B.own.s : null;
}
ok(dividida(0) === 0, 'pelota dividida: la gana el del lado 0 cuando está más cerca');
ok(dividida(1) === 1, 'pelota dividida: la gana el del lado 1 cuando está más cerca (antes ganaba siempre el lado 0)');

// 2) 2D alojado en el motor: el lado 0 saca el 1.er tiempo y el lado 1 el 2.º
const saques = [];
const k0 = Sim.prototype.kickoff;
Sim.prototype.kickoff = function (side) { if (this.hosted === undefined || !this._ko) { this._ko = 1; if (this.noRp) saques.push(side); } return k0.apply(this, arguments); };
const { correr } = require('./tools/banco-partidos');
correr({ modelo: 'B', n: 2, semilla: 3 });
Sim.prototype.kickoff = k0;
const n0 = saques.filter(x => x === 0).length, n1 = saques.filter(x => x === 1).length;
// dos partidos por fecha: se crean intercalados (1.er tiempo de los dos, después el 2.º): 0 0 1 1 por fecha
ok(saques.length >= 4 && n0 === n1 && saques.every((x, i) => x === (Math.floor(i / 2) % 2)), 'el 2D alojado saca con el lado 0 en el 1.er tiempo y con el lado 1 en el 2.º (' + saques.join(' ') + '; antes: todos 0)');

console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
