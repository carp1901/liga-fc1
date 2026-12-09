// Tiros libres en campo rival (pruebas del dueño): barrera armada, sin superposiciones y nadie se mueve antes del saque. node test-tiro-libre-2d.js
'use strict';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
let seed = 13; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };   // antes de cargar el 2D: deepFk se llama acá directo y usa el azar global del módulo, que se toma al cargarlo
const { Sim } = require('./public/sim2d');
let n = 0, conBarrera = 0, pegados = 0, quietos = 0, medidos = 0;
for (let g = 0; g < 16; g++) {
  const S = new Sim(); S.mseed = g + 1; S.setup(g % 4, (g + 1) % 4, 'tl' + g); S.frozen = false; S.kickoff(0); for (let i = 0; i < 30; i++) S.step();
  const as = g % 2, { gx, dir } = S.geo(as);
  S.B.x = gx - dir * (150 + (g % 4) * 18); S.B.y = 220 + ((g % 3) - 1) * 70; S.B.own = null;
  if (!S.deepFk({ k: 'fk', ft: 'l', x: 'c', id: 900 + g, t: as }, as)) continue;
  for (let i = 0; i < 160 && S.sc && S.sc.ph === 'set'; i++) S.step();   // se mide cuando todos llegaron (espera la señal)
  if (!S.sc) continue; n++;
  if (S.sc.wall && S.sc.wall.length >= 2) conBarrera++;
  const F = S.P.filter(p => !p.off && p.k > 0);
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if (Math.hypot(F[i].x - F[j].x, F[i].y - F[j].y) < 16 && !(S.sc.wall && S.sc.wall.includes(F[i]) && S.sc.wall.includes(F[j]))) pegados++;
  const lleg = F.filter(p => p.tg && Math.hypot(p.x - p.tg.x, p.y - p.tg.y) < 3 && p !== S.sc.taker), pos = lleg.map(p => [p.x, p.y]);
  const ph0 = S.sc.ph; for (let i = 0; i < 20 && S.sc && S.sc.ph === ph0; i++) S.step();
  if (S.sc && S.sc.ph === ph0) lleg.forEach((p, k) => { medidos++; if (Math.hypot(p.x - pos[k][0], p.y - pos[k][1]) < 1.5) quietos++; });
}
ok(n >= 10, 'tiros libres armados: ' + n);
ok(conBarrera >= n * .7, 'se arma la barrera (' + conBarrera + '/' + n + ')');
ok(pegados / n < 1, 'jugadores superpuestos por tiro libre: ' + (pegados / n).toFixed(2));
ok(!medidos || quietos / medidos > .75, 'los que llegaron a su lugar se quedan quietos hasta el saque (' + quietos + '/' + medidos + ')');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
