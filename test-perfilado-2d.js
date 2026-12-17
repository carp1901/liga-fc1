// Perfilado (pruebas del dueño): la pelota no sale para el costado o para atrás «teletransportada». El que pasa o remata
// primero se acomoda girando sobre la pelota; y en córners y tiros libres el que patea llega corriendo en la línea del
// centro (sin frenar y girar al lado de la pelota). node test-perfilado-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.srvMax = 9; E.CFG.free2d = true;
// 1) juego libre: cada patada con la pelota adelante y el cuerpo (más o menos) hacia donde va
let tot = 0, mal = 0, partidos = 0; const ej = [];
class S2 extends Sim {
  kick(tx, ty, sp, recv, cv) {
    const B = this.B, o = B.own;
    if (o && !o.off && o.hd != null && !this.sc && !(this.cap && this.cap === o && !o.xk)) {
      const an = Math.atan2(ty - B.y, tx - B.x); let df = an - o.hd; df = Math.atan2(Math.sin(df), Math.cos(df));
      const bx = B.x - o.x, by = B.y - o.y, bd = Math.hypot(bx, by) || 1, beh = (bx * Math.cos(an) + by * Math.sin(an)) / bd;
      tot++; if (Math.abs(df) > 1.2 || beh < -.1) { mal++; if (ej.length < 5) ej.push(Math.round(df * 57) + '°/' + beh.toFixed(2)); }
    }
    return super.kick(tx, ty, sp, recv, cv);
  }
}
E.CFG.Sim = S2;
const T = ['boca', 'river', 'racing', 'independiente', 'sanlorenzo', 'huracan', 'velez', 'estudiantes'];
for (let sala = 0; sala < 8; sala++) {   // 16 partidos: con menos, el promedio variaba entre corridas y rozaba el límite
  const room = 'pr' + sala, pids = ['p1', 'p2', 'p3', 'p4'];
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
ok(partidos >= 6, 'partidos jugados (' + partidos + ')');
ok(mal / partidos < 3, 'patadas de costado o para atrás sin perfilarse: ' + (mal / partidos).toFixed(1) + ' por partido de ' + Math.round(tot / partidos) + (ej.length ? ' (ej. ' + ej.join(', ') + ')' : ''));
// 2) córner, centro de tiro libre y tiro libre directo: llega corriendo y en la línea del centro
const res = {}; let id = 1;
for (const kind of ['cor', 'fkl', 'fk']) for (let g = 0; g < 12; g++) {
  const S = new Sim(); S.mseed = g + 1; S.setup(g % 4, (g + 1) % 4, 'pf' + g); S.frozen = false; S.kickoff(0); for (let i = 0; i < 40; i++) S.step(); const as = g % 2;
  const e = kind == 'cor' ? { k: 'cor', x: 'c', cc: '1', dc: 'P', sd: '1', dd: 'P' } : kind == 'fkl' ? { k: 'fk', ft: 'l', x: 'c', cc: 'C', dc: '-', sd: 'C', dd: '-' } : { k: 'fk', dm: 22, x: 's', sd: 'L', dd: 'R', cc: 'L', dc: 'R' };
  const eid = id++; S.event({ k: e.k, ft: e.ft, dm: e.dm, ask: 1, id: eid, t: as, n: 'T', ch: [] }, as);
  let w = 0; while (w++ < 4000 && !(S.sc && S.sc.ph == 'wait' && S.sc.e && S.sc.e.id == eid && S.sc.x == null)) S.step();
  S.event({ ...e, ask: 0, ak: eid, id: id++, t: as, n: 'T', ch: [] }, as);
  const tr = []; let kicked = null, f = 0;
  while (f++ < 3000 && (S.sc || S.q.length)) {
    const sc = S.sc; if (sc && sc.taker && (sc.k == 'cor' || sc.k == 'fk')) { tr.push([sc.taker.x, sc.taker.y]); if (tr.length > 8) tr.shift(); }
    const v0 = Math.hypot(S.B.vx, S.B.vy); S.step(); if (tr.length >= 6 && Math.hypot(S.B.vx, S.B.vy) > 2 && v0 < .5) { kicked = [S.B.vx, S.B.vy]; break; }
  }
  if (!kicked) continue; const n = tr.length, vr = [tr[n - 1][0] - tr[n - 5][0], tr[n - 1][1] - tr[n - 5][1]], vs = Math.hypot(...vr) / 4;
  const ang = vs > .2 ? Math.acos(Math.max(-1, Math.min(1, (vr[0] * kicked[0] + vr[1] * kicked[1]) / (Math.hypot(...vr) * Math.hypot(...kicked))))) * 180 / Math.PI : 180;
  (res[kind] = res[kind] || []).push({ vs, ang });
}
for (const [k, nm] of [['cor', 'córner'], ['fkl', 'centro de tiro libre'], ['fk', 'tiro libre directo']]) {
  const a = res[k] || [], m = a.length ? a.reduce((x, y) => x + y.ang, 0) / a.length : 180;
  ok(a.length >= 8 && a.every(x => x.vs > .8) && a.every(x => x.ang < 75) && m < 40, nm + ': llega corriendo y en la línea (' + a.length + ' casos, ángulo medio ' + m.toFixed(0) + '°, máx ' + Math.max(...a.map(x => x.ang)).toFixed(0) + '°, velocidad mín ' + Math.min(...a.map(x => x.vs)).toFixed(1) + ')');
}
console.log(fails ? 'FALLA (' + fails + ')' : 'Todo OK'); process.exit(fails ? 1 : 0);
