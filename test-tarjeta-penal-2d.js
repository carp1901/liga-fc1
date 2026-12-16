// 2D: penal con tarjeta cuyo resultado llega mientras el árbitro muestra la tarjeta: node test-tarjeta-penal-2d.js
// Verificación por velocidad: el resultado pisaba la duración de la tarjeta (sc.sd = lado del pateador), la tarjeta no terminaba,
// la escena vencía y el penal nunca se pateaba en pantalla (el gol se descartaba y el relato quedaba con minutos atrasados).
'use strict';
const { Sim } = require('./public/sim2d');
let fail = 0; const ck = (c, m) => { if (!c) { fail++; console.log('FALLA:', m) } else console.log('OK ', m) };
let ok = 0, n = 0;
for (let it = 0; it < 8; it++) {
  const S = new Sim(); S.mseed = 3 + it; S.setup(0, 1, 'k'); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 120; S.noRp = 1;
  S.onFact = () => {}; S.onShot2 = () => {}; S.onSpShot = () => {};
  S.kickoff(0); for (let i = 0; i < 200; i++) S.step();
  const as = it % 2, cp = S.P.find(p => p.s === 1 - as && p.k > 0 && !p.off); if (!cp || !S.refs || !S.refs[0]) continue; n++;
  const e = { k: 'pen', id: 10 + it, ask: 1, cd: it % 3 ? 'y' : 'r2', cs: cp.s, ck: cp.k, m: 10, t: as, ch: [] };
  S.sc = { k: 'card', e, side: as, t: 0, ph: 'call', cp }; S.q = [];
  let f = 0; while (S.sc && S.sc.k == 'card' && S.sc.ph != 'show' && f < 400) { S.step(); f++ }
  S.event({ ...e, id: 50 + it, ak: e.id, ask: 0, x: ['g', 's', 'o'][it % 3], sd: ['L', 'C', 'R'][it % 3], dd: 'R' }, as);
  let pen = false; f = 0; while (f < 700 && !pen) { S.step(); f++; if (S.sc && S.sc.k == 'pen') pen = true }
  if (pen) ok++;
}
ck(n >= 6, 'se armaron los casos (' + n + ')');
ck(ok === n, 'después de la tarjeta se patea el penal con su resultado (' + ok + '/' + n + ')');
console.log(fail ? 'Hay fallas' : 'Todo OK'); process.exit(fail ? 1 : 0);
