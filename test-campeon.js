// Escena de campeón: nombre de la competición (el mismo que guarda el palmarés), título conseguido y clave del torneo en la vista. node test-campeon.js
'use strict';
const E = require('./public/engine'), { DIVS, CUPS } = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
// compName debe dar lo mismo que armaba regTitle antes de extraerlo
const viejo = c => { const cup = c.cup ? CUPS.find(x => 'cup:' + x.id == c.div) : null, dv = cup ? null : DIVS.find(d => d.id == c.div); return cup ? cup.title : dv ? dv.name : (c.div == 'all' ? 'Todas las divisiones' : c.div == 'custom' ? (c.fixed ? 'Copa Argentina' : c.real ? 'Clásico realista' : 'Clásico personalizado') : String(c.div)) };
const casos = [{ div: 'ar1' }, { div: 'ar3' }, { div: 'uy1' }, { div: 'all' }, { div: 'custom', fixed: 1 }, { div: 'custom', real: 1 }, { div: 'custom' }, { div: 'cup:' + CUPS[0].id, cup: CUPS[0].title }, { div: 'raro' }];
ok(casos.every(c => E.compName(c) === viejo(c)), 'compName coincide con el nombre que guardaba el palmarés en ' + casos.length + ' tipos de torneo');
ok(E.titleName({ div: 'ar1', fmt: 'liga1' }) === 'Campeón de Primera División', 'título de liga: ' + E.titleName({ div: 'ar1', fmt: 'liga1' }));
ok(E.titleName({ div: 'custom', fixed: 1, fmt: 'copa' }) === 'Campeón de la Copa Argentina', 'título de copa: ' + E.titleName({ div: 'custom', fixed: 1, fmt: 'copa' }));
ok(E.titleName(null, 'tor0') === 'Campeón del Apertura' && E.titleName(null, 'tor1') === 'Campeón del Clausura' && E.titleName(null, 'anual') === 'Campeón de la Tabla Anual', 'Apertura, Clausura y Tabla Anual');
ok(/liga y playoffs/.test(E.titleName({ div: 'ar1', fmt: 'copa', displayFmt: 'mixto' })), 'mixto: ' + E.titleName({ div: 'ar1', fmt: 'copa', displayFmt: 'mixto' }));
// ct (clave del torneo) solo en la vista de una sala terminada
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
const teams = DIVS.find(d => d.id === 'ar1').teams.slice(0, 16).map(t => t.id), room = 'campeon1';
let e = E.act({ a: 'create', pid: 'p0', name: 'Uno', room, uid: 'u0', off: 1, cfg: { div: 'custom', fmt: 'copa', n: 16, teams, fixed: 1, legs: 1 } });
if (!e) e = E.act({ a: 'pick', room, pid: 'p0', team: teams[0] }); if (e) throw new Error(e);
let V = null; E.listen(room, 'p0', x => { V = x });
const R = E.rooms[room]; for (let t = 0; t < 200 && !(R.ms && R.ms.length); t++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p0', v: true }); E.tickRoom(room); }
E.tickRoom(room); ok(V && V.phase !== 'end' && V.ct === undefined, 'sin ct mientras el torneo sigue');
E.copaFast(room); ok(R.phase === 'end' && !!R.champ, 'la copa termina con campeón');
E.act({ a: 'pause', room, pid: 'p0', v: 1 }); E.tickRoom(room); ok(V && V.phase === 'end' && V.ct === R.tid, 'ct = id del torneo en la fase final');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
