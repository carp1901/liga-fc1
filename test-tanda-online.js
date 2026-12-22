// Tanda de penales online: node test-tanda-online.js
// Cada navegador recibe los avisos y las decisiones en momentos distintos; el 2D tiene que dar los mismos pasos en todos.
'use strict';
const { Sim, sjHash } = require('./public/sim2d');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fail++ };
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
const nuevo = (i, gl) => { const S = new Sim(); S.onGoal = (s, n, e) => gl.push(e.id); S.mseed = i; S.setup(i % 7, (i + 2) % 7, 't' + i); S.hardRest(); S.frozen = false; return new Sim.Pso(S, i) };
const D = ['L', 'C', 'R'];
let pasos = 0, dist = 0, comp = 0, tarde = 0, tardeDist = 0, golMal = 0, sinFin = 0, maxPen = 0, cortes = 0;
for (let i = 1; i <= 8; i++) {
  const r = rng(i * 99), ks = [];
  for (let n = 0; n < 10 + (i % 3) * 2; n++) { const x = r() < .7 ? 'g' : r() < .6 ? 's' : 'o', sd = D[Math.floor(r() * 3)]; ks.push({ id: 'ps' + n, k: 'pso', m: 120, t: n % 2, x, sd, dd: x == 's' ? sd : D[Math.floor(r() * 3)], n: 'J' + n, si: 1 + (n >> 1) % 10, ti: 1 + (n >> 1) % 10, ai: -1, fin: 0 }) }
  ks[ks.length - 1].fin = 1;
  const goles = ks.filter(k => k.x == 'g').map(k => k.id).join();
  // modo 0: todo de una · 1 y 2: el aviso llega antes que el resultado, con demoras al azar · 3: entra con la tanda empezada
  const corre = modo => {
    const gl = [], P = nuevo(i, gl), h = new Map(), q = rng(i * 7 + modo); let t = 0, prox = 0, n = 0, ini = 0;
    if (modo == 0) { ks.forEach((k, j) => P.put(j, { ...k }, k.t)); n = ks.length }
    if (modo == 3) { for (; n < 6; n++) P.put(n, { ...ks[n] }, ks[n].t); while (!P.skip(3000)); ini = P.steps; prox = 50 }
    let fase = 0;
    for (; t < 60000 && (P.busy() || n < ks.length); t++) {
      if (modo && t >= prox && n < ks.length) {
        if (!fase && q() < .7) { P.put(n, { ...ks[n], x: undefined, sd: undefined, dd: undefined, ask: 1 }, ks[n].t); fase = 1; prox = t + Math.floor(q() * 700) }
        else { P.put(n, { ...ks[n] }, ks[n].t); n++; fase = 0; prox = t + Math.floor(q() * 900) }
      }
      if (P.step()) h.set(P.steps, sjHash(P.S)); if (P.S.sc) maxPen = Math.max(maxPen, P.S.sc.t);
    }
    if (P.busy() || P.shown != ks.length) sinFin++;
    if (modo != 3 && gl.join() != goles) golMal++;
    return { h, tot: P.steps, ini };
  };
  const A = corre(0);
  for (const modo of [1, 2, 3]) { const B = corre(modo); if (A.tot != B.tot) cortes++; for (const [k, v] of B.h) if (A.h.has(k)) { if (modo == 3) { tarde++; if (A.h.get(k) !== v) tardeDist++ } else { comp++; if (A.h.get(k) !== v) dist++ } } }
  pasos += A.tot;
}
console.log(JSON.stringify({ pasos, comp, dist, tarde, tardeDist, cortes, maxPen }));
ok(comp > 20000 && dist == 0, 'con avisos y decisiones a destiempo, cada paso es igual en todos');
ok(tarde > 5000 && tardeDist == 0, 'el que entra con la tanda empezada ve lo mismo desde que entra');
ok(cortes == 0, 'la tanda dura los mismos pasos para todos');
ok(golMal == 0, 'los goles del 2D son los de la tanda');
ok(sinFin == 0, 'todas las tandas terminan, con el festejo final');
console.log(fail ? 'FALLARON ' + fail : 'Todo OK'); process.exit(fail ? 1 : 0);
