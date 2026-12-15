// Auditoría 10/12/2026 (fase C1): el arquero del 2D en modo libre es físico. Un remate al cuerpo se ataja;
// uno fuerte al ángulo lejano, con el arquero mal parado, termina en gol (la pelota cruza la línea en el 2D).
// node test-arquero-2d.js
'use strict';
const { Sim, X0, FW, H, GY0, GY1 } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
// Remate escenificado del lado 0 hacia el arco derecho: tiro desde (x, y) hacia (tx, ty) a velocidad v.
function remate(seed, y, ty, v, gkY) {
  const S = new Sim(); S.mseed = seed; S.setup(0, 1, 'ar' + seed); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 80; S.hosted = 1; S.noRp = 1;
  let res = null; S.onShot2 = d => { if (!res) res = d.x; }; S.onFact = () => {}; S.kickoff(0); for (let i = 0; i < 5; i++) S.step();
  S.q = []; S.sc = null; S.pre = null;
  const gk = S.P.find(p => p.s == 1 && p.k == 0), sh = S.P.find(p => p.s == 0 && p.k == 9), B = S.B, gx = X0 + FW;
  for (const p of S.P) if (p !== gk && p !== sh) { p.x = X0 + 60 + (p.s ? 40 : 0); p.vx = p.vy = 0; p.tg = null; }   // el resto lejos: sin bloqueos
  gk.x = gx - 14; gk.y = gkY; gk.vx = gk.vy = 0; sh.x = gx - 110; sh.y = y; B.own = null; B.recv = null; B.free = false; B.x = sh.x + 16; B.y = y;
  const d = Math.hypot(gx + 20 - B.x, ty - B.y); B.vx = (gx + 20 - B.x) / d * v; B.vy = (ty - B.y) / d * v; S.prev = sh;
  S.sh2 = { s: 0, p: sh, k: sh.k, t: S.n, x0: B.x, y0: B.y, xg: .2, dm: 15, as: null, hi: 0, gk, react: 8, dv: 0, res: null };
  for (let i = 0; i < 200 && !res; i++) S.step();
  return res;
}
let cuerpo = 0, angulo = 0; const N = 20;
for (let i = 0; i < N; i++) { if (remate(10 + i, H / 2, H / 2, 6.5, H / 2) == 's') cuerpo++; if (remate(50 + i, H / 2 - 30, GY1 - 4, 8.8, GY0 + 6) == 'g') angulo++; }
ok(cuerpo >= N * .9, 'remate al cuerpo del arquero: atajada (' + cuerpo + '/' + N + ')');
ok(angulo >= N * .6, 'remate fuerte al ángulo lejano con el arquero en el otro palo: gol (' + angulo + '/' + N + ')');
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else console.log('Todo OK');
