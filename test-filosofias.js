// Filosofías de juego online: cada una con 4 ventajas y 4 desventajas en la pantalla Online, y parejas en el motor
// (ninguna saca una ventaja grosera en puntos por partido). La calibración fina se hizo con 3×40.000 partidos por cruce;
// acá va una muestra chica con tolerancia amplia para detectar un desequilibrio grande. node test-filosofias.js
'use strict';
const fs = require('fs'), path = require('path'), E = require('./public/engine.js'), D = require('./public/data.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const html = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8');
for (const k of D.PHIL_OPTS) {
  const m = html.match(new RegExp('\\b' + k + ":\\['#[0-9a-f]+','#[0-9a-f]+','[^']+',\\[([^\\]]*)\\],\\[([^\\]]*)\\]"));
  const n = s => (s.match(/'[^']+'/g) || []).length;
  ok(!!m && n(m[1]) == 4 && n(m[2]) == 4, D.PHIL[k].nombre + ': 4 ventajas y 4 desventajas en la pantalla Online');
  ok(D.PHIL[k].off && D.PHIL[k].ev && /a cambio/.test(D.PHIL[k].desc), D.PHIL[k].nombre + ': tiene ajustes en el motor y descripción con ventajas y costos');
}
const N = +process.argv[2] || 1200, teams = ['boca', 'river', 'racing', 'independiente', 'sanlorenzo', 'huracan', 'velez', 'estudiantes'], tot = { rustica: 0, lirica: 0, ofensiva: 0 };
for (const [a, b] of [['rustica', 'lirica'], ['rustica', 'ofensiva'], ['lirica', 'ofensiva']]) {
  let pa = 0, pb = 0;
  for (let i = 0; i < N; i++) { const t = teams[i % teams.length], h = i % 2 == 0, m = E.simGame(t, t, h ? { philA: a, philB: b } : { philA: b, philB: a }); const x = h ? m.ga : m.gb, y = h ? m.gb : m.ga; pa += x > y ? 3 : x == y ? 1 : 0; pb += y > x ? 3 : x == y ? 1 : 0; }
  tot[a] += pa / N / 2; tot[b] += pb / N / 2;
}
const v = Object.values(tot), dif = Math.max(...v) - Math.min(...v);
console.log('puntos por partido', JSON.stringify(Object.fromEntries(Object.entries(tot).map(([k, x]) => [k, +x.toFixed(3)]))));
ok(dif <= 0.12, 'ninguna filosofía saca una diferencia grande de puntos por partido (dif ' + dif.toFixed(3) + ', tolerancia 0,12 con ' + N + ' partidos por cruce)');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
