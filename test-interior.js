// Clubes y torneos del interior (26/12/2026): Regional Amateur 2026 y Argentino del Interior 2027. node test-interior.js
'use strict';
const fs = require('fs'), D = require('./public/data'), E = require('./public/engine'), S = require('./public/squads.json');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const N = { alianzacc: 'patagonia', laishi: 'litoral', mascherano: 'bonaerense', villacubas: 'noa', pazjuniors: 'cordoba', racingolavarria: 'bonaerense', colonsj: 'litoral', concepcionfc: 'noa', huracangoya: 'litoral', desamparados: 'cuyo' };
const ids = Object.keys(N), cup = id => D.CUPS.find(c => c.id === id), enDiv = new Set(D.DIVS.flatMap(d => d.teams.map(t => t.id)));

ok(ids.every(id => D.TM[id] && D.TM[id].hid && !enDiv.has(id)), 'los 10 clubes nuevos tienen ficha y no entran en ninguna división');
ok(ids.every(id => D.CUPS.filter(c => !c.nac && c.clubs.includes(id)).map(c => c.id).join() === N[id]), 'cada uno está en su torneo regional');
ok(Object.entries({ zapla: 'noa', pacificoga: 'cuyo', juventudunidag: 'litoral', huracaniw: 'bonaerense' }).every(([id, c]) => cup(c).clubs.includes(id)), 'los 4 ascendidos también están en el suyo');
ok(ids.every(id => { const q = S[id] || [], n = q.map(p => p.number); return q.length >= 18 && q.filter(p => p.p === 'POR').length >= 2 && new Set(q.map(p => p.n)).size === q.length && n.every(Boolean) && new Set(n).size === n.length; }), 'planteles de 18 o más, con 2 arqueros, sin nombres ni dorsales repetidos');
ok(ids.every(id => S[id].every(p => /^Estimación propia/.test(p.ratingSource) && p.r >= 42 && p.r <= 47 && /^https:/.test(p.roleSource || '') || /^Regla del juego/.test(p.roleSource || ''))), 'medias estimadas e identificadas, y fuente en cada jugador');
const nom = ids.flatMap(id => S[id].map(p => p.n)); ok(new Set(nom).size === nom.length, 'ningún jugador repetido entre los 10');
ok(ids.every(id => D.DTS[id]) && ids.every(id => fs.existsSync('public/crests/' + id + '.png') && fs.statSync('public/crests/' + id + '.png').size < 20000), 'técnico y escudo liviano de cada uno');
ok(cup('regional').clubs.length === 8 && cup('interior').clubs.length === 14 && D.CUPS.every(c => new Set(c.clubs).size === c.clubs.length && c.clubs.every(id => D.TM[id] && (S[id] || []).length >= 16)), 'Regional con 8 clubes, Argentino del Interior con 14, y todas las copas sin repetidos y con plantel');
const K = D.catalog(), r = K.find(e => e.key === 'cup:regional'), i = K.find(e => e.key === 'cup:interior');
ok(r && r.sizes.copa.includes(8) && i && i.sizes.liga1.includes(14), 'los dos torneos están en el catálogo de salas');
ok(E.titleName({ div: 'cup:regional', cup: cup('regional').title }) === 'Campeón del Torneo Regional Amateur 2026', 'título del campeón: ' + E.titleName({ div: 'cup:regional', cup: cup('regional').title }));
ok(E.realNew({ me: { club: 'zapla' } }).cats.every(c => !c.teams.some(t => N[t])) && E.realNew({ me: { club: 'desamparados' } }).error, 'la carrera no cambia: los clubes nuevos no aparecen ni se pueden elegir');
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
