// Rivalidades (public/clasicos.js, generado por tools/generar-clasicos.js): dos por club, fuentes simétricas,
// rival de la zona coherente, clásico de un partido y titulares de clásico. node test-rivalidades.js
'use strict';
const E = require('./public/engine'), { DIVS, TM, CUPS, LEAGUES } = require('./public/data'), C = require('./public/clasicos');
const G = require('./tools/generar-clasicos');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const R = C.RIV, div = {}, cat = {}, reg = {};
for (const L of LEAGUES) L.order.forEach((d, i) => { cat[d] = i; });
for (const d of DIVS) for (const t of d.teams) div[t.id] = d.id;
for (const c of CUPS) for (const id of c.clubs) reg[id] = c.id;
const ids = Object.keys(div);

ok(JSON.stringify(G.generar()) === JSON.stringify(R), 'public/clasicos.js está al día con el generador');
ok(ids.length === 200 && ids.every(id => R[id]) && Object.keys(R).length === 200, 'los 200 clubes del juego tienen sus rivalidades (y no hay clubes de más)');
ok(ids.every(id => R[id].length === 2 && R[id][0][0] !== R[id][1][0]), 'cada club tiene exactamente 2 rivales distintos');
ok(ids.every(id => R[id].every(e => e[0] !== id && TM[e[0]] && div[e[0]])), 'ningún club es rival de sí mismo y todos los rivales existen y están en una categoría');
ok(ids.every(id => R[id][0][1] === 'c' && R[id][1][1] === 's'), 'el primero es el principal y el segundo el secundario');
ok(ids.every(id => R[id].every(e => (e[3] === 'f' || e[3] === 'z') && (e[3] === 'f' || e[2] === null))), 'origen con fuentes o de la zona; los de la zona no tienen nombre de clásico');
ok(ids.every(id => R[id].filter(e => e[3] === 'f').every(e => R[e[0]].some(x => x[0] === id && x[3] === 'f' && x[2] === e[2]))), 'las rivalidades con fuentes son simétricas y con el mismo nombre de los dos lados');
ok(ids.every(id => { const f = R[id].filter(e => e[3] === 'f').length, z = R[id].findIndex(e => e[3] === 'z'); return z < 0 || z >= f; }), 'las de la zona solo completan los lugares que faltan (después de las con fuentes)');
const pares = new Set(); let rep = 0;
for (const [a, b] of G.PARES) { const k = [a, b].sort().join('|'); if (pares.has(k) || a === b) rep++; pares.add(k); }
ok(!rep, 'sin pares repetidos ni un club contra sí mismo en la lista con fuentes');
const conF = ids.reduce((s, id) => s + R[id].filter(e => e[3] === 'f').length, 0);
ok(conF === 104, 'entran los 52 pares con fuentes que están en el juego (17 con dos fuentes y 35 de Wikipedia; Rampla queda afuera): ' + conF / 2);
// rival de la zona: misma región (o la vecina en Uruguay) y la categoría más cercana posible
const regOf = id => id.startsWith('uy_') ? ({ uy_juventud: 'can', uy_oriental: 'can' }[id] || (['uy_cerrolargo', 'uy_maldonado', 'uy_plaza', 'uy_atenas', 'uy_paysandu', 'uy_tacuarembo'].includes(id) ? 'int' : 'mvd')) : reg[id];
let malZ = [];
for (const id of ids) for (const e of R[id].filter(x => x[3] === 'z')) {
  const ya = new Set([id, ...R[id].filter(x => x !== e && R[id].indexOf(x) < R[id].indexOf(e)).map(x => x[0])]);
  const misma = ids.filter(x => !ya.has(x) && regOf(x) === regOf(id));
  if (misma.length) {
    const best = Math.min(...misma.map(x => Math.abs(cat[div[x]] - cat[div[id]])));
    if (regOf(e[0]) !== regOf(id) || Math.abs(cat[div[e[0]]] - cat[div[id]]) !== best) malZ.push(id + '→' + e[0]);
  } else if (!(id.startsWith('uy_') === e[0].startsWith('uy_'))) malZ.push(id + '→' + e[0]);
}
ok(!malZ.length, 'cada rival de la zona es de la misma región y de la categoría más cercana ' + malZ.slice(0, 5).join(' '));
ok(R.boca[0][0] === 'river' && R.racing[0][0] === 'independiente' && R.uy_penarol[0][0] === 'uy_nacional', 'Superclásico, Avellaneda y el clásico uruguayo son principales');
ok(R.atlanta[0][0] === 'chacarita' && R.atlanta[1][0] === 'allboys' && R.allboys[0][0] === 'nuevachicago', 'Atlanta: Chacarita principal y All Boys secundario; All Boys: Nueva Chicago principal');

