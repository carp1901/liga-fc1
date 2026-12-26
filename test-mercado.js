// Mercado de pases (Extras): precios, caja por club, ventanas, compras, ventas con ofertas de la IA y el ingreso al cerrar la temporada.
// node test-mercado.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sg1 = ids => Object.fromEntries(ids.map((id, i) => [id, { pj: 15, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 3 }])), sg = ids => [sg1(ids), sg1(ids)];
const tbl = ids => ids.map((id, i) => ({ id, pj: 29, gf: 60 - i, ga: 10 + i, pts: 80 - i * 2, g: 25 - i, e: 5, p: i }));

console.log('== Precios');
const P = (r, age) => E.mkPrice({ r, age });
// medias en la escala real (sin el +10 que se sumaba a Primera y Nacional): un 75 de ahora es el 85 de antes y vale lo mismo; de 53 para abajo no cambió nada
ok(P(75, 25) >= 6 && P(75, 25) <= 11, 'media 75 (25 años): US$ ' + P(75, 25) + ' M');
ok(P(60, 25) >= .8 && P(60, 25) <= 1.4, 'media 60: US$ ' + P(60, 25) + ' M');
ok(P(53, 25) >= .08 && P(53, 25) <= .2, 'media 53: US$ ' + P(53, 25) + ' M');
ok(P(75, 20) > P(75, 25) && P(75, 25) > P(75, 29) && P(75, 29) > P(75, 32) && P(75, 32) > P(75, 35), 'la edad baja el precio: 20→' + P(75, 20) + ' 25→' + P(75, 25) + ' 29→' + P(75, 29) + ' 32→' + P(75, 32) + ' 35→' + P(75, 35));
ok(String(P(77, 24)).replace(/^0\.0*|\./g, '').length <= 2, 'redondeo a dos cifras: ' + P(77, 24));

console.log('\n== Caja inicial');
let car = E.realNew({ me: { club: 'racing' } });
const mk = E.mkInit(car), C = mk.caja;
ok(C.racing >= 4 && C.racing <= 25 && Object.keys(C).length === car.cats.reduce((s, c) => s + c.teams.length, 0), 'todos los clubes de la carrera tienen caja; Racing: US$ ' + C.racing + ' M');
const div = d => car.cats.find(c => c.div === d).teams.map(id => C[id]);
ok(Math.min(...div('ar1')) >= 4 && Math.max(...div('ar1')) <= 25 && Math.max(...div('ar2')) <= 5 && Math.max(...div('ar6')) <= .2, 'Primera 4–25, Nacional ≤5, Promocional ≤0,2');
ok(C.racing > C[car.cats[0].teams.slice().sort((a, b) => D.TM[a].r - D.TM[b].r)[0]], 'el club de más nivel tiene más caja que el más chico');

console.log('\n== Ventanas');
ok(E.mkWindow({ phase: 'lobby', round: 0, total: 32, cfg: { seg: [16, 16] } }) === 'pre', 'pretemporada: abierto');
ok(E.mkWindow({ phase: 'lobby', round: 16, total: 32, cfg: { seg: [16, 16] } }) === 'rec', 'receso entre Apertura y Clausura: abierto');
ok(E.mkWindow({ phase: 'lobby', round: 18, total: 36, cfg: {} }) === 'rec', 'mitad de la liga en divisiones de una sola rueda larga: abierto');
ok(E.mkWindow({ phase: 'lobby', round: 5, total: 32, cfg: { seg: [16, 16] } }) === null && E.mkWindow({ phase: 'play', round: 0, total: 32, cfg: {} }) === null, 'a mitad de torneo o en pleno partido: cerrado');

