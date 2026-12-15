// 2D en modo libre: tiros libres ordenados, comba suave y saque del medio sin estampida: node test-pelota-parada-libre-2d.js
// Pruebas del dueño (carrera offline): «tiros libres desordenados, amontonamiento dentro del área sin barrera», «comba estilo serpiente»,
// «compañero tosqueando en saques del medio».
'use strict';
const { Sim } = require('./public/sim2d');
let fail = 0; const ck = (c, m) => { if (!c) { fail++; console.log('FALLA:', m) } else console.log('OK ', m) };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 1) tiro libre directo: cuando se espera la decisión, todos en su lugar, barrera formada y nadie encimado
{
  const S = new Sim(); S.mseed = 5; S.setup(0, 1, 'k'); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 120; S.noRp = 1;
  S.onFact = () => {}; S.onShot2 = () => {}; S.onSpShot = () => {};
  let far = 0, wallOff = 0, over = 0, n = 0, turn = 0, nt = 0, id = 1;
  for (let it = 0; it < 12; it++) {
    const as = it % 2; S.kickoff(0); for (let i = 0; i < 300; i++) S.step();
    const { gx, dir } = S.geo(as), spot = { x: gx - dir * (105 + (it * 13) % 70), y: 220 + ((it * 37) % 160 - 80) };
    const e = { k: 'fk', dm: 22, id: id++, ask: 1, n: 'T', t: as, ch: [], spot }; S.event({ ...e }, as);
    let f = 0; while (!(S.sc && S.sc.k == 'fk' && S.sc.ph == 'wait') && f < 3000) { S.step(); f++ }
    const sc = S.sc; if (!sc || sc.k != 'fk') continue; n++;
    far += S.P.filter(p => p.tg && !p.off && p !== sc.taker && dist(p, p.tg) > 12).length;
    if (sc.wall) sc.wall.forEach((p, j) => { if (dist(p, sc.wt[j]) > 4) wallOff++ });
    const on = S.P.filter(p => !p.off); for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++) if (dist(on[a], on[b]) < 20) over++;
    // remate al arco con efecto: giro total de la trayectoria
    const X = ['g', 'o'][it % 2]; S.event({ ...e, x: X, sd: 'L', dd: 'R', cc: 'L', dc: 'R', ak: e.id, ask: 0 }, as);
    let w = 0, a0 = null, a1 = null, hit = 0; while ((S.sc || S.q.length) && w < 1500) { S.step(); w++; const B = S.B; if (S.sc && S.sc.ph == X && !B.own && Math.hypot(B.vx, B.vy) > 2 && B.x > 22 && B.x < 698 && (a0 == null || !hit)) { if (a1 != null && Math.abs(Math.atan2(B.vy, B.vx) - a1) > .2) { hit = 1; continue } const a = Math.atan2(B.vy, B.vx); if (a0 == null) a0 = a; a1 = a } }
    if (a0 != null) { let d = Math.abs(a1 - a0); if (d > Math.PI) d = 2 * Math.PI - d; turn = Math.max(turn, d); nt++ }
  }
  console.log('tiros libres', n, '· lejos de su lugar', far, '· barrera corrida', wallOff, '· encimados', over, '· giro máximo de la comba', turn.toFixed(2), 'rad en', nt);
  ck(n >= 10, 'se armaron los tiros libres (' + n + ')');
  ck(far === 0, 'todos en su lugar al esperar la decisión (lejos: ' + far + ')');
  ck(wallOff === 0, 'barrera formada (corridos: ' + wallOff + ')');
  ck(over <= 2, 'nadie encimado en la preparación (' + over + ')');
  ck(nt >= 8 && turn < .45, 'comba suave, sin boomerang (giro máximo ' + turn.toFixed(2) + ' rad)');
}
// 2) saque del medio después de un gol: vuelven al trote, sin saltos y el que saca llega caminando
{
  let max = 0, jumps = 0, n = 0;
  for (let i = 0; i < 6; i++) {
    const S = new Sim(); S.mseed = 300 + i; S.setup(i % 7, (i + 1) % 7, 'o' + i); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 120; S.hosted = 1; S.noRp = 1;
    S.onFact = () => {}; S.onShot2 = () => {}; S.onSpShot = () => {}; S.kickoff(0); for (let j = 0; j < 200; j++) S.step();
    S.kickoff(1, true); n++; let prev = S.P.map(p => [p.x, p.y]);
    for (let j = 0; j < 320; j++) { S.step(); S.P.forEach((p, k) => { if (p.off) return; const d = Math.hypot(p.x - prev[k][0], p.y - prev[k][1]); max = Math.max(max, d); if (d > 5.5) jumps++ }); prev = S.P.map(p => [p.x, p.y]); if (!S.ko && S.koP && S.B.own !== S.koP) break }
  }
  console.log('saques del medio', n, '· velocidad máxima', max.toFixed(2), 'px/paso · saltos', jumps);
  ck(max < 3.9, 'vuelven al trote, no en estampida (' + max.toFixed(2) + ' px/paso)');
  ck(jumps === 0, 'sin saltos en el saque del medio (' + jumps + ')');
}
// 3) auditoría 15/12: en la espera del saque, ningún compañero queda encimado al que saca (el 9 tenía su puesto en el centro, a 7 px del punto de saque, y se empujaban todo el tiempo)
{
  let enc = 0, n = 0;
  for (let i = 0; i < 14; i++) for (const soft of [false, true]) {
    const S = new Sim(); S.mseed = 500 + i; S.setup(i % 7, (i + 3) % 7, 'k' + i); S.frozen = false; S.auto = 1; S.free = 1; S.spm = 120; S.hosted = 1; S.noRp = 1;
    S.onFact = () => {}; S.onShot2 = () => {}; S.onSpShot = () => {}; S.kickoff(0); for (let j = 0; j < 150; j++) S.step();
    S.kickoff(i % 2, soft); n++; const o = S.ko ? S.ko.o : S.koP;
    for (let j = 0; j < 300 && (S.ko || j < 20); j++) { S.step(); if (S.P.some(p => p !== o && !p.off && p.s === o.s && Math.hypot(p.x - o.x, p.y - o.y) < 24)) { enc++; break } }
  }
  console.log('saques del medio con compañero encimado', enc, 'de', n);
  ck(enc === 0, 'nadie encimado al que saca del medio (' + enc + ')');
}
console.log(fail ? 'FALLAS: ' + fail : 'Todo OK');
process.exitCode = fail ? 1 : 0;
