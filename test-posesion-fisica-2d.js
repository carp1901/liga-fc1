// Fase B (posesión física): en juego libre el que conduce empuja la pelota con toques reales y la pelota rueda sola;
// un rival que llega primero a la pelota la corta o la deja dividida, y el que conduce encima de la pelota la protege.
// node test-posesion-fisica-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.srvMax = 9; E.CFG.free2d = true;
const sims = new Set(); let nan = 0;
class S2 extends Sim {
  constructor() { super(); sims.add(this); Object.assign(this, { cr: 0, crT: 0, mv: 0, far: 0, farT: 0, jmp: 0 }); }
  step(...a) {
    const B = this.B, x0 = B.x, y0 = B.y, o0 = B.own, r = super.step(...a), o = B.own;
    if (!isFinite(B.x) || !isFinite(B.y) || this.P.some(p => !isFinite(p.x) || !isFinite(p.y))) nan++;
    if (o && o === o0 && this.free && !this.sc && !this.rp) {
      const v = Math.hypot(o.vx || 0, o.vy || 0), d = Math.hypot(B.x - x0, B.y - y0);
      if (v > 1.2) { this.cr++; if (B.tq) { this.crT++; if (d > .3) this.mv++; } }
      if (!B.tq && d > Math.max(6, v + 3)) this.jmp++;
      const g = Math.hypot(B.x - o.x, B.y - o.y); if (g > 34) this.far++; if (B.tq) this.farT = Math.max(this.farT, g);
    }
    return r;
  }
}
E.CFG.Sim = S2;
const T = ['boca', 'river', 'racing', 'independiente', 'sanlorenzo', 'huracan', 'velez', 'estudiantes'];
let partidos = 0;
for (let sala = 0; sala < 3; sala++) {
  const room = 'pf' + sala, pids = ['p1', 'p2', 'p3', 'p4'];
  E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
  pids.forEach(p => E.listen(room, p, () => {})); pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: T[(i * 3 + sala) % T.length] }));
  let t = 0;
  while (t++ < 3000) {
    const r = E.rooms[room]; if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    for (const m of r.ms || []) { const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; } }
    E.tickRoom(room);
    if ((r.ms || []).length && r.ms.every(m => m.finished)) { partidos += r.ms.length; break; }
  }
}
const sum = k => [...sims].reduce((a, s) => a + (s[k] || 0), 0);
const cr = sum('cr'), crT = sum('crT'), mv = sum('mv'), far = sum('far'), farT = Math.max(...[...sims].map(s => s.farT || 0)), jmp = sum('jmp');
console.log('partidos', partidos, '· toques', sum('tqN'), '· robos entre toques', sum('tqRob'), '· divididas', sum('tqDiv'), '· la protege', sum('tqSh'), '· larga', sum('tqLg'));
ok(partidos >= 6, 'se jugaron los partidos (' + partidos + ')');
ok(nan == 0, 'sin posiciones inválidas (' + nan + ')');
ok(crT / cr > .5, 'la mayor parte de la conducción es con toques reales (' + (100 * crT / cr).toFixed(0) + '%)');
ok(mv / crT > .9, 'mientras dura el toque la pelota rueda sola (' + (100 * mv / crT).toFixed(0) + '%)');
// a más de 34 px la pelota queda suelta en el paso siguiente («se la llevó larga»): como máximo 34 px más un paso de pelota
ok(farT <= 42, 'durante el toque la pelota no se va lejos del que la conduce (máx. ' + farT.toFixed(1) + ' px)');
// el resto (giros y pelota atrás, que ya existían antes de los toques) varía de corrida en corrida: solo se acota
ok(far / cr < .06, 'la pelota casi nunca se aleja más de 34 px del que la tiene (' + (100 * far / cr).toFixed(1) + '% de los pasos)');
ok(jmp / partidos < 25, 'sin saltos de «guante» de la pelota (' + (jmp / partidos).toFixed(1) + ' por partido)');
ok(sum('tqRob') > 0 && sum('tqDiv') > 0 && sum('tqSh') > 0, 'hay cortes entre toques, divididas y pelota protegida con el cuerpo');
// la misma semilla da el mismo partido (con toques)
{ const run = () => { const S = new Sim(); S.mseed = 7; S.noRp = 1; S.free = true; S.setup(0, 1, 'k'); S.frozen = false; S.kickoff(0); for (let i = 0; i < 4000; i++) S.step(); return [S.B.x, S.B.y, S.tqN || 0, ...S.P.map(p => p.x)].map(v => Math.round(v * 100)).join(','); };
  ok(run() === run(), 'determinismo con toques físicos'); }
console.log(fails ? 'FALLA (' + fails + ')' : 'Todo OK'); process.exit(fails ? 1 : 0);