console.log('\n== Compras');
const cfg = E.careerCfg(car);
const sel = car.cats[0].teams.find(id => id !== 'racing' && car.rosters[id].length >= 24);
const sq = car.rosters[sel], pj = sq.filter(p => p.p === 'MED').sort((a, b) => a.r - b.r)[0];
const precio = E.mkAsk(car, sel, pj.uid), cajaA = C.racing, cajaB = C[sel], nA = car.rosters.racing.length, nB = sq.length;
ok(E.mkBuy(car, { uid: pj.uid, from: sel, w: null }) === 'El mercado está cerrado', 'fuera de ventana no se compra');
const res = E.mkBuy(car, { uid: pj.uid, from: sel, w: 'pre' });
ok(res && res.ok && res.price === precio, 'compra de ' + pj.n + ' a ' + D.TM[sel].name + ' por US$ ' + precio + ' M');
ok(car.rosters.racing.includes(pj) && !car.rosters[sel].includes(pj) && car.rosters.racing.length === nA + 1 && car.rosters[sel].length === nB - 1, 'el jugador pasa de club con su uid ' + pj.uid);
ok(Math.abs(C.racing - (cajaA - precio)) < .02 && Math.abs(C[sel] - (cajaB + precio)) < .02, 'la caja baja (' + C.racing + ') y el vendedor cobra (' + C[sel] + ')');
ok(car.mk.log.length === 1 && car.mk.log[0][1] === pj.uid && car.mk.ven.altas === 1, 'queda anotado en el historial de pases');
ok(D.squad('racing').some(p => p.uid === pj.uid), 'el plantel cargado en el juego ya lo incluye');
// Arquero: el vendedor no queda con menos de 2.
const con2 = car.cats[0].teams.find(id => id !== 'racing' && car.rosters[id].filter(p => p.p === 'POR').length === 2);
if (con2) { const g = car.rosters[con2].find(p => p.p === 'POR'); ok(/no vende/.test(E.mkBuy(car, { uid: g.uid, from: con2, w: 'pre' })), D.TM[con2].name + ' no vende a uno de sus 2 arqueros'); }
// Sin plata.
const caro = car.cats[0].teams.filter(id => id !== 'racing').flatMap(id => car.rosters[id].map(p => [id, p])).sort((a, b) => E.mkAsk(car, b[0], b[1].uid) - E.mkAsk(car, a[0], a[1].uid))[0];
const cj = C.racing; C.racing = 0.01;
ok(E.mkBuy(car, { uid: caro[1].uid, from: caro[0], w: 'pre' }) === 'No te alcanza la plata', 'sin plata no se compra'); C.racing = cj;
// Plantel lleno.
const extra = car.rosters.racing.slice(); while (car.rosters.racing.length < 32) car.rosters.racing.push({ ...extra[0], uid: 'x' + car.rosters.racing.length });
ok(/completo/.test(E.mkBuy(car, { uid: pj.uid, from: 'racing', w: 'pre' }) + E.mkBuy(car, { uid: sq[0].uid, from: sel, w: 'pre' })), 'con 32 jugadores no se compra');
car.rosters.racing = extra;
// Tope de 5 por ventana.
car.rosters.racing.splice(24); E.careerCfg(car); C.racing = 999; let n = 1, msg = '';
for (const id of car.cats[0].teams.filter(x => x !== 'racing')) { if (n > 5) break; const p = car.rosters[id].filter(q => q.p === 'DEL').sort((a, b) => a.r - b.r)[0]; const r = E.mkBuy(car, { uid: p.uid, from: id, w: 'pre' }); if (r.ok) n++; else msg = r; if (n > 5) msg = E.mkBuy(car, { uid: car.rosters[car.cats[0].teams[5]][0].uid, from: car.cats[0].teams[5], w: 'pre' }); }
ok(/5 compras/.test(msg), 'máximo 5 altas por ventana: ' + msg);
ok(E.mkBuy(car, { uid: 'nadie', from: 'xx', w: 'rec' }) === 'Ese club no vende', 'un club fuera de la carrera no vende');

