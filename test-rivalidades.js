// Rivalidades (public/clasicos.js, generado por tools/generar-clasicos.js desde la lista del dueño): datos, correcciones,
// tres niveles por partido (clásico, pica, rivales) y titulares. node test-rivalidades.js
'use strict';
const E = require('./public/engine'), { DIVS, TM } = require('./public/data'), C = require('./public/clasicos');
const G = require('./tools/generar-clasicos');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
// Clubes del juego: los 199 de las divisiones 2027 y los 7 sin categoría (archivados, conservan sus rivales).
const R = C.RIV, ids = [...DIVS.flatMap(d => d.teams.map(t => t.id)), ...G.ARCHIVO_2027], en = new Set(ids);

ok(JSON.stringify(G.generar()) === JSON.stringify(R), 'public/clasicos.js está al día con la lista del dueño');
ok(ids.length === 206 && ids.every(id => R[id]) && Object.keys(R).length === 206, 'los 206 clubes del juego están en la lista (y no hay clubes de más)');
ok([...G.SIN_FILA].every(id => R[id] && R[id].length === 0), '4 ascendidos de 2027 quedan sin rivales: Huracán (IW), Pacífico (GA), Bella Vista y Bella Italia');
ok(G.ARCHIVO_2027.every(id => TM[id] && TM[id].hid) && R.santamarina.length === 2 && R.muniz.length === 2, 'los archivados 2027 siguen ocultos y conservan sus rivales');
ok(ids.every(id => R[id].length <= 2 && R[id].every(e => e[0] !== id && en.has(e[0]))), 'a lo sumo 2 rivales por club, nunca sí mismo y todos en el juego');
ok(ids.every(id => !R[id][1] || R[id][0][0] !== R[id][1][0]), 'principal y secundario son clubes distintos');
ok(ids.every(id => R[id].every((e, k) => e[1] === (k || R[id].length === 1 && G.leer().L[id][0] === null ? 's' : 'p'))), 'el casillero respeta la lista (principal / secundario)');
const L = G.leer().L;
ok(L.union[1] === 'newells' && L.velez[1] === 'huracan', 'correcciones del dueño: secundario de Unión = Newell\'s y de Vélez = Huracán');
ok(R.uy_cerro.length === 0 && R.alumni.length === 0 && R.lasparejas.length === 0, '«—» queda vacío: no se completa por cercanía (Cerro, Alumni, Las Parejas)');
ok(JSON.stringify(R.gimnasiajujuy) === '[["zapla","p",null],["gimnasiatiro","s",null]]' && JSON.stringify(R.zapla) === '[["gimnasiajujuy","p",null]]' && C.nivel('zapla', 'gimnasiajujuy') === 'c', 'Gimnasia (J)–Altos Hornos Zapla es clásico; Gimnasia y Tiro sigue de secundario');
ok(C.nivel('juventudunidag', 'gimcdu') === 'c' && JSON.stringify(R.juventudunidag) === '[["gimcdu","p",null],["douglashaig","s",null]]' && JSON.stringify(R.gimcdu) === '[["juventudunidag","p",null],["defbelgranovr","s",null]]' && C.nivel('juventudunidag', 'douglashaig') === 'r', 'Juventud Unida (G)–Gimnasia (CdU) es clásico y Douglas Haig, su rival secundario');

