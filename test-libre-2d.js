// Auditoría 10/12/2026 (fase C1): con el 2D alojado en modo libre (CFG.free2d), el partido sale de la cancha.
// - El 2D no le pide jugadas al motor (no hay dados de ataque: onAttack nunca se llama).
// - Cada remate que cuenta el motor es un remate del 2D, y cada gol de jugada es una pelota que cruzó la línea en el 2D.
// - Cada córner que cuenta el motor es una pelota que salió por el fondo en el 2D (no hay córners por dado).
// node test-libre-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.srvMax = 9; E.CFG.free2d = true;
const sims = [];
// Cuenta lo que el 2D le avisa al motor, envolviendo los avisos que el motor conecta.
class Sim2 extends Sim {
  constructor() {
    super(); const c = this._c = { att: 0, sh: 0, g: 0, og: 0, cor: 0, sp: 0, off: 0 }; sims.push(this); let a = null, s = null, f = null, q = null;
    Object.defineProperty(this, 'onAttack', { get: () => a, set: v => { a = v && ((...x) => { c.att++; return v(...x); }); }, configurable: true });
    Object.defineProperty(this, 'onShot2', { get: () => s, set: v => { s = v && ((d) => { if (!d.og) c.sh++;   // el gol en contra no es remate
      if (d.x == 'g') { if (d.og) c.og++; else c.g++; } return v(d); }); }, configurable: true });
    Object.defineProperty(this, 'onSpShot', { get: () => q, set: v => { q = v && ((id, k) => { if (k != 'g') c.sp++; return v(id, k); }); }, configurable: true });
    Object.defineProperty(this, 'onFact', { get: () => f, set: v => { f = v && ((x, e) => { if (x.k == 'cor') c.cor++; if (x.k == 'off') c.off++; return v(x, e); }); }, configurable: true });
  }
}
E.CFG.Sim = Sim2;
const pares = new Map(); let partidos = 0, noLibre = 0;
for (let sala = 0; sala < 3; sala++) {
  const room = 'lb' + sala, pids = ['p1', 'p2', 'p3', 'p4'], teams = ['boca', 'river', 'racing', 'independiente'];
  E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
  pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: teams[(i + sala) % 4] }));
  const R = () => E.rooms[room];
  let t = 0;
  while (t++ < 3000) {
    const r = R(); if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    for (const m of r.ms || []) { const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; } if (m.sim) { if (!pares.has(m)) pares.set(m, new Set()); pares.get(m).add(m.sim); if (m.hosted && !m.sim.free) noLibre++; } }
    E.tickRoom(room);
    if ((r.ms || []).length && r.ms.every(m => m.finished)) break;
  }
}
let ofs = 0, difO = [], spv = 0, att = 0, difR = [], difG = [], difC = [], sh = 0, gl = 0, co = 0;
for (const [m, set] of pares) {
  partidos++; const c = { att: 0, sh: 0, g: 0, og: 0, cor: 0, sp: 0, off: 0 }; for (const s of set) for (const k in c) c[k] += s._c[k]; att += c.att;
  const rem = m.st[0][1] + m.st[1][1], gAtt = m.gl.filter(g => g.k == 'att' || g.k == 'og').length, cor = m.st[0][3] + m.st[1][3], pp = m.gl.filter(g => g.k == 'fk' || g.k == 'cor' || g.k == 'pen').length + m.st[0][4] + m.st[1][4];   // pelota parada que cuenta sin esperar al 2D: gol o barrera (a lo sumo una por falta)
  sh += c.sh; gl += c.g + c.og; co += c.cor;
  if (rem < c.sh + c.sp || rem - c.sh - c.sp > pp) difR.push([rem, c.sh, c.sp, pp]);   // remates de jugada del 2D + remates de pelota parada que el 2D pateó en pantalla (+ goles y barreras)
  spv += c.sp;
  if (gAtt !== c.g + c.og) difG.push([gAtt, c.g + c.og]);
  if (cor !== c.cor) difC.push([cor, c.cor]);
  const of = (m.of || [0, 0])[0] + (m.of || [0, 0])[1]; ofs += c.off; if (of !== c.off) difO.push([of, c.off]);
}
ok(partidos > 0, 'hubo partidos con el 2D alojado (' + partidos + ')');
ok(noLibre === 0, 'todos los 2D alojados están en modo libre');
ok(att === 0, 'el 2D no le pidió jugadas armadas al motor (onAttack: ' + att + ')');
ok(sh > 0, 'hubo remates en la cancha (' + sh + ')');
ok(difR.length === 0, 'cada remate del motor se vio en el 2D (de pelota parada: ' + spv + ')' + (difR.length ? ' — distintos (motor, 2D jugada, 2D pelota parada, goles+barreras posibles): ' + JSON.stringify(difR.slice(0, 5)) : ''));
ok(difG.length === 0, 'cada gol de jugada del motor es una pelota que entró en el 2D (' + gl + ')' + (difG.length ? ' — distintos (motor, 2D): ' + JSON.stringify(difG.slice(0, 5)) : ''));
ok(difC.length === 0, 'cada córner del motor salió por el fondo en el 2D (' + co + ')' + (difC.length ? ' — distintos (motor, 2D): ' + JSON.stringify(difC.slice(0, 5)) : ''));
ok(difO.length === 0, 'cada offside del motor lo cobró el 2D en la cancha (' + ofs + ')' + (difO.length ? ' — distintos (motor, 2D): ' + JSON.stringify(difO.slice(0, 5)) : ''));
if (fails) { console.log(fails + ' falla(s)'); process.exit(1); } else console.log('Todo OK');