console.log('\n== Ventas');
const mio = car.rosters.racing.filter(p => p.p === 'DEF').sort((a, b) => b.r - a.r)[0];
const of = E.mkOffers(car, mio.uid);
ok(of.length >= 1 && of.length <= 3, of.length + ' ofertas por ' + mio.n + ': ' + of.map(o => D.TM[o.club].name + ' ' + o.price).join(', '));
ok(of.every(o => o.price >= E.mkPrice(mio) * .69 && o.price <= E.mkPrice(mio) * 1.01 && C[o.club] >= o.price && car.rosters[o.club].length < 32), 'cada oferta es del 70 % al 100 % del precio, de un club que puede pagar y tiene lugar');
ok(JSON.stringify(of) === JSON.stringify(E.mkOffers(car, mio.uid)), 'las ofertas son estables (no cambian al reabrir)');
const cr = C.racing, cb = C[of[0].club], vr = E.mkSell(car, { uid: mio.uid, to: of[0].club, w: 'pre' });
ok(vr.ok && car.rosters[of[0].club].includes(mio) && !car.rosters.racing.includes(mio) && Math.abs(C.racing - cr - of[0].price) < .02 && Math.abs(cb - C[of[0].club] - of[0].price) < .02, 'aceptar la oferta mueve al jugador y la plata');
const gks = car.rosters.racing.filter(p => p.p === 'POR'); while (car.rosters.racing.filter(p => p.p === 'POR').length > 2) car.rosters.racing.splice(car.rosters.racing.indexOf(car.rosters.racing.filter(p => p.p === 'POR')[0]), 1);
const g2 = car.rosters.racing.find(p => p.p === 'POR'), o2 = E.mkOffers(car, g2.uid)[0];
ok(/2 arqueros/.test(E.mkSell(car, { uid: g2.uid, to: o2 ? o2.club : 'river', w: 'pre' })), 'no podés quedarte con menos de 2 arqueros');

console.log('\n== Sala: táctica y desarrollo');
const car2 = E.realNew({ me: { club: 'racing' } }); E.mkInit(car2);
const cfg2 = E.careerCfg(car2), code = 'mkt1', pid = 'p1';
E.act({ a: 'create', room: code, pid, name: 'Yo', off: 1, speed: 100, cfg: cfg2 }); E.act({ a: 'pick', room: code, pid, team: 'racing' });
const room = E.rooms[code];
const vend = car2.cats[0].teams.find(id => id !== 'racing'), pv = car2.rosters[vend].filter(p => p.p === 'DEL').sort((a, b) => a.r - b.r)[0];
(room.dev = room.dev || {}); (room.dev[vend] = room.dev[vend] || {})[pv.uid] = { t: 'marca' };
const rb = E.mkBuy(car2, { uid: pv.uid, from: vend, w: 'pre' });
ok(rb.ok, 'compra en una carrera con la sala abierta');
const rt = E.mkRetac(code, pid, { uid: pv.uid, from: vend, to: 'racing' }), me = room && room.pl[pid];
ok(rt === null && me && me.tac && me.tac.xi.every(i => i >= 0 && i < D.squad('racing').length), 'la táctica de tu equipo se rearma con índices válidos');
ok((room.dev.racing && room.dev.racing[pv.uid] && room.dev.racing[pv.uid].t === 'marca' && !room.dev[vend][pv.uid]), 'el desarrollo del jugador se muda con él');
const bot = room && room.order.map(q => room.pl[q]).find(X => X.team === vend);
ok(!bot || bot.tac.xi.every(i => i >= 0 && i < D.squad(vend).length), 'el club vendedor también rearma su XI');
{ const r = E.rooms[code]; if (r && r.timer) clearInterval(r.timer); delete E.rooms[code]; }

