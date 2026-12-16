// Verificación de un partido offline en la página, a una velocidad dada (auditoría 15/12/2026).
// Juega la carrera realista con San Martín de Burzaco en un navegador (Playwright) y controla que marcador, relato,
// estadísticas, pelotas paradas (todas con cartel), reloj y cierre de cada tiempo vayan de la mano con lo que se ve en el 2D.
// Uso:
//   node tools/verificar-velocidades.js [velocidad=1] [partidos=1] [url]
//     velocidad: 0.25, 0.5, 1, 1.5, 2, 3 o 5 (la velocidad real del partido, como el selector de la página)
//     partidos:  cantidad de partidos completos; con 0.5 se juega solo el primer tiempo
//     url:       sin url levanta server.js local; con url (por ejemplo https://clash-futbol.pages.dev/) prueba esa página
// Sale con código 1 si alguna regla falla.
'use strict';
/* global CSTORE, goHome, CUR:writable, LG:writable, cxGoReal, S, SIM, SPD:writable, post, ENG, SH, document, window */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const V = +process.argv[2] || 1, NP = process.argv[3] != null ? +process.argv[3] : 1, URLX = process.argv[4] || '';
const SOLO1 = NP > 0 && NP < 1, PARTIDOS = Math.max(1, Math.ceil(NP));
const PORT = 39600 + Math.floor(Math.random() * 300);

async function main() {
  let srv = null, url = URLX;
  if (!url) {
    srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
    await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server.js no arrancó')), 20000); });
    url = 'http://127.0.0.1:' + PORT + '/';
  }
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(url); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
    await p.evaluate(async c => { CUR = { slot: 0 }; LG = 'ar'; await cxGoReal(c); }, process.env.VER_CLUB || 'sanmartinburzaco');
    await p.evaluate(instalar, V);
    let lastPh = '', jugados = 0, t0 = Date.now();
    const tope = Date.now() + 1000 * (60 + PARTIDOS * 260 / Math.min(V, 2) + (V < 1 ? 900 / V : 0));
    while (Date.now() < tope) {
      await p.waitForTimeout(500);
      const ph = await p.evaluate(() => S && S.phase);
      if (ph !== lastPh) {
        console.log('  ' + Math.round((Date.now() - t0) / 1000) + ' s · fase ' + ph);
        if ((lastPh == 'm2' && ph != 'm2') || (SOLO1 && lastPh == 'm1' && ph == 'ht')) jugados++;
        lastPh = ph;
      }
      if (jugados >= PARTIDOS) break;
      if (!['m1', 'm2'].includes(ph)) await p.evaluate(() => { const c = [...document.querySelectorAll('button')].filter(x => x.offsetParent && /jugar|listo|comenzar|empezar|continuar|arrancar|siguiente|segundo tiempo/i.test(x.textContent)); if (c[0]) c[0].click(); });
    }
    const R = await p.evaluate(() => window.__V.informe());
    return { R, errs, jugados };
  } finally { await b.close(); if (srv) srv.kill(); }
}

