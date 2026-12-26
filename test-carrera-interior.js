// Carrera realista con Argentino del Interior y Regional Amateur (27/12/2026): participantes, zonas, ascensos y descensos,
// salas del jugador, fase final jugada y carreras empezadas antes. node test-carrera-interior.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const nueva = club => E.realNew({ me: { club } }), todos = car => car.cats.flatMap(c => c.teams), T8 = [30, 36, 23, 36, 28, 16, 64, 182];
const tabla = (car, arriba) => { const Z = E.misZonas(car) && car.zones[car.cats[car.me.cat].div], pj = id => Z ? 2 * (Z.find(z => z.includes(id)).length - 1) : 16; return E.misClubes(car).map((id, i) => ({ id, pj: pj(id), g: 0, e: 0, p: 0, gf: id === car.me.club ? 50 * arriba : i % 7, ga: 5, pts: id === car.me.club ? (arriba ? 99 : 0) : 1 + (i * 7) % 11 })); };
const NAC = { ar3: 1, ar4: 1, ar6: 1 };

// ---- participantes
{ const car = nueva('zapla'), I = car.cats[6].teams, R = car.cats[7].teams, cup = id => D.CUPS.find(c => c.id === id).clubs;
  ok(car.k === 8 && car.cats.map(c => c.teams.length).join() === T8.join() && new Set(todos(car)).size === todos(car).length, 'ocho categorías, 415 clubes sin repetir');
  ok([...cup('regional'), ...cup('interior'), 'ra_estudiantessl', 'ra_9dejuliom'].every(id => todos(car).includes(id)), 'ningún club del interior queda suelto');
  ok(['ra_estudiantessl', 'ra_9dejuliom'].every(id => R.includes(id) && !I.includes(id)) && I.includes('ra_goudge'), 'Estudiantes (SL) y 9 de Julio (Morteros) juegan el Regional');
  ok(cup('interior').every(id => I.includes(id)) && D.INT27.every(l => l.length === 8) && D.INT27.flat().join() === I.join() && I.every(id => D.TM[id]), 'los 16 con lugar asegurado juegan el Argentino del Interior y hay 8 por región');
  ok([...I, ...R].every(id => D.REGDE[id] >= 0 && E.FA_REG[id]) && car.cats[3].teams.every(id => D.REGDE[id] >= 0) && car.cats[1].teams.filter(id => !E.isMetro(id)).every(id => D.REGDE[id] >= 0), 'todo club que puede jugarlos tiene región, y zona del Federal A si asciende');
  ok(!E.isMetro('ra_setia') && E.isMetro('estrelladelsur'), 'los del Regional dependen del Consejo Federal; Estrella del Sur sigue en la vía metropolitana');
  ok(car.zones.ar7.length === 8 && car.zones.ar7.every((z, r) => z.length === 8 && z.every(id => D.REGDE[id] === r)), 'Interior: cada zona es una región');
  ok(car.zones.ar8.flat().length === 182 && car.zones.ar8.every(z => z.length >= 3 && z.length <= 5) && car.zones.ar8.every((z, j) => z.every(id => D.REGDE[id] === car.zg[j])) && car.zn.length === car.zones.ar8.length, 'Regional: grupos de 3 a 5 clubes de la misma región, con nombre');
  ok(Object.keys(car.rosters).length === 415 && Object.values(car.rosters).every(q => q.length >= 16), 'todos con plantel en la carrera'); }

