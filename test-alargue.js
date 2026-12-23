// Alargue de 30 minutos (mano a mano contra un rival al azar): solo si los dos lo votan y el partido termina igualado. Con el motor minuto a minuto y con el 2D del
// servidor, cuya grabación tiene que reproducirse igual en el navegador. node test-alargue.js
'use strict';
let s0 = 4242; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
let T0 = 1.8e12; const realNow = Date.now; Date.now = () => T0;
const E = require('./public/engine'), M = require('./public/sim2d'), D = require('./public/data');
E.CFG.externalClock = true; E.CFG.offline = false; E.CFG.auth2dServer = false; E.CFG.Sim = M.Sim;
let fails = 0, N = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const act = (room, pid, a, b) => { const r = E.act({ a, room, pid, ...b }); return typeof r == 'string' ? r : null; };
// juega un mano a mano entero; igual=1 fuerza el empate a los 90 (y con igual=2 también a los 120) emparejando el marcador al cierre
// un gol en el mismísimo último minuto de los 90 deja el partido sin empate: en ese caso se juega otro
function juega(o) { let x; for (let k = 0; k < 6; k++) { x = juega1(o); if (!(o.igual && o.al.join() == '1,1' && !x.fases.includes('x1'))) break; } return x; }
function juega1({ al = [1, 1], igual = 1, gol = 0, sim = false, cancha = null } = {}) {
  E.CFG.auth2dServer = sim; const a = 'a' + ++N, b = 'b' + N, room = E.manoJoin({ pid: a, name: 'A' }).room, V = {}, vis = [], fases = [], cli = { L: 0, ep: null, rp: null, h: 0, ok: 0, eps: new Set(), bad: null };
  E.listen(room, a, v => { v = JSON.parse(JSON.stringify(v)); V.a = v; if (cancha) cancha(v, cli); }); E.manoJoin({ pid: b, name: 'B' }); E.listen(room, b, v => { V.b = v; });
  const r = E.rooms[room], tic = () => { T0 += 667; E.tickRoom(room); };
  act(room, a, 'mmclub', { team: 'boca' }); act(room, b, 'mmclub', { team: 'racing' }); let i = 0; while (r.phase != 'mmf' && i++ < 99) tic();
  [a, b].forEach((p, k) => { act(room, p, 'mmfil', { v: 'lirica' }); act(room, p, 'mmalg', { v: al[k] }); }); while (r.phase != 'pre' && i++ < 199) tic(); [a, b].forEach(p => act(room, p, 'ready', { v: true }));
  const info = { r, V, fases, vis, cli, minX: [], cambios: null, room, a, b }; let prev = null, golX = null;
  while (r.phase != 'end' && i++ < 6000) {
    const m = r.ms[0], p = m && m.pend; if (m && m.limit) (info.lim = info.lim || {})[r.phase] = m.limit; if (p) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; }
    if (r.ps) { act(room, a, 'pready', {}); act(room, b, 'pready', {}); (r.ps.items || []).forEach(it => { if (it.pend) { it.pend.sh = it.pend.sh || 'C'; it.pend.dv = it.pend.dv || 'L'; } }); }
    // el marcador se empareja justo antes de que se cierre el tiempo: el resto del partido corre normal
    if (m && (r.phase == 'm2' || (r.phase == 'x2' && igual == 2)) && igual) { const g = Math.max(m.ga, m.gb); m.ga = m.gb = g; }
    if (m && ((r.phase == 'fin' && !r.xt && al.join() != '1,1' && igual) || (r.phase == 'fin' && igual == 2 && r.xt))) m.ga = m.gb = Math.max(m.ga, m.gb);   // un gol en el último minuto rompería el empate buscado
    if (m && r.phase == 'm2' && !igual) { m.ga = 4; m.gb = 1; }   // diferencia amplia: un gol en el último minuto no puede empatar
    if (gol && r.phase == 'x1' && m.clock >= 95 && !golX) { golX = 1; m.ga = m.gb + 1; }
    if (gol && r.phase == 'x2') { m.ga = Math.max(m.ga, m.gb + 1); }
    tic(); if (r.phase != prev) { fases.push(r.phase); prev = r.phase; if (['x1', 'x2'].includes(r.phase)) info.inicio = (info.inicio || []).concat(r.ms[0].clock); }
    if (['x1', 'x2', 'xh'].includes(r.phase) && V.a) info.minX.push([r.phase, V.a.min, V.a.ms[0] && V.a.ms[0].min, V.a.ad]);
    if (r.phase == 'm2') info.off90 = [...m.off[0], ...m.off[1]].length + '|' + m.sb; if (r.phase == 'x1') info.x1m = r.ms[0];
  }
  info.pasos = i; return info;
}
const seq = x => x.fases.join(' ');

