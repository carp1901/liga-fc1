// Balance de las filosofías en el 2D (22/12/2026). El equilibrio en puntos se mide con el 2D alojado (tools/AUDITORIA_MOTOR_2D.md, 18.27);
// acá quedan fijas las reglas que lo sostienen: el remate raso de lejos lo puede atajar el arquero, la lírica pierde menos la
// pelota y hace menos faltas, y sus factores no tocan a las demás. node test-filosofias-2d.js
'use strict';
const { Sim, X0, FW, H } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
function cancha(seed, ph) {
  const S = new Sim(); S.mseed = seed; S.setup(0, 1, 'fl' + seed); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 80; S.hosted = 1; S.noRp = 1; S.setPh(0, ph); S.setPh(1, 'equilibrada');
  S.kickoff(0); for (let i = 0; i < 5; i++) S.step(); S.q = []; S.sc = null; S.pre = null; return S;
}
// Remate raso desde unos 32 m, sin nadie en el medio
const N = 120, r = { rasos: 0, aire: 0, g: 0, s: 0 };
for (let i = 0; i < N * 2 && r.rasos < N; i++) {
  const S = cancha(300 + i, i % 2 ? 'ofensiva' : 'equilibrada'); let res = null; S.onShot2 = d => { if (!res) res = d.x; }; S.onFact = () => {};
  const gx = X0 + FW, gk = S.P.find(p => p.s == 1 && p.k == 0), o = S.P.find(p => p.s == 0 && p.k == 9), B = S.B;
  for (const p of S.P) if (p !== gk && p !== o) { p.x = X0 + 60 + (p.s ? 40 : 0); p.vx = p.vy = 0; p.tg = null; }
  gk.x = gx - 14; gk.y = H / 2; gk.vx = gk.vy = 0; o.x = gx - 32 * 6.5; o.y = H / 2; B.x = o.x + 14; B.y = o.y; B.own = o; S.shoot(o, { v: .03, dm: 32, bl: 0, pr: false });
  if (!S.sh2 || S.sh2.hi) continue; r.rasos++; let a = 0;
  for (let k = 0; k < 200 && !res; k++) { if (S.sh2 && S.air() > 0) a = 1; S.step(); }
  r.aire += a; if (res == 'g') r.g++; if (res == 's') r.s++;
}
ok(r.rasos >= 60 && r.aire == 0, 'remate raso desde 32 m: la pelota va por el piso y el arquero la puede tocar (' + r.rasos + ' remates, ' + r.aire + ' por el aire)');
ok(r.s > r.g && r.g < r.rasos * .25, 'de lejos y con el arquero parado, ataja más de lo que recibe (' + r.s + ' atajadas, ' + r.g + ' goles)');
// Lírica: mismas dos fichas en el mismo lugar, solo cambia la filosofía
const foul = ph => { const S = cancha(7, ph), dd = S.P.find(p => p.s == 0 && p.k == 6), o = S.P.find(p => p.s == 1 && p.k == 9); dd.x = o.x = 360; dd.y = o.y = H / 2; return S.foulProb(dd, o); };
const fl = foul('lirica'), fe = foul('equilibrada'), fr = foul('rustica');
ok(Math.abs(fl / fe - .8) < 1e-9 && fr === fe, 'la lírica hace 20% menos de faltas en el duelo y las demás quedan igual (' + (fl / fe).toFixed(2) + ')');
const quites = ph => { let q = 0; for (let i = 0; i < 240; i++) { const S = cancha(900 + i, ph); S.shootNow = () => false; S.foulBase = 1e-9;
  const o = S.P.find(p => p.s == 0 && p.k == 8), d = S.P.find(p => p.s == 1 && p.k == 6), B = S.B;
  for (let k = 0; k < 300; k++) { if (B.own !== o) { B.own = o; B.recv = null; B.free = false; } o.x = 360; o.y = H / 2; d.x = 360 + 24; d.y = H / 2; o.hold = 3; o.drb = null; d.cool = o.cool = 0; for (const p of S.P) if (p !== o && p !== d) { p.x = X0 + 60 + (p.s ? 40 : 0); p.y = 60; } S.sc = null; S.q = []; const t = S.tackles || 0; S.step(); q += (S.tackles || 0) - t; } } return q; };
const ql = quites('lirica'), qe = quites('equilibrada');
ok(qe > 100 && ql < qe * .95, 'apretada igual, a la lírica le quitan menos la pelota (' + ql + ' quites contra ' + qe + ')');
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else console.log('Todo OK');
