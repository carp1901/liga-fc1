// Guardado de una sala (saveRoom/loadRoom, lo usa el Durable Object): no pierde datos del juego y pesa poco.
// - 'res' es también la resistencia de cada jugador (at.res) y los resultados de la última fecha (r.res): se guardan.
// - sqc (caché de planteles) no se guarda: al restaurar se rearma igual.
// node test-guardado-sala.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
const T = D.DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);
const conMix = (r, f) => { D.setMix(!!(r.cfg && r.cfg.mix) || r.offline === false); try { return f(); } finally { D.setMix(false); } };

function sala(room, cfg) {
  let e = E.act({ a: 'create', pid: 'p0', name: 'Yo', room, uid: 'u0', cfg }); if (!e) e = E.act({ a: 'pick', room, pid: 'p0', team: T[0] }); if (!e) e = E.act({ a: 'startnow', room, pid: 'p0' });
  if (e) throw new Error(e); return E.rooms[room];
}
function paso(room) { const R = E.rooms[room]; if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p0', v: true }); for (const m of R.ms || []) { const p = m.pend; if (p && p.id != null) { p.sh = p.sh || 'C'; p.dv = p.dv || 'L' } } E.tickRoom(room); }

// ---- Liga online de 20 a dos ruedas: guardar a mitad de torneo y restaurar ----
const R = sala('gsa1', { div: 'ar1', fmt: 'liga2', n: 20 });
for (let t = 0; t < 4e6 && !(R.phase === 'lobby' && R.round >= 3); t++) paso('gsa1');
ok(R.phase === 'lobby' && R.round >= 3, 'la liga llega a la fecha ' + R.round);
const snap = JSON.parse(JSON.stringify(E.saveRoom('gsa1')));
ok(!('sqc' in snap), 'el estado guardado no trae la caché de planteles');
ok(Array.isArray(snap.res) && snap.res.length === 10, 'se guardan los resultados de la última fecha (r.res: ' + (snap.res || []).length + ' partidos)');
ok(JSON.stringify(snap).indexOf('"res":') >= 0 && snap.pl.p0 && !('cb' in snap.pl.p0), 'la conexión del jugador no se guarda; los datos llamados res sí');
E.loadRoom('gsa2', snap); const Z = E.rooms.gsa2;
let iguales = 0, total = 0, conRes = 0;
for (const team of Object.keys(R.sqc || {})) {
  const vivo = JSON.stringify(R.sqc[team]), otra = conMix(Z, () => JSON.stringify(E.squadOf('gsa2', team)));
  total++; if (vivo === otra) iguales++; if (E.squadOf('gsa2', team).every(x => x.at && Number.isFinite(x.at.res))) conRes++;
}
ok(total === 20 && iguales === total, 'al restaurar, los planteles se rearman iguales (' + iguales + '/' + total + ')');
ok(conRes === total, 'todos los jugadores conservan la resistencia (at.res) después de restaurar');
E.removeRoom('gsa2');

// ---- Al terminar, el estado entra holgado en el almacenamiento de la sala ----
for (let t = 0; t < 4e6 && R.phase !== 'end'; t++) paso('gsa1');
const kb = JSON.stringify(E.saveRoom('gsa1')).length / 1024;
ok(R.phase === 'end' && kb < 300, 'liga de 20 a dos ruedas terminada: ' + kb.toFixed(0) + ' KB guardados (< 300 KB; antes ~660 KB con la caché)');

// ---- Restaurar en el medio de un partido: sigue y termina igual que una sala que nunca se guardó ----
const C = sala('gsb1', { div: 'ar1', fmt: 'liga1', n: 4 });
for (let t = 0; t < 4e6 && !(C.phase === 'live' || (C.ms && C.ms.some(m => m.min > 30))); t++) paso('gsb1');
const mid = JSON.parse(JSON.stringify(E.saveRoom('gsb1'))); E.removeRoom('gsb1'); E.loadRoom('gsb1', mid);
const C2 = E.rooms.gsb1; for (let t = 0; t < 4e6 && C2.phase !== 'end'; t++) paso('gsb1');
ok(C2.phase === 'end' && C2.champ, 'una sala restaurada en pleno partido termina el torneo (campeón: ' + C2.champ + ')');

console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK');
process.exit(fails ? 1 : 0);
