// Auditoría 10/12/2026: con el 2D alojado, el gol se anota en el minuto del remate en la cancha, no en el que el 2D pidió
// la jugada (a veces varios minutos antes). Antes el marcador decía 38' para un gol hecho a los 45'.
// node test-minuto-gol-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.Sim = Sim; E.CFG.srvMax = 9;
let goles = 0, corregidos = 0, mal = [];
for (let sala = 0; sala < 3; sala++) {
  const room = 'mg' + sala, pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
  E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
  pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[(i + sala) % 4] }));
  const R = () => E.rooms[room];
  let t = 0;
  while (t++ < 3000) {
    const r = R(); if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    for (const m of r.ms || []) { const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; } }
    E.tickRoom(room);
    if ((r.ms || []).length && r.ms.every(m => m.finished)) break;
  }
  for (const m of R().ms || []) {
    const ev = (m.gev || []).filter(e => e.k == 'att' && e.x == 'g')
    const gatt = m.gl.filter(g => g.k == 'att');
    ev.filter(e => !e.og).forEach((e, i) => { goles++; const g = gatt[i]; if (e.pe) corregidos++; if (!g || g.m !== e.m) mal.push([e.m, g && g.m]); });
  }
}
ok(goles > 0, 'hubo goles de jugada en partidos con 2D (' + goles + ')');
ok(mal.length == 0, 'el minuto del gol en el marcador coincide con el del remate' + (mal.length ? ' — distintos (remate, marcador): ' + JSON.stringify(mal.slice(0, 5)) : ''));
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else console.log('Todo OK');
