// Fases previas de la Libertadores y la Sudamericana 2026, y jugar cualquiera de las dos copas con otro equipo (motor, sin navegador).
// node test-previas.js
'use strict';
const D = require('./public/data'), E = require('./public/engine'), P = D.PREVIAS;
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true; E.CFG.onTitle = async () => ({ status: 'ok' });
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const cup = id => D.INTL.find(c => c.id === id), set = a => new Set(a), junta = g => g.flat().slice().sort().join();
let n = 0;
// juega una copa entera; gana: 1 = tu club gana todo, 0 = pierde todo desde la ronda «desde», null = lo que salga
function jugar(o, gana, desde) {
  const c = 'prev' + (++n); let rec = null; E.CFG.onCareer = x => { rec = x[0]; };
  const e = E.copaPrevia({ room: c, pid: 'p', name: 'Yo', speed: 100, ...o }); if (e) return { e };
  const R = E.rooms[c], yo = o.team, fases = [], nombres = [];
  for (let t = 0; t < 4e6 && R.phase !== 'end'; t++) {
    if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: c, pid: 'p', v: true });
    if (!fases.length || fases[fases.length - 1].div !== R.cfg.div + R.cfg.fmt || fases[fases.length - 1].prv !== !!R.cfg.prv) fases.push({ div: R.cfg.div + R.cfg.fmt, prv: !!R.cfg.prv, ids: R.order.map(p => R.pl[p].team), grp: R.grp && JSON.parse(JSON.stringify(R.grp)) });
    for (const m of R.ms || []) {
      const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L'; }
      if (gana != null && R.cfg.prv && R.phase === 'm2' && R.min >= 88) { const A = R.pl[m.a] && R.pl[m.a].team === yo, B = R.pl[m.b] && R.pl[m.b].team === yo; if (A || B) { const g = gana || R.rd < desde; if (A === !!g) { m.ga = 5; m.gb = 0; } else { m.ga = 0; m.gb = 5; } } }
    }
    let v; E.listen(c, 'p', x => { v = x; }); E.listen(c, 'p', null); if (v && v.rn && !nombres.includes(v.rn)) nombres.push(v.rn);
    E.tickRoom(c);
  }
  return { R, rec, fases, nombres };
}

console.log('== Datos');
const L = P.libertadores.llave, Q = P.sudamericana.llave;
ok(L.length === 16 && L.filter(z => z[1]).length === 3 && set(L.flat()).size === 19, 'Libertadores: 19 clubes, 3 llaves en la Fase 1 y 13 que entran en la Fase 2');
ok(Q.length === 16 && set(Q.flat()).size === 32, 'Sudamericana: 32 clubes en 16 llaves');
ok([...L.flat(), ...Q.flat()].every(id => D.TM[id]), 'todos los clubes existen en el juego');
const gl = cup('libertadores').grupos.flat(), gs = cup('sudamericana').grupos.flat();
ok(['co_medellin', 'co_tolima', 'pe_cristal', 'ec_barcelona'].every(id => gl.includes(id) && L.flat().includes(id)), 'los 4 que pasaron en 2026 están en los grupos de la Libertadores');
ok(Q.every(z => z.filter(id => gs.includes(id)).length === 1), 'de cada llave de la Sudamericana sale un club de los grupos reales');
const pais = id => D.TM[id].intl ? D.TM[id].country : 'Uruguay';
ok(Q.every(([a, b]) => pais(a) === pais(b)), 'la primera fase de la Sudamericana cruza clubes del mismo país');
const nuevos = [...new Set([...L.flat(), ...Q.flat()])].filter(id => D.TM[id].intl && !gl.includes(id) && !gs.includes(id));
ok(nuevos.length === 23 && nuevos.every(id => D.TM[id].hid && require('fs').existsSync('public/crests/' + id + '.png')), '23 clubes nuevos, con escudo y fuera de las listas de clubes');

