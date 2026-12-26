// Puntos y nivel de DT (public/dt.js) y su enganche en el motor: nota de cada partido, premio por puesto, nivel por torneo y Elo del mano a mano. node test-dt.js
'use strict';
let s0 = 4242; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
const T = require('./public/dt.js'), E = require('./public/engine.js'), D = require('./public/data.js'), R = require('./shared/ranking.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const L = o => ({ formato: 'liga1', participantes: 20, posicion: 11, resultado: '11.º de 20', campeon: false, pj: 19, g: 7, e: 5, p: 7, gf: 20, gc: 20, ...o });

// --- nota
const n = (gf, gc, o) => T.nota({ gf, gc, ...o });
ok(n(1, 0) > n(0, 0) && n(0, 0) > n(0, 1) && n(3, 0) > n(1, 0) && n(0, 1) > n(0, 4), 'la nota ordena triunfo, empate y derrota, y mira la diferencia');
ok(n(1, 1, { pen: 1 }) > n(1, 1) && n(1, 1) > n(1, 1, { pen: -1 }), 'ganar o perder por penales mueve el empate');
ok(n(1, 0, { dif: 10 }) > n(1, 0) && n(0, 1, { dif: -10 }) < n(0, 1), 'vale más contra uno más fuerte y duele más contra uno más débil');
{ let mal = 0; for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) for (const dif of [-99, 0, 99]) for (const jug of [1, 6.4, 10, NaN]) { const v = n(a, b, { dif, jug }); if (!(v >= 1 && v <= 10) || Math.abs(v * 10 - Math.round(v * 10)) > 1e-9) mal++; } ok(!mal, 'siempre entre 1 y 10, con un decimal'); }

// --- premios
const pr = (p, o) => { const x = T.premio(L({ posicion: p, campeon: p === 1, resultado: p === 1 ? 'Campeón' : p + '.º', ...o })); return x ? x.id : null; };
ok([1, 2, 3, 4, 5, 6, 10, 11].map(p => pr(p)).join() === 'campeon,final,podio,top5,top5,top10,top10,', 'en liga de 20: campeón, final, podio, top 5, top 10 y nada');
ok(pr(5, { participantes: 8 }) === null && pr(3, { participantes: 8 }) === 'podio', 'en una de 8 no hay top 5 ni top 10');
ok([['Finalista', 'final'], ['Semifinal', 'podio'], ['Cuartos de final', 'top5'], ['Octavos de final', 'top10']].every(([resultado, id]) => (T.premio({ formato: 'copa', participantes: 32, resultado }) || {}).id === id), 'en mata-mata, por ronda');
{ const P = [1, 2, 3, 4, 6, 11].map(p => T.puntos(L({ posicion: p, campeon: p === 1, resultado: '' })).total); ok(P.every((v, i) => !i || v < P[i - 1]) && P[5] > 90, 'mejor puesto, más puntos; mitad de tabla en una de 20 igual suma ' + P[5]); }
ok(T.puntos(L({ nota_suma: 120.4, nota_pj: 19 })).notas === 120 && !T.puntos(L({ nota_suma: 120.4, nota_pj: 19 })).estimada && T.puntos(L()).estimada, 'con notas guardadas usa la suma; las carreras viejas, una estimación');
ok(T.puntos(L({ clasicos_ganados: 2, p: 0, g: 14 })).total === T.puntos(L({ clasicos_ganados: 0, p: 0, g: 14 })).total + 10 && T.puntos(L({ p: 0, g: 14 })).invicto > 0, 'clásicos e invicto suman aparte');

// --- nivel
const rep = (k, o) => T.nivel(Array.from({ length: k }, (_, i) => L({ finalizado: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), ...o })));
ok(T.nivel([]).nivel === 1000 && T.nivel([]).torneos === 0, 'arranca en 1000');
ok(T.cambio(1000, 9, L({ posicion: 1, campeon: true, esperado: .2 })) > T.cambio(1000, 9, L({ posicion: 1, campeon: true, esperado: .9 })) && T.cambio(1000, 9, L({ posicion: 20, esperado: .9 })) < T.cambio(1000, 9, L({ posicion: 20, esperado: .2 })), 'sube más con un club modesto y baja más con uno fuerte');
ok(Math.abs(rep(60, { posicion: 10, esperado: .5 }).nivel - 1000) < 60 && rep(40, { posicion: 1, campeon: true, esperado: .5 }).nivel >= 1400 && rep(60, { posicion: 20, esperado: .95 }).nivel >= 600, 'rendir lo esperado lo deja cerca de 1000; ganar siempre llega a Selección; tiene piso');
ok(T.NIVELES.map(x => T.nombreNivel(x[0])).join() === 'Barrio,Regional,Ascenso,Primera,Selección' && T.siguiente(1000).n === 'Ascenso' && T.siguiente(1500) === null, 'nombres de los niveles y el siguiente');

