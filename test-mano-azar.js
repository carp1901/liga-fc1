// Mano a mano contra un rival al azar (Online › Unirse): emparejamiento, elección de club, sorteo del estadio neutral, filosofía y voto del alargue,
// pretemporada, abandonos y revancha, sobre el motor. node test-mano-azar.js
'use strict';
let s0 = 777; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
let T0 = 1.8e12; const realNow = Date.now; Date.now = () => T0;   // hora simulada: los plazos del modo son de hora real
const E = require('./public/engine'), D = require('./public/data');
E.CFG.externalClock = true; E.CFG.offline = false; E.CFG.auth2dServer = false;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const cierres = [], abandonos = []; E.CFG.onCareer = o => cierres.push(...o); E.CFG.onAbandon = (u, c) => abandonos.push([u, c]);
let N = 0; const V = {};
const oye = (room, pid) => { V[pid] = null; E.listen(room, pid, v => { V[pid] = JSON.parse(JSON.stringify(v)); }); };
const corta = (room, pid) => E.listen(room, pid, null);
const act = (room, pid, a, b) => { const r = E.act({ a, room, pid, ...b }); return typeof r == 'string' ? r : null; };
const tic = (room, ms = 667) => { T0 += ms; if (E.rooms[room]) E.tickRoom(room); };
const hasta = (room, f, tope = 4000) => { let i = 0; while (E.rooms[room] && !f(E.rooms[room]) && i++ < tope) tic(room); return E.rooms[room]; };
function par(uids = true) { const a = 'a' + ++N, b = 'b' + N, u = uids ? { [a]: 'ua' + N, [b]: 'ub' + N } : {};
  const x = E.manoJoin({ pid: a, name: 'Ana', uid: u[a] }); oye(x.room, a); const y = E.manoJoin({ pid: b, name: 'Beto', uid: u[b] }); oye(y.room, b); return { room: x.room, room2: y.room, a, b, u, r: E.rooms[x.room] }; }
function hastaPre(g, ca = 'boca', cb = 'river', al = [0, 0]) { act(g.room, g.a, 'mmclub', { team: ca }); act(g.room, g.b, 'mmclub', { team: cb }); hasta(g.room, r => r.phase == 'mmf');
  [g.a, g.b].forEach((p, i) => { act(g.room, p, 'mmfil', { v: 'ofensiva' }); act(g.room, p, 'mmalg', { v: al[i] }); }); return hasta(g.room, r => r.phase == 'pre'); }
const listos = g => { act(g.room, g.a, 'ready', { v: true }); act(g.room, g.b, 'ready', { v: true }); };

// --- 1. emparejamiento
let g = par();
ok(g.room == g.room2 && /^mm[a-z0-9]{3,10}$/.test(g.room), 'dos personas quedan en la misma sala (' + g.room + ')');
ok(g.r.phase == 'mmc' && V[g.a].mm.riv.n == 'Beto' && V[g.b].mm.riv.n == 'Ana', 'al aparecer el rival empieza la elección de club, y cada uno ve el nombre del otro');
const x3 = E.manoJoin({ pid: 'c1', name: 'Ceci', uid: 'uc' }); oye(x3.room, 'c1');
ok(x3.room != g.room && E.rooms[x3.room].phase == 'mmq', 'la tercera persona espera en otra sala');
ok(E.manoJoin({ pid: 'c2', name: 'Ceci', uid: 'uc' }).room != x3.room, 'la misma cuenta desde otro navegador no se empareja con sí misma');
ok(E.manoJoin({ pid: 'c1', name: 'Ceci', uid: 'uc' }).room == x3.room, 'volver a tocar el botón devuelve la sala en la que ya estabas');
ok(E.mano({ op: 'join', room: x3.room, pid: 'c9', uid: 'uc' }).propio === 1, 'el Worker también recibe el aviso de «misma cuenta»');
for (const k in E.rooms) if (k != g.room) hasta(k, r => r.closed);
ok(E.rooms[x3.room].closed == 'sinrival' && V.c1.closed == 'sinrival', 'a los 2 minutos sin rival se corta la búsqueda');
{ const t = E.manoJoin({ pid: 'd1', name: 'Dani' }); oye(t.room, 'd1'); const t0 = T0; hasta(t.room, r => r.closed); ok(Math.abs(T0 - t0 - 120000) < 1500, 'la espera dura 2 minutos de reloj (' + Math.round((T0 - t0) / 1000) + ' s)'); }
{ const t = E.manoJoin({ pid: 'd2', name: 'Dani' }); oye(t.room, 'd2'); corta(t.room, 'd2'); tic(t.room, 6000); const u = E.manoJoin({ pid: 'd3', name: 'Eze' }); ok(u.room != t.room, 'no te empareja con alguien que se desconectó'); oye(u.room, 'd3'); act(u.room, 'd3', 'quit'); ok(E.rooms[u.room].closed == 'cancelada', 'cancelar la búsqueda cierra la sala'); hasta(t.room, r => r.closed); }

