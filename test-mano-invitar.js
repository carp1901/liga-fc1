// Mano a mano con un amigo: la sala queda reservada para la cuenta invitada. Aceptar, rechazar, vencer, cancelar, terceros y vista sin ids. node test-mano-invitar.js
'use strict';
let T0 = 1.8e12; Date.now = () => T0;
const E = require('./public/engine'); E.CFG.externalClock = true; E.CFG.offline = false; E.CFG.auth2dServer = false;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const V = {}, oye = (room, pid) => E.listen(room, pid, v => { V[pid] = JSON.parse(JSON.stringify(v)); }), tic = (room, ms = 667) => { T0 += ms; if (E.rooms[room]) E.tickRoom(room); };
let N = 0; const abre = () => { const room = 'mminv' + String(++N).padStart(5, '0'), pid = 'pidana' + N; const r = E.mano({ op: 'create', room, pid, name: 'Ana', uid: 501, inv: { uid: 502, n: 'Beto' } }); oye(room, pid); return { room, pid, r }; };

let g = abre(); ok(g.r.room === g.room && V[g.pid].phase === 'mmq' && V[g.pid].mm.inv === 'Beto' && V[g.pid].mm.l === 180000, 'quien invita espera 3 minutos y ve el nombre del amigo');
ok(!/"uid"|501|502/.test(JSON.stringify(V[g.pid])), 'la vista no lleva los números de cuenta');
ok(E.mano({ op: 'join', room: g.room, pid: 'pidx', name: 'X', uid: 999 }).error && E.mano({ op: 'join', room: g.room, pid: 'pidx', name: 'X' }).error, 'otra cuenta o un invitado no entran');
const az = E.manoJoin({ pid: 'pidazar', name: 'Azar', uid: 502 }); ok(az.room !== g.room, 'buscar rival al azar nunca cae en una sala reservada, ni con la cuenta invitada'); E.removeRoom(az.room);
ok(E.mano({ op: 'rechazo', room: g.room, pid: 'pidx', uid: 999 }).error && !E.rooms[g.room].closed, 'otra cuenta no puede rechazar por vos');
ok(E.mano({ op: 'join', room: g.room, pid: 'pidbeto', name: 'Beto', uid: 502 }).room === g.room, 'el amigo invitado entra'); oye(g.room, 'pidbeto');
ok(V[g.pid].phase === 'mmc' && V[g.pid].mm.riv.n === 'Beto' && V.pidbeto.mm.riv.n === 'Ana' && !JSON.stringify(V.pidbeto).includes(g.pid), 'los dos pasan a elegir club y no se ve el id del otro');
ok(!E.mano({ op: 'rechazo', room: g.room, pid: 'pidbeto', uid: 502 }).error && !E.rooms[g.room].closed, 'rechazar tarde no corta un mano a mano que ya empezó');
E.act({ a: 'mmclub', room: g.room, pid: g.pid, team: 'racing' }); E.act({ a: 'mmclub', room: g.room, pid: 'pidbeto', team: 'river' });
ok(E.rooms[g.room].phase === 'mms' && V[g.pid].mm.inv === 'Beto', 'después del sorteo del estadio se sigue sabiendo que es una invitación');
E.act({ a: 'quit', room: g.room, pid: 'pidbeto' }); ok(V[g.pid].closed === 'rival' && V[g.pid].mm.riv.n === 'Beto', 'si el amigo se va antes de jugar, la sala se cierra y se sabe quién fue'); E.removeRoom(g.room);

g = abre(); E.mano({ op: 'rechazo', room: g.room, pid: 'x', uid: 502 }); ok(V[g.pid].closed === 'rechazo', 'si rechaza, quien invitó se entera'); ok(E.mano({ op: 'join', room: g.room, pid: 'pidbeto', name: 'Beto', uid: 502 }).error, 'después de rechazar ya no se puede entrar'); E.removeRoom(g.room);
g = abre(); for (let i = 0; i < 170; i++) tic(g.room, 1000); ok(!E.rooms[g.room].closed, 'a los 170 s todavía espera'); for (let i = 0; i < 12; i++) tic(g.room, 1000); ok(V[g.pid].closed === 'sinrival', 'a los 3 minutos vence'); E.removeRoom(g.room);
g = abre(); E.act({ a: 'quit', room: g.room, pid: g.pid }); ok(V[g.pid].closed && E.mano({ op: 'join', room: g.room, pid: 'pidbeto', name: 'Beto', uid: 502 }).error, 'si quien invitó cancela, aceptar ya no entra');
console.log(fails ? '\n' + fails + ' FALLA(S)' : '\nTodo OK'); process.exit(fails ? 1 : 0);
