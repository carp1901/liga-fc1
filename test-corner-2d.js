// Córners (pruebas del dueño): sin amontonamiento, delanteros del que defiende arriba para la contra y zona anunciada. node test-corner-2d.js
'use strict';
const { Sim } = require('./public/sim2d'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
let seed = 21; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
let n = 0, pegados = 0, enArea = 0, contra = 0, conZona = 0, id = 1;
for (let f = 0; f < D.FM.length; f += 2) for (const st of [0, 1, 2]) {
  const S = new Sim(); S.mseed = 3 + f; S.setup(f, (f + 1) % D.FM.length, 'co' + f + st); S.setTac(0, [st, 1, 1, 0, st % 2]); S.setTac(1, [st, 1, 1, 0, (st + 1) % 2]); S.frozen = false; S.kickoff(0);
  for (let i = 0; i < 40; i++) S.step();
  S.corSc({ k: 'cor', x: 'c', id: id++, t: 0, n: 'T', ch: [] }, 0);   // córner armado directamente
  for (let i = 0; i < 60; i++) { if (!S.sc || S.sc.k !== 'cor' || S.sc.ph !== 'set') break; S.step(); }   // los jugadores van a sus lugares
  if (!S.sc || S.sc.k !== 'cor') continue;
  n++; if (/PALO|PENAL|CORTO/.test(S.sc.label)) conZona++;
  const { gx, dir } = S.geo(0), area = S.P.filter(p => !p.off && p.k > 0 && Math.abs(p.x - gx) < 120 && Math.abs(p.y - 220) < 130);
  enArea += area.length;
  for (let i = 0; i < area.length; i++) for (let j = i + 1; j < area.length; j++) if (Math.hypot(area[i].x - area[j].x, area[i].y - area[j].y) < 16) pegados++;
  if (S.P.some(p => p.s === 1 && p.l === 3 && !p.off && Math.abs((p.tg ? p.tg.x : p.x) - 360) < 60)) contra++;   // su lugar asignado (con más inercia puede no haber llegado todavía)
}
ok(n >= 12, 'córners armados: ' + n);
ok(conZona === n, 'el cartel anuncia a dónde va el centro (primer palo, segundo palo, punto penal o corto)');
ok(enArea / n <= 15, 'jugadores de campo en el área, promedio ' + (enArea / n).toFixed(1) + ' (máximo 15)');
ok(pegados / n < 1.5, 'pares superpuestos (a menos de 16 px) por córner: ' + (pegados / n).toFixed(2));
ok(contra === n, 'el que defiende deja al menos un delantero en mitad de cancha para la contra (' + contra + '/' + n + ')');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