// clásico de un partido
ok(C.clasico('boca', 'river').n === 'Superclásico' && C.clasico('river', 'boca').n === 'Superclásico', 'clasico() es simétrico y trae el nombre');
ok(C.clasico('lanus', 'talleresre') && C.clasico('talleresre', 'lanus'), 'es clásico si es el principal de uno de los dos (Talleres RE) aunque para el otro sea secundario');
ok(!C.clasico('atlanta', 'allboys') && C.rival('atlanta', 'allboys') === 'r', 'secundario para los dos: rival, no clásico');
ok(C.rival('boca', R.boca[1][0]) === 'r' && !C.clasico('boca', R.boca[1][0]), 'el rival de la zona es «rival», nunca clásico');
ok(!C.rival('boca', 'uy_penarol') && !C.clasico('boca', 'tigre'), 'sin rivalidad: null');
let asim = 0; for (const a of ids) for (const b of ids) if (a < b && (String(C.rival(a, b)) !== String(C.rival(b, a)))) asim++;
ok(!asim, 'rival() es simétrico en los 200×200 cruces');
ok(E.clasico === C.clasico && E.rival === C.rival, 'el motor expone clasico y rival');

// titulares de clásico
const T = x => E.titText(x, 3);
ok(/Superclásico/.test(T(['boca', 'river', 2, 1, '', 'l'])) && /Boca Juniors/.test(T(['boca', 'river', 2, 1, '', 'l'])), 'triunfo en el clásico: nombra el clásico y al ganador');
ok(/Clásico de Avellaneda/.test(T(['independiente', 'racing', 1, 1, '', 'e'])), 'empate en el clásico: nombra el clásico');
ok(/el Clásico/.test(T(['uy_penarol', 'uy_nacional', 0, 2, '', 'v'])) && !/El Clásico/.test(T(['uy_penarol', 'uy_nacional', 0, 2, '', 'v']).slice(1)), '«El Clásico» se escribe «el Clásico» dentro de la frase');
ok(/clásico/.test(T(['instituto', 'racingcba', 1, 1, 'instituto', 'p'])) && /Instituto/.test(T(['instituto', 'racingcba', 1, 1, 'instituto', 'p'])), 'clásico por penales: gana el de la tanda; sin nombre propio dice «clásico»');
ok(/88'/.test(T(['boca', 'river', 2, 1, '', 'f88'])), 'clásico ganado sobre la hora: conserva el minuto');
ok(!/Clásico|clásico/.test(T(['atlanta', 'allboys', 2, 0, '', 'l'])), 'un rival secundario no lleva titular de clásico');
let pend = 0; for (const id of ids) for (const e of R[id]) for (const x of [[id, e[0], 2, 1, '', 'l'], [id, e[0], 0, 0, '', 'c'], [id, e[0], 1, 2, '', 'r'], [id, e[0], 1, 1, id, 'p'], [id, e[0], 1, 0, '', 'f90']]) { const t = T(x); if (/[{}]|undefined|null/.test(t)) pend++; }
ok(!pend, 'ningún titular de las 400 rivalidades deja {} sin completar');
ok(T(['boca', 'river', 2, 1, '', 'l']) === T(['boca', 'river', 2, 1, '', 'l']), 'determinista');
const tr = E.titRound([['velez', 'boca', 5, 0, '', 'g'], ['tigre', 'colon', 3, 2, '', 'r'], ['river', 'boca', 1, 0, '', 'l']], 0);
ok(tr[0].i === 2 && /Superclásico/.test(tr[0].t), 'en la fecha, el clásico va primero aunque haya goleada o remontada');
const rd = [['boca', 'river', 1, 0, '', 'l'], ['racing', 'independiente', 2, 0, '', 'l'], ['rosario', 'newells', 3, 1, '', 'l'], ['estudiantes', 'gimnasia', 1, 0, '', 'l'], ['colon', 'union', 2, 1, '', 'l']];
const ts = E.titRound(rd, 0).map(o => o.t), tpl = ts.map(t => t.replace(/[A-ZÁÉÍÓÚ][\wáéíóúñ'().-]*(\s[A-ZÁÉÍÓÚ(][\wáéíóúñ'().-]*)*/g, 'X').replace(/\d+-\d+/g, 'S'));
ok(new Set(tpl).size >= 4, 'cinco clásicos ganados en la misma fecha no repiten la misma plantilla (hay 4)');

console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
