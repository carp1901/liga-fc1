// Fase E (online, una sola simulación): el 2D del partido lo juega el servidor y lo graba; cada jugador lo reproduce a partir de la
// vista (deltas, reconexión, pedido de resincronización) y tiene que dar exactamente lo mismo, paso a paso. node test-una-simulacion-2d.js
'use strict';
let s0 = 4242; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
const E = require('./public/engine'), M = require('./public/sim2d'), D = require('./public/data');
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.Sim = M.Sim;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const T = D.DIVS.find(d => d.id == 'ar1').teams.map(t => t.id || t), room = 'una1', pids = ['p1', 'p2', 'p3', 'p4'];
E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) });
// cliente como el navegador: copia JSON de la vista, sigue la grabación de su partido y pide todo de nuevo si le falta un pedazo
const cl = {}, st = { h: 0, ok: 0, eps: new Set(), ajenas: 0, dobles: 0, pedidos: 0, bytes: 0, reconexiones: 0, goles: 0, reps: 0, repMal: 0, repMov: 0 };
// repetición del gol, solo visual: p1 la ve entera, p2 la corta, p3 la saltea a la mitad y p4 la tiene apagada; nada de eso puede cambiar el 2D
function avanzar(c, pid) {
  const S = c.rp.S;
  while (c.rp.advance(5) > 0) {
    if (c.rv == null) continue; const t2 = c.rv; c.rv = null; st.goles++; if (pid == 'p4') continue;
    const foto = () => M.sjHash(S) + '|' + JSON.stringify([S.B.x, S.B.y, S.B.vx, S.B.vy, S.trail]) + (S.B.own ? S.P.indexOf(S.B.own) : '-'), a = foto();
    if (!S.rpView(t2, pid == 'p2' ? 150 : 290)) continue; st.reps++; let k = 0, mov = 0, pel = 0;
    while (S.rp && k++ < 1000) { const x = S.B.x, px = S.P.map(p => p.x); S.rpStep(); const b = Math.abs(S.B.x - x) > .5; if (b) pel++; if (b || S.P.some((p, i) => Math.abs(p.x - px[i]) > .3)) mov++; if (pid == 'p3' && k == 60) S.skipRp(); }
    if (S.rp || foto() !== a) st.repMal++; if (pid == 'p3' || mov > 20 && pel > 5) st.repMov++;   // en un penal o un córner la pelota está quieta casi toda la repetición corta: se cuentan también los jugadores
      // p3 la saltea al principio: puede no haberse movido nada todavía
   
  }
}
function client(pid) {
  const c = cl[pid] = { mira: (cl[pid] || {}).mira, L: 0, ep: null, rp: null, ask: false, drop: 0 };
  return v => {
    const vv = JSON.parse(JSON.stringify(v)), me = vv.me && vv.me.team;
    if ((vv.ms || []).filter(m => m.sj && m.sj.ops).length > 1) st.dobles++;
    for (const m of vv.ms || []) {
      if (!m.sj) continue; const k = m.a + '|' + m.b, sigue = c.mira || (vv.ms.find(x => x.a == me || x.b == me) || {}).a;
      if (c.mira ? k != c.mira : m.a != sigue) { if (m.sj.ops) st.ajenas++; continue }
      if (!m.sj.ops) { c.ask = true; continue }
      const j = m.sj; st.bytes += JSON.stringify(j).length;
      if (c.drop > 0) { c.drop--; continue }   // vista perdida en la red
      if (c.ep !== j.ep) { if (j.i0) { c.ask = true; continue } if (c.rp) { st.h += c.rp.h; st.ok += c.rp.hok; if (c.rp.bad) st.bad = c.rp.bad } c.ep = j.ep; c.L = 0; c.rp = new M.SimReplay(M.Sim); c.rv = null; c.rp.S.onRp = t2 => { c.rv = t2; }; st.eps.add(j.ep) }
      if (j.i0 > c.L) { c.ask = true; continue }
      const e = j.i0 + j.ops.length; if (e <= c.L) continue; c.rp.push(j.ops.slice(c.L - j.i0)); c.L = e; avanzar(c, pid);
    }
  };
}
pids.forEach(p => E.listen(room, p, client(p)));
pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: T[(i * 5) % T.length] }));
const R = E.rooms[room]; let t = 0, recon = false, espec = 0;
while (t++ < 3000) {
  if (['pre', 'lobby'].includes(R.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
  for (const m of R.ms || []) { const p = m.pend; if (p && p.id != null) { p._w = (p._w || 0) + 1; if (p._w >= 1 + (p.id % 3)) { if (p.sh == null) p.sh = p.kind ? '-' : ['C', 'P', 'L', 'R'][p.id % 4]; if (p.dv == null) p.dv = p.kind ? '-' : ['L', 'Z', 'P', 'R'][(p.id >> 1) % 4] } } }
  if (['m1', 'm2'].includes(R.phase) && Math.random() < .3) {   // cambios de táctica y de jugadores de las personas en pleno partido
    const pid = pids[Math.floor(Math.random() * 4)], me = R.pl[pid]; if (me && me.tac) { const x = {}, q = Math.random(); if (q < .35) x.st = Math.floor(Math.random() * 3); else if (q < .6) x.pr = Math.floor(Math.random() * 3); else if (q < .75) x.f = Math.floor(Math.random() * 8); else if (q < .85) x.mk = Math.floor(Math.random() * 2); else { const xi = me.tac.xi, bench = [...Array(22).keys()].filter(i => !xi.includes(i)); if (bench.length) x.sw = [xi[1 + Math.floor(Math.random() * 10)], bench[Math.floor(Math.random() * bench.length)]] } E.act({ a: 'tac', room, pid, p: x }) }
  }
  if (R.phase == 'm1' && (R.min || 0) >= 20 && !recon) { recon = true; cl.p2.drop = 2; E.listen(room, 'p3', client('p3')); st.reconexiones++ }   // p2 pierde dos vistas; p3 recarga la página
  // p4 mira el partido ajeno del 25' del primer tiempo al 20' del segundo y después vuelve al suyo
  const otro = (R.ms || []).find(m => m.a != 'p4' && m.b != 'p4'), kO = otro && R.pl[otro.a].team + '|' + R.pl[otro.b].team;
  if (R.phase == 'm1' && otro && otro.clock >= 25 && !espec) { espec = 1; cl.p4.mira = kO }
  if (espec == 1 && cl.p4.rp && otro && otro.sj && cl.p4.ep === otro.sj.ep && cl.p4.rp.h) espec = 2;
  if (R.phase == 'm2' && otro && otro.clock >= 65 && espec == 2) { espec = 3; cl.p4.mira = undefined }
  E.tickRoom(room);
  for (const p of pids) if (cl[p].ask) { cl[p].ask = false; st.pedidos++; E.act({ a: 'sj', room, pid: p, w: cl[p].mira || '' }); }
  if ((R.ms || []).length && R.ms.every(m => m.finished)) break;
}
// la huella del servidor queda en la grabación: cada reproductor la compara paso a paso
for (const p of pids) { const rp = cl[p].rp; if (rp) { st.h += rp.h; st.ok += rp.hok; if (rp.bad) console.log(p, JSON.stringify(rp.bad)) } }
console.log(JSON.stringify({ fase: R.phase, huellas: st.h, iguales: st.ok, grabaciones: st.eps.size, ajenas: st.ajenas, pedidos: st.pedidos, KB: Math.round(st.bytes / 1024) }));
ok(R.ms.every(m => m.finished), 'los dos partidos se juegan completos');
ok(st.eps.size == 4, 'una grabación por tiempo y por partido (' + st.eps.size + ')');
ok(st.h > 100 && st.ok == st.h, 'el 2D reproducido da la misma huella que el del servidor en cada minuto (' + st.ok + '/' + st.h + ')');
ok(st.dobles == 0 && st.ajenas <= 2, 'a cada jugador le llega una sola grabación, la del partido que está mirando (al cambiar, a lo sumo una vista del anterior)');
const mio = R.ms.find(m => m.a == 'p4' || m.b == 'p4');
ok(espec == 3 && cl.p4.ep === mio.sj.ep && cl.p4.rp.h > 40, 'el que mira otro partido reproduce el 2D del servidor y al volver retoma el suyo');
ok(st.pedidos >= 1, 'el jugador que perdió vistas pide la grabación completa y se pone al día');
ok(!st.bad && pids.every(p => !cl[p].rp || !cl[p].rp.bad), 'ningún reproductor se desvía (también tras perder vistas y recargar)');
ok(st.reps > 0 && st.repMov == st.reps, 'los goles se repiten y la jugada se mueve (' + st.reps + ' repeticiones)');
ok(st.repMal == 0, 'la repetición (entera, corta o salteada) deja el 2D exactamente como estaba');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? 'FALLARON ' + fails : 'Todo OK'); process.exit(fails ? 1 : 0);
