// Saque del medio y tiros libres que terminan en gol (pruebas del dueño). node test-saque-medio-2d.js
// 1) Bug de un amigo (Tigre-Boca): del 60' al 90' un jugador llevó la pelota muy despacio hacia adelante, sin que nadie se la quitara y sin
//    ninguna jugada más. Causa: el «toque largo» (B.tq) del que tenía la pelota antes del gol quedaba colgado; si ese mismo jugador sacaba del
//    medio, la rama del toque largo nunca lo dejaba pasarla y el saque mantenía a los rivales lejos.
// 2) El centro de tiro libre que el motor decide gol tiene que verse: la falta pegada a la línea arma igual el centro y el centro que es gol no se va afuera.
// 3) El tiro libre directo sale por arriba de la barrera.
'use strict';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
let seed = 21; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const { Sim } = require('./public/sim2d');
const nuevo = (g, f0, f1) => { const S = new Sim(); S.mseed = g + 1; S.setup(f0, f1, 'sm' + g); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 120;
  ['onShot2', 'onFact', 'onSpShot', 'onGoal', 'onAttack', 'onShot', 'onSpGoal'].forEach(k => { S[k] = () => {}; }); return S; };

// 1) saque del medio con el toque largo colgado del mismo jugador
let trabados = 0, peor = 0;
for (let g = 0; g < 24; g++) {
  const S = nuevo(g, g % 14, (g * 5 + 3) % 14); S.kickoff(0); for (let i = 0; i < 300; i++) S.step();
  const side = g % 2, o = S.P.find(p => p.s == side && p.k == 10 && !p.off);
  S.B.tq = { o, vx: 1, vy: 0, n: 0 }; S.sc = null; S.q = []; S.kickoff(side);
  let n = 0; while (S.koP && n < 1500) { S.step(); n++; }
  peor = Math.max(peor, n); if (n >= 600) trabados++;
}
ok(trabados === 0, 'saque del medio con toque largo colgado: ninguno trabado (el más lento tardó ' + peor + ' pasos)');
{ const S = nuevo(99, 3, 5); S.kickoff(0); const o = S.koP; S.B.tq = { o, vx: 1, vy: 0, n: 0 }; let n = 0; while (S.koP && n < 1500) { S.step(); n++; }
  ok(n < 600, 'el que saca con el toque largo puesto igual la pasa (' + n + ' pasos)'); }

// 2) centro de tiro libre decidido gol: falta pegada a la línea y gol visto en el 2D
let armados = 0, goles = 0, n2 = 0;
for (let g = 0; g < 20; g++) {
  const S = nuevo(200 + g, g % 4, (g + 1) % 4); let gol = 0; S.onSpGoal = (id, k) => { if (k) gol = 1; };
  S.kickoff(0); for (let i = 0; i < 30; i++) S.step();
  const as = g % 2, { gx, dir } = S.geo(as), Y0 = 20, FH = 400;
  S.B.x = gx - dir * (150 + (g % 4) * 20); S.B.y = g % 3 == 0 ? Y0 + 12 : g % 3 == 1 ? Y0 + FH - 12 : 220; S.B.own = null; n2++;
  if (!S.deepFk({ k: 'fk', ft: 'l', x: 'g', id: 900 + g, ak: 800 + g, t: as, n: 'J' }, as)) continue; armados++;
  for (let i = 0; i < 1400 && S.sc && !gol; i++) S.step();
  if (gol) goles++;
}
ok(armados === n2, 'falta para el centro pegada a la línea: se arma el centro (' + armados + '/' + n2 + ')');
ok(goles >= armados * .9, 'el centro de tiro libre que es gol se ve entrar (' + goles + '/' + armados + ')');

// 3) tiro libre directo por arriba de la barrera
let aire = 0, n3 = 0;
for (let g = 0; g < 12; g++) {
  const S = nuevo(400 + g, g % 4, (g + 2) % 4); S.kickoff(0); for (let i = 0; i < 30; i++) S.step();
  const as = g % 2, { gx, dir } = S.geo(as);
  S.event({ id: 'fx' + g, k: 'fk', m: 10, t: as, spot: { x: gx - dir * 150, y: 160 + (g % 3) * 50 }, dm: 23, x: g % 2 ? 'g' : 's', sd: 'L', dd: 'R', n: 'J', si: 9 }, as);
  let vi = false, maxA = 0;
  for (let i = 0; i < 1400; i++) { S.step(); const sc = S.sc; if (sc && sc.k == 'fk' && (sc.ph == 'g' || sc.ph == 's')) { vi = true; maxA = Math.max(maxA, S.air()); } if (vi && sc && sc.ph != 'g' && sc.ph != 's') break; }
  if (vi) { n3++; if (maxA >= 5) aire++; }
}
ok(n3 >= 10 && aire === n3, 'el directo va por el aire sobre la barrera (' + aire + '/' + n3 + ')');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