console.log('\n== Interés del jugador');
{ const cI = E.realNew({ me: { club: 'racing' } }); E.mkInit(cI);
  const chico = cI.cats[0].teams.slice().sort((a, b) => D.TM[a].r - D.TM[b].r)[0], sup = cI.rosters[chico].slice().sort((a, b) => a.r - b.r)[0];
  const a = E.mkInteres(cI, chico, sup.uid);
  ok(a.nv === 'alta' && a.txt.length > 10, 'un suplente de ' + D.TM[chico].name + ' quiere venir a Racing: «' + a.txt + '»');
  const nac = cI.cats[1].teams[0], cN = E.realNew({ me: { club: nac } }); E.mkInit(cN);
  const gr = cN.cats[0].teams.slice().sort((x, y) => D.TM[y].r - D.TM[x].r).find(id => id !== 'racing'), fig = cN.rosters[gr].slice().sort((x, y) => y.r - x.r)[0];
  const b = E.mkInteres(cN, gr, fig.uid);
  ok(b.nv === 'baja', 'la figura de ' + D.TM[gr].name + ' no quiere bajar a ' + D.TM[nac].name + ': «' + b.txt + '»');
  cN.rosters[nac].splice(24); E.careerCfg(cN); cN.mk.caja[nac] = 999; const caja = cN.mk.caja[nac], r1 = E.mkBuy(cN, { uid: fig.uid, from: gr, w: 'pre' });
  ok(typeof r1 === 'string' && /no quiso venir/.test(r1) && cN.mk.caja[nac] === caja && cN.rosters[gr].includes(fig), 'si dice que no, no se cobra nada: ' + r1);
  ok(/ya te dijo que no/.test(E.mkBuy(cN, { uid: fig.uid, from: gr, w: 'pre' })), 'en la misma ventana la respuesta no cambia');
  { const r2 = E.mkBuy(cN, { uid: fig.uid, from: gr, w: 'rec' }); ok(!/ya te dijo/.test(r2.ok ? '' : r2), 'en la ventana siguiente se puede volver a intentar (' + (r2.ok ? 'aceptó' : r2) + ')'); }
  const ps = Object.keys(cN.rosters).filter(id => id !== nac).flatMap(id => cN.rosters[id].map(p => E.mkInteres(cN, id, p.uid).nv));
  ok(['alta', 'media', 'baja'].every(n => ps.includes(n)), 'hay de los tres niveles: ' + ['alta', 'media', 'baja'].map(n => n + ' ' + ps.filter(x => x === n).length).join(', ')); }

console.log('\n== Pases entre clubes de la IA');
{ const cA = E.realNew({ me: { club: 'racing' } }); E.mkInit(cA); const copia = JSON.stringify(cA), tam0 = Object.fromEntries(Object.entries(cA.rosters).map(([id, r]) => [id, r.length])); const yoA = cA.rosters.racing.map(p => p.uid).join();
  const ch = E.mkIA(cA, 'pre'), L = cA.mk.log.filter(x => x[7] === 'pre');
  ok(L.length >= 20 && L.length <= 150 && ch.length > 0, L.length + ' pases en la pretemporada entre ' + ch.length + ' clubes');
  ok(E.mkIA(cA, 'pre').length === 0 && cA.mk.log.filter(x => x[7] === 'pre').length === L.length, 'se hacen una sola vez por ventana');
  ok(cA.rosters.racing.map(p => p.uid).join() === yoA && L.every(x => x[3] !== 'racing' && x[4] !== 'racing'), 'tu club no compra ni vende solo');
  const tam = Object.values(cA.rosters).map(r => r.length), cajas = Object.values(cA.mk.caja);
  // Mínimo 20 (E5); un club que arranca con menos (Pacífico (GA), 19 reales en 2027) no baja de lo que tenía: la regla se aplica al cierre.
  ok(Object.entries(cA.rosters).every(([id, r]) => r.length >= Math.min(20, tam0[id])) && Math.max(...tam) <= 32 && cajas.every(c => c >= 0), 'planteles entre ' + Math.min(...tam) + ' y ' + Math.max(...tam) + ', ninguno por debajo de 20 (o de lo que tenía) y ninguna caja en negativo');
  const lv = id => cA.cats.findIndex(c => c.teams.includes(id)); const LV = [0, 1, 2, 2, 3, 4, 3, 4];
  ok(L.every(x => Math.abs(LV[lv(x[3])] - LV[lv(x[4])]) <= 1 && x[6] && x[2]), 'cada pase es entre divisiones vecinas y queda anotado con el puesto');
  const cB = JSON.parse(copia); E.mkIA(cB, 'pre'); E.loadSquads && E.loadSquads(cA.rosters);
  ok(JSON.stringify(cB.mk.log) === JSON.stringify(cA.mk.log), 'mismos pases con la misma carrera (deterministas)');
  const r2 = E.mkIA(cA, 'rec'); ok(cA.mk.log.filter(x => x[7] === 'rec').length < L.length, 'en el receso hay menos movimiento (' + cA.mk.log.filter(x => x[7] === 'rec').length + ')');
  ok(JSON.stringify(cA.mk).length < 30000, 'el mercado con los pases ocupa ' + (JSON.stringify(cA.mk).length / 1024).toFixed(1) + ' KB'); }