// ---- varias temporadas seguidas en cada categoría nueva: cantidades fijas, regiones razonables y movimientos correctos
for (const [club, AN] of [['ra_surubi', 5], ['ra_boxingclub', 3]]) {
  let car = nueva(club), bien = true, msg = '', dmin = 99, lejos = 0;
  for (let y = 0; y < AN && bien; y++) { E.preparePre(car); const antes = car.cats.map(c => c.teams.slice()), r = E.careerClose(car, tabla(car, 0)); if (r.error) { bien = false; msg = r.error; break; }
    const S = r.summary, n = r.car, C = S.cats, en = (id, i) => n.cats[i].teams.includes(id);
    if (n.cats.map(c => c.teams.length).join() !== T8.join() || new Set(todos(n)).size !== 415) { bien = false; msg = 'tamaños ' + y; }
    if (C[6].up.length !== 4 || !C[6].up.every(id => en(id, 3)) || C[6].down.length !== 16 || !C[6].down.every(id => en(id, 7)) || C[7].up.length !== 16 || !C[7].up.every(id => en(id, 6)) || C[3].down.length !== 4 || !C[3].down.every(id => en(id, 6)) || C[3].down.some(id => C[3].up.includes(id))) { bien = false; msg = 'movimientos ' + y; }
    // Interior: suben los que ganan cuartos y bajan los dos últimos de cada región. Regional: los dos finalistas de cada región.
    const q = C[6].po.red, reg = C[7].po.reg;
    if (q.map(x => x.m.length).join() !== '8,4,2,1' || !q[1].m.every(m => C[6].up.includes(m.w)) || car.zones.ar7.some(z => z.filter(id => C[6].down.includes(id)).length !== 2)) { bien = false; msg = 'interior ' + y; }
    if (reg.length !== 8 || reg.some((g, i) => { const f = g.rds[g.rds.length - 1].m; return f.length !== 1 || ![f[0].a, f[0].b].every(id => C[7].up.includes(id)) || f[0].w !== C[7].champs[i] || !g.rds.flatMap(x => x.m).flatMap(m => [m.a, m.b]).every(id => car.zg[car.zones.ar8.findIndex(z => z.includes(id))] === i); })) { bien = false; msg = 'regional ' + y; }
    n.zones.ar7.forEach((z, r2) => lejos += z.filter(id => D.REGDE[id] !== r2).length); dmin = Math.min(dmin, ...D.REG8.map((_, r2) => n.zones.ar8.filter((z, j) => n.zg[j] === r2).flat().length));
    if (n.zones.ar7.some(z => z.length !== 8) || n.zones.ar8.some(z => z.length < 3 || z.length > 5) || n.zones.ar5.some(z => z.length !== 9)) { bien = false; msg = 'zonas ' + y; }
    car = n; }
  ok(bien, club + ': ' + AN + ' temporadas con 8 categorías, subidas y bajadas correctas' + (msg ? ' → ' + msg : '')); ok(dmin >= 12 && lejos <= AN * 16, club + ': ninguna región se vacía (mínimo ' + dmin + ') y pocos juegan fuera de la suya (' + lejos + ' en ' + AN + ' años)');
}

