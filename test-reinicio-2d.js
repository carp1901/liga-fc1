// Unificación online/offline del motor 2D: si el servidor (Durable Object) se reinicia a mitad de partido, el 2D alojado
// se vuelve a crear y el partido sigue con el mismo motor (antes caía al motor minuto a minuto hasta el final).
// node test-reinicio-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.Sim = Sim;
const room = 'rei1', pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
const conectar = () => pids.forEach(p => E.listen(room, p, () => {}));
conectar(); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[i] }));
const R = () => E.rooms[room];
const tick = () => {
  const r = R(); if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
  for (const m of r.ms || []) { const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; } }
  E.tickRoom(room);
};
let t = 0; while (t++ < 400 && !((R().ms || [])[0] && R().ms[0].clock >= 20)) tick();
const m0 = R().ms[0];
ok(m0 && m0.hosted && m0.headless && m0.sim, 'antes del reinicio el 2D está alojado en el servidor (minuto ' + (m0 && m0.clock) + ')');
// reinicio: se guarda la sala como lo hace el Worker, se borra de memoria y se restaura
const snap = JSON.parse(JSON.stringify(E.saveRoom(room)));
delete E.rooms[room]; E.loadRoom(room, snap); conectar();
const m1 = R().ms[0];
ok(m1 && !m1.sim, 'tras restaurar, el 2D no viaja en el estado guardado (se reconstruye)');
for (let i = 0; i < 3; i++) tick();
ok(R().ms[0].hosted && R().ms[0].headless && R().ms[0].sim, 'tras el reinicio el 2D se vuelve a alojar (minuto ' + R().ms[0].clock + ')');
let siempre = true; t = 0;
while (t++ < 600 && R().phase === 'm1') { tick(); const m = R().ms[0]; if (m && !m.finished && !m.halfDone && !(m.hosted && m.headless)) siempre = false; }
ok(siempre, 'el resto del primer tiempo lo juega el 2D alojado, sin caer al motor minuto a minuto');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
