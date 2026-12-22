// Uruguay 2027: clubes de cada división según la temporada real y planteles reales. node test-uruguay.js
'use strict';
const D = require('./public/data'), S = require('./public/squads.json'), fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const u1 = D.DIVS.find(d => d.id == 'uy1').teams.map(t => t.id), u2 = D.DIVS.find(d => d.id == 'uy2').teams.map(t => t.id);
ok(u1.length == 16 && u2.length == 14, 'Primera con 16 clubes y Segunda con 14 (' + u1.length + ' y ' + u2.length + ')');
ok(['uy_plaza', 'uy_rentistas', 'uy_colon'].every(id => u1.includes(id)) && ['uy_danubio', 'uy_progreso', 'uy_cerrolargo'].every(id => u2.includes(id) && !u1.includes(id)), 'Primera 2027: suben Plaza Colonia, Rentistas y Colón; bajan Danubio, Progreso y Cerro Largo');
ok(['uy_bellavista', 'uy_bellaitalia'].every(id => u2.includes(id)), 'Segunda 2027: llegan Bella Vista y Bella Italia desde la Divisional C');
ok(D.UY_ANUAL_PREV.length == 16 && new Set(D.UY_ANUAL_PREV).size == 16 && D.UY_ANUAL_PREV[0] == 'uy_penarol' && D.UY_ANUAL_PREV[1] == 'uy_torque' && D.UY_ANUAL_PREV.every(id => D.TM[id]), 'Tabla Anual 2026 completa (define los pases libres de la Copa 2027)');
ok(['uy_cerrito', 'uy_uruguaymvd', 'uy_rampla', 'uy_artigas', 'uy_sudamerica', 'uy_villaesp', 'uy_canadian'].every(id => D.TM[id] && D.TM[id].hid && !u1.includes(id) && !u2.includes(id)), 'los clubes que salieron siguen en TM (ocultos) para no romper carreras guardadas');
ok([...u1, ...u2].every(id => fs.existsSync('public/crests/' + id + '.png')), 'todos los clubes uruguayos tienen escudo');
const csv = fs.readFileSync('planteles/borradores/uruguay-primera-2026/completo.csv', 'utf8').trim().split('\n'), H = csv[0].split(','), iSrc = H.indexOf('rating_source');
ok(u1.every(id => S[id] && S[id].length >= 18), 'los 16 clubes de Primera tienen plantel real (mínimo ' + Math.min(...u1.map(id => (S[id] || []).length)) + ' jugadores)');
ok(u1.every(id => { const n = S[id].map(p => p.number).filter(x => x != null); return new Set(n).size == n.length; }), 'sin dorsales repetidos en ningún club');
ok(csv.slice(1).every(l => /Estimación propia identificada/.test(l)), 'todas las medias están identificadas como estimaciones propias (no EA)');
ok(u1.every(id => S[id].every(p => p.r >= 45 && p.r <= 82)), 'medias dentro de la escala del juego (45 a 82, ya sin el +10)');
const avg = id => S[id].reduce((s, p) => s + p.r, 0) / S[id].length;
ok(avg("uy_nacional") > 66 && avg("uy_penarol") > 66 && ['uy_plaza', 'uy_rentistas', 'uy_colon'].every(id => avg('uy_nacional') > avg(id) + 5 && avg('uy_penarol') > avg(id) + 5), 'los grandes quedan por encima de los recién ascendidos (Nacional ' + avg('uy_nacional').toFixed(1) + ' / Colón ' + avg('uy_colon').toFixed(1) + ')');
const csv2 = fs.readFileSync('planteles/borradores/uruguay-segunda-2026/completo.csv', 'utf8').trim().split('\n').slice(1);
ok(u2.every(id => S[id] && S[id].length >= 22 && new Set(S[id].map(p => p.number)).size == S[id].length), 'Segunda: los 14 clubes con plantel (22 o más) y sin dorsales repetidos');
ok(u2.every(id => S[id].filter(p => p.p == 'POR').length >= 2), 'Segunda: todos los clubes con 2 arqueros o más');
ok([...u1, ...u2].every(id => S[id].length <= 32), 'ningún plantel pasa de 32');
ok(u1.every(id => S[id].filter(p => p.p == 'POR').length >= 2 && S[id].filter(p => /^Juvenil \(/.test(p.n)).length <= 1), 'Primera: todos con 2 arqueros o más y a lo sumo un juvenil de relleno');
{ const m = {}, rep = []; for (const id of [...u1, ...u2]) for (const p of S[id]) if (!/^Juvenil \(/.test(p.n)) { const k = p.n + '|' + (p.birthDate || '?'); if (p.birthDate && m[k]) rep.push(p.n + ' (' + m[k] + ' y ' + id + ')'); m[k] = id; } ok(!rep.length, 'ningún jugador en dos clubes uruguayos' + (rep.length ? ': ' + rep.join(', ') : '')); }
ok(csv2.length && csv2.every(l => /Estimación propia identificada/.test(l)), 'Segunda: todas las medias identificadas como estimaciones');
const E = require('./public/engine'), cp = E.copaLiga('uy').teams;
ok(cp.length == 30 && new Set(cp).size == 30 && [...u1, ...u2].every(id => cp.includes(id)), 'Copa AUF: el sorteo incluye a los 30 clubes uruguayos (llave de 32 con 2 pases libres)');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