console.log('\n== Ofertas de la IA por tus jugadores');
{ let cP = null, P = [];
  for (const cl of ['lanus', 'racing', 'velez', 'huracan', 'tigre', 'banfield', 'instituto', 'union', 'talleres', 'belgrano']) { const c = E.realNew({ me: { club: cl } }); E.mkInit(c); E.mkIA(c, 'pre'); const L = E.mkPropuestas(c, 'pre'); if (L.length >= 2) { cP = c; P = L; break; } }
  ok(cP && P.length >= 2 && P.length <= 3, 'llegan ' + P.length + ' ofertas sin poner a nadie en venta');
  const yo = cP.me.club, val = P.every(o => { const p = cP.rosters[yo].find(x => x.uid === o.uid); return p && o.price >= E.mkPrice(p) * .89 && o.price <= E.mkPrice(p) * 1.31 && cP.mk.caja[o.club] >= o.price && cP.rosters[o.club].length < 32 && o.club !== yo; });
  ok(val, 'del 90 % al 130 % del precio, de clubes que pueden pagar y tienen lugar: ' + P.map(o => D.TM[o.club].name + ' ' + o.price).join(', '));
  ok(JSON.stringify(E.mkPropuestas(cP, 'pre')) === JSON.stringify(P), 'se generan una sola vez por ventana');
  const copia = JSON.parse(JSON.stringify(cP)); copia.mk.pk = ''; D.loadSquads(copia.rosters);
  ok(JSON.stringify(E.mkPropuestas(copia, 'pre')) === JSON.stringify(P), 'deterministas con la misma carrera'); D.loadSquads(cP.rosters);
  ok(E.mkResponder(cP, { i: 0, a: 'no', w: 'rec' }) === 'Esa oferta ya venció', 'fuera de su ventana, la oferta venció');
  const n0 = cP.mk.pro.length, r0 = E.mkResponder(cP, { i: n0 - 1, a: 'no', w: 'pre' });
  ok(r0.ok && cP.mk.pro.length === n0 - 1, 'rechazar la borra');
  const pre = cP.mk.pro[0].price, rm = E.mkResponder(cP, { i: 0, a: 'mas', w: 'pre' });
  ok(rm.ok && (rm.r === 'sube' ? Math.abs(cP.mk.pro[0].price - pre * 1.15) < pre * .06 : rm.r === 'retira' && !cP.mk.pro.some(o => o.price === pre && o.c)), 'pedir más: ' + (rm.r === 'sube' ? 'sube de ' + pre + ' a ' + rm.price : 'el club se retira'));
  if (rm.r === 'sube') {
    ok(/Ya pediste más/.test(E.mkResponder(cP, { i: 0, a: 'mas', w: 'pre' })), 'pedir más solo una vez');
    const o = cP.mk.pro[0], cy = cP.mk.caja[yo], cc = cP.mk.caja[o.club], nY = cP.rosters[yo].length, ra = E.mkResponder(cP, { i: 0, a: 'si', w: 'pre' });
    ok(ra.ok && cP.rosters[yo].length === nY - 1 && cP.rosters[o.club].some(x => x.uid === o.uid) && Math.abs(cP.mk.caja[yo] - cy - o.price) < .02 && Math.abs(cc - cP.mk.caja[o.club] - o.price) < .02 && !cP.mk.pro.some(x => x.uid === o.uid), 'aceptar: ' + ra.n + ' se va a ' + D.TM[o.club].name + ' por ' + o.price);
    ok(cP.mk.log.some(x => x[1] === o.uid && x[3] === yo), 'queda en la lista de pases');
  }
  // mínimos: con 18 jugadores ya no se acepta
  const cM = E.realNew({ me: { club: 'lanus' } }); E.mkInit(cM); cM.mk.pro = [{ uid: cM.rosters.lanus.find(p => p.p === 'DEL').uid, club: 'racing', price: .1, y: cM.season, w: 'pre', c: 0 }]; cM.mk.caja.racing = 99;
  cM.rosters.lanus = cM.rosters.lanus.sort((a, b) => (a.p === 'POR') - (b.p === 'POR')).slice(cM.rosters.lanus.length - 18); if (!cM.rosters.lanus.some(p => p.uid === cM.mk.pro[0].uid)) cM.mk.pro[0].uid = cM.rosters.lanus.find(p => p.p !== 'POR').uid;
  ok(/menos de 18/.test(E.mkResponder(cM, { i: 0, a: 'si', w: 'pre' })), 'no te deja con menos de 18 jugadores');
  { const g1 = cP.rosters[yo].slice().sort((a, b) => a.r - b.r)[0], g2 = cP.rosters[yo].slice().sort((a, b) => b.r - a.r)[0], chico = cP.cats[1].teams[0];
    const a = E.mkGanas(cP, g1.uid, 'river'), b = E.mkGanas(cP, g2.uid, chico);
    ok(a.k === 'irse' && b.k === 'quedarse' && a.txt && b.txt, 'qué quiere el jugador: un suplente a River «' + a.txt + '»; la figura a ' + D.TM[chico].name + ' «' + b.txt + '»'); }
  const t = E.careerCfg(cP).teams.slice(), c2 = E.careerClose(cP, tbl(t), sg(t)).car;
  ok(!(c2.mk.pro && c2.mk.pro.length), 'las ofertas vencen al cerrar la temporada'); }

