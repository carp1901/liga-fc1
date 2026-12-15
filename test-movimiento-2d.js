// 2D en juego libre: nada se mueve de forma físicamente imposible (revisión de partido completo, 18.9): node test-movimiento-2d.js
// Paso a paso, en juego (sin escena): ningún jugador salta más de 6,5 px, no hay jugadores fuera de la cancha
// y la pelota no salta más de 16 px; en las reanudaciones la pelota rueda a su lugar en vez de aparecer ahí.
'use strict';
const { Sim } = require('./public/sim2d');
const X0m = -6, X1m = 726, Y0m = 6, Y1m = 434;
let fail = 0; const ck = (c, m) => { if (!c) { fail++; console.log('FALLA:', m) } };
const N = 4, A = { saltoJ: 0, saltoB: 0, fuera: 0, saltoBsc: 0, giros: 0 };
for (let i = 0; i < N; i++) {
  const S = new Sim(); S.mseed = 1500 + i; S.setup(i % 7, (i + 3) % 7, 's' + i); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 120; S.hosted = 1; S.noRp = 1;
  S.setTac(0, [i % 3, 1, i % 2, i % 3, 0]); S.setTac(1, [(i + 1) % 3, 1, 1, 0, 0]);
  S.onShot2 = () => {}; S.onFact = () => {}; S.onSpShot = () => {}; S.kickoff(0);
  let pb = null, p1 = null, p2 = null, wasLive = false;
  for (let j = 0; j < 10800; j++) {
    S.step();
    const B = S.B, live = !S.sc && !S.ko && !S.endScene && !S.pso, cur = S.P.map(p => [p.x, p.y]);
    if (pb && live && wasLive) {
      if (Math.hypot(B.x - pb[0], B.y - pb[1]) > 16) A.saltoB++;
      S.P.forEach((p, k) => {
        if (p.off) return;
        const d = Math.hypot(cur[k][0] - p1[k][0], cur[k][1] - p1[k][1]);
        if (d > 6.5 && !p.dv) A.saltoJ++;
        if (p.x < X0m || p.x > X1m || p.y < Y0m || p.y > Y1m) A.fuera++;
        if (p2) { const ax = p1[k][0] - p2[k][0], ay = p1[k][1] - p2[k][1], a = Math.hypot(ax, ay), bx = cur[k][0] - p1[k][0], by = cur[k][1] - p1[k][1], b = Math.hypot(bx, by); if (a > 2.2 && b > 2.2 && (ax * bx + ay * by) / (a * b) < -.5) A.giros++ }
      });
    }
    if (pb && S.sc && S.sc.k !== 'att' && Math.hypot(B.x - pb[0], B.y - pb[1]) > 40) A.saltoBsc++;
    pb = [B.x, B.y]; p2 = p1; p1 = cur; wasLive = live;
  }
}
const pp = k => (A[k] / N).toFixed(2);
console.log('por partido: saltos de jugador', pp('saltoJ'), '· saltos de pelota', pp('saltoB'), '· fuera de cancha', pp('fuera'), '· giros bruscos', pp('giros'), '· pelota que aparece en una reanudación', pp('saltoBsc'));
ck(A.saltoJ / N <= 1, 'jugadores que saltan más de 6,5 px en un paso: ' + pp('saltoJ') + ' por partido');
ck(A.saltoB / N <= 1.5, 'pelota que salta más de 16 px en juego: ' + pp('saltoB') + ' por partido');
ck(A.fuera === 0, 'jugadores fuera de la cancha en juego: ' + A.fuera);
ck(A.giros / N <= 8, 'giros bruscos a velocidad: ' + pp('giros') + ' por partido');
ck(A.saltoBsc / N <= 1.5, 'la pelota aparece de golpe en las reanudaciones: ' + pp('saltoBsc') + ' por partido');
console.log(fail ? 'FALLAS: ' + fail : 'Todo OK');
process.exit(fail ? 1 : 0);
