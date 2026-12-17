// Auditoría 15/12/2026: el marcador y el 2D van de la mano (node test-marcador-2d.js).
// Con el 2D alojado en modo libre, cada gol que suma el motor (de jugada, en contra, penal, tiro libre o córner) tiene que verse
// en el 2D (la pelota entra y arranca el festejo, del mismo lado) y nunca antes: el marcador no se adelanta a la cancha.
// Y al revés: ningún festejo del 2D queda sin su gol en el marcador.
// Antes, el gol de pelota parada se sumaba cuando el motor lo sorteaba (hasta 2,5 minutos antes de patearse) y, si la jugada
// se cortaba en pantalla, quedaba un gol sin verse («de la nada me sumaron otro gol en contra») y el reloj esperaba un festejo que no llegaba.
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.srvMax = 9; E.CFG.free2d = true;
let s0 = 4242; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
const sims = [];
class Sim2 extends Sim { constructor() { super(); sims.push(this); this._g = []; } }
const st0 = Sim.prototype.step;
Sim.prototype.step = function (...a) { const r = st0.apply(this, a), g = !!(this.sc && this.sc.ph == 'g' && this.sc.in); if (g && !this._ing && this._g) this._g.push({ n: this.n, side: this.sc.side, k: this.sc.k, used: 0 }); this._ing = g; return r; };
E.CFG.Sim = Sim2;
const lastSim = new Map(), recs = [], dados = [], atras = [], guardar = [], mins = new Map();
for (let sala = 0; sala < 5; sala++) {
  const room = 'mc' + sala, pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
  E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
  pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[(i + sala) % 4] }));
  const seen = new Map(), evs = new Set(), seg = new Map(); let t = 0;
  while (t++ < 4000) {
    const r = E.rooms[room]; if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true })); r.spd = [1, 5, 0.5, 3, 1][sala];   // velocidades del marcador: x1, x5, x0,5, x3
    for (const m of r.ms || []) {
      const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; }
      for (const e of (m.evs || []).concat(m.late || [])) { if (!e || evs.has(e)) continue; evs.add(e); if (e.k == 'att' && !e.fr && m.hosted) dados.push([e.m, e.x]); const mk = (r.phase == 'm2' || r.phase == 'fin') ? (seg.get(m) || (seg.set(m, {}), seg.get(m))) : m; /* cada tiempo por separado: el 1.º puede terminar en 45+3 y el 2.º arranca en 45 */ const lm = mins.get(mk) || 0; if (e.m != null && e.x != 'g' && e.m < lm - 2) atras.push([lm, e.m, e.k]); mins.set(mk, Math.max(lm, e.m || 0)); }
      if (!seen.has(m)) seen.set(m, 0); let n = seen.get(m);
      const sm = m.sim || lastSim.get(m); while (n < m.gl.length) { const g = m.gl[n++]; recs.push({ m, g, at: sm ? { sim: sm, n: sm.n } : null }); } seen.set(m, n);
    }
    for (const m of r.ms || []) if (m.sim) lastSim.set(m, m.sim);   // el gol que entra justo al cierre: el motor suelta el 2D en el mismo tick
    if ((r.ms || []).some(m => m.spg && Object.keys(m.spg).length)) { try { JSON.stringify(E.saveRoom(room)) } catch (er) { guardar.push(String(er.message).slice(0, 60)) } }   // un gol de pelota parada en camino no impide guardar la sala
    E.tickRoom(room); if ((r.ms || []).length && r.ms.every(m => m.finished)) break;
  }
  for (const m of E.rooms[room].ms || []) { let n = seen.get(m) || 0; const sm = m.sim || lastSim.get(m); while (n < m.gl.length) { const g = m.gl[n++]; recs.push({ m, g, at: sm ? { sim: sm, n: sm.n } : null }); } seen.set(m, n); }   // el gol que entra en el mismo tick del pitazo final (pelota parada que se resuelve al cierre): el motor lo suma, pero el bucle ya cortaba sin anotarlo
}
const bad = [], lead = [];
for (const x of recs) {
  const a = x.at; if (!a) { bad.push(['sin 2D', x.g.k, x.g.m]); continue; }
  const side = (x.g.t == 0) == x.m.simHome ? 0 : 1, c = a.sim._g.find(z => !z.used && z.side === side && z.n <= a.n && a.n - z.n <= 240);
  if (c) c.used = 1; else { const fut = a.sim._g.find(z => !z.used && z.side === side && z.n > a.n); if (fut) { fut.used = 1; lead.push([x.g.k, x.g.m, fut.n - a.n]); } else bad.push(['marcador sin gol en el 2D', x.g.k, x.g.m]); }
}
for (const s of sims) for (const z of s._g) if (!z.used) bad.push(['festejo del 2D sin gol en el marcador', z.k, z.n]);
const tipos = recs.reduce((o, x) => (o[x.g.k] = (o[x.g.k] || 0) + 1, o), {});
console.log('goles', recs.length, JSON.stringify(tipos), '· sin pareja', bad.length, '· marcador adelantado', lead.length);
bad.slice(0, 8).forEach(b => console.log('  ', JSON.stringify(b))); lead.slice(0, 8).forEach(b => console.log('   adelantado', JSON.stringify(b)));
ok(recs.length >= 10, 'hay goles para revisar (' + recs.length + ')');
ok(recs.some(x => ['pen', 'fk', 'cor'].includes(x.g.k)), 'incluye goles de pelota parada');
ok(bad.length === 0, 'cada gol del marcador se ve en el 2D y cada festejo suma en el marcador (' + bad.length + ')');
ok(dados.length === 0, 'el relato no tiene jugadas de dados con el 2D al mando (' + dados.length + ')');
ok(guardar.length === 0, 'la sala se puede guardar con un gol de pelota parada en camino (' + guardar.length + ')' + (guardar.length ? ' ' + guardar[0] : ''));
ok(atras.length === 0, 'los minutos del relato no retroceden (' + atras.length + ')' + (atras.length ? ' ' + JSON.stringify(atras.slice(0, 3)) : ''));
ok(lead.length === 0, 'el marcador nunca se adelanta a la pelota que entra (' + lead.length + ')');
console.log(fails ? 'FALLAS: ' + fails : 'Todo OK');
process.exitCode = fails ? 1 : 0;
