#!/usr/bin/env node
// Banco de partidos del motor (fase 0 de la evolución del motor 2D). Mide, no decide: no falla por los números.
//
//   node tools/banco-partidos.js --modelo A|B|rapido|todos --n 120 --semilla 1 [--json salida.json] [--clima sol|nublado|lluvia1|lluvia2|viento1|viento2|nieve]
//
// Modelos (ver tools/AUDITORIA_MOTOR_2D.md):
//   A       motor minuto a minuto (simMin), como en todos los partidos online de hoy.
//   B       2D como fuente de juego, alojado sin pantalla en el motor (hostHeadless, igual que SERVER_2D=1).
//   rapido  simGame, el de las fechas simuladas de las carreras, playoffs y copas.
// A y B usan el mismo armado: sala online privada de 4 personas (liga de una rueda, 3 fechas, 6 partidos), mismas reglas.
// Las decisiones de pelota parada se resuelven al instante como lo haría la IA ('-' en tiros libres y córners; dirección
// al azar con semilla en penales), sin esperas de tiempo real. El reloj lo maneja el banco (externalClock + tickRoom).
// No modifica ningún archivo del juego ni parámetros de calibración.
'use strict';
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');

let SEED = 1;
const lcg = () => { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; };
const randOrig = Math.random;
Math.random = lcg;   // el motor usa Math.random (rnd); el 2D tiene su propia semilla por partido (mseed)

const E = require(path.join(PUB, 'engine'));
const D = require(path.join(PUB, 'data'));
const { Sim, X0, Y0, FW, FH } = require(path.join(PUB, 'sim2d'));

// Subclase del 2D que solo observa: registra cada instancia y muestrea cada 10 pasos (no cambia ninguna decisión).
const SIMS = [];
// Calibración: BANCO_2D='{"shK":.4}' fija perillas del 2D (propiedades del Sim) para probar sin tocar el código.
const KNOBS = process.env.BANCO_2D ? JSON.parse(process.env.BANCO_2D) : null;
class SimMedida extends Sim {
  setup(a, b, k) { if (KNOBS) Object.assign(this, KNOBS); this._k = k; this._m = { pasos: 0, ns: 0, muestras: 0, tercio: [0, 0, 0], fuera: 0, nan: 0, conPelota: 0 }; SIMS.push(this); return super.setup(a, b, k); }
  step() {
    const t0 = process.hrtime.bigint(); const r = super.step(); const M = this._m;
    if (M) {
      M.ns += Number(process.hrtime.bigint() - t0); M.pasos++;
      if (M.pasos % 10 === 0) {
        M.muestras++; const B = this.B;
        if (![B.x, B.y, B.vx, B.vy].every(Number.isFinite)) M.nan++;
        for (const p of this.P) { if (p.off) continue; if (!Number.isFinite(p.x + p.y)) M.nan++; else if (p.x < X0 || p.x > X0 + FW || p.y < Y0 || p.y > Y0 + FH) M.fuera++; }
        const o = B.own; if (o) { M.conPelota++; const u = o.s ? 1 - (B.x - X0) / FW : (B.x - X0) / FW; M.tercio[u < 1 / 3 ? 0 : u < 2 / 3 ? 1 : 2]++; }
      }
    }
    return r;
  }
}
// Contadores internos del 2D que se suman por partido (los que existan en la instancia).
const C2D = ['psN', 'passes', 'badN', 'thrN', 'thrOk', 'thrBad', 'crossN', 'directN', 'clrN', 'switchN', 'socN', 'ovN', 'thirdN', 'nopass', 'freeRun', 'runN', 'sprN', 'dribT', 'dribN', 'slideN', 'slideW', 'slideF', 'tackles', 'icp', 'ctlF', 'offN', 'outN', 'throwN', 'gkN', 'cornerN', 'postN', 'rbN', 'counterN', 'trN', 'diveN'];

const PRIMERA = D.DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);
const pick4 = () => { const a = PRIMERA.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(lcg() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 4); };
const D3 = ['L', 'C', 'R'];

function capturar(R, m, modelo, sims) {
  const tm = p => R.pl[p].team, gev = m.gev || [];
  const porTipo = {}; for (const g of gev) { const k = g.k || '?'; porTipo[k] = (porTipo[k] || 0) + 1; }
  const out = { modelo, a: tm(m.a), b: tm(m.b), ga: m.ga || 0, gb: m.gb || 0, st: m.st.map(x => x.slice()), xg: (m.xg || [0, 0]).slice(), of: (m.of || [0, 0]).slice(), golesPorTipo: porTipo, sinResolver: (m.pend ? 1 : 0) + ((m.pq || []).length), alojado: !!m._alojado };
  if (sims.length) {
    const c = {}; for (const k of C2D) c[k] = sims.reduce((s, x) => s + (Number(x[k]) || 0), 0);
    const M = sims.reduce((s, x) => { const y = x._m; for (const k of ['pasos', 'ns', 'muestras', 'fuera', 'nan', 'conPelota']) s[k] += y[k]; y.tercio.forEach((v, i) => s.tercio[i] += v); return s; }, { pasos: 0, ns: 0, muestras: 0, fuera: 0, nan: 0, conPelota: 0, tercio: [0, 0, 0] });
    out.d2 = { contadores: c, medida: M, instancias: sims.length };
  }
  return out;
}

