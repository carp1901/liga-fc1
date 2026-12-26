// El 2D online (servidor) y el offline (página) juegan con el mismo motor, la misma física y el mismo ritmo. node test-paridad-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d'); let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
const perillas = S => { const o = {}; for (const k of Object.keys(S)) if (['number', 'undefined'].includes(typeof S[k])) o[k] = S[k]; return o; };
const T = ['quilmes', 'ferro', 'almagro', 'temperley'];
function sala(code, off) {
  Object.assign(E.CFG, { offline: off, externalClock: true, auth2dServer: !off, auth2d: off, Sim, sj: false });
  T.forEach((t, i) => E.act({ a: i ? 'join' : 'create', room: code, pid: code + i, name: 'J' + i, cfg: { div: 'ar2', fmt: 'liga1', n: 4 } })); T.forEach((t, i) => E.listen(code, code + i, () => {}));
  T.forEach((t, i) => E.act({ a: 'pick', room: code, pid: code + i, team: t })); const r = E.rooms[code]; clearInterval(r.timer); r.offline = off;
  T.forEach((t, i) => E.act({ a: 'ready', room: code, pid: code + i, v: true })); for (let i = 0; i < 60 && r.phase !== 'm1'; i++) E.tickRoom(code); return r;
}
const on = sala('parion', false), m = on.ms.find(x => x.sim); ok(!!m, 'el partido online se juega en el 2D del servidor'); const A = perillas(m.sim), sA = m.sim;
const of = sala('parioff', true), k = of.ms[0], B0 = new Sim(); B0.setup(0, 1, 'x'); B0.frozen = false; const h = E.hostAttach && E.hostAttach(B0, of.pl[k.a].team, of.pl[k.b].team, true); ok(!!h && B0.hosted === 1, 'el partido offline se juega en el 2D de la página'); const B = perillas(B0);
ok(sA.spm === 105 && B0.spm === 120, 'el minuto online es un poco más corto (' + sA.spm + ' pasos; offline ' + B0.spm + ')');
ok(!sA.deadV || sA.deadV === 1, 'la pelota parada va a la misma velocidad (x' + (sA.deadV || 1) + ')');
// perillas de física: las que el 2D lee con un valor por defecto (S.x||n, S.x??n)
const src = require('fs').readFileSync(require.resolve('./public/sim2d'), 'utf8'), K = [...new Set([...src.matchAll(/S\.([a-z][A-Za-z0-9]{2,4})(?:\|\||\?\?)(-?[\d.]+)/g)].map(x => x[1] + '=' + Number(x[2])))].map(x => x.split('='));
const dist = K.filter(([q, d]) => { if (q === 'spm') return false; /* solo el reloj */ const v = x => x[q] == null ? +d : x[q]; return +d !== 0 && v(A) !== v(B); }).map(x => x[0]), tiro = ['gkR', 'gkD', 'gkT', 'shA', 'shV', 'shC', 'shH'].filter(q => A[q] != null || B[q] != null);
ok(K.length > 80 && !dist.length, K.length + ' ajustes del motor iguales en los dos modos' + (dist.length ? ': distintos ' + dist : '')); ok(!tiro.length, 'remates y arquero sin retoques por modo' + (tiro.length ? ': ' + tiro : ''));
// mismo sorteo, mismas entradas: cuadro a cuadro da lo mismo con el reloj online y con el offline
const par = c => { const S = new Sim(); S.mseed = 77; S.setup(2, 5, 'par'); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.noRp = 1; S.spm = 1e9; S.isOver = () => false; S.onFact = S.onShot2 = S.onSpShot = () => {}; if (c) { S.clkC = 1; S.deadV = E.CFG.deadV; } S.kickoff(0); return S; };
const a = par(1), b = par(0); let des = 0; for (let i = 0; i < 6000 && !des; i++) { a.steps(1); b.step(); if (a.B.x !== b.B.x || a.B.y !== b.B.y || a.P.some((p, j) => p.x !== b.P[j].x || p.y !== b.P[j].y)) des = i + 1; }
ok(!des, 'mismo sorteo: 6000 pasos idénticos con el reloj online y el offline' + (des ? ' (se separan en ' + des + ')' : ''));
console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
