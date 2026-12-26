// Duración de una liga online de 8 personas a una rueda (7 fechas) con el ritmo online (CFG.onlineSpd) y las pausas cortas.
// Reloj simulado: Date.now avanza 1000/spd ms por tick, como la alarma del Worker. Se cuenta desde la primera ceremonia hasta el final.
//   ágiles: deciden las pelotas paradas al instante y tocan «Listo» entre fechas → ≤ 12 min
//   peor caso: 2D lento todo el partido, no deciden y nunca tocan «Listo» → ≤ 15 min (incluye los 30 s entre fechas completos)
// node test-duracion-liga.js
'use strict';
let NOW = 1.7e12; const realNow = Date.now; Date.now = () => NOW;
let SEED = 11; Math.random = () => { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; };
const E = require('./public/engine.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.onAbandon = () => {};
const TEAMS = ['boca', 'river', 'racing', 'independiente', 'sanlorenzo', 'huracan', 'velez', 'estudiantes'];

function liga(room, agiles) {
  const P = TEAMS.map((t, i) => 'p' + i);
  let e = E.act({ a: 'create', pid: P[0], name: P[0], room, uid: 'u0', cfg: { div: 'ar1', fmt: 'liga1', n: 8 }, phil: 'lirica' }); if (e) throw new Error(e);
  for (let i = 1; i < 8; i++) { e = E.act({ a: 'join', pid: P[i], name: P[i], room, uid: 'u' + i, phil: 'ofensiva' }); if (e) throw new Error(e); }
  const R = E.rooms[room]; P.forEach(p => E.listen(room, p, () => {}));
  P.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: TEAMS[i] }));
  const paso = 1000 / R.spd; let t0 = null, fases = {};
  for (let t = 0; t < 200000 && R.phase != 'end'; t++) {
    if (R.phase == 'pre' || (agiles && R.phase == 'lobby')) P.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    if (R.phase == 'cer' && t0 == null) t0 = NOW;
    if (t0 != null) fases[R.phase] = (fases[R.phase] || 0) + paso / 1000;
    for (const m of R.ms || []) { const pd = m.pend; if (agiles && pd && pd.id != null) { if (pd.sh == null) pd.sh = '-'; if (pd.dv == null) pd.dv = '-'; } }
    if (!agiles && (R.phase == 'm1' || R.phase == 'm2')) P.forEach((p, i) => E.act({ a: 'busy', room, pid: p, v: (t + i) % 7 == 0 ? 3 : 2, d: 0.5 }));
    E.tickRoom(room); NOW += paso;
  }
  const fin = R.phase; P.forEach(p => E.listen(room, p, null)); delete E.rooms[room];
  return { fin, min: (NOW - t0) / 60000, fases: Object.fromEntries(Object.entries(fases).map(([k, v]) => [k, Math.round(v)])) };
}

const a = liga('dur1', true), b = liga('dur2', false);
console.log('ágiles', a.min.toFixed(1), 'min', JSON.stringify(a.fases));
console.log('peor caso', b.min.toFixed(1), 'min', JSON.stringify(b.fases));
ok(a.fin == 'end' && b.fin == 'end', 'las dos ligas terminan');
ok(a.min <= 12, 'liga de 8 con jugadores ágiles: ' + a.min.toFixed(1) + ' min (≤ 12)');
ok(b.min <= 17, 'liga de 8 en el peor caso (lentos, sin decidir, sin «Listo»): ' + b.min.toFixed(1) + ' min (≤ 17)');   // 26/12/2026: entretiempo de 10 s y final de 8 + 3 s para que los equipos lleguen al vestuario antes del cartel (antes 6 y 2 + 2): 11 s más por fecha
Date.now = realNow;
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