// --- 2. club
act(g.room, g.a, 'quit'); g = par();
ok(act(g.room, g.a, 'mmclub', { team: 'noexiste' }) == 'Club inválido', 'club inválido rechazado');
ok(!act(g.room, g.a, 'mmclub', { team: 'uy_nacional' }) && V[g.b].mm.riv.t == 'uy_nacional', 'se puede elegir un club uruguayo y el rival lo ve');
ok(act(g.room, g.b, 'mmclub', { team: 'uy_nacional' }) == 'Equipo ocupado', 'el mismo club no se repite');
ok(!act(g.room, g.a, 'mmclub', { team: 'boca' }) && g.r.phase == 'mmc', 'se puede cambiar mientras falta el rival');
ok(act(g.room, g.a, 'mmfil', { v: 'ofensiva' }) != null, 'todavía no se elige filosofía');
act(g.room, g.b, 'mmclub', { team: 'river' });
ok(g.r.phase == 'mms' && g.r.mm.vn && g.r.mm.vn.n, 'con los dos clubes elegidos se pasa al sorteo del estadio (' + g.r.mm.vn.n + ')');
ok(act(g.room, g.a, 'mmclub', { team: 'racing' }) != null, 'después ya no se cambia de club');
{ const q = par(), t0 = T0; act(q.room, q.a, 'mmclub', { team: 'lanus' }); hasta(q.room, r => r.phase != 'mmc'); const tb = q.r.pl[q.b].team;
  ok(q.r.phase == 'mms' && q.r.pl[q.a].team == 'lanus' && D.TM[tb] && tb != 'lanus' && Math.abs(T0 - t0 - 20000) < 1500, 'al vencer los 20 s, a quien no eligió le toca un club libre al azar (' + tb + ')'); act(q.room, q.a, 'quit'); }

// --- 3. estadio
{ const ids = D.DIVS.flatMap(d => d.teams.map(t => t.id)); let mal = 0, n = 0; const sale = new Set();
  for (let i = 0; i < 6000; i++) { const a = ids[Math.floor(Math.random() * ids.length)], b = ids[Math.floor(Math.random() * ids.length)]; if (a == b) continue; const L = D.sedesPara(a, b), v = L[Math.floor(Math.random() * L.length)]; n++; sale.add(v.p + v.n);
    if (!v || [a, b].some(t => v.u.includes(t) || (D.paisDe(t) == v.p && D.canchaDe(t) == v.n)) || ![D.paisDe(a), D.paisDe(b)].includes(v.p) || (D.paisDe(a) == D.paisDe(b) && v.p != D.paisDe(a))) mal++; }
  ok(mal == 0, 'nunca toca la cancha de un participante ni un estadio de otro país (' + n + ' sorteos)'); ok(sale.size > 150, 'puede tocar cualquier estadio del juego (' + sale.size + ' distintos)');
  const comp = D.sedes().filter(v => v.u.length > 1); ok(comp.every(v => v.u.every(t => !D.sedesPara(t, t == 'boca' ? 'river' : 'boca').includes(v))), 'una cancha compartida no le toca a ninguno de los que la usan (' + comp.length + ' compartidas)');
  const K = new Set(Object.keys(D.TM));   // incluye los archivados: las carreras guardadas los siguen usando
  ok([...Object.keys(D.ESTADIOS), ...Object.keys(D.ESTADIOS_USO)].every(k => K.has(k)) && Object.keys(D.ESTADIOS).length >= 190, 'el listado de estadios usa clubes que existen y cubre casi todos (' + Object.keys(D.ESTADIOS).length + ')');
  ok(D.VENUES.copa[2026].filter(v => v.o).every(v => D.canchaDe(v.o) === v.n), 'cada estadio se llama igual que en la Copa Argentina');
  ok(D.sedes().filter(v => /Fortín/.test(v.n)).length == 2 && D.sedes().filter(v => /Parque Artigas/.test(v.n)).length == 2, 'canchas distintas con el mismo nombre no se mezclan');
  const mix = D.sedesPara('boca', 'uy_nacional'); ok(mix.some(v => v.p == 'ar') && mix.some(v => v.p == 'uy'), 'un argentino contra un uruguayo puede jugar en cualquiera de los dos países'); }