console.log('\n== Cierre de temporada');
const car3 = E.realNew({ me: { club: 'racing' } }); E.mkInit(car3);
const antes = { ...car3.mk.caja }, t = E.careerCfg(car3).teams.slice();
const c3 = E.careerClose(car3, tbl(t), sg(t)).car;
ok(c3.mk && c3.mk.caja.racing > antes.racing, 'al cerrar, Racing cobra el ingreso de la temporada: ' + antes.racing + ' → ' + c3.mk.caja.racing);
const camp = c3.tit.find(x => x[0] === 2026 && x[3] === 'liga' && c3.cats[0].teams.includes(x[2]));
const otro = c3.cats[0].teams.find(id => id !== (camp && camp[2]) && !c3.tit.some(x => x[0] === 2026 && x[2] === id));
const gan = id => (c3.mk.caja[id] - antes[id]) / E.mkBase(id, 'ar1');
if (camp) ok(gan(camp[2]) >= .85 && Math.abs(gan(otro) - .6) < .05, 'el campeón cobra premio (' + gan(camp[2]).toFixed(2) + ' de su base) y un club sin títulos el 60 % (' + gan(otro).toFixed(2) + ')');
ok(c3.mk.ven === null && c3.mk.venta.length === 0, 'la ventana arranca de cero la temporada siguiente');
const tam = JSON.stringify(c3.mk).length;
ok(tam < 12000, 'el mercado ocupa ' + (tam / 1024).toFixed(1) + ' KB en el guardado');
const viejo = E.realNew({ me: { club: 'racing' } }), t4 = E.careerCfg(viejo).teams.slice(), c4 = E.careerClose(viejo, tbl(t4), sg(t4)).car;
ok(!c4.mk, 'una carrera que nunca abrió el mercado no guarda nada');

console.log('\n== Uruguay');
const uy = E.realNew({ lg: 'uy', me: { club: 'uy_boston' } });
const mu = E.mkInit(uy);
ok(mu && Object.keys(mu.caja).length === 30 && uy.cats[0].teams.every(id => mu.caja[id] >= .8 && mu.caja[id] <= 6), 'Uruguay: 30 clubes, Primera entre 0,8 y 6 M');

console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK');
process.exit(fails ? 1 : 0);
