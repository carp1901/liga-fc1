// «Continuar» en una sesión nueva: se cargan los planteles de la carrera y un once guardado que ya no coincide con el plantel no rompe la fecha.
// node test-continuar-carrera.js
'use strict';
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const abre = (car, room) => { const e = E.act({ a: 'create', off: 1, speed: 100, room, pid: 'yo', name: 'Yo', cfg: E.careerCfg(car) }) || E.act({ a: 'pick', room, pid: 'yo', team: car.me.club }); if (e) throw Error(e); return E.rooms[room]; };
const fecha = R => { const h = R.round + 1; for (let i = 0; i < 5e4 && R.round < h && !R.broken; i++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: R.code, pid: 'yo', v: true }); if (R.phase == 'cer' || R.phase == 'ht') E.act({ a: 'skip', room: R.code, pid: 'yo' }); E.tickRoom(R.code); } return R.round == h && !R.broken; };
const nombres = q => q.map(x => x.n).join('|');
if (process.argv[2]) {   // sesión nueva: otro proceso, con los planteles originales del juego
  for (const { k, car, s } of JSON.parse(fs.readFileSync(process.argv[2]))) {
    const r = E.careerOpen(car, s, { pid: 'yo', speed: 100 }), R = E.rooms[r.code];
    ok(!r.error && r.car && r.car.rosters && Object.keys(r.car.rosters).every(id => nombres(D.squad(id)) == nombres(r.car.rosters[id])), k + ': al continuar se usan los planteles de la carrera');
    ok(R.order.every(p => { const t = R.pl[p].tac, q = D.squad(R.pl[p].team); return new Set(t.xi).size == 11 && t.xi.every(i => q[i]) && q[t.xi[0]].p == 'POR' && t.xi.includes(t.cap); }), k + ': los once quedan válidos, con arquero y capitán');
    ok(fecha(R), k + ': la fecha se juega entera');
  }
  process.exit(fails ? 1 : 0);
}
const L = [], guarda = (k, car, R, f) => { const o = { k, car: JSON.parse(JSON.stringify(car)), s: E.snapshot(R.code) }; if (f) f(o); L.push(o); };
for (const [lg, club] of [['ar', 'lanus'], ['uy', 'uy_penarol']]) {
  const car = E.realNew({ lg: lg == 'uy' ? 'uy' : undefined, me: { club } }), R = abre(car, 'co' + lg);
  // planteles distintos de los originales: un club perdió jugadores y otro sumó
  const otro = car.cats[0].teams.find(t => t != club), a = car.rosters[otro], q = a.splice(a.length - 3, 3); car.rosters[club].push(...q); D.loadSquads(car.rosters); E.mkRetacAll(R.code, [club, otro]);
  R.pl.yo.tac.xi[10] = car.rosters[club].length - 1;   // el DT pone de titular al último del plantel
  guarda(lg + ' con pases', car, R);
  guarda(lg + ' con un once que ya no existe', car, R, o => { const s = JSON.parse(o.s); s.room.order.forEach((p, i) => { s.room.pl[p].tac.xi[i % 11] = 40 + i; s.room.pl[p].inj = { 60: 1 }; }); o.s = JSON.stringify(s); });
}
{ const car = E.realNew({ lg: 'uy', me: { club: 'uy_nacional' } }), R = abre(car, 'covieja'); guarda('uy vieja, sin planteles guardados', car, R, o => { delete o.car.rosters; const s = JSON.parse(o.s); s.room.order.forEach(p => { s.room.pl[p].tac.xi[9] = 33; }); o.s = JSON.stringify(s); }); }
const f = path.join(os.tmpdir(), 'continuar-' + process.pid + '.json'); fs.writeFileSync(f, JSON.stringify(L));
const h = cp.spawnSync(process.execPath, [__filename, f], { stdio: 'inherit' }); fs.unlinkSync(f);
console.log(h.status ? 'FALLÓ' : 'Todo OK'); process.exit(h.status ? 1 : 0);
