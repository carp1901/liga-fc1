// Fase 0 del motor 2D: el banco de partidos (tools/banco-partidos.js) corre en los modelos A, B y rápido y da cifras con
// sentido. No compara contra la línea de base (eso lo hace una persona al revisar cada fase): solo rangos amplios. node test-banco-partidos.js
'use strict';
const { correr } = require('./tools/banco-partidos');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
for (const modelo of ['A', 'B', 'rapido']) {
  const r = correr({ modelo, n: 6, semilla: 7 }), s = r.resumen;
  ok(r.n === 6 && r.partidos.every(p => Number.isFinite(p.ga) && Number.isFinite(p.gb)), `${modelo}: terminan los 6 partidos (${r.segundos} s)`);
  ok(s.goles >= 0.3 && s.goles <= 6.5, `${modelo}: goles por partido en rango (${s.goles})`);
  ok(s.remates >= 4 && s.remates <= 45, `${modelo}: remates por partido en rango (${s.remates})`);
  ok(s.posesionLocalPct >= 25 && s.posesionLocalPct <= 75, `${modelo}: posesión del local en rango (${s.posesionLocalPct}%)`);
  if (modelo !== 'rapido') ok(s.pelotasParadasSinResolver === 0, `${modelo}: no quedan pelotas paradas sin resolver`);
  if (modelo === 'B') {
    ok(s.d2 && s.d2.partidosAlojados === 6, 'B: los 6 partidos los jugó el 2D alojado en el motor');
    ok(s.d2.nan === 0, 'B: sin NaN en jugadores ni pelota');
    ok(s.d2.pases > 20 && s.d2.pasosPorPartido > 6000, `B: el 2D juega (${s.d2.pases} pases, ${s.d2.pasosPorPartido} pasos por partido)`);
  }
}
const a1 = correr({ modelo: 'A', n: 6, semilla: 11 }).resumen, a2 = correr({ modelo: 'A', n: 6, semilla: 11 }).resumen;
ok(JSON.stringify(a1) === JSON.stringify(a2), 'A: la misma semilla da el mismo resultado');
const b1 = correr({ modelo: 'B', n: 2, semilla: 11 }).partidos.map(p => [p.ga, p.gb, p.st]), b2 = correr({ modelo: 'B', n: 2, semilla: 11 }).partidos.map(p => [p.ga, p.gb, p.st]);
ok(JSON.stringify(b1) === JSON.stringify(b2), 'B: la misma semilla da el mismo resultado');
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