// --- todo lo que sigue corre dentro de la página ---
function instalar(v) {
  const L = { conn: [], dados: [], relMin: [], marc: [], marcBaja: [], golMin: [], est: [], pp: [], ppEleccion: [], reloj: [], pausa: [], cierre: [], saque: [], nota: [] };
  const C = { goles2d: 0, golesMotor: 0, pp: 0, ppCartel: 0, ppRespondidas: 0, muestras: 0, tiempos: 0 };
  const hook = (o, k, wrap) => { let f = o[k]; Object.defineProperty(o, k, { configurable: true, get: () => f, set: x => { f = x && wrap(x); } }); if (f) f = wrap(f); };
  let mm = null, rr = null, cnt = null, closed = null, side0 = null, gi = 0;
  const now = () => performance.now(), ph = () => S && S.phase, base = () => (rr && rr.phase == 'm2' ? 45 : 0);
  const tOf = s => ((s == 0) == mm.simHome ? 0 : 1);
  const nuevo = () => ({ sh: [0, 0], on: [0, 0], cor: [0, 0], foul: [0, 0], off: [0, 0] });
  // lo que avisa el 2D
  hook(SIM, 'onShot2', f => d => { if (mm && closed) L.cierre.push({ que: 'remate con el tiempo cerrado', min: mm.clock }); if (mm && cnt && !d.og) { const t = tOf(d.s); cnt.sh[t]++; if (d.x == 's' || d.x == 'g') cnt.on[t]++; } return f(d); });
  hook(SIM, 'onSpShot', f => (id, k) => { const q = mm && mm.spq && mm.spq[id]; if (q && cnt) { cnt.sh[q.o]++; if (q.on) cnt.on[q.o]++; } return f(id, k); });
  hook(SIM, 'onFact', f => (x, e) => { if (mm && cnt) { if (closed) L.cierre.push({ que: 'aviso ' + x.k + ' con el tiempo cerrado', min: mm.clock }); const t = x.k == 'foul' ? tOf(x.fs) : tOf(x.t); if (x.k == 'cor') cnt.cor[t]++; if (x.k == 'foul') cnt.foul[t]++; if (x.k == 'off') cnt.off[t]++; } return f(x, e); });
  let lastRph = '', relT = 0, ing = false, entradas = [], seen = new Set(), lastClk = -1, lastClkT = now(), lastSH = null, shAhead = 0, ppCur = null, durMin = [], lastMinT = null, lastClkV = null, prevMin = -1;
  const pend = new Map();
  setInterval(() => {
    try { if (SPD !== v) { SPD = v; post({ a: 'speed', v }); } } catch (e) {}
    let m = null, r = null; for (const c in ENG.rooms) { const x = ENG.rooms[c]; for (const y of x.ms || []) if ([y.a, y.b].some(p => x.pl[p] && !x.pl[p].bot)) { m = y; r = x; } }
    if (!m) return;
    if (m !== mm) { mm = m; rr = r; cnt = nuevo(); seen = new Set(); entradas = []; closed = null; prevMin = -1; side0 = null; gi = 0; lastSH = null; }
    const fase = ph(), live = fase == 'm1' || fase == 'm2';
    if (rr.phase !== lastRph) { if ((lastRph == 'm1' || lastRph == 'm2') && cnt && !m['__est' + lastRph]) estad(m, lastRph); lastRph = rr.phase; }
    if (!live) { ppCur = null; return; }
    C.muestras++;
    // conexión: el 2D aloja el partido en modo libre
    if (!(m.hosted && m.sim === SIM && SIM.free) && !(m.halfDone || m.finished)) { if (L.conn.length < 50) L.conn.push({ min: m.clock, hosted: !!m.hosted, same: m.sim === SIM, free: !!(m.sim && m.sim.free) }); }
    if ((m.halfDone || m.finished) && !closed) closed = { t: now(), sh: (SH || [0, 0]).join('-') };
    if (closed && (SH || [0, 0]).join('-') !== closed.sh) { L.cierre.push({ que: 'el marcador cambió con el tiempo cerrado', de: closed.sh, a: SH.join('-'), min: m.clock }); closed.sh = SH.join('-'); }
    if (!m.halfDone && !m.finished) closed = null;
    // saque del 2.º tiempo: lo saca el otro equipo
    if (fase == 'm1' && side0 == null && SIM.koS != null) side0 = { s: SIM.koS, n: m.a };
    if (fase == 'm2' && side0 && !side0.ok && SIM.koS != null && m.clock <= 46) { side0.ok = 1; if (SIM.koS === side0.s) L.saque.push({ que: 'el 2.º tiempo lo sacó el mismo lado' }); }
    // relato: sin dados y minutos que no retroceden
    for (const e of (m.evs || []).concat(m.late || [])) {
      if (!e || seen.has(e.id)) continue; seen.add(e.id);
      if (e.k == 'att' && !e.fr && e.x != 'g') L.dados.push({ min: e.m, x: e.x });
      if (e.m != null && e.m < prevMin - 2 && e.x != 'g') L.relMin.push({ min: e.m, antes: prevMin, k: e.k, x: e.x });
      if (e.m != null) prevMin = Math.max(prevMin, e.m);
    }
    // goles: el marcador de arriba contra el motor y el minuto en que entró la pelota
    const g2 = !!(SIM.sc && SIM.sc.ph == 'g' && SIM.sc.in);
    if (g2 && !ing) { C.goles2d++; entradas.push({ clk: m.clock, min2d: base() + SIM.mn, t: now(), n: m.gl.length }); }
    ing = g2;
    while (m.gl.length > gi) {
      const g = m.gl[gi++]; C.golesMotor++;
      const e = entradas.find(z => !z.used); if (e) { e.used = 1; if (Math.abs(g.m - e.clk) > 1) L.golMin.push({ relato: g.m, entro: e.clk, k: g.k }); } else L.golMin.push({ relato: g.m, entro: null, k: g.k, que: 'gol del motor sin pelota entrando en el 2D' });
    }
    const sh = SH || [0, 0], shs = sh[0] + sh[1], eng = m.ga + m.gb;
    if (lastSH != null && shs < lastSH) L.marcBaja.push({ de: lastSH, a: shs, min: m.clock });
    lastSH = shs;
    if (shs !== eng) { shAhead = shAhead || now(); if (now() - shAhead > 1500 && L.marc.length < 30) { L.marc.push({ arriba: sh.join('-'), motor: m.ga + '-' + m.gb, min: m.clock }); shAhead = now() + 1e9; } } else shAhead = 0;
    // reloj: encabezado contra el 2D y pausas
    if (!m.halfDone && !m.finished && Math.abs(m.clock - (base() + SIM.mn)) > 1 && !(m.limit && m.clock >= m.limit)) { relT = relT || now(); if (now() - relT > 1000 && L.reloj.length < 30) { L.reloj.push({ motor: m.clock, d2: base() + SIM.mn }); relT = now() + 1e9; } } else relT = 0;
    if (m.clock !== lastClkV) { if (lastMinT != null && m.clock === lastClkV + 1) durMin.push(now() - lastMinT); lastMinT = now(); lastClkV = m.clock; lastClkT = now(); }
    else {
      const busy = !document.getElementById('pdp').hidden || m.pend || (SIM.sc && (SIM.sc.ph == 'g' || SIM.sc.ph == 'rec')) || SIM.rp || (m.limit && m.clock >= m.limit) || m.halfDone || m.finished || SIM.sc;
      const med = durMin.length ? durMin.slice().sort((a, b) => a - b)[Math.floor(durMin.length / 2)] : 2400 / v;
      if (busy) lastClkT = now(); else if (now() - lastClkT > 3000 + 3 * med) { L.pausa.push({ min: m.clock, seg: Math.round((now() - lastClkT) / 100) / 10 }); lastClkT = now(); }
    }
    // pelotas paradas: todas con cartel; el humano a veces responde y el resultado usa su elección
    const pd = m.pend, pnl = document.getElementById('pdp');
    if (pd && pd.id != null && !pend.has(String(pd.id))) { pend.set(String(pd.id), { id: String(pd.id), kind: pd.kind || 'pen', o: pd.o, min: m.clock, cartel: 0, desde: null, resp: null, half: fase }); C.pp++; }
    for (const q of pend.values()) {
      if (q.fin) continue;
      const vis = !pnl.hidden && pnl.dataset.id === q.id;
      if (vis) { if (!q.cartel) { q.cartel = 1; q.desde = now(); C.ppCartel++; q.quiere = Math.random() < .6; q.cuando = now() + 900 + Math.random() * 1500; } if (q.quiere && !q.resp && now() > q.cuando) { const bt = [...pnl.querySelectorAll('[data-pdec]')]; if (bt.length) { const x = bt[Math.floor(Math.random() * bt.length)]; q.resp = x.dataset.pdec; q.vis = now() - q.desde; x.click(); C.ppRespondidas++; } } }
      const vivo = m.pend && String(m.pend.id) === q.id || (m.pq || []).some(z => String(z.id) === q.id);
      if (!vivo) {
        q.fin = 1; if (!q.cartel) L.pp.push({ id: q.id, kind: q.kind, min: q.min, que: 'se resolvió sin mostrar el cartel' });
        else if (!q.resp && q.desde && now() - q.desde < 2500) L.pp.push({ id: q.id, kind: q.kind, min: q.min, que: 'cartel visible solo ' + Math.round(now() - q.desde) + ' ms' });
        if (q.resp) {
          const ev = [...(m.evs || []), ...(m.late || []), ...(m.pv || [])].find(e => e && String(e.ak) === q.id);
          if (ev) { const yo = (m.a == S.me.team || (rr.pl[m.a] && rr.pl[m.a].team == S.me.team)) ? 0 : 1, at = ev.t === yo || q.o === yo;
            let want = q.resp; const lr = want == 'L' || want == 'R', mir = x => x == 'L' ? 'R' : x == 'R' ? 'L' : x; if (q.half == 'm2' && lr) want = mir(want); if (!at && lr) want = mir(want);   // el motor espeja la elección del que defiende (se miran de frente con el que patea)
            const got = q.kind == 'pen' ? (at ? ev.sd : ev.dd) : (at ? ev.cc : ev.dc); if (got != null && got !== want) L.ppEleccion.push({ id: q.id, kind: q.kind, eligio: want, salio: got, ataca: at }); }
        }
      }
    }
  }, 25);
  function estad(m, fase) {
    m['__est' + fase] = 1; C.tiempos++;
    const st = m.st, of = m.of || [0, 0], d = [];
    for (const t of [0, 1]) {
      if (st[t][1] !== cnt.sh[t]) d.push('remates ' + t + ': motor ' + st[t][1] + ' / 2D ' + cnt.sh[t]);
      if (st[t][2] !== cnt.on[t]) d.push('al arco ' + t + ': motor ' + st[t][2] + ' / 2D ' + cnt.on[t]);
      if (st[t][3] !== cnt.cor[t]) d.push('córners ' + t + ': motor ' + st[t][3] + ' / 2D ' + cnt.cor[t]);
      if (st[t][4] !== cnt.foul[t]) d.push('faltas ' + t + ': motor ' + st[t][4] + ' / 2D ' + cnt.foul[t]);
      if (of[t] !== cnt.off[t]) d.push('offsides ' + t + ': motor ' + of[t] + ' / 2D ' + cnt.off[t]);
    }
    if (d.length) L.est.push({ tiempo: fase, dif: d });
    C.vol = C.vol || []; C.vol.push({ tiempo: fase, rem: [st[0][1], st[1][1]], arco: [st[0][2], st[1][2]], cor: [st[0][3], st[1][3]], faltas: [st[0][4], st[1][4]], div: rr && rr.cfg && rr.cfg.div });   // volumen de juego por tiempo (acumulado del partido)
  }
  window.__V = { informe: () => ({ C, L }) };
}