// --- 4. filosofía y voto del alargue
{ const q = par(); act(q.room, q.a, 'mmclub', { team: 'racing' }); act(q.room, q.b, 'mmclub', { team: 'velez' }); const t0 = T0; hasta(q.room, r => r.phase == 'mmf'); ok(Math.abs(T0 - t0 - 6000) < 1500, 'el sorteo del estadio dura 6 s'); act(q.room, q.a, 'quit'); hasta(g.room, r => r.phase == 'mmf'); }
act(g.room, g.b, 'mmfil', { v: 'rustica' });
ok(V[g.a].mm.otro.e === true && V[g.a].mm.otro.f == null && !JSON.stringify(V[g.a]).includes('"rustica"'), 'la filosofía del rival no viaja en la vista: solo que ya eligió');
ok(V[g.b].mm.yo.f == 'rustica', 'la propia sí se ve');
act(g.room, g.b, 'mmalg', { v: 1 }); ok(V[g.a].mm.otro.a === 1, 'el voto del alargue del rival se ve');
act(g.room, g.a, 'mmalg', { v: 0 }); act(g.room, g.a, 'mmfil', { v: 'ofensiva' });
ok(!g.r.mm.rev && g.r.mm.dif === 1, 'si no coinciden, quedan unos segundos para que alguno cambie');
act(g.room, g.a, 'mmalg', { v: 1 }); ok(g.r.mm.rev === 1 && g.r.ext === true, 'cuando coinciden se revela enseguida, con alargue');
ok(V[g.a].mm.otro.f == 'rustica', 'en la revelación se ve la filosofía del rival');
ok(act(g.room, g.a, 'mmfil', { v: 'lirica' }) != null, 'revelada, ya no se cambia');
{ const q = par(); hastaPre(q, 'racing', 'independiente', [1, 0]); ok(q.r.ext === false, 'un solo voto por el alargue: penales directo'); act(q.room, q.a, 'quit');
  const z = par(); act(z.room, z.a, 'mmclub', { team: 'racing' }); act(z.room, z.b, 'mmclub', { team: 'velez' }); hasta(z.room, r => r.phase == 'mmf'); act(z.room, z.a, 'mmalg', { v: 1 }); const t0 = T0; hasta(z.room, r => r.phase == 'pre');
  ok(z.r.ext === false && [z.a, z.b].every(p => D.PHIL_OPTS.includes(z.r.pl[p].phil)) && Math.abs(T0 - t0 - 23000) < 2500, 'sin elegir en 20 s: filosofía al azar y solo penales'); act(z.room, z.a, 'quit'); }

// --- 5. pretemporada
hasta(g.room, r => r.phase == 'pre'); ok(g.r.phase == 'pre' && g.r.t > 110, 'sigue la pretemporada de 2 minutos');
ok(act(g.room, g.a, 'phil', { v: 'lirica' }) != null && g.r.pl[g.a].phil == 'ofensiva', 'la filosofía ya no se cambia en la pretemporada');
act(g.room, g.a, 'tac', { p: { phil: 'rustica' } }); ok(g.r.pl[g.a].phil == 'ofensiva', 'tampoco por la táctica');
{ const xi = g.r.pl[g.a].tac.xi.slice(), b = [...Array(22).keys()].find(i => !xi.includes(i) && i > 1); act(g.room, g.a, 'tac', { p: { sw: [xi[10], b] } }); act(g.room, g.a, 'tac', { p: { st: 2 } });
  act(g.room, g.a, 'ready', { v: true }); ok(g.r.phase == 'pre', 'con uno solo listo no arranca'); act(g.room, g.b, 'ready', { v: true });
  ok(g.r.phase == 'cer' && g.r.pl[g.a].tac.xi.includes(b) && g.r.pl[g.a].tac.st === 2, 'con los dos listos arranca, con el once y la táctica elegidos'); }
ok(g.r.ms.length == 1 && g.r.ms[0].vn.n == g.r.mm.vn.n && V[g.a].ms[0].vn.n == g.r.mm.vn.n, 'el partido se juega en el estadio sorteado');
{ const q = par(); hastaPre(q); const t0 = T0; hasta(q.room, r => r.phase != 'pre'); ok(q.r.phase == 'cer' && Math.abs(T0 - t0 - 120000) < 3000, 'si no tocan «listo», arranca a los 2 minutos (' + Math.round((T0 - t0) / 1000) + ' s)'); act(q.room, q.a, 'quit'); }
{ const q = par(); hastaPre(q); const ab = abandonos.length; act(q.room, q.a, 'quit'); ok(q.r.closed == 'rival' && V[q.b].closed == 'rival' && abandonos.length == ab, 'salir en la pretemporada avisa al rival y no cuenta como abandono');
  const z = par(); hastaPre(z); corta(z.room, z.a); tic(z.room, 29000); ok(!z.r.closed, 'desconectado menos de 30 s, se lo espera'); tic(z.room, 2000); ok(z.r.closed == 'rival' && abandonos.length == ab, 'desconectado más de 30 s en la pretemporada: se cierra sin abandono'); }

