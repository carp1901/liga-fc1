// Ascensos y descensos 2027 (lista del dueño, 21/12/2026): cantidades por división, cada movimiento, clubes archivados,
// los 4 ascendidos del Regional Amateur con plantel real y la carrera arrancando en 2027. node test-ascensos-2027.js
'use strict';
const fs = require('fs'), path = require('path');
const D = require('./public/data'), E = require('./public/engine'), S = require('./public/squads.json');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const div = id => D.DIVS.find(d => d.id === id).teams.map(t => t.id), en = (id, d) => div(d).includes(id);
const AR = ['ar1', 'ar2', 'ar3', 'ar5', 'ar4', 'ar6'];

console.log('== Cantidades 2027');
const cant = { ar1: 30, ar2: 36, ar3: 23, ar5: 36, ar4: 28, ar6: 16 };
ok(AR.every(d => div(d).length === cant[d]), AR.map(d => d + ' ' + div(d).length).join(', '));
const todos = AR.flatMap(div);
ok(new Set(todos).size === todos.length, 'ningún club en dos divisiones (' + todos.length + ' clubes argentinos)');

console.log('\n== Movimientos');
const mov = [
  ['ar1', ['godoycruz', 'madryn']], ['ar2', ['aldosivi', 'estudiantesrc', 'arsenal', 'excursionistas', 'sanmartinformosa', 'cipolletti']],
  ['ar3', ['lujan', 'berazategui', 'acassuso', 'nuevachicago', 'sanmiguel']], ['ar5', ['guemes', 'huracaniw', 'juventudunidag', 'pacificoga', 'zapla']],
  ['ar4', ['ituzaingo', 'uai', 'barrancas', 'argentinorosario']]];
for (const [d, ids] of mov) ok(ids.every(id => en(id, d)), d + ': ' + ids.join(', '));
const fuera = { ar1: ['aldosivi', 'estudiantesrc'], ar2: ['godoycruz', 'madryn', 'acassuso', 'nuevachicago', 'sanmiguel', 'guemes'], ar3: ['arsenal', 'excursionistas', 'ituzaingo', 'uai'],
  ar5: ['sanmartinformosa', 'cipolletti', 'santamarina', 'sarmientores', 'soldemayo', 'tucumancentral'], ar4: ['lujan', 'berazategui', 'muniz'], ar6: ['barrancas'] };
ok(Object.entries(fuera).every(([d, ids]) => ids.every(id => !en(id, d))), 'los que suben o bajan ya no están en su división 2026');
ok(['acassuso', 'nuevachicago', 'sanmiguel'].every(id => E.isMetro ? E.isMetro(id) : true) && en('guemes', 'ar5'), 'rama metropolitana (Acassuso, Chicago, San Miguel a la B) e interior (Güemes al Federal A)');

console.log('\n== Sin categoría en 2027 (archivados)');
const arch = ['santamarina', 'sarmientores', 'soldemayo', 'tucumancentral', 'muniz'];
ok(arch.every(id => D.TM[id] && D.TM[id].hid && !todos.includes(id)), 'Santamarina, Sarmiento (R), Sol de Mayo, Tucumán Central y Muñiz: ocultos y fuera de las divisiones');
ok(arch.every(id => (S[id] || []).length >= 18), 'conservan su plantel');
const md = fs.readFileSync(path.join(__dirname, 'planteles/archivo-2027.md'), 'utf8');
ok(arch.every(id => md.includes('| ' + id + ' |')) && /Muñiz[^\n]*Desafiliado/.test(md), 'quedan anotados en planteles/archivo-2027.md (Muñiz como desafiliado, no descendido)');