console.log('\n== Libertadores desde la previa');
let r = jugar({ cup: 'libertadores', team: 'uy_juventud' }, 1);
ok(r.fases[0].prv && r.fases[0].ids.length === 19 && ['Fase 1', 'Fase 2', 'Fase 3'].every(x => r.nombres.includes(x)), 'Juventud juega las Fases 1, 2 y 3');
const gr = r.fases.find(f => f.grp && f.grp.length === 8);
ok(gr && gr.div.startsWith('cup:libertadores') && gr.ids.includes('uy_juventud') && gr.ids.length === 32 && set(gr.ids).size === 32, 'si pasa, entra en los grupos de la Libertadores (32 clubes sin repetidos)');
ok(gr && cup('libertadores').grupos.every((g, i) => g.filter(id => !L.flat().includes(id)).every(id => gr.grp[i].some(x => (r.R.pl[x] ? r.R.pl[x].team : x) === id))), 'los clasificados directos siguen en su grupo real');
ok(r.R.phase === 'end' && r.rec && r.rec.comp === 'libertadores' && r.rec.n === 32, 'la copa termina y queda registrada: ' + (r.rec && r.rec.resultado));
r = jugar({ cup: 'libertadores', team: 'uy_juventud' }, 0, 0);
ok(r.R.phase === 'end' && r.rec.comp === 'libertadores' && /Fase 1|fase 1/.test(r.rec.resultado) && r.R.champ, 'si pierde la Fase 1 queda eliminado y la copa se resuelve sola: ' + r.rec.resultado);
r = jugar({ cup: 'libertadores', team: 'uy_liverpool' }, 0, 2);
ok(r.R.phase === 'end' && r.rec.comp === 'sudamericana' && r.fases.some(f => f.div.startsWith('cup:sudamericana') && f.ids.includes('uy_liverpool')), 'si pierde la Fase 3 sigue en los grupos de la Sudamericana: ' + r.rec.resultado);

console.log('\n== Sudamericana desde la previa');
r = jugar({ cup: 'sudamericana', team: 'uy_racing' }, 1);
ok(r.nombres.includes('Primera fase') && r.fases.some(f => !f.prv && f.ids.includes('uy_racing') && f.ids.length === 32), 'gana la primera fase y entra en los grupos');
ok(r.R.phase === 'end' && r.rec.comp === 'sudamericana', 'la copa termina y queda registrada: ' + r.rec.resultado);

console.log('\n== Con otro equipo');
r = jugar({ cup: 'libertadores', team: 'huracan', sale: 'br_botafogo' }, 0, 0);
ok(r.fases[0].ids.includes('huracan') && !r.fases[0].ids.includes('br_botafogo') && r.fases[0].ids.length === 19, 'en la previa, Huracán ocupa el lugar de Botafogo');
for (const [id, club, sale] of [['libertadores', 'huracan', 'uy_nacional'], ['sudamericana', 'huracan', 'cl_palestino'], ['libertadores', 'river', 'br_flamengo'], ['sudamericana', 'br_flamengo', 'uy_torque']]) {
  const g = E.intlGrp(id, club, sale), real = cup(id).grupos, iguales = real.every((z, i) => z.every((t, j) => g.grp[i][j] === (t === sale ? club : t)));
  ok(iguales && set(g.grp.flat()).size === 32, `${id}: ${D.TM[club].name} por ${D.TM[sale].name}, los otros 31 en su grupo real`);
  const c = 'gru' + (++n), e = E.act({ a: 'create', room: c, pid: 'p', name: 'Yo', off: 1, speed: 100, cfg: { div: 'cup:' + id, ...g, fmt: 'grupos', n: 32, legs: 2, fu: 1 } }) || E.act({ a: 'pick', room: c, pid: 'p', team: club }); if (e) console.log(e);
  const R = E.rooms[c];
  ok(R && Object.values(R.pl).filter(p => p.team === club).length === 1 && !Object.values(R.pl).some(p => p.team === sale), 'la sala arranca con tu equipo y sin el reemplazado');
  if (id === 'sudamericana' && R) ok(Array.isArray(R.cfg.l3) && set([...R.cfg.l3, ...g.grp.flat()]).size === 40, 'los 8 terceros de la Libertadores no repiten clubes de los grupos');
}
ok(E.copaPrevia({ room: 'mal1', pid: 'p', name: 'Yo', cup: 'libertadores', team: 'huracan' }), 'sin elegir a quién reemplaza no arranca');
console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK'); process.exit(fails ? 1 : 0);