// --- 6. partido, resultado e historial
hasta(g.room, r => r.phase == 'end');
ok(g.r.phase == 'end' && ['boca', 'river'].includes(g.r.champ), 'el partido se juega hasta el final y hay un ganador (' + g.r.champ + ')');
{ const mios = cierres.filter(o => o.tid == g.r.tid); ok(mios.length == 2 && mios.every(o => o.origen == 'aleatoria') && mios.some(o => /Ganó/.test(o.resultado)) && mios.some(o => /Perdió/.test(o.resultado)), 'queda en el historial de los dos, con origen «aleatoria»'); }

// --- 7. revancha
{ const vn = g.r.mm.vn.n, tid = g.r.tid; act(g.room, g.a, 'rematch', { v: true }); act(g.room, g.b, 'rematch', { v: true }); if (g.r.phase == 'end') hasta(g.room, r => r.phase != 'end', 40);
  ok(g.r.phase == 'mms' && g.r.pl[g.a].team == 'boca' && g.r.pl[g.b].team == 'river' && g.r.tid != tid, 'la revancha mantiene los clubes y vuelve al sorteo del estadio (' + vn + ' → ' + g.r.mm.vn.n + ')');
  ok(g.r.pl[g.a].phil == null && !Object.keys(g.r.mm.alg).length && !g.r.xt, 'se vuelve a elegir filosofía y a votar el alargue'); hasta(g.room, r => r.phase == 'mmf'); }

// --- 8. abandonos
{ const q = par(); hastaPre(q, 'boca', 'racing'); listos(q); hasta(q.room, r => r.phase == 'm1' && r.min > 10); const n = cierres.length, ab = abandonos.length; act(q.room, q.a, 'quit');
  ok(q.r.phase == 'end' && q.r.champ == 'racing' && V[q.b].wo.t == 'boca', 'salir con el partido empezado: gana el rival y termina ahí');
  ok(abandonos.length == ab + 1 && abandonos[ab][0] == q.u[q.a], 'cuenta como abandono de quien se fue');
  const c = cierres.slice(n); ok(c.length == 2 && c.some(o => o.resultado == 'Ganó por abandono') && c.some(o => o.resultado == 'Perdió por abandono'), 'queda en el historial de los dos');
  ok(act(q.room, q.b, 'rematch', { v: true }) != null && q.r.phase == 'end', 'no hay revancha tras un abandono');
  const z = par(); hastaPre(z, 'boca', 'racing'); listos(z); hasta(z.room, r => r.phase == 'm1' && r.min > 5); corta(z.room, z.b); for (let i = 0; i < 28 && z.r.phase != 'end'; i++) tic(z.room, 1000); ok(z.r.phase != 'end', 'desconectado menos de 30 s, el partido sigue'); for (let i = 0; i < 4; i++) tic(z.room, 1000); ok(z.r.phase == 'end' && z.r.champ == 'boca', 'a los 30 s de desconexión gana el que quedó');
  const w = par(); hastaPre(w, 'boca', 'racing'); listos(w); hasta(w.room, r => r.phase == 'm1' && r.min > 5); const n2 = cierres.length; corta(w.room, w.a); corta(w.room, w.b); for (let i = 0; i < 33 && !w.r.closed; i++) tic(w.room, 1000); ok(w.r.closed == 'anulada' && cierres.length == n2, 'si se cayeron los dos, se anula sin resultado'); }

// --- 9. lo demás sigue igual
E.act({ a: 'create', pid: 'h1', name: 'H', room: 'normal1', cfg: { div: 'ar1', fmt: 'copa', n: 4 } }); ok(!E.rooms.normal1.mm && E.act({ a: 'mmclub', room: 'normal1', pid: 'h1', team: 'boca' }), 'las acciones del modo no existen en las demás salas');
ok(E.saveRoom(g.room).mm && (() => { const j = JSON.parse(JSON.stringify(E.saveRoom(g.room))); E.removeRoom(g.room); E.loadRoom(g.room, j); oye(g.room, g.a); oye(g.room, g.b); const r = E.rooms[g.room]; hasta(g.room, q => q.phase == 'pre'); return r.phase == 'pre'; })(), 'la sala guardada y restaurada sigue desde donde estaba');
Date.now = realNow; console.log(fails ? fails + ' fallas' : 'todo bien'); process.exit(fails ? 1 : 0);