// niveles
const N = C.nivel;
ok(N('boca', 'river') === 'c' && N('independiente', 'racing') === 'c' && N('uy_penarol', 'uy_nacional') === 'c', 'clásico: principales mutuos (Boca–River, Avellaneda, Peñarol–Nacional)');
ok(N('boca', 'sanlorenzo') === 'p', 'pica: secundarios mutuos (Boca–San Lorenzo)');
ok(N('argentinos', 'platense') === 'p' && N('lanus', 'talleresre') === 'p', 'pica: principal para uno y secundario para el otro (Argentinos–Platense, Lanús–Talleres RE)');
ok(N('velez', 'huracan') === 'r' && N('uy_liverpool', 'uy_danubio') === 'r', 'rivales: solo uno nombra al otro (Vélez → Huracán, Liverpool → Danubio)');
ok(N('boca', 'tigre') === null && N('uy_cerro', 'uy_penarol') === null, 'sin rivalidad: null');
let asim = 0; for (const a of ids) for (const b of ids) if (a < b && N(a, b) !== N(b, a)) asim++;
ok(!asim, 'nivel() es simétrico en los 206×206 cruces');
ok(C.clasico('river', 'boca').n === 'Superclásico' && !C.clasico('boca', 'sanlorenzo'), 'clasico() solo para nivel clásico, con el nombre');
ok(E.nivel === C.nivel && E.clasico === C.clasico, 'el motor expone nivel y clasico');

// titulares
const T = x => E.titText(x, 3);
ok(/Superclásico/.test(T(['boca', 'river', 2, 1, '', 'l'])) && /Boca Juniors/.test(T(['boca', 'river', 2, 1, '', 'l'])), 'clásico: nombra el clásico y al ganador');
ok(/Clásico de Avellaneda/.test(T(['independiente', 'racing', 1, 1, '', 'e'])), 'empate en el clásico');
ok(/el Clásico/.test(T(['uy_penarol', 'uy_nacional', 0, 2, '', 'v'])), '«El Clásico» se escribe «el Clásico» dentro de la frase');
ok(/clásico/.test(T(['instituto', 'racingcba', 1, 1, 'instituto', 'p'])) && /Instituto/.test(T(['instituto', 'racingcba', 1, 1, 'instituto', 'p'])), 'clásico por penales, sin nombre propio');
ok(/pica/i.test(T(['boca', 'sanlorenzo', 2, 1, '', 'l'])) && /pica/i.test(T(['boca', 'sanlorenzo', 1, 1, '', 'e'])), 'pica: frase propia al ganar y al empatar');
ok(!/pica|clásico|Clásico/i.test(T(['velez', 'huracan', 2, 0, '', 'l'])), 'rivales: titular normal');
let pend = 0; for (const a of ids) for (const e of R[a]) for (const x of [[a, e[0], 2, 1, '', 'l'], [a, e[0], 0, 0, '', 'c'], [a, e[0], 1, 2, '', 'r'], [a, e[0], 1, 1, a, 'p'], [a, e[0], 1, 0, '', 'f90']]) if (/[{}]|undefined|null/.test(T(x))) pend++;
ok(!pend, 'ningún titular de las rivalidades deja {} sin completar');
const tr = E.titRound([['velez', 'tigre', 5, 0, '', 'g'], ['boca', 'sanlorenzo', 1, 0, '', 'l'], ['river', 'boca', 1, 0, '', 'l']], 0);
ok(tr.map(o => o.i).join() === '2,1,0', 'en la fecha va primero el clásico, después la pica y después el resto');

// clásicos ganados en el registro de carrera (logro «Ganador de clásicos»)
{ const m = (a, b, ga, gb, pen) => ({ a, b, ga, gb, pen: pen || '' });
  const r = { hist: [[m('boca', 'river', 2, 1)], [m('river', 'boca', 1, 1)], [m('river', 'boca', 3, 0)], [m('boca', 'river', 1, 1, 'boca'), m('independiente', 'racing', 1, 0)], [m('boca', 'sanlorenzo', 4, 0)]] };
  const n = E.clasicosGanados(r, 'boca');
  ok(n === 2 && E.clasicosGanados(r, 'river') === 1 && E.clasicosGanados(r, 'racing') === 0 && E.clasicosGanados({}, 'boca') === 0, 'clásicos ganados: cuenta el triunfo y el de penales; no el empate, la derrota ni la pica (' + n + ')');
  ok(/clw:clasicosGanados\(r,t\)/.test(require('fs').readFileSync(__dirname + '/public/engine.js', 'utf8')), 'el registro de carrera lleva clw'); }

console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
