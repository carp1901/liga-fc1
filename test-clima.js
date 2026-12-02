// Clima (pruebas del dueño): nieve solo a mitad de temporada, lluvia ligera e intensa, viento, compatibilidad con partidos viejos
// y efecto leve del viento en la pelota por el aire. node test-clima.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const mk = f => E.newMatch ? E.newMatch('a', 'b', f).w : null;
const W = E._wx || (E.newMatch ? (f => E.newMatch('a', 'b', f).w) : null);
ok(!!W, 'el motor expone el clima de un partido nuevo');
if (W) {
  const muestra = f => Array.from({ length: 4000 }, () => W(f));
  const ini = muestra(.02), mid = muestra(.5);
  const nieve = a => a.filter(w => w.k === 3).length / a.length, lluv = a => a.filter(w => w.k === 2), vien = a => a.filter(w => w.wd).length / a.length;
  ok(nieve(ini) === 0, 'sin nieve al principio de la temporada');
  ok(nieve(mid) > .02, 'nieve posible a mitad de temporada (' + (nieve(mid) * 100).toFixed(1) + '%)');
  const L = lluv(mid), int = L.filter(w => w.ri === 2).length / L.length;
  ok(L.length > 0 && L.every(w => w.ri === 1 || w.ri === 2) && int > .2 && int < .5, 'lluvia ligera o intensa (' + (int * 100).toFixed(0) + '% intensa)');
  ok(vien(mid) > .15 && vien(mid) < .6 && mid.filter(w => w.wd).every(w => (w.wd.s === 1 || w.wd.s === 2) && w.wd.a >= 0 && w.wd.a <= 6.29), 'viento moderado o fuerte con dirección (' + (vien(mid) * 100).toFixed(0) + '% de los partidos)');
}
// viento sobre la pelota: misma jugada con y sin viento, la pelota larga va por el aire lejos de los jugadores
const yFin = wd => { let seed = 5; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const S = new Sim(); S.mseed = 3; S.setup(0, 1, 'cl'); S.frozen = false; S.kickoff(0); S.setWx({ k: 0, t: 15, wd }); S.ko = null; S.koP = null; S.sc = null; S.q = []; S.B.own = null; S.B.recv = null; S.B.x = 60; S.B.y = 40; S.B.vx = 7; S.B.vy = 0; S.B.cv = 0; S.crossT = S.n; S.crossD = 30; S.airH = 9;
  for (let i = 0; i < 22; i++) S.step(); return S.B.y; };
const y0 = yFin(null), y2 = yFin({ a: Math.PI / 2, s: 2 }), y1 = yFin({ a: Math.PI / 2, s: 1 });
ok(y2 - y0 > .3 && y2 - y0 < 8, 'viento fuerte: la pelota larga se desvía poco (' + (y2 - y0).toFixed(2) + ' px en 22 pasos)');
ok(y1 - y0 > 0 && y1 - y0 < y2 - y0, 'viento moderado desvía menos que el fuerte (' + (y1 - y0).toFixed(2) + ' px)');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
