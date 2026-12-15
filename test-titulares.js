// Titulares de prensa (ENG.titCode / titText / titRound): situación de cada partido, bordes, textos completos, determinismo,
// sin repetir plantilla en una fecha y códigos en la vista de una liga simulada. node test-titulares.js
'use strict';
const E = require('./public/engine'), { DIVS, TM } = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const C = (ga, gb, pen, ev) => E.titCode(ga, gb, pen, ev);
// ev: [minuto, lado que suma el gol, tipo, nombre, asistencia]
ok(C(2, 1, '', [[10, 1, 'g'], [50, 0, 'g'], [70, 0, 'g']]) === 'r', 'remontada: el local estaba 0-1 y ganó 2-1');
ok(C(2, 1, '', [[10, 1, 'g'], [50, 0, 'g'], [70, 0, 'og']]) === 'r', 'remontada con un gol en contra (suma para el rival del que lo hace)');
ok(C(1, 3, '', [[5, 0, 'g'], [40, 1, 'g'], [60, 1, 'p'], [80, 1, 'g']]) === 'r', 'remontada del visitante');
ok(C(1, 0, '', [[85, 0, 'g']]) === 'f85' && C(1, 0, '', [[84, 0, 'g']]) === 'l', 'gol decisivo: al 85 sí, al 84 no');
ok(C(1, 1, '', [[20, 0, 'g'], [90, 1, 'g']]) === 'f90', 'empate sobre la hora');
ok(C(3, 1, '', [[10, 0, 'g'], [20, 0, 'g'], [88, 0, 'g'], [89, 1, 'g']]) === 'l', 'un gol al final que no cambia el resultado no es «decisivo»');
ok(C(3, 0, '', [[1, 0, 'g'], [2, 0, 'g'], [3, 0, 'g']]) === 'g' && C(2, 0, '', [[1, 0, 'g'], [2, 0, 'g']]) === 'l', 'goleada: diferencia de 3 sí, de 2 no');
ok(C(0, 0, 'boca', []) === 'p' && C(0, 0, '', []) === 'c' && C(2, 2, '', null) === 'e' && C(0, 1, '', null) === 'v', 'penales, 0-0, empate y triunfo de visitante');
ok(C(2, 1, '', null) === 'l' && C(2, 1, '', [[10, 1, 'g']]) === 'l', 'sin goles completos (datos viejos) no inventa remontada ni gol final');
ok(C(1, 1, '', [[3, 0, 'y'], [20, 0, 'g'], [30, 1, 'g'], [40, 1, 'r']]) === 'e', 'las tarjetas no cuentan como goles');

// textos
const ids = DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);
const casos = [['r', 2, 1], ['f88', 1, 0], ['f90', 1, 1], ['g', 4, 0], ['g', 0, 5], ['p', 1, 1], ['c', 0, 0], ['e', 2, 2], ['v', 0, 1], ['l', 2, 0]];
let todos = true, nombres = true;
casos.forEach(([c, ga, gb], j) => { const a = ids[j], b = ids[j + 10], pen = c == 'p' ? b : ''; for (let k = 0; k < 12; k++) { const t = E.titText([a, b, ga, gb, pen, c], k);
  if (/[{}]|undefined|NaN/.test(t) || t.length < 20) todos = false;
  const gana = ga > gb ? a : gb > ga ? b : pen || null;
  if (gana && !t.includes(TM[gana].name)) nombres = false; if (!gana && !(t.includes(TM[a].name) && t.includes(TM[b].name))) nombres = false;
  if (/^f/.test(c) && !t.includes(c.slice(1) + "'")) nombres = false } });
ok(todos, 'ningún titular queda con marcas sin completar, «undefined» o vacío');
ok(nombres, 'el titular nombra al ganador (o a los dos en un empate) y el minuto del gol final');
ok(E.titText([ids[0], ids[1], 0, 0, ids[1], 'p'], 3).includes(TM[ids[1]].name + ' '), 'en penales el ganador es el de la tanda');
ok(E.titText([ids[0], ids[1], 3, 1, '', 'l'], 4).includes('3-1') && E.titText([ids[0], ids[1], 1, 3, '', 'v'], 4).includes('3-1'), 'el marcador va del ganador al perdedor');
ok(!casos.some(([c, ga, gb]) => /(boludo|puto|concha|forro|mierda)/i.test(E.titText([ids[0], ids[1], ga, gb, '', c], 0))), 'sin insultos');
// determinismo y fecha sin repetir
const fecha = ids.slice(0, 30).reduce((o, id, j, a) => { if (j % 2 == 0) o.push([id, a[j + 1], j % 3, (j + 1) % 2, '', ['l', 'v', 'e'][j % 3 == 0 ? 0 : j % 3]]); return o }, []);
ok(fecha.length === 15, 'fecha de prueba con 15 partidos');
const t1 = E.titRound(fecha, 5), t2 = E.titRound(JSON.parse(JSON.stringify(fecha)), 5);
ok(JSON.stringify(t1) === JSON.stringify(t2), 'determinista: la misma fecha da los mismos titulares');
ok(t1.length === 15 && new Set(t1.map(o => o.i)).size === 15, 'un titular por partido');
{ const por = {}; fecha.forEach((x, i) => (por[x[5]] = por[x[5]] || []).push(t1.find(o => o.i == i).t));
  ok(Object.values(por).every(L => { const n = L.length, plant = new Set(L.map(t => t.replace(/[A-ZÁÉÍÓÚ][\wáéíóúñ.]*( [A-ZÁÉÍÓÚ(][\wáéíóúñ.)]*)*/g, 'X').replace(/\d+-\d+/g, 'S'))); return plant.size >= Math.min(n, 3) }), 'no repite plantilla mientras haya otras disponibles para esa situación') }
{ const r2 = [['boca', 'river', 2, 1, '', 'r'], ['racing', 'independiente', 0, 0, '', 'c'], ['huracan', 'sanlorenzo', 1, 4, '', 'g']]; const o = E.titRound(r2, 1).map(x => x.i);
  ok(o.join(',') === '0,2,1', 'orden de importancia: remontada, goleada, 0-0') }

// liga simulada: los códigos llegan en la vista
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
let V = null; const room = 'tit1';
let e = E.act({ a: 'create', pid: 'p0', name: 'Yo', room, uid: 'u0', off: 1, cfg: { div: 'ar1', fmt: 'liga1', n: 8 } });
if (!e) e = E.act({ a: 'pick', room, pid: 'p0', team: 'boca' }); if (e) throw new Error(e);
E.act({ a: 'rivals', room, pid: 'p0', random: true }); E.listen(room, 'p0', x => { V = x });
const R = E.rooms[room];
for (let t = 0; t < 1e6 && R.phase !== 'end'; t++) { if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p0', v: true }); E.tickRoom(room) }
E.act({ a: 'pause', room, pid: 'p0', v: 1 }); E.tickRoom(room);
const fh = (V && V.fh) || [], cods = fh.flat().map(x => x[5]);
ok(fh.length === 7 && cods.length === 28, 'la vista trae las 7 fechas con sus 28 partidos');
ok(cods.every(c => /^(r|f\d{2,3}|g|p|c|e|v|l)$/.test(c)), 'cada partido trae un código válido: ' + [...new Set(cods.map(c => c[0]))].sort().join(' '));
ok(fh.every((rd, k) => rd.every((x, i) => x[5] === E.titCode(x[2], x[3], x[4], R.hist[k][i].d.ev))), 'el código de la vista es el mismo que da titCode con los goles del partido');
for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
