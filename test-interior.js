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
ok(cup('regional').clubs.length === 245 && cup('interior').clubs.length === 16 && D.CUPS.every(c => new Set(c.clubs).size === c.clubs.length && c.clubs.every(id => D.TM[id] && D.squad(id).length >= 16)), 'Regional con 245 clubes, Argentino del Interior con 16, y todas las copas sin repetidos y con plantel');
// los 245 del Regional: por región, con nombre propio, y plantel jugable aunque no haya uno publicado
const R = cup('regional').clubs, gen = R.filter(D.genericos), nue = R.filter(id => /^ra_/.test(id)), tope = f => Math.max(...nue.map(f));
ok(D.RREG.length === 8 && D.RREG.flatMap(g => g[1]).join() === R.join() && nue.length === 230 && nue.every(id => D.TM[id].hid && !enDiv.has(id)), 'ocho regiones, 230 clubes nuevos fuera de toda división');
{ const n = R.map(id => D.TM[id].name); ok(new Set(n).size === n.length && tope(id => D.TM[id].name.length) <= 20, 'nombres cortos y sin repetir'); }
ok(gen.length === 221 && ['ra_escorpion', 'ra_paranasn', 'ra_benhur'].every(id => !D.genericos(id)) && !D.genericos('boca') && !D.genericos('desamparados'), '221 con plantel genérico; los publicados no se marcan');
ok(nue.every(id => { const q = D.squad(id), n = q.map(p => p.number); return q.filter(p => p.p === 'POR').length >= 2 && ['DEF', 'MED', 'DEL'].every(p => q.some(x => x.p === p)) && new Set(n).size === n.length && new Set(q.map(p => p.n)).size === q.length && q.every(p => p.r >= 38 && p.r <= 47); }), 'todos con dos arqueros, todas las líneas, sin dorsales ni nombres repetidos y medias de 38 a 47');
ok(nue.every(id => { const f = 'public/crests/' + id + '.png', hay = fs.existsSync(f); return hay ? !D.TM[id].sinEsc && fs.statSync(f).size < 20000 : D.TM[id].sinEsc === 1; }), 'escudo liviano, o marcado para no pedirlo');
ok([['ra_estudiantessl', 'cuyo'], ['ra_9dejuliom', 'cordoba']].every(([id, c]) => D.CUPS.filter(x => x.clubs.includes(id)).map(x => x.id).join() === c && !D.genericos(id) && !enDiv.has(id) && fs.existsSync('public/crests/' + id + '.png')) && Object.keys(D.TM).filter(id => D.TM[id].ra && !D.genericos(id)).every(id => { const q = D.squad(id), n = p => q.filter(x => x.p === p).length; return q.length >= 16 && n('POR') >= 2 && n('DEF') >= 5 && n('MED') >= 5 && n('DEL') >= 3 && new Set(q.map(x => x.number)).size === q.length && new Set(q.map(x => x.n)).size === q.length; }), 'Estudiantes (SL) y 9 de Julio (Mort.) están solo en su copa regional; los planteles publicados que quedan cortos se completan por línea');
ok(nue.every(id => D.CUPS.filter(c => !c.nac && !c.intl && c.id !== 'regional' && c.id !== 'interior' && c.clubs.includes(id)).length === 1), 'cada club del Regional juega además en la copa de su zona, en una sola');
for (const id of ['litoral', 'noa', 'patagonia', 'bonaerense']) { const c = cup(id); let ok1 = true; for (let k = 0; k < 30; k++) { const q = D.rivalesAlAzar(c.clubs, 15, c); ok1 = ok1 && new Set(q).size === 15 && q.filter(x => !D.genericos(x)).length >= Math.min(8, c.clubs.filter(x => !D.genericos(x)).length - 1); } ok(ok1, 'rivales al azar de ' + id + ': sin repetir y al menos la mitad con plantel publicado'); }
const K = D.catalog(), r = K.find(e => e.key === 'cup:regional'), i = K.find(e => e.key === 'cup:interior');
ok(r && r.sizes.copa.includes(32) && !r.sizes.liga1.includes(245) && i && i.sizes.liga1.includes(16), 'los dos torneos están en el catálogo de salas');
ok(E.titleName({ div: 'cup:regional', cup: cup('regional').title }) === 'Campeón del Torneo Regional Amateur 2026', 'título del campeón: ' + E.titleName({ div: 'cup:regional', cup: cup('regional').title }));
ok(E.realNew({ me: { club: 'zapla' } }).cats.every(c => !c.teams.some(t => N[t])) && E.realNew({ me: { club: 'desamparados' } }).error, 'la carrera no cambia: los clubes nuevos no aparecen ni se pueden elegir');
console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