// --- reglas
let j = juega({ al: [1, 1], igual: 2 });
ok(/m2 xh x1 xh x2 fin awd psel pso/.test(seq(j)) && j.r.phase == 'end', 'dos votos y empate a los 90 y a los 120: alargue y penales (' + seq(j) + ')');
ok(j.inicio.join() == '90,105', 'los tiempos del alargue empiezan en 90 y en 105');
ok([1, 2].includes(j.lim.xh - 105) && j.r.res[0] && j.lim.fin > 120 && j.lim.fin <= 122, 'cada tiempo dura 15 minutos y tiene 1 o 2 de agregado (hasta ' + j.lim.xh + "' y " + j.lim.fin + "')");
ok(j.r.champ && j.r.br[0][0].pen, 'sale un ganador por penales');
{ const xh = j.minX.filter(x => x[0] == 'xh').length; ok(xh >= 12 && xh <= 18, 'hay 5 s de pausa antes y entre los dos tiempos (' + xh + ' pasos en total)'); }
j = juega({ al: [1, 1], igual: 1, gol: 1 }); ok(/xh x1 xh x2 fin/.test(seq(j)) && !/pso/.test(seq(j)) && j.r.champ == j.r.res[0].a, 'un gol en el alargue define sin penales, y no hay gol de oro: se juegan los 30 minutos');
j = juega({ al: [1, 0], igual: 1 }); ok(!/x1/.test(seq(j)) && /m2 fin awd psel/.test(seq(j)), 'un solo voto: penales directo (' + seq(j) + ')');
j = juega({ al: [0, 0], igual: 1 }); ok(!/x1/.test(seq(j)) && /psel/.test(seq(j)), 'ningún voto: penales directo');
j = juega({ al: [1, 1], igual: 0 }); ok(!/x1|psel/.test(seq(j)) && j.r.phase == 'end', 'sin empate no hay alargue ni penales');

// --- con el 2D del servidor y su grabación
const mira = (v, c) => { const m = (v.ms || [])[0]; if (!m || !m.sj || !m.sj.ops) return; const x = m.sj; if (c.ep !== x.ep) { if (c.rp) { c.h += c.rp.h; c.ok += c.rp.hok; c.bad = c.bad || c.rp.bad; } c.ep = x.ep; c.L = 0; c.rp = new M.SimReplay(M.Sim); c.eps.add(x.ep); } if (x.i0 > c.L) { c.falta = 1; return; } const e = x.i0 + x.ops.length; if (e <= c.L) return; c.rp.push(x.ops.slice(c.L - x.i0)); c.L = e; while (c.rp.advance(500) > 0); };
j = juega({ al: [1, 1], igual: 2, sim: true, cancha: mira }); const c = j.cli; c.h += c.rp.h; c.ok += c.rp.hok; c.bad = c.bad || c.rp.bad;
ok(/m1 ht m2 xh x1 xh x2 fin/.test(seq(j)), 'con el 2D del servidor también se juega el alargue (' + seq(j) + ')');
ok(c.eps.size == 4, 'una grabación por tiempo: cuatro (' + c.eps.size + ')');
ok(c.h >= 115 && c.h == c.ok && !c.bad, 'el navegador reproduce el mismo 2D minuto a minuto, alargue incluido (' + c.ok + '/' + c.h + ')' + (c.bad ? JSON.stringify(c.bad) : ''));
ok(c.rp.S.secondHalf === true && c.rp.S.clk > 0, 'en el segundo tiempo del alargue los equipos están cambiados de lado');
{ const m = j.x1m; ok(m.sb[0] <= 5 && m.sb[1] <= 5, 'no se suma un cambio: siguen siendo 5 en todo el partido'); }

// --- los demás modos no se enteran
{ E.CFG.auth2dServer = false; E.act({ a: 'create', pid: 'h1', name: 'H', room: 'dos1', uid: 'h1', cfg: { div: 'ar1', fmt: 'copa', n: 2 } }); E.act({ a: 'join', pid: 'h2', name: 'I', room: 'dos1', uid: 'h2' }); act('dos1', 'h1', 'pick', { team: 'boca' }); act('dos1', 'h2', 'pick', { team: 'river' }); const r = E.rooms.dos1, f = []; let i = 0;
  while (r.phase != 'end' && i++ < 3000) { if (r.phase == 'pre') ['h1', 'h2'].forEach(p => act('dos1', p, 'ready', { v: true })); const m = r.ms[0]; if (m && r.phase == 'm2') m.ga = m.gb = 1; if (m && m.pend) { m.pend.sh = m.pend.sh || '-'; m.pend.dv = m.pend.dv || '-'; } if (r.ps) ['h1', 'h2'].forEach(p => act('dos1', p, 'pready', {})); T0 += 667; E.tickRoom('dos1'); if (f[f.length - 1] != r.phase) f.push(r.phase); }
  ok(!f.some(p => /^x/.test(p)) && f.includes('pso'), 'la sala privada de 2 con código sigue yendo directo a los penales (' + f.join(' ') + ')'); }
Date.now = realNow; console.log(fails ? fails + ' fallas' : 'todo bien'); process.exit(fails ? 1 : 0);
