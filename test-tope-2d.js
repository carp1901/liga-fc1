// Plan gratuito: tope de partidos con 2D en el servidor por alarma (CFG.srvMax). node test-tope-2d.js
// Sala de 8 personas (4 partidos por fecha) con tope 2: dos partidos van con el 2D y los otros con el motor minuto a minuto, sin cambiar de motor a mitad de partido.
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d'), { DIVS } = require('./public/data');
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.Sim = Sim; E.CFG.srvMax = 2;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const room = 'tope1', pids = Array.from({ length: 8 }, (_, i) => 'p' + i), teams = DIVS.find(d => d.id === 'ar1').teams.slice(0, 8).map(t => t.id);
let e = E.act({ a: 'create', pid: pids[0], name: 'Uno', room, uid: 'u0', cfg: { div: 'ar1', fmt: 'liga1', n: 8 } }); if (e) throw new Error('create ' + e);
for (let i = 1; i < 8; i++) { e = E.act({ a: 'join', pid: pids[i], name: 'J' + i, room, uid: 'u' + i }); if (e) throw new Error('join ' + e); }
pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[i] }));
const R = E.rooms[room]; let maxAloj = 0; const conDos = new Set(), fin = new Set();
for (let t = 0; t < 3000 && fin.size < 4; t++) {
  if (['pre', 'lobby'].includes(R.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
  let aloj = 0;
  for (const m of R.ms || []) {
    const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; }
    if (m.hosted && m.headless && !m.finished) aloj++;
    if (m.hosted && m.headless) conDos.add(m.a + m.b);
    if (m.finished) fin.add(m.a + m.b);
  }
  maxAloj = Math.max(maxAloj, aloj);
  E.tickRoom(room);
}
ok(fin.size === 4, 'los 4 partidos de la fecha terminan');
ok(maxAloj === 2, 'nunca hay más de 2 partidos con 2D a la vez (máximo ' + maxAloj + ')');
ok(conDos.size === 2, 'solo 2 de los 4 partidos usan el 2D en algún momento: los otros juegan todo el partido con el motor minuto a minuto (' + conDos.size + ')');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
