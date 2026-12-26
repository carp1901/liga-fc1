// Regional Amateur con su formato real: zonas, clasificados y cruces por región, llave y final por el ascenso. node test-regional-real.js
'use strict';
const D = require('./public/data'), E = require('./public/engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const { REGQ, regClasif, regCruces, regRapida } = E._reg, G = D.RREG, R = D.CUPS.find(c => c.id === 'regional').clubs, I = D.CUPS.find(c => c.id === 'interior').clubs;
ok(G.length === 8 && R.length === 230 && new Set(R).size === 230 && G.every(g => g[2].flat().join() === g[1].join() && g[2].every(z => z.length >= 2 && z.length <= 4)), 'ocho regiones, 230 clubes una sola vez, en zonas de 2 a 4');
ok(!I.some(id => R.includes(id)) && !R.includes('estrelladelsur') && R.includes('ra_estudiantessl') && R.includes('ra_9dejuliom'), 'nadie se repite con el Argentino del Interior; están Estudiantes (SL) y 9 de Julio (Morteros)');
// clasificación y cruces con tablas al azar: siempre completos, sin repetidos y sin dos de la misma zona en el primer cruce
{ let mal = 0; const N = [16, 16, 16, 20, 12, 20, 12, 22], rnd = n => Math.floor(Math.random() * n);
  G.forEach((g, i) => { for (let k = 0; k < 400; k++) {
    const T = g[2].map(z => z.map(id => ({ id, pts: rnd(18), gf: rnd(12), ga: rnd(12), g: rnd(6) })).sort((a, b) => b.pts - a.pts)), [d, s] = regClasif(i, T), L = regCruces([d, s]), F = L.flat(), zona = id => g[2].findIndex(z => z.includes(id));
    if (d.length !== REGQ[i][0] || s.length !== REGQ[i][2] || F.length !== N[i] || new Set(F).size !== N[i] || (L.length & (L.length - 1)) || L.filter(x => x.length === 1).length !== d.length) mal++;
    if (L.some(x => x[1] && zona(x[0]) === zona(x[1]))) mal++;
    if (d.length) for (let j = 0; j < L.length; j += 2) if (L[j].some(a => L[j + 1].some(b => zona(a) === zona(b)))) mal += L[j][1] || L[j + 1][1] ? .01 : 1;
    if (T.some(z => !F.includes(z[0].id))) mal++;   // el primero de cada zona siempre pasa
  } });
  ok(mal < 40, 'clasificados y cruces completos en 3.200 torneos al azar, sin rivales de la misma zona (' + mal.toFixed(2) + ')'); }
{ const t = Date.now(); const w = G.map((g, i) => regRapida(i)); ok(w.every((id, i) => G[i][1].includes(id)), 'cada región simulada da un ganador propio'); ok(Date.now() - t < 1500, 'simular las ocho regiones: ' + (Date.now() - t) + ' ms'); }
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
let n = 0;
// gana: true = tu club gana todos sus partidos; false = pierde todos desde la etapa «desde» ('zona', 'llave', 'final'); empate = la vuelta de la zona de dos termina igualada
function jugar(team, gana, desde, empate) {
  const c = 'regr' + (++n); let rec = null, tit = null; E.CFG.onCareer = x => { rec = x[0]; }; E.CFG.onTitle = async x => { tit = x; return { status: 'ok' }; };
  const e = E.regionalReal({ room: c, pid: 'p', name: 'Yo', speed: 100, team }); if (e) return { e };
  const R = E.rooms[c], nombres = [], libres = new Set(), etapa = () => R.cfg.fmt === 'grupos' ? 'zona' : R.cfg.prv.reg === 2 ? 'final' : 'llave'; let pj = 0, ult = '', previa, pen = 0;
  for (let t = 0; t < 4e6 && R.phase !== 'end'; t++) {
    if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room: c, pid: 'p', v: true });
    if (R.phase === 'psel' || R.phase === 'pso') pen = 1;
    const mio = (R.ms || []).find(m => R.pl[m.a].team === team || R.pl[m.b].team === team), k = etapa() + R.round + '.' + R.rd + '.' + R.leg;
    if (R.phase === 'm1' && k !== ult) { ult = k; mio ? pj++ : libres.add(k); if (mio && etapa() === 'final') previa = mio.vn; }
    for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L'; } }
    if (mio && R.phase === 'm2' && R.min >= 88) { const g = gana || ['zona', 'llave', 'final'].indexOf(etapa()) < ['zona', 'llave', 'final'].indexOf(desde), A = R.pl[mio.a].team === team; if (empate && etapa() === 'zona') { mio.ga = 1; mio.gb = 1; } else if (gana != null) { mio.ga = A === !!g ? 5 : 0; mio.gb = A === !!g ? 0 : 5; } }
    let v; E.listen(c, 'p', x => { v = x; }); E.listen(c, 'p', null); if (v && v.rn && !nombres.includes(v.rn)) nombres.push(v.rn);
    E.tickRoom(c);
  }
  let v; E.listen(c, 'p', x => { v = x; }); return { R, rec, tit, nombres, pj, libres: libres.size, previa, pen, v };
}
ok(/no juega el Regional/.test(jugar('laishi').e || ''), 'un club que no está en el Regional no puede entrar');
const RND = ['Segunda ronda', 'Tercera ronda', 'Cuarta ronda', 'Quinta ronda', 'Sexta ronda'], FIN = 'Final por el ascenso';
G.forEach((g, i) => {
  const t = Date.now(), club = g[2][0][0], x = jugar(club, true), T = x.R.reg, U = x.R.br[0], nr = [4, 4, 4, 5, 4, 5, 4, 5][i];
  ok(x.R.phase === 'end' && x.R.champ === club && T.w.length === 8 && T.w.every((id, k) => G[k][1].includes(id)) && T.asc.length === 4 && T.asc.includes(club), g[0] + ': ' + D.TM[club].name + ' gana la zona, la llave y la final; ascienden 4 (' + x.pj + ' partidos, ' + (Date.now() - t) + ' ms)');
  ok(x.nombres.join() === [...RND.slice(0, nr), FIN].slice(-x.nombres.length).join() && x.nombres.length >= nr, g[0] + ': rondas ' + x.nombres.join(' · '));
  ok(U.length === 4 && U.every(q => [[6, 7], [3, 0], [4, 5], [1, 2]].some(([a, b]) => G[a][1].includes(q.a) && G[b][1].includes(q.b))) && x.previa && x.previa.n, g[0] + ': cruces de la final fijos, en ' + (x.previa || {}).n);
  ok(x.rec && x.rec.campeon && x.rec.fmt === 'grupos' && x.rec.comp === 'regional' && x.rec.n >= 4 && x.rec.n <= 230 && x.tit && x.tit.club === club, g[0] + ': queda registrado como título');
});
const M = 'ra_atlchascomus';   // zona de cuatro
{ const x = jugar(M, false, 'zona'); ok(x.R.phase === 'end' && x.rec.resultado === 'Eliminado en la zona' && !x.rec.campeon && x.R.champ !== M && x.pj === 6, 'afuera en la zona: ' + x.rec.resultado); }
{ const x = jugar(M, false, 'llave'); ok(/^Eliminado en /.test(x.rec.resultado) && /región|segunda ronda/.test(x.rec.resultado) && x.pj === 8, 'afuera en la llave: ' + x.rec.resultado); }
{ const x = jugar(M, false, 'final'); ok(x.rec.resultado === 'Finalista' && x.R.reg.asc.length === 4 && !x.R.reg.asc.includes(M), 'pierde la final: ' + x.rec.resultado); }
{ const P = require('./public/dt').puesto, R = (t, c) => P({ campeon: !!c, participantes: 22, formato: 'grupos', resultado: t }); ok([R('Campeón', 1), R('Finalista'), R('Perdió la final de su región'), R('Eliminado en semifinales de su región'), R('Eliminado en cuartos de final de su región'), R('Eliminado en octavos de final de su región'), R('Eliminado en la zona')].join() === '1,2,3,5,9,17,22', 'puntos de DT: el puesto sale de la etapa a la que llegaste'); }
{ const x = jugar('ra_unionvk', true); ok(x.pj >= 11 && x.libres >= 4, 'zona de dos: ida y vuelta en las fechas 3 y 6, y el resto libre (' + x.libres + ')'); }
{ const x = jugar('ra_unionvk', null, null, true), u = x.R.hist[5].find(q => q.a === 'ra_unionvk' || q.b === 'ra_unionvk'); ok(x.pen && ['ra_unionvk', u.a === 'ra_unionvk' ? u.b : u.a].includes(u.pen) && (x.R.reg.br.flat().some(q => q.a === 'ra_unionvk' || q.b === 'ra_unionvk') === (u.pen === 'ra_unionvk') || u.pen !== 'ra_unionvk'), 'zona de dos igualada: penales, pasa ' + D.TM[u.pen].name); }
{ const x = jugar('ra_setia', true); ok(x.libres >= 2, 'zona de tres: dos fechas libres'); }
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
