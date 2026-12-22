// Extras en la carrera personalizada: planteles propios, mercado, tabla histórica, títulos y técnicos (antes solo en la realista).
// node test-extras-personalizada.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const tbl = ids => ids.map((id, i) => ({ id, pj: 14, gf: 40 - i, ga: 10 + i, pts: 36 - i * 2, g: 11 - i, e: 3, p: i }));
const cerrar = car => { const r = E.careerClose(car, tbl(E.careerCfg(car).teams.slice()), null); if (r.error) throw new Error(r.error); return r.car; };

const nueva = () => E.careerNew({ k: 2, n: 8, ud: 2, fmt: 'liga1', me: { club: 'boca', cat: 0 }, picks: [['sacachispas'], ['river']] });
let car = nueva(); if (car.error) throw new Error(car.error);
const ids = car.cats.flatMap(c => c.teams);
ok(car.mode === 'pers' && ids.every(id => car.rosters[id] && car.rosters[id].length >= 18), 'la carrera nueva lleva el plantel de sus ' + ids.length + ' clubes');
const mk = E.mkInit(car);
ok(mk && ids.every(id => mk.caja[id] > 0), 'el mercado abre con caja para todos los clubes');
const sc = D.DIVS.find(d => d.teams.some(t => t.id === 'sacachispas')).id;
ok(mk.caja.sacachispas < mk.caja.boca / 5 && mk.caja.river > mk.caja.sacachispas, 'la caja sale de la división de origen, no de la categoría elegida: Boca ' + mk.caja.boca + ', River en la segunda ' + mk.caja.river + ', Sacachispas (' + sc + ') ' + mk.caja.sacachispas);
mk.caja.boca = 100; let compra = null;
for (const p of car.rosters.sacachispas.slice().sort((a, b) => a.r - b.r)) { const n = car.rosters.boca.length, e = E.mkBuy(car, { w: 'pre', from: 'sacachispas', uid: p.uid }); if (car.rosters.boca.length === n + 1) { compra = p; break; } if (/5|máx/.test(String(e))) break; }
ok(!compra || car.rosters.boca.some(p => p.uid === compra.uid) && !car.rosters.sacachispas.some(p => p.uid === compra.uid), compra ? 'una compra pasa al jugador de plantel: ' + compra.n : 'nadie aceptó venir (también es un resultado válido del mercado)');
ok(Array.isArray(E.mkIA(car, 'pre')), 'los clubes de la IA operan en la ventana');

const c1 = cerrar(car), c2 = cerrar(c1);
ok(c1.ht && Object.keys(c1.ht).length === 2 && c2.tit.length > c1.tit.length && c1.tit.length >= 2, 'tabla histórica de las dos categorías y títulos de cada temporada');
ok(c1.rosters && c1.cats.flatMap(c => c.teams).every(id => c1.rosters[id].length >= 18), 'los planteles pasan a la temporada siguiente');
ok(Object.keys(E.dtView(c2).dtr).length > 0, 'ranking de técnicos');

ok(Object.values(c2.mk.caja).every(x => x >= 0) && c1.mk.caja.sacachispas < c1.mk.caja.boca, 'el ingreso de la temporada nunca deja a un club chico con caja negativa: ' + c1.mk.caja.sacachispas);

const vieja = nueva(); delete vieja.rosters; delete vieja.mk; const h0 = JSON.stringify([vieja.hist, vieja.ht, vieja.tit]);
ok(E.mkInit(vieja) && vieja.rosters.boca.length >= 18 && JSON.stringify([vieja.hist, vieja.ht, vieja.tit]) === h0, 'una personalizada ya empezada arranca los Extras desde ahora, sin inventar historial');
ok(E.mkInit({ ...nueva(), single: 1, mk: undefined }) === null, 'un torneo suelto sigue sin mercado');
const w = (round, total, cfg) => E.mkWindow({ phase: 'lobby', round, total, cfg });
ok(w(0, 7, { fmt: 'mixto' }) === 'pre' && w(3, 7, { fmt: 'mixto' }) === 'rec' && w(0, 2, { fmt: 'copa', displayFmt: 'mixto' }) === null && w(1, 2, { fmt: 'copa', displayFmt: 'mixto' }) === null, 'pretemporada y receso abren; en los playoffs, donde la ronda vuelve a 0, no se reabre');
const t0 = Date.now(), g = E.careerNew({ k: 6, n: 30, ud: 3, fmt: 'liga1', me: { club: 'boca', cat: 0 } });
const real = JSON.stringify(E.realNew({ me: { club: 'boca' } })).length;
ok(!g.error && JSON.stringify(g).length < real * 1.2, 'la más grande (6 × 30) pesa parecido a la realista (' + (real / 1e6).toFixed(2) + ' MB): ' + (JSON.stringify(g).length / 1e6).toFixed(2) + ' MB, ' + (Date.now() - t0) + ' ms');
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
