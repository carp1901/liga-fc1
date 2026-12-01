// Offside en jugadas armadas (pruebas del dueño): en el momento de cada pase, el receptor está habilitado. node test-offside-2d.js
'use strict';
const { Sim } = require('./public/sim2d');
let seed = 4; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const W = 720; let pases = 0, adel = 0;
for (let g = 0; g < 20; g++) {
  const S = new Sim(); S.mseed = g + 1; S.setup(g % 4, (g + 1) % 4, 'o' + g); S.frozen = false; S.kickoff(0); for (let i = 0; i < 40; i++) S.step();
  const k0 = S.kick; S.kick = function (tx, ty, sp, recv) {
    const own = S.B.own, sc = S.sc, r = k0.apply(this, arguments);   // se mide después del pase real (si se postergó, no cuenta todavía)
    if (S.B.recv === recv && sc && sc.k == 'att' && sc.x != 'f' && recv && own && recv.s === own.s && recv !== own) {
      const as = recv.s, opp = S.P.filter(p => p.s !== as && !p.off).map(p => as ? W - p.x : p.x).sort((a, b) => b - a), l = Math.max(opp[1] || 0, as ? W - S.B.x : S.B.x, W / 2), u = as ? W - recv.x : recv.x;
      pases++; if (u > l + 4) adel++;
    }
    return r;
  };
  for (let k = 0; k < 6; k++) { S.event({ k: 'att', x: 'g', id: g * 10 + k + 1, t: k % 2, n: 'T', ch: [6, 8, 9] }, k % 2); let w = 0; while ((S.sc || S.q.length) && w < 4000) { S.step(); w++; } }
}
console.log('pases de jugada armada', pases, '| receptor adelantado', adel);
const ok = pases > 100 && adel === 0; console.log(ok ? 'Todo OK' : 'FALLA: hubo receptores adelantados'); process.exit(ok ? 0 : 1);