console.log('\n== Ningún club perdido');
// Los 200 clubes de las divisiones 2026 (argentinos y uruguayos) siguen en el juego: en una división o archivados.
const ID26 = 'boca river racing independiente sanlorenzo estudiantes velez talleres lanus rosario huracan belgrano argentinos defensa newells union tigre platense banfield gimnasia centralcba rivadavia instituto atletico barracas riestra sarmiento aldosivi gimnasiamza estudiantesrc'.split(' ');
ok(ID26.every(id => D.TM[id] && S[id]), 'los 30 de Primera 2026 siguen en el juego con plantel');
const conPlantel = Object.keys(D.TM).filter(id => !D.TM[id].intl && !/^(uy|ra)_/.test(id));
ok(conPlantel.length === 184 && conPlantel.every(id => (S[id] || []).length >= 18), 'los 170 clubes argentinos de 2026 más los 4 ascendidos y los 10 del interior (184) siguen en el juego, todos con plantel');

console.log('\n== Los 4 ascendidos del Regional Amateur');
const nuevos = { huracaniw: 'Huracán (IW)', juventudunidag: 'Juventud Unida (G)', pacificoga: 'Pacífico (GA)', zapla: 'Altos Hornos Zapla' };
for (const [id, nm] of Object.entries(nuevos)) {
  const sq = S[id] || [], arq = sq.filter(p => p.p === 'POR').length;
  ok(D.TM[id] && D.TM[id].name === nm && sq.length >= 18 && arq >= 2 && sq.every(p => p.n && p.p && p.ratingSource && /Estimación propia/.test(p.ratingSource)),
    nm + ': ' + sq.length + ' jugadores, ' + arq + ' arqueros, medias identificadas como estimación');
  ok(sq.every(p => /soloascenso\.com\.ar\/perfil\//.test(p.ageSource || '')), nm + ': cada jugador con su perfil de Soloascenso como fuente');
  ok(D.DTS[id], nm + ': DT ' + D.DTS[id]);
}
const nombres = Object.keys(nuevos).flatMap(id => S[id].map(p => p.n));
ok(new Set(nombres).size === nombres.length, 'ningún jugador repetido entre los 4');

console.log('\n== Carrera 2027');
for (const id of Object.keys(nuevos)) {
  const car = E.realNew({ me: { club: id } });
  const fa = car.cats.find(c => c.div === 'ar5'), z = car.zones && car.zones.ar5;
  ok(!car.error && car.season === 2027 && car.cats[car.me.cat].div === 'ar5' && fa.teams.length === 36 && z && z.length === 4 && z.every(x => x.length === 9) && z.flat().includes(id),
    nuevos[id] + ': carrera 2027 en el Federal A (4 zonas de 9)');
}
{ const car = E.realNew({ me: { club: 'godoycruz' } });
  ok(car.season === 2027 && car.cats[car.me.cat].div === 'ar1' && car.cup.join() === '2,4,2,1', 'Godoy Cruz arranca en Primera 2027 con los cupos 2,4,2,1');
  ok(car.lib && car.lib.grupos.flat().length === 32, 'Libertadores de la primera temporada: los grupos reales 2026 (por ahora)'); }
{ const car = E.realNew({ me: { club: 'uai' } }); ok(car.cats[car.me.cat].div === 'ar4', 'UAI Urquiza arranca en la Primera C'); }
ok(E.realNew({ me: { club: 'muniz' } }).error, 'Muñiz no se puede elegir para una carrera 2027');

{ const S = require('./public/squads.json'), mal = ['huracaniw', 'juventudunidag', 'pacificoga', 'zapla'].filter(id => { const n = S[id].map(p => p.number); return n.some(x => !x) || new Set(n).size !== n.length; });
  ok(!mal.length, 'los 4 ascendidos del Regional tienen dorsales completos y sin repetir' + (mal.length ? ': ' + mal : '')); }
{ // Nivel: los 11 mejores de cada club movido quedan dentro del rango de los que siguen en su categoría (± 0,25: los ajustes son enteros).
  const { MOVIDOS } = require('./tools/ajustes-nivel'), S = require('./public/squads.json');
  const xi = id => S[id].map(p => p.r).sort((a, b) => b - a).slice(0, 11).reduce((a, b) => a + b, 0) / 11, mal = [];
  const cambian = MOVIDOS.filter(m => m.desde !== m.hasta), mov = new Set(cambian.map(m => m.id));   // los de desde == hasta son solo correcciones de equilibrio
  for (const m of cambian) { const d = D.DIVS.find(x => x.id === m.hasta), q = d.teams.map(t => t.id).filter(id => !mov.has(id)), v = q.map(xi), r = q.map(id => D.TM[id].r);
    if (!en(m.id, m.hasta) || xi(m.id) < Math.min(...v) - .25 || xi(m.id) > Math.max(...v) + .25 || D.TM[m.id].r < Math.min(...r) || D.TM[m.id].r > Math.max(...r)) mal.push(m.id + ' ' + xi(m.id).toFixed(1)); }
  ok(cambian.length === 29 && !mal.length, 'los 29 clubes que cambiaron de categoría (21 argentinos y 8 uruguayos) tienen un nivel acorde a la nueva' + (mal.length ? ': ' + mal.join(', ') : '')); }
console.log('\n== Carreras guardadas antes del cambio (tamaños de 2026)');
{ // B Metro 22, Federal A 37 y Promocional 17, con los clubes que hoy están archivados: tienen que seguir cerrando temporadas.
  let car = E.realNew({ me: { club: 'quilmes' } }); const cat = d => car.cats.find(c => c.div === d), hoy = { ...car.rosters };
  cat('ar5').teams.push('santamarina'); cat('ar6').teams.push('muniz'); car.zones.ar5[0].push('santamarina'); car.zones.ar6[1].push('muniz'); // se guardó con seis categorías: el Interior y el Regional se suman al cerrar la primera temporada (181 y no 182: Santamarina ya está en el Federal A)
  car.cats.splice(6).forEach(c => c.teams.forEach(id => delete hoy[id])); car.k = 6; car.fmts = car.fmts.slice(0, 6); for (const k of ['ar7', 'ar8']) delete car.zones[k]; delete car.zn; delete car.zg; const b = cat('ar3').teams, fuera = b.pop(); delete hoy[fuera];
  for (const id of ['santamarina', 'muniz']) hoy[id] = D.squadMode(id, false).map((p, i) => ({ ...p, uid: id + '-' + i })); car.rosters = hoy; car.season = 2026;
  const tam = car.cats.map(c => c.teams.length).join(); let bien = tam === '30,36,22,37,28,17', det = '';
  for (let y = 0; y < 2 && bien; y++) {
    // El club propio termina 12.º en su zona: el sorteo cambia en cada carrera y, si ascendiera a Primera, el cierre pediría la tabla del Apertura, que acá no se juega.
    const yo = 'quilmes', ids = E.careerCfg(car).teams.filter(id => id !== yo), zona = car.zones.ar2.find(z => z.includes(yo)).filter(id => id !== yo);
    ids.splice(ids.indexOf(ids.filter(id => zona.includes(id))[10]) + 1, 0, yo);
    const r = E.careerClose(car, ids.map((id, i) => ({ id, pj: 0, gf: 100 - i, ga: i, pts: 1000 - i * 10, g: 50 - i, e: 0, p: 0 })));
    if (r.error) { bien = false; det = r.error; break } car = r.car;
    bien = car.cats.map(c => c.teams.length).join() === tam + ',64,181' && Object.entries(car.zones).every(([d, Z]) => Z.flat().length === cat(d).teams.length); det = Object.entries(car.zones).map(([d, Z]) => d + ' ' + Z.map(z => z.length).join('/')).join(', '); }
  ok(bien, '2 cierres sin perder clubes: ' + det);
  const L = E.rzlOf('ar3', 22).find(z => z.k === 'D'), N = E.rzlOf('ar3', 23).find(z => z.k === 'D');
  ok(L.a === 21 && L.b === 22 && N.a === 22 && N.b === 23, 'la leyenda de descenso de la B Metro marca siempre los 2 últimos'); }

console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