// ---- la sala del jugador: su zona o los grupos de su región, y la fase final jugada manda en el cierre
const sala = (club, pid) => { const car = nueva(club); E.preparePre(car); const cfg = E.careerCfg(car), e = E.act({ a: 'create', pid, name: 'DT', room: pid, off: 1, speed: 1, cfg }); return { car, cfg, e, r: E.rooms[pid] }; };
E.CFG.offline = true;
{ const { car, cfg, e, r } = sala('ra_surubi', 'intreg'); ok(!e && r && cfg.zones.length === r.cfg.zones.length && r.cfg.zn.join() === cfg.zones.map((_, i) => 'Grupo ' + (i + 1)).join() && cfg.n === cfg.teams.length && cfg.teams.every(id => D.REGDE[id] === 1), 'Regional: la sala tiene todos los grupos de la región' + (e ? ': ' + e : ''));
  E.act({ a: 'pick', pid: 'intreg', room: 'intreg', team: 'ra_surubi' }); if (r) clearInterval(r.timer);
  const fx = r.fx || [], cruces = new Set(fx.flat().filter(p => p[0] && p[1]).map(p => p.join())), esperado = cfg.zones.reduce((a, z) => a + z.length * (z.length - 1), 0), rep = fx.every(f => { const u = f.flat().filter(Boolean); return new Set(u).size === u.length; });
  ok(!fx.length || (cruces.size === esperado && rep), 'el fixture tiene ida y vuelta en cada grupo, sin repetir club en una fecha (' + cruces.size + ')');
  const T = tabla(car, 1), d = E.interDue(car, T); ok(d && d.pos === 1 && d.legs === 2 && [8, 16].includes(d.n) && d.sd.length === d.n && /Litoral Norte/.test(d.name), 'con el primer puesto, clasifica 1.º a la llave regional a ida y vuelta');
  ok(E.interDue(car, tabla(car, 0)) === null, 'último en su grupo: no clasifica');
  const K = E.poSim(d.sd, d.name, 2), otro = d.sd.find(id => id !== car.me.club && id !== K.champ); K.champ = car.me.club; const f = K.rds[K.rds.length - 1].m[0]; f.a = car.me.club; f.b = otro; f.w = car.me.club; car.kd = { y: car.season, r: K };
  const c = E.careerClose(car, T), S = c.summary; ok(S.me.champ && S.me.res === 'sube' && S.me.to === 6 && S.cats[7].up.includes(otro) && c.car.me.cat === 6 && !c.car.kd && /Litoral Norte · Grupo/.test(S.me.zone), 'el campeón regional jugado sube al Interior, igual que el otro finalista'); }
{ const { car, cfg, e, r } = sala('ra_boxingclub', 'intint'); if (r) clearInterval(r.timer); ok(!e && cfg.n === 8 && !cfg.zones && cfg.zone && /Región Patagónica/.test(cfg.lbl), 'Interior: la sala es su región, de 8 clubes' + (e ? ': ' + e : ''));
  const T = tabla(car, 1), d = E.interDue(car, T); ok(d && d.n === 16 && d.legs === 1 && d.pos === 1, 'Interior: el primero va a octavos');
  const K = E.poSim(d.sd, d.name, 1); K.rds[1].m[0].w = car.me.club; car.kd = { y: car.season, r: K }; const S = E.careerClose(car, T).summary; ok(S.me.res === 'sube' && S.me.to === 3, 'Interior: ganar los cuartos asciende al Federal A');
  const car2 = nueva('ra_boxingclub'); E.preparePre(car2); const S2 = E.careerClose(car2, tabla(car2, 0)).summary; ok(S2.me.res === 'baja' && S2.me.to === 7 && S2.me.zone === 'Región Patagónica', 'Interior: último de la región, desciende al Regional'); }
{ const b = E.poBracket('abcdefgh'.split('')); ok(b.teams.join('') === 'ahdebgcf' && E.poBracket([...Array(16).keys()]).teams.slice(0, 2).join() === '0,15', 'llave de 8: 1.º-8.º y 4.º-5.º de un lado, 2.º-7.º y 3.º-6.º del otro'); }

// ---- directiva, historia y carreras empezadas antes (6 categorías)
{ const car = nueva('zapla'); car.me.cat = 3; const of = E.dirOffers(car, 'zapla'); ok(of.length === 3 && of.every(id => [3, 6].includes(car.cats.findIndex(c => c.teams.includes(id)))), 'Federal A: las ofertas al ser despedido son de su categoría o del Interior');
  const L = E.rzlCar(car, 3); ok(/bajan al Argentino del Interior/.test(L[L.length - 1].t) && E.rzlCar(car, 7, 1).length >= 1, 'la leyenda del Federal A avisa el descenso'); }
{ const car = nueva('zapla'); car.cats = car.cats.slice(0, 6); car.k = 6; car.fmts = car.fmts.slice(0, 6); ['ar7', 'ar8'].forEach(k => delete car.zones[k]); delete car.zn; delete car.zg; const v = new Set(todos(car)); Object.keys(car.rosters).forEach(id => { if (!v.has(id)) delete car.rosters[id]; });
  E.preparePre(car); const r = E.careerClose(car, tabla(car, 0)); ok(!r.error && r.summary.cats.length === 6 && !r.summary.cats[3].down.length && r.car.cats.length === 8 && r.car.cats.map(c => c.teams.length).join() === T8.join() && Object.keys(r.car.rosters).length === 415 && r.car.zones.ar7.length === 8, 'una carrera guardada con 6 categorías cierra como antes y suma las dos nuevas en la temporada siguiente' + (r.error ? ': ' + r.error : ''));
  const r2 = E.careerClose(r.car, tabla(r.car, 0)); ok(!r2.error && r2.summary.cats.length === 8, 'y la siguiente ya se juega con las ocho'); }
{ const car = nueva('ra_surubi'); E.preparePre(car); const c = E.careerClose(car, tabla(car, 0)).car; ok(Object.keys(c.ht).length === 8 && c.tit.filter(t => /^Regional Amateur · Región/.test(t[1])).length === 8 && Object.keys(c.ht.ar8.t).length === 182, 'tabla histórica de las ocho y un título por cada campeón regional'); }
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
