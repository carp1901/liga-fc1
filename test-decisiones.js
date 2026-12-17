// Pedido del dueño (16/12/2026): poder jugar solo con la simulación, sin decidir las pelotas paradas.
// Offline se cambia desde Ajustes en cualquier momento; online lo define el anfitrión al crear la sala, antes de arrancar.
// node test-decisiones.js
'use strict';
const E = require('./public/engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true;
const pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
function sala(room, cfg) {
  E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4, ...cfg } });
  for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
  pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[i] }));
  return () => E.rooms[room];
}
// cuenta las decisiones que quedan esperando a una persona durante un tiempo de juego
function espera(room, R) {
  let n = 0, pp = 0, t = 0; const vivo = () => pids.forEach(p => { R().pl[p].busy = 2; R().pl[p].busyAt = Date.now(); });
  while (t++ < 6000 && R().phase != 'ht') { const r = R(); if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true })); vivo(); E.tickRoom(room);
    for (const m of r.ms || []) for (const q of [m.pend, ...(m.pq || [])]) if (q && !q.vis) { q.vis = 1; pp++; if (q.sh == null || q.dv == null) n++; if (q.dl) q.dl = Date.now() - 1; } }
  return { n, pp };
}
{ const R = sala('dc1', {}); const a = espera('dc1', R); ok(a.n > 0, 'con decisiones: las pelotas paradas esperan a la persona (' + a.n + ' de ' + a.pp + ')'); }
{ const R = sala('dc2', { nodec: 1 }); ok(R().cfg.nodec === 1, 'online: la sala se crea en «solo simulación»'); const a = espera('dc2', R); ok(a.n === 0, 'solo simulación: ninguna pelota parada espera a nadie (' + a.n + ')'); }
{ const R = sala('dc3', {}); pids.forEach(p => E.act({ a: 'ready', room: 'dc3', pid: p, v: true })); for (let i = 0; i < 30; i++) E.tickRoom('dc3');
  const er = E.act({ a: 'nodec', room: 'dc3', pid: 'p1', v: 1 }); ok(!!er && !R().cfg.nodec, 'online: ya arrancado el torneo no se puede cambiar (' + (er || 'sin error') + ')'); }
{ E.CFG.offline = true; E.act({ a: 'create', off: 1, pid: 'o1', name: 'DT', room: 'dco', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } }); E.act({ a: 'pick', room: 'dco', pid: 'o1', team: 'boca' });
  const r = E.rooms.dco; E.act({ a: 'nodec', room: 'dco', pid: 'o1', v: 1 }); const a1 = !!r.cfg.nodec; E.act({ a: 'nodec', room: 'dco', pid: 'o1', v: 0 });
  ok(r.offline && a1 && !r.cfg.nodec, 'offline: se activa y desactiva en cualquier momento'); clearInterval(r.timer); }
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else { console.log('Todo OK'); process.exit(0); }