main().then(({ R, errs, jugados }) => {
  const { C, L } = R, reglas = [
    ['el 2D aloja el partido en modo libre todo el tiempo', L.conn],
    ['el relato no tiene jugadas de dados', L.dados],
    ['los minutos del relato no retroceden', L.relMin],
    ['el marcador de arriba es el del motor', L.marc],
    ['el marcador de arriba nunca baja', L.marcBaja],
    ['cada gol se anota en el minuto en que entró la pelota', L.golMin],
    ['estadísticas iguales a lo que pasó en el 2D', L.est],
    ['toda pelota parada muestra su cartel (al menos 2,5 s)', L.pp],
    ['la elección del cartel se respeta', L.ppEleccion],
    ['el minuto de arriba va con el del 2D', L.reloj],
    ['el reloj no se traba', L.pausa],
    ['con el tiempo cerrado no pasa nada más', L.cierre],
    ['el 2.º tiempo lo saca el otro equipo', L.saque],
    ['sin errores en la página', errs],
  ];
  console.log('\nVelocidad x' + V + ' · partidos jugados ' + jugados + ' · tiempos revisados ' + C.tiempos + ' · goles (2D/motor) ' + C.goles2d + '/' + C.golesMotor + ' · pelotas paradas ' + C.pp + ' (cartel ' + C.ppCartel + ', respondidas ' + C.ppRespondidas + ')');
  for (const x of C.vol || []) console.log('  volumen ' + x.tiempo + (x.div ? ' (' + x.div + ')' : '') + ' · remates ' + x.rem.join('-') + ' · al arco ' + x.arco.join('-') + ' · córners ' + x.cor.join('-') + ' · faltas ' + x.faltas.join('-'));
  let f = 0; for (const [n, a] of reglas) { console.log((a.length ? 'FALLA ' : 'OK    ') + n + (a.length ? ' (' + a.length + ')' : '')); a.slice(0, 5).forEach(x => console.log('        ' + JSON.stringify(x))); if (a.length) f++; }
  if (!C.tiempos) { console.log('FALLA no se completó ningún tiempo'); f++; }
  process.exitCode = f ? 1 : 0;
}).catch(e => { console.error(e); process.exit(1); });
