// Estadios (césped): estrellas por categoría, diseño fijo y variedad dentro de cada categoría. node test-estadios.js
'use strict';
const D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const Q = { ar1: 5, ar2: 4, ar3: 3, ar5: 3, ar4: 2, ar6: 1 };
for (const [div, q] of Object.entries(Q)) {
  const dv = D.DIVS.find(d => d.id === div); if (!dv) { ok(false, 'falta la división ' + div); continue; }
  const S = dv.teams.map(t => D.stadiumOf(t.id)), pats = new Set(S.map(s => s.pat));
  ok(S.every(s => s.q === q), dv.name + ': todos los estadios con ' + q + '★');
  ok(pats.size >= 3, dv.name + ': diseños variados (' + [...pats].join(', ') + ')');
}
const a = D.stadiumOf('river'), b = D.stadiumOf('river');
ok(JSON.stringify(a) === JSON.stringify(b), 'el estadio de un club es siempre el mismo (determinista)');
ok(D.stadiumOf('river', 'ar6').q === 1 && D.stadiumOf('river', 'ar6').pat !== undefined, 'la calidad sigue a la división actual (si cambia de categoría)');
ok(D.stadiumOf('club_inexistente').q === 3, 'un club sin división conocida usa 3★');
const w5 = D.DIVS.find(d => d.id === 'ar1').teams.map(t => D.stadiumOf(t.id).wear), w1 = D.DIVS.find(d => d.id === 'ar6').teams.map(t => D.stadiumOf(t.id).wear);
ok(Math.max(...w5) < Math.min(...w1), 'el desgaste de Primera es menor que el del Promocional');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
