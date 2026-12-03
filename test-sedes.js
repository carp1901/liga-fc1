// Sedes neutrales (pruebas del dueño): Copa Argentina y finales usan el estadio anfitrión (escudo del dueño, o ninguno si no tiene club),
// el dato viaja en la vista (igual para todos) y se puede actualizar por temporada. node test-sedes.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true;   // la Copa Argentina personalizada existe en modo offline (carrera)
const T = new Set(); D.DIVS.forEach(d => d.teams.forEach(t => T.add(t.id)));
ok(D.VENUES.copa[2026].length === 20 && D.VENUES.copa[2026].filter(v => v.o).every(v => T.has(v.o)), 'las 20 sedes de la Copa 2026 cargadas; cada dueño es un club del juego');
ok(D.VENUES.copa[2026].filter(v => !v.o).length === 5, 'cinco sedes provinciales sin club (sin escudo)');
ok(D.venueFor('ar2:final', 2026).o === 'belgrano', 'final Primera Nacional 2026: Villagra → escudo de Belgrano');
ok(D.venueFor('ar1:apertura', 2026).o === null && D.venueFor('ar1:clausura', 2026).o === null, 'finales Apertura y Clausura 2026 en estadios provinciales (sin escudo)');
ok(D.venueFor('ar2:final', 2027).o === 'belgrano', 'sin datos de 2027 usa la última temporada cargada');
ok(JSON.stringify(D.venueFor('copa', 2026, 'a|b|0')) === JSON.stringify(D.venueFor('copa', 2026, 'a|b|0')), 'la sede de un cruce de Copa es determinista');
// sala de Copa con sede neutral: cada partido trae su sede en la vista
const teams = D.DIVS.find(d => d.id === 'ar1').teams.slice(0, 16).map(t => t.id), room = 'sede1', vw = {};
let e = E.act({ a: 'create', pid: 'p1', name: 'Uno', room, uid: 'u1', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 16, teams, fixed: 1, legs: 1, sede: 'copa', sy: 2026 } });
if (!e) e = E.act({ a: 'pick', room, pid: 'p1', team: teams[0] });
ok(!e, 'se crea una Copa Argentina con sede neutral' + (e ? ' (' + e + ')' : ''));
if (!e) {
  E.listen(room, 'p1', v => vw.p1 = v); E.CFG.fastWaits = true;
  const R = E.rooms[room]; for (let t = 0; t < 200 && !(R.ms && R.ms.length); t++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p1', v: true }); E.tickRoom(room); }
  E.tickRoom(room);
  ok(R.ms && R.ms.length && R.ms.every(m => m.vn && m.vn.n), 'cada partido de la Copa tiene su sede neutral (' + (R.ms || []).map(m => m.vn && m.vn.n).slice(0, 2).join(', ') + '…)');
  const v = vw.p1;
  ok(!!(v && v.ms && v.ms.length && v.ms.every(m => m.vn)), 'la sede viaja en la vista del partido (todos los clientes reciben la misma)');
  ok(R.ms.every(m => m.vn.o === null || T.has(m.vn.o)), 'el dueño de cada sede es un club del juego o ninguno');
  for (const k in E.rooms) clearInterval(E.rooms[k].timer); E.CFG.fastWaits = false;
}
{ const room2 = 'sede2', tm = D.DIVS.find(d => d.id === 'ar1').teams.slice(0, 16).map(t => t.id);
  let e2 = E.act({ a: 'create', pid: 'q1', name: 'Dos', room: room2, uid: 'v1', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 16, teams: tm, fixed: 1, legs: 1, sede: 'ar1:apertura', sy: 2026 } });
  if (!e2) e2 = E.act({ a: 'pick', room: room2, pid: 'q1', team: tm[0] });
  const R2 = E.rooms[room2]; E.CFG.fastWaits = true; for (let t = 0; t < 200 && !(R2 && R2.ms && R2.ms.length); t++) { if (['pre', 'lobby'].includes(R2.phase)) E.act({ a: 'ready', room: room2, pid: 'q1', v: true }); E.tickRoom(room2); }
  ok(!e2 && R2.ms.length === 8 && R2.ms.every(m => !m.vn), 'playoffs del Apertura: las rondas previas se juegan en la cancha del local (sin sede neutral)');
  for (const k in E.rooms) clearInterval(E.rooms[k].timer); E.CFG.fastWaits = false; }
// Copa AUF Uruguay: semifinales y final en cancha neutral (reglamento 2026), antes con localía
ok(D.venueFor('uy:copa', 2026, 0).n.includes('Landoni') && D.venueFor('uy:copa', 2026, 1).n.includes('Viera') && D.venueFor('uy:copa', 2026, 'final').n == 'Estadio Centenario', 'Copa AUF 2026: semifinales en Landoni y Viera, final en el Centenario');
ok(D.venueFor('uy:copa', 2027, 'final').n == 'Estadio Centenario', 'Copa AUF: sin datos de 2027 usa la última temporada cargada');
{ const tm = D.DIVS.find(d => d.id === 'uy1').teams.map(t => t.id), room3 = 'sedeuy1'; let e3 = E.act({ a: 'create', pid: 'w1', name: 'Tres', room: room3, uid: 'x1', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 16, teams: tm, fixed: 1, legs: 1, sede: 'uy:copa', sy: 2026 } });
  if (!e3) e3 = E.act({ a: 'pick', room: room3, pid: 'w1', team: tm[0] });
  ok(!e3, 'se crea una copa con sede «uy:copa»' + (e3 ? ' (' + e3 + ')' : ''));
  if (!e3) { E.CFG.fastWaits = true; const R3 = E.rooms[room3]; E.act({ a: 'skipend', room: room3, pid: 'w1', auto: 1 }); let previa = true;
    for (let t = 0; t < 300000 && !(R3.rd == 2 && R3.ms && R3.ms.length == 2); t++) { if (R3.ms && R3.ms.length > 2 && R3.ms.some(m => m.vn)) previa = false; if (['pre', 'lobby'].includes(R3.phase)) E.act({ a: 'ready', room: room3, pid: 'w1', v: true }); if (R3.phase == 'cer' || R3.phase == 'ht') E.act({ a: 'skip', room: room3, pid: 'w1' }); if (R3.phase == 'psel' || R3.phase == 'pso') { if (R3.ps) R3.ps.items.forEach(it => { it.ok = [true, true]; }); } E.tickRoom(room3); }
    ok(previa, 'octavos y cuartos de la Copa AUF con localía (sin sede neutral)');
    ok(R3.rd == 2 && R3.ms.length == 2 && R3.ms.every(m => m.vn) && R3.ms.map(m => m.vn.n).join() == [D.venueFor('uy:copa', 2026, 0).n, D.venueFor('uy:copa', 2026, 1).n].join(), 'semifinales de la Copa AUF en cancha neutral (' + R3.ms.map(m => m.vn && m.vn.n).join(' / ') + ')');
    for (const k in E.rooms) clearInterval(E.rooms[k].timer); E.CFG.fastWaits = false; } }
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
