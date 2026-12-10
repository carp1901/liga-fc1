// Auditoría 10/12/2026: un penal o una pelota parada con decisión de una persona no se resuelve sola mientras su 2D
// todavía la está por mostrar, y una vez abierto el panel tiene su plazo completo. Antes el penal no esperaba al 2D,
// el tope era 6 s desde el cobro y, agotado el presupuesto de espera del tiempo, vencía en 1 s: no se abría el panel.
// node test-espera-decision.js
'use strict';
const E = require('./public/engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true;
const room = 'ed1', pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[i] }));
const R = () => E.rooms[room], vivo = () => pids.forEach(p => { R().pl[p].busy = 2; R().pl[p].busyAt = Date.now(); });
let m = null, t = 0;
while (t++ < 4000 && !m) { const r = R(); if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true })); vivo(); E.tickRoom(room); m = (r.ms || []).find(x => x.pend && x.pend.sh == null && x.pend.dv == null && !x.pend.rdy) || null; }
ok(!!m, 'apareció una decisión pendiente de personas' + (m ? ' (' + (m.pend.kind || 'penal') + ')' : ''));
if (m) {
  const pd = m.pend, id = pd.id; m.wt = 0;
  pd.t0 = Date.now() - 8000; pd.dl = Date.now() - 1000; vivo(); E.tickRoom(room);
  ok(m.pend && m.pend.id === id, 'a los 8 s, con el 2D todavía llegando a la jugada, la decisión sigue esperando');
  const pa = m.pend && (m.pend.o ? m.b : m.a); E.act({ a: 'prdy', room, pid: pa, id }); m.wt = 999; /* presupuesto de espera del tiempo agotado */ vivo(); E.tickRoom(room); E.tickRoom(room);
  ok(m.pend && m.pend.id === id && m.pend.dl > Date.now() + 3000, 'con el panel abierto y el presupuesto agotado, el plazo para decidir sigue completo');
  if (m.pend) { m.pend.dl = Date.now() - 1; E.tickRoom(room); }
  ok(!m.pend || m.pend.id !== id, 'vencido el plazo del panel, decide la IA');
  const r2 = R(); let m2 = null; t = 0; while (t++ < 4000 && !m2) { E.tickRoom(room); m2 = (r2.ms || []).find(x => x.pend && x.pend.id !== id && !x.pend.rdy) || null; }
  if (m2) { const id2 = m2.pend.id; pids.forEach(p => { r2.pl[p].busyAt = Date.now() - 9000; }); m2.pend.dl = Date.now() - 1; E.tickRoom(room); ok(!m2.pend || m2.pend.id !== id2, 'si el 2D de la persona dejó de avisar (pestaña cerrada), no se espera'); }
}
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else console.log('Todo OK');