function salaOnline(modelo, idx) {
  const room = ('banco' + modelo + idx).toLowerCase(), pids = ['p1', 'p2', 'p3', 'p4'], teams = pick4();
  let e = E.act({ a: 'create', pid: 'p1', name: 'J1', room, uid: 'u1', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } }); if (e) throw new Error('create: ' + e);
  for (let i = 1; i < 4; i++) { e = E.act({ a: 'join', pid: pids[i], name: 'J' + (i + 1), room, uid: 'u' + (i + 1) }); if (e) throw new Error('join: ' + e); }
  pids.forEach(p => E.listen(room, p, () => {}));
  pids.forEach((p, i) => { const er = E.act({ a: 'pick', room, pid: p, team: teams[i] }); if (er) throw new Error('pick: ' + er); });
  const R = E.rooms[room], hechos = [];
  for (let t = 0; t < 30000; t++) {
    if (['pre', 'lobby'].includes(R.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
    for (const m of (R.ms || [])) {
      const p = m.pend;
      if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : D3[Math.floor(lcg() * 3)]; if (p.dv == null) p.dv = p.kind ? '-' : D3[Math.floor(lcg() * 3)]; }
      if (m.hosted && m.headless) m._alojado = true;
      if (m.finished && !m._cap) {
        m._cap = 1; const key = m.a + m.b + (R.round || 0);
        hechos.push(capturar(R, m, modelo, modelo === 'B' ? SIMS.filter(s => s._k === key) : []));
      }
    }
    E.tickRoom(room);
    if (R.phase === 'end' || hechos.length >= 6) break;
  }
  E.listen && pids.forEach(p => E.listen(room, p, null));
  delete E.rooms[room]; SIMS.length = 0;
  return hechos;
}

function rapido(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = pick4(); const m = E.simGame(a, b);
    const porTipo = {}; for (const g of (m.gev || [])) { const k = g.k || '?'; porTipo[k] = (porTipo[k] || 0) + 1; }
    out.push({ modelo: 'rapido', a, b, ga: m.ga || 0, gb: m.gb || 0, st: m.st.map(x => x.slice()), xg: (m.xg || [0, 0]).slice(), of: (m.of || [0, 0]).slice(), golesPorTipo: porTipo, sinResolver: (m.pend ? 1 : 0) + ((m.pq || []).length) });
  }
  return out;
}

function correr({ modelo, n, semilla }) {
  SEED = (semilla >>> 0) || 1;
  const t0 = Date.now();
  let partidos = [];
  if (modelo === 'rapido') partidos = rapido(n);
  else {
    E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = modelo === 'B'; E.CFG.Sim = SimMedida;
    for (let i = 0; partidos.length < n; i++) partidos = partidos.concat(salaOnline(modelo, i));
    partidos = partidos.slice(0, n);
  }
  return { modelo, n: partidos.length, semilla, segundos: +((Date.now() - t0) / 1000).toFixed(1), resumen: resumir(partidos), partidos };
}

