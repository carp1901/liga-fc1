// Velocidad máxima según la cantidad de partidos con 2D en el servidor: node test-velocidad-sala.js
'use strict';
const E = require('./public/engine'), { Sim } = require('./public/sim2d'), { DIVS } = require('./public/data');
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.Sim = Sim;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++ };
const T = DIVS.filter(d => d.ok).flatMap(d => d.teams.map(t => t.id)); let nro = 0;
function sala(n, fmt, max, spd) {
  E.CFG.srvMax = max; const room = 'vel' + (++nro), vs = {}, P = Array.from({ length: n }, (_, i) => 'p' + i);
  P.forEach((p, i) => { const e = E.act(i ? { a: 'join', room, pid: p, name: p, uid: 'u' + i } : { a: 'create', room, pid: p, name: p, uid: 'u0', cfg: { div: 'all', fmt, n } }); if (e) throw new Error(e); E.listen(room, p, v => { vs[p] = v }) });
  P.forEach((p, i) => { const e = E.act({ a: 'pick', room, pid: p, team: T[i] }); if (e) throw new Error(e) });
  E.act({ a: 'speed', room, pid: 'p0', v: spd }); E.tickRoom(room); return { R: E.rooms[room], vs, room };
}
for (const [n, fmt, max, w, x] of [[4, 'liga1', 16, 5, 5], [8, 'liga1', 16, 5, 3], [16, 'liga1', 16, 5, 2], [20, 'liga1', 16, 5, 2], [32, 'copa', 16, 5, 1], [32, 'copa', 2, 5, 5], [20, 'liga1', 16, 1, 1], [20, 'liga1', 16, .5, .5]]) {
  const { R, vs } = sala(n, fmt, max, w); ok(R.spd === x && vs.p0.spd === x && vs.p0.smax === ({ 4: 5, 8: 3, 16: 2, 20: 2, 32: max > 2 ? 1 : 5 })[n], `${n} personas, tope ${max}: pide x${w} y corre a x${R.spd} (esperado x${x}, máximo ${vs.p0.smax})`);
}
{ const { R, room } = sala(32, 'copa', 16, 5), todos = R.alive.slice(), v = [];
  for (const q of [16, 8, 4]) { R.alive = todos.slice(0, q); E.tickRoom(room); v.push(R.spd) }
  ok(v.join() === '3,3,5' || v.join() === '2,3,5', 'en el mata-mata la velocidad sube sola con cada ronda (' + v.join(', ') + ')');
  E.act({ a: 'speed', room, pid: 'p5', v: 1 }); ok(R.spd === 5, 'solo el anfitrión la cambia');
  const c = E.loadRoom && E.saveRoom(room); ok(!c || (typeof c == 'string' ? c : JSON.stringify(c)).includes('spdW'), 'la velocidad elegida se guarda con la sala'); }
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
