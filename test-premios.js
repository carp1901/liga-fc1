// Premios del torneo (ENG.awards): reglas de cada premio, determinismo, copa, DT y peso de las estadísticas en el estado guardado.
// node test-premios.js
'use strict';
const E = require('./public/engine'), D = require('./public/data'), { DIVS } = D;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
const TEAMS = DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);

function jugar(room, cfg, team) {
  let V = null, antes = null;
  let e = E.act({ a: 'create', pid: 'p0', name: 'Yo', room, uid: 'u0', off: 1, cfg });
  if (!e) e = E.act({ a: 'pick', room, pid: 'p0', team }); if (e) throw new Error(e);
  E.act({ a: 'rivals', room, pid: 'p0', random: true });
  E.listen(room, 'p0', x => { V = x; if (x.phase !== 'end' && x.round > 0) antes = x });
  const R = E.rooms[room];
  for (let t = 0; t < 2e6 && R.phase !== 'end'; t++) {
    if (['pre', 'lobby'].includes(R.phase)) E.act({ a: 'ready', room, pid: 'p0', v: true });
    for (const m of R.ms || []) { const p = m.pend; if (p && p.id != null) { p.sh = p.sh || 'C'; p.dv = p.dv || 'L' } }
    E.tickRoom(room);
  }
  E.act({ a: 'pause', room, pid: 'p0', v: 1 }); E.tickRoom(room);
  return { R, V, antes };
}
const fila = (R, a) => { const k = Object.keys(R.pst).find(k => { const c = k.lastIndexOf(':'), t = k.slice(0, c); return t === a.t && D.squad(t)[+k.slice(c + 1)].n === a.n }); const e = R.pst[k], x = D.squad(a.t)[+k.split(':').pop()]; return { e, x, tp: R.ptp[a.t] } };

// ---- Liga de 30 equipos ----
const { R, V, antes } = jugar('prem1', { div: 'ar1', fmt: 'liga1', n: TEAMS.length }, 'boca');
ok(R.phase === 'end', 'la liga termina');
ok(antes && antes.pz === undefined, 'la vista no trae premios mientras el torneo sigue');
const pz = V && V.pz, K = k => (pz || []).find(a => a.k === k);
ok(Array.isArray(pz) && ['mvp', 'gol', 'asi', 'arq', 'dt'].every(k => K(k)), 'la vista final trae los premios: ' + (pz || []).map(a => a.k).join(', '));
{ const a = K('mvp'), f = fila(R, a); ok(f.x.p !== 'POR' && f.e[0] * 2 >= f.tp, 'mejor jugador: no es arquero y jugó ≥50 % (' + a.n + ', ' + f.e[0] + '/' + f.tp + ', nota ' + a.v.nota + ')');
  // nadie elegible tiene mejor nota respecto de su posición
  const L = Object.entries(R.pst).map(([k, e]) => { const c = k.lastIndexOf(':'), t = k.slice(0, c), x = D.squad(t)[+k.slice(c + 1)]; return { t, x, pj: e[0], nota: e[1] / e[0] / 10, tp: R.ptp[t] } });
  const pm = {}; L.forEach(y => { const q = pm[y.x.p] || (pm[y.x.p] = [0, 0]); q[0] += y.nota * y.pj; q[1] += y.pj });
  const rel = y => Math.round((y.nota - pm[y.x.p][0] / pm[y.x.p][1]) * 1000) / 1000, yo = L.find(y => y.t === a.t && y.x.n === a.n);
  ok(!L.some(y => y.x.p !== 'POR' && y.pj * 2 >= y.tp && rel(y) > rel(yo) + 1e-9), 'mejor jugador: tiene la mejor nota respecto de su posición entre los elegibles');
  const rv = K('rev'); if (rv) { const g = fila(R, rv); ok(Number.isFinite(g.x.age) && g.x.age <= 21 && g.e[0] * 10 >= g.tp * 3 && rv.v.age === g.x.age, 'revelación: ' + rv.n + ', ' + g.x.age + ' años, ' + g.e[0] + '/' + g.tp + ' partidos') }
  else ok(!L.some(y => Number.isFinite(y.x.age) && y.x.age <= 21 && y.pj * 10 >= y.tp * 3), 'sin revelación solo si nadie cumple la regla') }
{ const a = K('arq'), f = fila(R, a); ok(f.x.p === 'POR' && f.e[0] * 2 >= f.tp && a.v.gr === f.e[2] && a.v.vi === f.e[3], 'mejor arquero: es arquero, jugó ≥50 % y sus datos coinciden (' + a.n + ', ' + a.v.gr + ' goles en ' + a.v.pj + ')');
  const otros = Object.entries(R.pst).filter(([k, e]) => e[2] != null && e[0] * 2 >= R.ptp[k.slice(0, k.lastIndexOf(':'))]);
  ok(!otros.some(([, e]) => e[2] / e[0] < a.v.gr / a.v.pj - 1e-9), 'mejor arquero: nadie elegible recibió menos goles por partido') }
