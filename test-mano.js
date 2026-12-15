// Mano a mano online: revancha (los dos la piden, la sala vuelve a empezar con la localía invertida) y el rival en el historial.
// node test-mano.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.fastWaits = true; E.CFG.tick = 5; E.CFG.reconn = 0.25;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 60000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await sleep(5); return f(); };
const recs = []; E.CFG.onCareer = x => recs.push(...x);
const T = D.DIVS.find(d => d.id == 'ar1').teams.map(t => t.id).filter(id => id != 'boca');
const home = r => r.cfg.fmt == 'copa' ? r.br[0][0].a : r.fx[0][0][0];
const jugar = async (room, fmt) => {
  ok(!E.act({ a: 'create', pid: 'a', name: 'Ana', room, uid: 11, cfg: { div: 'ar1', fmt, n: 2 } }), 'sala de 2 (' + fmt + ')');
  E.act({ a: 'join', pid: 'b', name: 'Beto', room, uid: 22 });
  E.act({ a: 'pick', room, pid: 'a', team: T[0] }); E.act({ a: 'pick', room, pid: 'b', team: T[1] });
  const r = E.rooms[room]; E.listen(room, 'a', () => {}); E.listen(room, 'b', () => {});
  ok(await until(() => r.phase == 'pre'), 'arranca la pretemporada');
  return r;
};
const fin = async r => { const t = Date.now(); while (r.phase != 'end' && Date.now() - t < 120000) { ['a', 'b'].forEach(pid => E.act({ a: 'ready', room: r.code, pid, v: true })); await sleep(10); } return r.phase == 'end'; };
(async () => {
  for (const fmt of ['copa', 'liga2']) {
    const room = 'mm' + fmt, r = await jugar(room, fmt);
    ok(/solo para el mano a mano|no terminó/.test(E.act({ a: 'rematch', room, pid: 'a' }) || ''), 'no hay revancha antes del final');
    ok(await fin(r), 'termina el mano a mano');
    const tid1 = r.tid, h1 = home(r), n0 = recs.length;
    const mine = recs.filter(x => x.tid == tid1);
    ok(mine.length == 2 && mine.every(x => x.rivalClub && x.rivalUid) && mine.find(x => x.uid == 11).rivalUid == 22 && mine.find(x => x.uid == 11).rivalClub == T[1], 'el historial guarda el rival (cuenta y club)');
    ok(!E.act({ a: 'rematch', room, pid: 'a' }) && r.phase == 'end', 'pide revancha uno: espera al otro');
    const v = []; E.listen(room, 'b', x => v.push(x)); const vb = v[v.length - 1];
    ok(vb && vb.rm && vb.rm.otro && !vb.rm.yo, 'el rival ve que le piden revancha');
    ok(!E.act({ a: 'rematch', room, pid: 'b' }), 'acepta el otro');
    ok(r.phase == 'pre' && r.tid != tid1 && !r.champ && Object.values(r.table).every(q => q.pj == 0) && r.rmn == 1, 'la sala vuelve a empezar: torneo nuevo, tabla en 0');
    ok(home(r) != h1, 'la localía se invierte (' + TMn(h1) + ' era local)');
    ok(r.pl.a.team == T[0] && r.pl.b.team == T[1], 'mismos clubes');
    ok(await fin(r), 'se juega la revancha');
    ok(recs.length == n0 + 2 && recs.slice(-2).every(x => x.tid == r.tid), 'la revancha se registra como otro mano a mano');
    E.act({ a: 'quit', room, pid: 'b' });
    ok(/se fue/.test(E.act({ a: 'rematch', room, pid: 'a' }) || ''), 'si el rival se va, no hay revancha');
  }
  {
    const room = 'mm4'; E.act({ a: 'create', pid: 'h', name: 'H', room, uid: 33, cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
    ok(/solo para el mano a mano/.test(E.act({ a: 'rematch', room, pid: 'h' }) || ''), 'en salas de más de 2 no hay revancha');
  }
  console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
function TMn(id) { return (D.TM[id] || {}).name || id; }
