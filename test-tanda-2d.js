// Tanda de penales en el 2D: node test-tanda-2d.js
// La fila de los que esperan es una sola columna sobre la mitad (un equipo arriba y el otro abajo, pegados),
// nadie la desarma entre penales, el festejo del penal que define reúne a los compañeros y termina,
// y los goles del 2D coinciden con los de la tanda del motor.
'use strict';
const { Sim } = require('./public/sim2d');
const W = 720, H = 440;
let fail = 0; const ck = (c, m) => { if (!c) { fail++; console.log('FALLA:', m) } };
const R = { fila: 0, filaMala: 0, sep: 0, maxGap: 0, fc: 0, fcCerca: 0, fcTot: 0, goles: 0, golesMot: 0, sinJugar: 0, celV: 0, celN: 0, perd: 0, perdFuera: 0, fcM: 0, fcP: 0, fcFondo: 0, ancho: [], alto: [] };
for (let i = 0; i < 6; i++) {
  const S = new Sim(), ultAtaja = i % 2; S.mseed = 300 + i; S.setup(i % 7, (i + 2) % 7, 't' + i); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 120; S.hosted = 1; S.noRp = 1;
  S.onShot2 = () => {}; S.onFact = () => {}; S.onSpShot = () => {};
  let gl = 0; S.onGoal = (side, name, e) => { if (e && e.k == 'pso') gl++ };
  S.kickoff(0); for (let j = 0; j < 200; j++) S.step();
  S.hardRest(); S.pso = true;
  const ks = []; for (let n = 0; n < 10 + (i % 3) * 2; n++) ks.push({ s: n % 2, x: (n * 7 + i) % 4 == 0 ? (n % 3 ? 'a' : 'o') : 'g' });
  ks[ks.length - 1].x = ultAtaja ? 'a' : 'g';   // la mitad se define con un gol y la mitad con una atajada
  ks.forEach((k, n) => { if (k.x == 'g') R.golesMot++; S.event({ id: 'ps' + n, k: 'pso', m: 120, t: k.s, x: k.x, n: 'J' + n, si: 1 + n % 10, ti: 1 + n % 10, ai: -1, fin: n == ks.length - 1 ? 1 : 0 }, k.s) });
  const evs = S.q.map(it => it.e);
  let fcIn = 0, lastFc = null, finFc = null;
  for (let j = 0; j < 30000 && (S.sc || S.q.length); j++) {
    S.step();
    const c = S.sc || (finFc && !finFc.chk ? finFc : null);   // el penal atajado que define termina y se borra en el mismo paso
    if (c && c.k == 'pen' && c.ph == 'set' && c.t > 60 && !c.in) {   // entre penales, con la fila ya armada
      const L = S.P.filter(p => !p.off && p.k != 0 && p !== c.taker);
      if (L.some(p => Math.hypot(p.vx, p.vy) > .3 || (p.tg && Math.hypot(p.tg.x - p.x, p.tg.y - p.y) > 3))) continue;
      R.fila++;
      if (L.some(p => Math.abs(p.x - W / 2) > 4)) R.filaMala++;
      const top = L.filter(p => p.s == 0), bot = L.filter(p => p.s == 1);
      if (top.some(p => p.y > H / 2) || bot.some(p => p.y < H / 2)) R.sep++;
      [top, bot].forEach(T => { const ys = T.map(p => p.y).sort((a, b) => a - b); for (let k = 1; k < ys.length; k++) R.maxGap = Math.max(R.maxGap, ys[k] - ys[k - 1]) });
    }
    if (c && c.in && c.k == 'pen' && !(c.e && c.e.fin)) { R.celN++; if (c.taker) R.celV = Math.max(R.celV, Math.hypot(c.taker.vx, c.taker.vy)) }
    if (c && c.fc) fcIn = 1;
    if (c && c.fc) { lastFc = finFc = c; const T = [c.fc.sp, ...c.fc.m], n = S.n - c.t2, gx = S.geo(c.side).gx;
      if (n >= 60 && n < 345) { R.fcM++; T.forEach(p => { R.fcP++; if (Math.abs(p.x - gx) < 45) R.fcFondo++; }); }
      if (n === 340) { const xs = T.map(p => p.x), ys = T.map(p => p.y); R.ancho.push(Math.max(...xs) - Math.min(...xs)); R.alto.push(Math.max(...ys) - Math.min(...ys)); }
      if (S.n - c.t2 >= 200 && !c.done1) { c.done1 = 1; const sp = c.fc.sp; c.fc.m.forEach(p => { R.fcTot++; if (Math.hypot(p.x - sp.x, p.y - sp.y) < 60) R.fcCerca++ }); } if (c.cdone && !c.chk) { c.chk = 1; (c.fc.L || []).forEach(p => { R.perd++; if (p.vg && p.y > 420) R.perdFuera++ }) } }
  }
  if (lastFc && lastFc.cdone) R.fc++;
  R.goles += gl;
  R.sinJugar += evs.filter(e => !e.played).length;
  ck(!S.sc && !S.q.length, 'partido ' + i + ': la tanda no terminó');
  ck(fcIn, 'partido ' + i + ': no hubo festejo final');
}
console.log('muestras de fila', R.fila, '· fuera de la columna', R.filaMala, '· equipos mezclados', R.sep, '· hueco máx. entre vecinos', R.maxGap.toFixed(1), '· festejos finales', R.fc, '· cerca del festejado', R.fcCerca + '/' + R.fcTot, '· al vestuario', R.perdFuera + '/' + R.perd, '· goles 2D/motor', R.goles + '/' + R.golesMot, '· vel. máx. festejo', R.celV.toFixed(2));
ck(R.fila > 100, 'pocas muestras de la fila: ' + R.fila);
ck(R.filaMala / R.fila < .03, 'la fila no está en una sola columna: ' + R.filaMala + '/' + R.fila);
ck(R.sep === 0, 'un equipo se mezcla con el otro en la fila: ' + R.sep);
ck(R.maxGap <= 42, 'la fila tiene huecos (más de 42 px: solo puede faltar el que patea entre vecinos): ' + R.maxGap.toFixed(1));
ck(R.fc === 6, 'el festejo final no terminó en todas las tandas: ' + R.fc);
ck(R.fcCerca / R.fcTot > .8, 'el festejo final no reúne a los compañeros: ' + R.fcCerca + '/' + R.fcTot);
ck(R.fcFondo / R.fcP < .02, 'el festejo se va a la línea de fondo: ' + R.fcFondo + '/' + R.fcP);
ck(R.ancho.length === 6 && Math.min(...R.ancho) > 110 && Math.min(...R.alto) > 200, 'el festejo no se abre por la cancha: ancho ' + R.ancho.map(Math.round) + ' alto ' + R.alto.map(Math.round));
ck(R.perd > 0 && R.perdFuera === R.perd, 'los que perdieron no llegan al vestuario: ' + R.perdFuera + '/' + R.perd);
ck(R.goles === R.golesMot, 'goles de la tanda 2D ' + R.goles + ' ≠ motor ' + R.golesMot);
ck(R.sinJugar === 0, 'penales sin jugar en el 2D: ' + R.sinJugar);
ck(R.celV <= 2, 'el festejo de un gol de la tanda va muy rápido: ' + R.celV.toFixed(2) + ' px por paso');
console.log(fail ? 'FALLAS: ' + fail : 'Todo OK');
process.exit(fail ? 1 : 0);
