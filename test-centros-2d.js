// §18.30: el centro de pelota parada llega por arriba hasta el área y se define en la cancha; los que suben son los cabeceadores;
// el arquero juega adelantado con la pelota lejos; la pelota no salta en juego libre.
const { Sim, X0, FW, H } = require('./public/sim2d');
let malo = 0; const ok = (c, t) => { console.log((c ? 'OK  ' : 'FALLA ') + t); if (!c) malo++; };
const at = (k, x) => ({ ref: 75, sal: 78, pas: 68, reg: 66, ctl: 68, rem: 66, pot: 68, mar: 68, ant: 68, des: 66, cab: 66, fue: 68, cen: 68, agr: 60, vel: 74, ace: 74, res: 76, ...x });
const nuevo = (sem, tac) => { const S = new Sim(); S.setup(0, 0, 'cen' + sem); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 1e9; S.isOver = () => false; S.onFact = () => {}; S.onShot2 = () => {};
  if (tac) S.setTac && S.T.forEach((t, i) => Object.assign(t, tac)); [0, 1].forEach(s => S.setSk(s, Array.from({ length: 11 }, (_, k) => at(k, k === 2 ? { cab: 88, fue: 86 } : k === 9 ? { cab: 84 } : {})))); S.kickoff(0); return S; };

// 1) centros
let n = 0, enArea = 0, corte = 0, remate = 0, despeje = 0, gol = 0, central = 0, atras = 0, encima = 0;
for (let i = 0; i < 60; i++) for (const fk of [0, 1]) {
  const S = nuevo(i + (fk ? 'f' : 'c')), as = i % 2; for (let j = 0; j < 300 + i * 7; j++) S.step();
  S.sc = null; S.pre = null; S.q = []; S.clr(); const g = S.geo(as);
  if (fk) { S.B.own = null; S.B.vx = S.B.vy = 0; S.B.x = g.gx - g.dir * (210 + i % 5 * 18); S.B.y = H / 2 + (i % 2 ? 1 : -1) * (90 + i % 4 * 20); const f = S.P.find(p => p.s !== as && p.k === 6); f.x = S.B.x + 14; f.y = S.B.y + 10; /* el que hizo la falta quedó al lado */ if (!S.deepFk({ id: 'f' + i, k: 'fk', ft: 'l', x: 'c', cc: 'C', dc: 'Z', t: as }, as)) continue; }
  else { S.B.own = null; S.corSc({ id: 'c' + i, k: 'cor', x: 'c', cc: i % 2 ? '1' : '2', dc: '1', t: as }, as); }
  if (!S.sc || S.sc.k !== 'cor' || S.sc.build) continue;
  const el = S.sc.box; if (el.some(p => p.k === 2)) central++; if (S.P.filter(p => p.s === as && p.k > 0 && !el.includes(p) && p !== S.sc.taker).length >= 3) atras++;
  let t = 0, c0 = 0, L = null; const h0 = S.spN || 0, cl0 = S.clmN || 0;
  let ru = 0; while (t++ < 1500) { S.step(); if (S.sc && S.sc.ph === 'ru' && !ru) { ru = 1; if (S.P.some(p => p.s !== as && !p.off && Math.hypot(p.x - S.B.x, p.y - S.B.y) < 45)) encima++; } if (S.sc && S.sc.ph === 'cx' && !c0) c0 = S.n; if ((S.spN || 0) > h0 || (S.clmN || 0) > cl0) { L = { x: S.B.x, el: S.n - c0 }; break; } if (c0 && !S.sc) break; }
  if (!c0) continue; n++; if (!L) continue; const d = Math.abs(g.gx - L.x); if (d < 118) enArea++; else corte++;
  if (S.sh2) remate++; else despeje++;
  for (let j = 0; j < 160; j++) { S.step(); if (S.sc && S.sc.k === 'att' && S.sc.ph === 'g') { gol++; break; } }
}
ok(n >= 90, 'centros ejecutados: ' + n);
ok(enArea >= n * .75 && corte <= n * .05, 'el centro se define dentro del área y nadie lo corta en pleno vuelo (' + enArea + ' en el área, ' + corte + ' afuera)');
ok(encima <= n * .04, 'ningún rival queda encima de la pelota al patear (' + encima + ')');
ok(remate >= n * .25 && despeje >= n * .15, 'hay cabezazos al arco y también despejes (' + remate + ' / ' + despeje + ')');
ok(gol >= 2 && gol <= n * .3, 'algunos terminan en gol, sin regalar (' + gol + ')');
ok(central >= n * .85, 'el mejor cabeceador (un central) sube al área (' + central + '/' + n + ')');
ok(atras >= n, 'quedan por lo menos tres cuidando la contra (' + atras + '/' + n + ')');

// 2) juego libre: pelota sin saltos y arquero acompañando
let salto = 0, pasos = 0, lejos = [0, 0], cerca = [0, 0];
for (let i = 0; i < 6; i++) { const S = nuevo('j' + i); for (let j = 0; j < 6000; j++) { const B = S.B, x = B.x, y = B.y, v = Math.hypot(B.vx, B.vy), lib = !S.sc && !S.ko && !S.koP && !S.rp; S.step();
  if (lib && !S.sc && !S.ko && !S.koP && !S.rp) { pasos++; if (Math.hypot(B.x - x, B.y - y) > Math.max(6.2, Math.max(v, Math.hypot(B.vx, B.vy)) + 2.4) + .01) salto++;
    S.P.forEach(p => { if (p.k !== 0 || p.off) return; const gx = p.s ? X0 + FW : X0, d = Math.abs(p.x - gx), b = Math.abs(B.x - gx); if (b > FW * .7) { lejos[0] += d; lejos[1]++; } else if (b < FW * .2 && B.own && B.own.s !== p.s) { cerca[0] += d; cerca[1]++; } }); } } }
ok(pasos > 5000 && salto === 0, 'la pelota no salta en juego libre (' + salto + ' en ' + pasos + ' pasos)');
ok(lejos[0] / lejos[1] > 40, 'con la pelota lejos el arquero juega adelantado (' + (lejos[0] / lejos[1]).toFixed(0) + ' px de la línea)');
ok(!cerca[1] || cerca[0] / cerca[1] < lejos[0] / lejos[1] + 5, 'y cuando atacan vuelve al arco (' + (cerca[0] / (cerca[1] || 1)).toFixed(0) + ' px)');
console.log(malo ? 'FALLAS: ' + malo : 'Todo OK'); process.exit(malo ? 1 : 0);
