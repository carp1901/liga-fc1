// Línea defensiva (tac.ld: 0 baja, 1 media, 2 alta): con la línea alta el rival cae más en offside; con la baja, menos.
// Sin ld (carreras guardadas de antes) juega como «media». node test-linea.js
'use strict';
const ENG = require('./public/engine.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const tac = ld => { const t = ENG.newTac('lanus'); if (ld != null) t.ld = ld; return t; };
const off = (ld, n) => { let o = 0, g = 0; for (let i = 0; i < n; i++) { const m = ENG.simGame('lanus', 'banfield', { tacA: tac(ld) }); o += m.of ? m.of[1] : 0; g += m.gb; } return { o: o / n, g: g / n }; };
const N = 300, b = off(0, N), mm = off(1, N), a = off(2, N), sin = off(null, N);
ok(a.o > mm.o && mm.o > b.o, 'offsides del rival por partido: línea baja ' + b.o.toFixed(2) + ', media ' + mm.o.toFixed(2) + ', alta ' + a.o.toFixed(2));
ok(Math.abs(sin.o - mm.o) < .6, 'sin línea guardada juega como media (' + sin.o.toFixed(2) + ' vs ' + mm.o.toFixed(2) + ')');
ok(a.g < 4 && b.g < 4, 'goles del rival razonables (baja ' + b.g.toFixed(2) + ', alta ' + a.g.toFixed(2) + ')');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
