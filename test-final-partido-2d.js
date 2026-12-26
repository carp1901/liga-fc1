// El 2D online termina la última jugada antes de pitar, el entretiempo dura siempre lo mismo y en córners y tiros libres el reloj va más pausado. node test-final-partido-2d.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d'); let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
Object.assign(E.CFG, { offline: false, externalClock: true, auth2dServer: true, Sim, sj: false }); let now = 1.7e12; Date.now = () => now;
const T = ['quilmes', 'ferro', 'almagro', 'temperley'], cortes = [], mal = [], ht = new Set(); let max = 0;
for (let v = 0; v < 6; v++) { const c = 'fin' + v, V = [1, 2, 5][v % 3];
  T.forEach((t, i) => { E.act({ a: i ? 'join' : 'create', room: c, pid: 'r' + i, name: 'R' + i, cfg: { div: 'ar2', fmt: 'liga1', n: 4 } }); E.listen(c, 'r' + i, () => {}); }); T.forEach((t, i) => E.act({ a: 'pick', room: c, pid: 'r' + i, team: t }));
  const r = E.rooms[c], lim = new Map(); clearInterval(r.timer); r.spd = r.spdW = V; T.forEach((t, i) => E.act({ a: 'ready', room: c, pid: 'r' + i, v: true })); let h0 = 0;
  for (let g = 0; g < 6000 && r.phase !== 'fin'; g++) { const dt = Math.max(250, 1000 / V) + 20; now += dt; r.tk = dt * V / 1000; const a = (r.ms || []).map(m => ({ m, S: m.sim, h: m.halfDone || m.finished })), ph = r.phase;
    for (const m of r.ms || []) if (m.pend) { m.pend.sh = m.pend.sh || (m.pend.kind ? '-' : 'C'); m.pend.dv = m.pend.dv || (m.pend.kind ? '-' : 'L'); }
    for (const { m, S } of a) if (S && m.limit && m.clock >= m.limit && !lim.has(S)) lim.set(S, S.n);
    E.tickRoom(c); if (r.phase === 'ht' && ph !== 'ht') h0 = now; if (ph === 'ht' && r.phase === 'm2') ht.add(Math.round((now - h0) / 1000));
    for (const { m, S, h } of a) if (S && !h && (m.halfDone || m.finished)) { const k = S.sc, o = S.B.own; max = Math.max(max, (S.n - (lim.get(S) ?? S.n)) / 66); cortes.push(k ? k.k : 'juego');
      if (m.pend || (k ? !['lat', 'gk', 'oob'].includes(k.k) || (k.k === 'oob' && !['t', 'b'].includes(k.edge) && k.side === (k.edge === 'l' ? 0 : 1)) : false)) mal.push(k ? k.k + ':' + k.ph : 'decisión pendiente');
      if (!k && o && (S.n - (lim.get(S) ?? S.n)) < 1300 && (o.s ? 720 - S.B.x : S.B.x) > 450) mal.push('ataque en marcha'); } }
  if (r.phase !== 'fin') mal.push('no terminó a x' + V); E.removeRoom(c); }
ok(cortes.length === 24 && !mal.length, 'los ' + cortes.length + ' tiempos terminan con la última jugada terminada' + (mal.length ? ': ' + mal.slice(0, 4) : '') + ' (tope ' + max.toFixed(0) + ' s)'); ok(max < 76, 'nunca se estira más de 75 s de 2D');
ok(ht.size && [...ht].every(x => x >= 9 && x <= 11), 'el entretiempo dura siempre lo mismo a x1, x2 y x5 (' + [...ht] + ' s)');
const rel = (k, on) => { const S = new Sim(); S.free = 1; S.spm = 120; S.clk = 0; if (on) S.clkC = 1; S.sc = { k, ph: 'set', e: {} }; for (let i = 0; i < 1000; i++) S.clockStep(); return S.clk / 1000; };
ok(['cor', 'fk', 'pen'].every(k => Math.abs(rel(k, 1) - .4) < .01) && rel('lat', 1) === 1, 'online el reloj va al 40% en córners, tiros libres y penales');
console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