const prom = (a, f) => a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0;
const r2 = x => Math.round(x * 100) / 100;
function resumir(P) {
  const g = x => x.ga + x.gb, n = P.length || 1;
  const goles = P.reduce((s, x) => s + g(x), 0), remates = P.reduce((s, x) => s + x.st[0][1] + x.st[1][1], 0), alArco = P.reduce((s, x) => s + x.st[0][2] + x.st[1][2], 0);
  const marc = {}; for (const x of P) { const k = x.ga + '-' + x.gb; marc[k] = (marc[k] || 0) + 1; }
  const tipos = {}; for (const x of P) for (const k in x.golesPorTipo) tipos[k] = (tipos[k] || 0) + x.golesPorTipo[k];
  const res = {
    goles: r2(goles / n), golesLocal: r2(prom(P, x => x.ga)), golesVisitante: r2(prom(P, x => x.gb)),
    pctLocal: r2(100 * prom(P, x => x.ga > x.gb ? 1 : 0)), pctEmpate: r2(100 * prom(P, x => x.ga === x.gb ? 1 : 0)), pctVisitante: r2(100 * prom(P, x => x.ga < x.gb ? 1 : 0)),
    pct00: r2(100 * prom(P, x => g(x) === 0 ? 1 : 0)), pct5omas: r2(100 * prom(P, x => g(x) >= 5 ? 1 : 0)),
    marcadoresFrecuentes: Object.entries(marc).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' (' + r2(100 * v / n) + '%)'),
    remates: r2(remates / n), rematesAlArco: r2(alArco / n), conversionPct: r2(remates ? 100 * goles / remates : 0),
    atajadasPct: r2(alArco ? 100 * (alArco - goles) / alArco : 0),
    xg: r2(prom(P, x => x.xg[0] + x.xg[1])), xgMenosGoles: r2(prom(P, x => x.xg[0] + x.xg[1] - g(x))),
    posesionLocalPct: r2(100 * prom(P, x => { const t = x.st[0][0] + x.st[1][0]; return t ? x.st[0][0] / t : .5; })),
    corners: r2(prom(P, x => x.st[0][3] + x.st[1][3])), faltas: r2(prom(P, x => x.st[0][4] + x.st[1][4])),
    amarillas: r2(prom(P, x => x.st[0][5] + x.st[1][5])), rojas: r2(prom(P, x => x.st[0][6] + x.st[1][6])), offsides: r2(prom(P, x => x.of[0] + x.of[1])),
    golesPorTipo: Object.fromEntries(Object.entries(tipos).map(([k, v]) => [k, r2(v / n)])),
    pelotasParadasSinResolver: r2(prom(P, x => x.sinResolver)),
  };
  const B = P.filter(x => x.d2);
  if (B.length) {
    const c = k => r2(prom(B, x => x.d2.contadores[k]));
    const M = k => B.reduce((s, x) => s + x.d2.medida[k], 0);
    const ter = [0, 1, 2].map(i => B.reduce((s, x) => s + x.d2.medida.tercio[i], 0)), terT = ter.reduce((a, b) => a + b, 0) || 1;
    res.d2 = {
      partidosAlojados: B.filter(x => x.alojado).length,
      pases: c('passes'), filtrados: c('thrN'), filtradosOk: c('thrOk'), centros: c('crossN'), cambiosDeFrente: c('switchN'), paredes: c('socN'), tercerHombre: c('thirdN'),
      gambetas: c('dribT'), gambetasOk: c('dribN'), quites: c('tackles'), barridas: c('slideN'), barridasFalta: c('slideF'), intercepciones: c('icp'), malControl: c('ctlF'),
      despejes: c('clrN'), contraataques: c('counterN'), desmarques: c('runN'), piques: c('sprN'), sinPase: c('nopass'), postes: c('postN'), rebotes: c('rbN'), estiradas: c('diveN'),
      pctTiempoPorTercio: ter.map(v => r2(100 * v / terT)),
      fichasFueraPorMuestra: r2(M('fuera') / (M('muestras') || 1)), nan: M('nan'),
      msPorPaso: r2(M('ns') / 1e6 / (M('pasos') || 1)), pasosPorPartido: Math.round(M('pasos') / B.length), msPorPartido: Math.round(M('ns') / 1e6 / B.length),
    };
  }
  return res;
}

module.exports = { correr };

if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const modelo = arg('modelo', 'todos'), n = +arg('n', 60), semilla = +arg('semilla', 1), json = arg('json', null), clima = arg('clima', null);
  // clima fijo para todos los partidos (informe del clima): sin la opción, el clima sale como en el juego
  const CLIMAS = { sol: { k: 0, t: 18 }, nublado: { k: 1, t: 15 }, lluvia1: { k: 2, t: 12, ri: 1 }, lluvia2: { k: 2, t: 10, ri: 2 }, viento1: { k: 0, t: 16, wd: { a: 1.2, s: 1 } }, viento2: { k: 0, t: 16, wd: { a: 1.2, s: 2 } }, nieve: { k: 3, t: 0 } };
  if (clima) { if (!CLIMAS[clima]) throw new Error('clima desconocido: ' + clima); E.CFG.wxForce = CLIMAS[clima]; }
  const modelos = modelo === 'todos' ? ['A', 'B', 'rapido'] : [modelo];
  const out = { fecha: new Date().toISOString().slice(0, 10), n, semilla, modelos: {} };
  for (const mo of modelos) { const r = correr({ modelo: mo, n, semilla }); out.modelos[mo] = { segundos: r.segundos, n: r.n, resumen: r.resumen }; if (json) out.modelos[mo].partidos = r.partidos; }
  // Tabla comparativa
  const filas = Object.keys(out.modelos[modelos[0]].resumen).filter(k => typeof out.modelos[modelos[0]].resumen[k] === 'number');
  console.log(('métrica').padEnd(28) + modelos.map(m => m.padStart(12)).join(''));
  for (const f of filas) console.log(f.padEnd(28) + modelos.map(m => String(out.modelos[m].resumen[f] ?? '—').padStart(12)).join(''));
  for (const m of modelos) { const r = out.modelos[m].resumen; console.log(`\n[${m}] ${out.modelos[m].n} partidos en ${out.modelos[m].segundos} s · goles por tipo ${JSON.stringify(r.golesPorTipo)} · marcadores ${r.marcadoresFrecuentes.join(', ')}`); if (r.d2) console.log('  2D: ' + JSON.stringify(r.d2)); }
  if (json) { require('fs').writeFileSync(json, JSON.stringify(out, null, 1) + '\n'); console.log('\nJSON: ' + json); }
  Math.random = randOrig;
}
