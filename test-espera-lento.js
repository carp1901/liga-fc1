// Tope de espera por tiempo (CFG.waitMaxS, 5 s): un jugador con el 2D lento (avisa «busy» todo el tiempo) y que no decide las pelotas paradas
// no puede estirar un tiempo más allá de lo normal + el tope. Sala online de 8 personas, motor minuto a minuto, reloj simulado
// (Date.now avanza 1000/spd ms por tick, como la alarma del Worker). node test-espera-lento.js
'use strict';
let NOW = 1.7e12; const realNow = Date.now; Date.now = () => NOW;
let SEED = 7; Math.random = () => { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; };
const E = require('./public/engine.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.onAbandon = () => {};
const TEAMS = ['boca', 'river', 'racing', 'independiente', 'sanlorenzo', 'huracan', 'velez', 'estudiantes'];

// Devuelve los ticks que tarda el 1.er tiempo de la fecha 1 (el más largo de sus 4 partidos)
function primerTiempo(nombre, { lento, decide, waitMaxS }) {
  E.CFG.waitMaxS = waitMaxS; SEED = 7;
  const room = nombre, P = TEAMS.map((t, i) => 'p' + i);
  let e = E.act({ a: 'create', pid: P[0], name: P[0], room, uid: 'u0', cfg: { div: 'ar1', fmt: 'liga1', n: 8 }, phil: 'lirica' }); if (e) throw new Error(e);
  for (let i = 1; i < 8; i++) { e = E.act({ a: 'join', pid: P[i], name: P[i], room, uid: 'u' + i, phil: 'rustica' }); if (e) throw new Error(e); }
  const R = E.rooms[room]; P.forEach(p => E.listen(room, p, () => {}));
  P.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: TEAMS[i] }));
  const spd = R.spd || 1, paso = 1000 / spd; let t = 0, t0 = null;
  for (; t < 20000; t++) {
    if (['pre', 'lobby'].includes(R.phase)) P.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    if (R.phase == 'm1' && t0 == null) t0 = t;
    if (R.phase == 'ht' || R.phase == 'm2') break;
    for (const m of R.ms || []) { const pd = m.pend; if (decide && pd && pd.id != null) { if (pd.sh == null) pd.sh = '-'; if (pd.dv == null) pd.dv = '-'; } }
    if (lento && R.phase == 'm1') P.forEach((p, i) => E.act({ a: 'busy', room, pid: p, v: (t + i) % 7 == 0 ? 3 : 2, d: 0.5 }));
    E.tickRoom(room); NOW += paso;
  }
  P.forEach(p => E.listen(room, p, null)); delete E.rooms[room];
  return { ticks: t - (t0 || 0), spd };
}

const normal = primerTiempo('esp1', { lento: false, decide: true, waitMaxS: 5 });
const conTope = primerTiempo('esp2', { lento: true, decide: false, waitMaxS: 5 });
const sinTope = primerTiempo('esp3', { lento: true, decide: false, waitMaxS: 1e9 });
const tope = 5 * Math.max(.5, Math.min(5, normal.spd));
console.log('ticks del 1.er tiempo', JSON.stringify({ normal: normal.ticks, lentoConTope: conTope.ticks, lentoSinTope: sinTope.ticks, topeTicks: tope, spd: normal.spd }));
ok(normal.ticks > 0 && conTope.ticks > 0 && sinTope.ticks > 0, 'los tres escenarios llegan al entretiempo');
ok(conTope.ticks <= normal.ticks + tope + 6, 'con jugadores lentos y ausentes, el tiempo dura como mucho lo normal + el tope (' + conTope.ticks + ' ≤ ' + (normal.ticks + tope + 6) + ')');
ok(sinTope.ticks > conTope.ticks, 'sin tope, los mismos jugadores lentos estiran más el tiempo (' + sinTope.ticks + ' > ' + conTope.ticks + '): el tope es el que lo corta');
Date.now = realNow;
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