// --- mano a mano
let k = 0; const G = (g, p, d, h = 15) => ({ torneo_id: 't' + k++, usuario_id: g, rival_id: p, campeon: true, finalizado: `2026-12-${String(d).padStart(2, '0')}T${h}:00:00Z` });
{ const a = G(1, 2, 1), J = T.eloMano([a, { ...a, usuario_id: 2, rival_id: 1, campeon: false }]); ok(J.get('1').pj === 1 && J.get('1').elo === 1024 && J.get('2').elo === 976, 'el partido de las dos cuentas cuenta una vez (+24 y −24)'); }
{ const J = T.eloMano([10, 11, 12, 13, 14].map(h => G(1, 2, 5, h))); ok(J.get('1').g === 3 && J.get('2').p === 3, 'contra el mismo rival, 3 triunfos por día'); }
{ const F = [1, 2, 3, 4, 5, 6, 7, 8].map(d => G(1, 2, d)), J = T.eloMano(F.concat(G(2, 1, 9))), K = T.eloMano(F.concat(G(1, 2, 9))); ok(J.get('2').ultimo > K.get('1').ultimo, 'ganarle a uno de más nivel suma más que ganarle a uno de menos'); }
ok(T.eloMano([{ ...G(1, null, 1) }, G(3, 3, 1)]).size === 0, 'contra invitados o la propia cuenta no se mueve');
ok(T.brecha(0) === 150 && T.brecha(12) > 250 && T.brecha(30) === Infinity, 'la búsqueda acepta 150 de diferencia y afloja hasta los 30 s');
{ const F = [1, 2, 3, 4, 5].flatMap(d => { const x = G(1, 2, d); return [{ ...x, usuario: 'ana', club: 'racing' }, { ...x, usuario_id: 2, rival_id: 1, campeon: false, usuario: 'beto', club: null }]; }), t = R.tablaMano(F);
  ok(t.rows.map(x => x.usuario).join() === 'ana,beto' && t.rows[0].rango && t.de('BETO').pj === 5 && t.elo(1) === t.rows[0].elo && t.elo(77) === null, 'tabla con nivel, rango y puesto propio'); }

// --- datos de afuera
ok(T.columnas({ dts: 120.4, dtn: 19, dtm: 9.1, dte: .4, pj: 19 }).join() === '120.4,19,9.1,0.4' && [{ dts: 400, dtn: 19 }, { dts: 'x', dtn: 3 }, { dts: 9, dtn: 900 }, {}, { dts: 60, dtn: 60, pj: 7 }].every(c => T.columnas(c).slice(0, 3).every(v => v === null)), 'lo que informa el dispositivo se valida (máximo 10 por partido)');

// --- motor: un torneo offline entero
E.CFG.externalClock = true; E.CFG.offline = true; let rec = null; E.CFG.onCareer = o => { rec = o[0]; };
const juega = (fmt, num) => { const room = 'dt' + fmt + num; rec = null; E.act({ a: 'create', off: 1, speed: 4, room, pid: 'p', name: 'DT', cfg: { div: 'ar1', fmt, n: num, ...(fmt == 'copa' ? { legs: 1 } : {}) } }); E.act({ a: 'pick', room, pid: 'p', team: 'huracan' }); E.act({ a: 'rivals', room, pid: 'p', random: 1 });
  let v = null; const notas = []; let ult = ''; E.listen(room, 'p', x => { v = x; }); const r = E.rooms[room];
  for (let i = 0; i < 60000 && r.phase != 'end'; i++) { if (['pre', 'lobby'].includes(r.phase)) E.act({ a: 'ready', room, pid: 'p', v: true }); if (r.phase == 'psel') E.act({ a: 'pready', room, pid: 'p' }); E.tickRoom(room); const q = v && v.me && v.me.nota; if (q && v.phase == 'fin' && ult != r.round + '|' + r.leg) { ult = r.round + '|' + r.leg; notas.push(q); } }
  return { r, v, notas, rec }; };
{ const { r, v, notas, rec } = juega('liga1', 8);
  ok(r.phase == 'end' && rec && rec.dtn === 7 && notas.length === 7, 'liga de 8: 7 partidos con nota (' + notas.map(x => x[0]).join(' ') + ')');
  ok(Math.abs(notas.reduce((a, x) => a + x[0], 0) - rec.dts) < .06 && Math.abs(notas[6][1] - rec.dts) < .06 && Math.max(...notas.map(x => x[0])) === rec.dtm, 'lo que se ve partido a partido es lo que se guarda (' + rec.dts + ', mejor ' + rec.dtm + ')');
  ok(rec.dte > 0 && rec.dte < 1 && v.me.dt && v.me.dt.dts === rec.dts && v.me.dt.pos === rec.pos, 'el cierre trae el detalle del torneo'); }
{ const { r, rec } = juega('copa', 8); ok(r.phase == 'end' && rec && rec.dtn >= 1 && rec.dtn <= 3 && rec.dts >= rec.dtn, 'mata-mata: nota solo de los partidos jugados (' + (rec && rec.dtn) + ')'); }
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
