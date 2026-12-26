// Extras de la carrera: tabla histórica por división (car.ht) y títulos de todo el mundo simulado (car.tit).
// node test-extras.js
'use strict';
const E = require('./public/engine'), D = require('./public/data');
E.CFG.offline = true; E.CFG.fastWaits = true;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const TM = D.TM;
const sg1 = ids => Object.fromEntries(ids.map((id, i) => [id, { pj: 15, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 3 }])), sg = ids => [sg1(ids), sg1(ids)];
const tbl = ids => ids.map((id, i) => ({ id, pj: 29, gf: 60 - i, ga: 10 + i, pts: 80 - i * 2, g: 25 - i, e: 5, p: i }));
const cerrar = car => { const t = E.careerCfg(car).teams.slice(); const r = E.careerClose(car, tbl(t), sg(t)); if (r.error) throw new Error(r.error); return r.car; };

console.log('== Argentina: dos temporadas');
let car = E.realNew({ me: { club: 'racing' } });
ok(!car.ht && !car.tit, 'una carrera nueva no trae datos de extras (las viejas tampoco: arrancan en el próximo cierre)');
const c1 = cerrar(car);
const ks = Object.keys(c1.ht);
ok(ks.length === car.cats.length && ks.every(k => Object.keys(c1.ht[k].t).length > 0), 'tabla histórica de las ' + ks.length + ' divisiones después de la 1.ª temporada');
const pr = c1.ht[car.cats[0].div || car.cats[0].name];
ok(pr.n === car.cats[0].name && pr.t.racing && pr.t.racing[0] === 1 && pr.t.racing[1] === 29 && pr.t.racing[7] === tbl(E.careerCfg(car).teams).find(q => q.id === 'racing').pts, 'Primera: Racing con 1 temporada, 29 PJ y los puntos de tu tabla');
const otra = c1.ht[car.cats[1].div || car.cats[1].name], o1 = Object.values(otra.t)[0];
ok(o1[0] === 1 && o1[1] > 0 && o1[2] + o1[3] + o1[4] === o1[1] && o1[7] === o1[2] * 3 + o1[3], 'una división simulada tiene PJ = G + E + P y puntos = 3G + E');
const tipos = new Set(c1.tit.map(x => x[3])), comps = c1.tit.map(x => x[1]);
ok(c1.tit.every(x => x[0] === 2027 && TM[x[2]]), 'todos los títulos son de 2027 (primera temporada) y de clubes que existen');
ok(comps.some(c => /Apertura/.test(c)) && comps.some(c => /Clausura/.test(c)) && comps.some(c => /Tabla Anual/.test(c)) && comps.includes('Copa Libertadores') && comps.includes('Copa Sudamericana') === !!(car.sud && car.sud.champ), 'títulos de Primera (Apertura, Clausura, Tabla Anual) y Libertadores; la Sudamericana solo si terminó: ' + comps.slice(0, 4).join(', ') + '…');
ok(tipos.has('liga') && tipos.has('torneo') && tipos.has('intl'), 'tipos de título: ' + [...tipos].join(', '));
ok(car.cats.slice(1, 7).every(c => comps.includes(c.name)), 'un campeón por cada división del ascenso');
ok(D.REG8.every(n => comps.some(c => c.startsWith('Regional Amateur') && c.endsWith(n))), 'Regional Amateur: un campeón por cada una de las ocho regiones');
const c2 = cerrar(c1);
const r2 = c2.ht[car.cats[0].div || car.cats[0].name].t;
ok(Object.values(r2).some(r => r[0] === 2), 'la segunda temporada suma sobre la primera');
ok(c2.tit.length > c1.tit.length && c2.tit.some(x => x[0] === 2028) && c2.tit.filter(x => x[0] === 2027).length === c1.tit.length, 'los títulos 2028 se agregan sin tocar los de 2027');
ok(JSON.stringify({ ht: c2.ht, tit: c2.tit }).length < 60000, 'el guardado de extras queda chico: ' + JSON.stringify({ ht: c2.ht, tit: c2.tit }).length + ' bytes en 2 temporadas');
ok(Array.isArray(pr.r) && pr.r[0] === 2027 && pr.r[2] === Math.max(...Object.values(pr.t).map(x => x[7])), 'récord de puntos en una temporada de Primera: ' + JSON.stringify(pr.r));
ok(!c1.ht.__proto__.racing && c1.ht !== c2.ht, 'cada cierre arma copias nuevas');

console.log('\n== Uruguay');
const uc0 = E.realNew({ lg: 'uy', me: { club: 'uy_boston' } }), ut = E.careerCfg(uc0).teams.slice(), ur = E.careerClose(uc0, tbl(ut), [sg1(ut), sg1(ut), { iw: 'uy_nacional' }]), u = ur.car, uc = u.tit.map(x => x[1]);
ok(uc.includes('Campeonato Uruguayo') && u.tit.some(x => /Intermedio/.test(x[1]) && x[2] === 'uy_nacional') && Object.keys(u.ht).length >= 1, 'Uruguay: campeón uruguayo, Intermedio y tabla histórica: ' + uc.join(', '));
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