ok(K('gol').n === V.gs[0].n && K('gol').v === V.gs[0].v && K('asi').n === V.as[0].n && K('asi').v === V.as[0].v, 'goleador y asistidor coinciden con las tablas de la vista');
ok(K('dt').t === R.champ || (K('dt').v && K('dt').v.pos < K('dt').v.esp), 'DT: el campeón o uno que superó lo esperado');
ok(JSON.stringify(E.awards(R)) === JSON.stringify(pz), 'determinista: calcular de nuevo da lo mismo');
{ const snap = JSON.parse(JSON.stringify(E.saveRoom('prem1'))); delete snap.pz; E.loadRoom('prem2', snap); ok(JSON.stringify(E.awards(E.rooms.prem2)) === JSON.stringify(pz), 'determinista: igual después de guardar y restaurar la sala') }
{ const kb = (JSON.stringify(R.pst).length + JSON.stringify(R.ptp).length) / 1024, n = Object.keys(R.pst).length;
  ok(kb < 20, 'estadísticas compactas: ' + kb.toFixed(1) + ' KB para ' + n + ' jugadores de 30 equipos (< 20 KB; el servidor guarda hasta 128 KiB por sala)');
  ok(Object.values(R.pst).every(e => e.length === 2 || e.length === 4), 'cada jugador guarda [pj, notas] y el arquero titular además [recibidos, invictas]') }
ok(Object.values(R.ptp).every(n => n === TEAMS.length - 1), 'cada club jugó ' + (TEAMS.length - 1) + ' partidos');

// ---- Copa ----
{ const t16 = TEAMS.slice(0, 16), c = jugar('prem3', { div: 'custom', fmt: 'copa', n: 16, teams: t16, fixed: 1, legs: 1 }, t16[0]);
  const p = c.V && c.V.pz || [], dt = p.find(a => a.k === 'dt');
  ok(c.R.phase === 'end' && p.length >= 4, 'la copa también tiene premios: ' + p.map(a => a.k).join(', '));
  ok(dt && dt.t === c.R.champ && !dt.v, 'en copa el DT del torneo es el del campeón') }

// ---- DT y revelación con datos armados ----
ok(E.awards.toString().includes('preNum(b,adj)-preNum(a,adj)') && typeof E.preNum('boca') === 'number', 'DT: el puesto esperado se ordena por fuerza numérica (preRate devuelve {a,m,d})');
{ const ids = TEAMS.slice(0, 6), adj = undefined, fuerza = ids.slice().sort((a, b) => E.preNum(b, adj) - E.preNum(a, adj) || a.localeCompare(b));
  const tabla = (orden) => Object.fromEntries(orden.map((id, i) => [id, { pj: 5, gf: 10 - i, ga: 5, pts: 15 - i * 2, g: 5 - i, e: 0, p: i }]));
  const sala = (orden, champ) => ({ cfg: { fmt: 'liga1' }, table: tabla(orden), champ, order: ['p0'], pl: { p0: { name: 'Lucía', team: fuerza[5], bot: false } }, pst: {}, ptp: {}, sc: {} });
  // el favorito sale campeón y el más débil termina 2.º → DT para el más débil (de una persona: lleva su nombre)
  const o1 = [fuerza[0], fuerza[5], fuerza[1], fuerza[2], fuerza[3], fuerza[4]], d1 = E.awards(sala(o1, fuerza[0])).find(a => a.k === 'dt');
  ok(d1.t === fuerza[5] && d1.v.pos === 2 && d1.v.esp === 6 && d1.n === 'Lucía', 'DT: con el favorito campeón, gana el que más superó lo esperado (2.º, se esperaba 6.º)');
  // campeón sorpresa → DT para el campeón
  const o2 = [fuerza[3], fuerza[0], fuerza[1], fuerza[2], fuerza[4], fuerza[5]], d2 = E.awards(sala(o2, fuerza[3])).find(a => a.k === 'dt');
  ok(d2.t === fuerza[3] && !d2.v && d2.n === null, 'DT: si el campeón no era el favorito, es el del campeón (sin nombre si es un bot)');
  // revelación: solo con edad conocida
  let sinEdad = null; for (const t of Object.keys(D.TM)) { const i = D.squad(t).findIndex(x => x.p !== 'POR' && !Number.isFinite(x.age)); if (i >= 0) { sinEdad = [t, i]; break } }
  if (sinEdad) { const r = sala(o2, fuerza[3]); r.pst[sinEdad[0] + ':' + sinEdad[1]] = [5, 400]; r.ptp[sinEdad[0]] = 5;
    const p = E.awards(r); ok(!p.some(a => a.k === 'rev') && p.find(a => a.k === 'mvp').n === D.squad(sinEdad[0])[sinEdad[1]].n, 'sin edad conocida no hay revelación (nunca se inventa la edad), aunque sea el mejor jugador') }
  else ok(false, 'no se encontró un jugador sin edad para la prueba') }

for (const k in E.rooms) clearInterval(E.rooms[k].timer);
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
