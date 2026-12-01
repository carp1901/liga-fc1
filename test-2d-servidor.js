// 2D en el servidor (online): cuatro personas, el 2D corre sin pantalla dentro del motor. node test-2d-servidor.js
// Unificación online/offline: usa el reloj del test (externalClock + tickRoom), igual que el Worker, en lugar de relojes
// reales (antes a veces agotaba el tiempo dentro de la suite) y juega partidos completos.
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = process.env.SRV !== '0'; E.CFG.Sim = Sim;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const room = 'sv1', pids = ['p1', 'p2', 'p3', 'p4'], teams = ['river', 'boca', 'racing', 'independiente'], vistas = {};
let e = E.act({ a: 'create', pid: 'p1', name: 'Uno', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } }); if (e) throw new Error('create ' + e);
for (let i = 1; i < 4; i++) { e = E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) }); if (e) throw new Error('join ' + e); }
pids.forEach(p => E.listen(room, p, v => vistas[p] = v));
pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[i] }));
const R = E.rooms[room]; let alojados = 0, hsEnVista = false, msTick = [], terminados = [];
for (let t = 0; t < 2000 && terminados.length < 2; t++) {
  if (['pre', 'lobby'].includes(R.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
  for (const m of R.ms || []) {
    const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; }
    if (m.hosted && m.headless) alojados++;
    if (m.finished && !m._cap) { m._cap = 1; terminados.push({ min: m.clock, ga: m.ga, gb: m.gb, st: m.st }); }
  }
  for (const v of Object.values(vistas)) if (v && v.ms && v.ms.some(x => x && x.hs)) hsEnVista = true;
  const t0 = process.hrtime.bigint(); E.tickRoom(room); msTick.push(Number(process.hrtime.bigint() - t0) / 1e6);
}
const prom = msTick.reduce((a, b) => a + b, 0) / msTick.length, max = Math.max(...msTick);
console.log(JSON.stringify({ fase: R.phase, terminados, alojados, msPorTickProm: +prom.toFixed(2), msPorTickMax: +max.toFixed(1) }));
ok(terminados.length === 2 && terminados.every(x => x.min >= 90), 'los dos partidos de la fecha se juegan completos (90 minutos o más)');
ok(!E.CFG.auth2dServer || alojados > 0, 'el 2D se aloja en el servidor');
ok(!hsEnVista, 'el cliente no queda en modo anfitrión');
ok(prom < 60, 'el tick con dos partidos alojados cuesta en promedio menos de 60 ms (' + prom.toFixed(1) + ' ms)');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? 'FALLARON ' + fails : 'Todo OK'); process.exit(fails ? 1 : 0);
