// Fase 0 del motor 2D: determinismo. La misma semilla da la misma traza, y dos partidos simultáneos (como en el servidor,
// con el RNG global de sim2d.js envuelto por instancia) no se contaminan entre sí. node test-determinismo-2d.js
'use strict';
const { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const N = 3000;
const nuevo = (fa, fb, key, seed) => { const S = new Sim(); S.mseed = seed; S.noRp = 1; S.setup(fa, fb, key); S.frozen = false; S.kickoff(0); return S; };
const huella = S => { let h = 2166136261; const add = v => { h ^= Math.round(v * 100); h = Math.imul(h, 16777619) >>> 0; }; S.P.forEach(p => { add(p.x); add(p.y); }); add(S.B.x); add(S.B.y); add(S.poss === 0 ? 1 : S.poss === 1 ? 2 : 3); return h; };
const traza = (S, n) => { const hs = []; for (let i = 0; i < n; i++) { S.step(); if (i % 250 === 249) hs.push(huella(S)); } return hs.join(','); };
// también juega jugadas del motor (ataque, córner, tiro libre), que resiembran el azar por evento
const conEventos = S => { S.event({ k: 'att', x: 'g', id: 'e1', ch: [2, 5, 9, 10], n: 'T. Test', t: 0 }, 0); S.event({ k: 'cor', x: 'c', id: 'c7', n: 'T. Test', t: 1 }, 1); S.event({ k: 'fk', x: 's', id: 'f3', n: 'T. Test', t: 0 }, 0); return S; };

const a1 = traza(conEventos(nuevo(0, 1, 'k1', 101)), N), a2 = traza(conEventos(nuevo(0, 1, 'k1', 101)), N);
ok(a1 === a2, 'misma semilla y misma alineación: misma traza');
const b1 = traza(conEventos(nuevo(3, 5, 'k2', 202)), N);
ok(a1 !== b1, 'otra semilla y otra alineación: otra traza (el test distingue)');
// intercaladas: un paso de cada una, como dos partidos en el mismo proceso
const X = conEventos(nuevo(0, 1, 'k1', 101)), Y = conEventos(nuevo(3, 5, 'k2', 202)), hx = [], hy = [];
for (let i = 0; i < N; i++) { X.step(); Y.step(); if (i % 250 === 249) { hx.push(huella(X)); hy.push(huella(Y)); } }
ok(hx.join(',') === a1, 'intercalada con otro partido, la primera da la misma traza que sola');
ok(hy.join(',') === b1, 'intercalada con otro partido, la segunda da la misma traza que sola');
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
