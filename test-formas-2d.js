// Fase 6 (rendimiento): jugadores y pelota del 2D mantienen la misma forma de objeto todo el partido. node test-formas-2d.js
// Todas sus propiedades se declaran al crearlos (en U = undefined). Si se agregan durante el partido, V8 ve decenas de formas
// distintas (antes eran 130 por jugador) y cada acceso se vuelve lento: el banco tardaba 2,7 veces más.
// Si este test falla, declarar la propiedad nueva en el literal de jugadores de setup (o en this.B del constructor).
'use strict';
const { Sim } = require('./public/sim2d'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
let seed = 11; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const nuevasJ = new Set(), nuevasB = new Set(); let id = 1, jugadas = 0;
const revisar = (S, kj, kb) => {
  for (const p of S.P) for (const k of Object.keys(p)) if (!kj.has(k)) nuevasJ.add(k);
  for (const k of Object.keys(S.B)) if (!kb.has(k)) nuevasB.add(k);
};
const EV = [{ k: 'cor', x: 'g' }, { k: 'cor', x: 'c' }, { k: 'fk', x: 'g' }, { k: 'fk', x: 'w' }, { k: 'att', x: 'g' }, { k: 'pen', x: 'g' }];
for (let f0 = 0; f0 < D.FM.length; f0 += 3) {
  const f1 = (f0 + 1) % D.FM.length, S = new Sim(); S.mseed = 7 + f0; S.setup(f0, f1, 'fm' + f0); S.frozen = false; S.kickoff(0);
  const kj = new Set(Object.keys(S.P[0])), kb = new Set(Object.keys(S.B));
  ok(S.P.every(p => Object.keys(p).join() === [...kj].join()), 'formación ' + f0 + ': los 22 jugadores nacen con las mismas propiedades');
  for (const ev of EV) {
    const as = id % 2; for (let i = 0; i < 40; i++) S.step();
    S.event({ ...ev, id: id++, t: as, n: 'T', ch: [] }, as); let w = 0;
    while ((S.sc || S.q.length) && w < 3000) { S.step(); w++; if (w % 25 == 0) revisar(S, kj, kb); }
    jugadas++;
  }
  S.auto = 1; S.onAttack = () => {}; for (let i = 0; i < 3000; i++) { S.step(); if (i % 25 == 0) revisar(S, kj, kb); }
  revisar(S, kj, kb);
}
ok(jugadas > 0, 'se jugaron ' + jugadas + ' jugadas y 3000 pasos libres por formación');
ok(!nuevasJ.size, 'ningún jugador suma propiedades durante el partido' + (nuevasJ.size ? ' (sin declarar: ' + [...nuevasJ].join(', ') + ')' : ''));
ok(!nuevasB.size, 'la pelota no suma propiedades durante el partido' + (nuevasB.size ? ' (sin declarar: ' + [...nuevasB].join(', ') + ')' : ''));
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
