#!/usr/bin/env node
// Auditoría de tácticas y estilos del 2D (modelo B: el 2D alojado sin pantalla decide el partido).
//
//   node tools/auditoria-tacticas.js [--n 60] [--semilla 1] [--solo nombre1,nombre2]
//
// Cada configuración juega n partidos contra rivales con la táctica base (4-4-2, equilibrado, presión media,
// filosofía equilibrada), rotando los clubes. Mide al equipo probado: goles a favor y en contra, de qué tipo
// (jugada / córner / tiro libre / penal) y de dónde nace cada remate y cada gol de jugada
// (contra, pared o triangulación, extremo que engancha, de afuera del área, jugada elaborada).
// Mide, no decide: no falla por los números.
'use strict';
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const E = require(path.join(PUB, 'engine'));
const { Sim } = require(path.join(PUB, 'sim2d'));
const D = require(path.join(PUB, 'data'));

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('n', 60), SEED = +arg('semilla', 1), SOLO = arg('solo', '');

const BASE = { f: 0, st: 1, pr: 1, wing: 1, sal: 0, mk: 0, phil: 'equilibrada' };
const CONF = {
  base: {},
  defensivo: { st: 0 }, ofensivo: { st: 2 },
  rustica: { phil: 'rustica' }, lirica: { phil: 'lirica' }, filoOfensiva: { phil: 'ofensiva' },
  f433: { f: 1 }, f352: { f: 2 }, f4231: { f: 5 }, f343: { f: 7 }, f532: { f: 4 },
  presionAlta: { pr: 2 }, presionBaja: { pr: 0 },
  porElMedio: { wing: 0 }, salidaDirecta: { sal: 2 }, alHombre: { mk: 1 },
};
const GEN = ['cnt', 'par', 'eng', 'lej', 'pos'];

let seed = SEED * 7919 + 13;
const lcg = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
Math.random = lcg;
const PRIMERA = D.DIVS.find(d => d.id === 'ar1').teams.map(t => t.id);

E.CFG.offline = false; E.CFG.externalClock = true; E.CFG.auth2dServer = true; E.CFG.srvMax = 99; E.CFG.sj = false;
const sims = [], KN = process.env.AUD_2D ? JSON.parse(process.env.AUD_2D) : null;   // perillas del 2D para probar (AUD_2D='{"perilla":valor}')
class SimA extends Sim {
  setup(a, b, k) { if (KN) Object.assign(this, KN); const r = super.setup(a, b, k); if (!this.__ev) this.__ev = []; if (!sims.includes(this)) sims.push(this); return r; }
}
E.CFG.Sim = SimA;

function run(name, cfg) {
  const tac = { ...BASE, ...cfg };
  const acc = { pj: 0, gf: 0, gc: 0, sf: 0, sc: 0, kinds: {}, gen: {}, genG: {}, genC: {}, poss: 0, w: 0, d: 0, l: 0 };
  let k = 0;
  while (acc.pj < N) {
    const room = 'q' + (k++) + 'z' + Object.keys(CONF).indexOf(name), X = 'x' + room, pids = [X, 'b1' + room, 'b2' + room, 'b3' + room];
    const a = PRIMERA.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(lcg() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const cr = E.act({ a: 'create', pid: X, name: 'X', room, uid: 'ux' + room, cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
    for (let i = 1; i < 4; i++) E.act({ a: 'join', pid: pids[i], name: 'B' + i, room, uid: 'u' + i + room });
    pids.forEach(p => E.listen(room, p, () => {}));
    pids.forEach((p, i) => E.act({ a: 'pick', room, pid: p, team: a[i] }));
    const r = E.rooms[room]; if (!r) { console.error('sin sala', room, JSON.stringify(cr).slice(0, 200), Object.keys(E.rooms).length); process.exit(1); }
    pids.forEach(p => { const pl = r.pl[p], t = p === X ? tac : BASE; pl.phil = t.phil; Object.assign(pl.tac, { f: t.f, st: t.st, pr: t.pr, wing: t.wing, sal: t.sal, mk: t.mk }); });
    sims.length = 0;
    let t = 0;
    while (t++ < 4000) {
      if (['pre', 'lobby'].includes(r.phase)) pids.forEach(p => E.act({ a: 'ready', room, pid: p, v: true }));
      pids.forEach(p => { const pl = r.pl[p], tt = p === X ? tac : BASE; pl.phil = tt.phil; Object.assign(pl.tac, { f: tt.f, st: tt.st, pr: tt.pr, wing: tt.wing, sal: tt.sal, mk: tt.mk }); });
      for (const m of r.ms || []) {
        const p = m.pend; if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? '-' : 'C'; if (p.dv == null) p.dv = p.kind ? '-' : 'L'; }
        if (m.sim && !m.sim.__m) { m.sim.__m = m; const S = m.sim, f = S.onShot2; }
        if (m.sim && !m.sim.__w) { const S = m.sim; S.__w = 1; const o = S.shEnd.bind(S), fg = S.freeGoal.bind(S);
          S.shEnd = x => { const sh = S.sh2; if (sh) S.__ev.push({ s: sh.s, gen: sh.gen, x }); return o(x); };
          S.freeGoal = () => { const sh = S.sh2, B = S.B, as = B.x < 360 ? 1 : 0; if (sh && sh.s === as) S.__ev.push({ s: as, gen: sh.gen, x: 'g' }); return fg(); }; }
      }
      E.tickRoom(room);
      if ((r.ms || []).length && r.ms.every(m => m.finished) && r.phase !== 'm1' && r.phase !== 'm2') {
        // una fecha terminada: se cuentan los partidos del equipo probado
        for (const m of r.ms) {
          if (m.__done || (m.a !== X && m.b !== X)) continue; m.__done = 1;
          const xs = m.a === X ? 0 : 1, gf = xs ? m.gb : m.ga, gc = xs ? m.ga : m.gb;
          acc.pj++; acc.gf += gf; acc.gc += gc; acc.sf += m.st[xs][1]; acc.sc += m.st[1 - xs][1];
          if (gf > gc) acc.w++; else if (gf == gc) acc.d++; else acc.l++;
          const ps = m.st[0][0] + m.st[1][0]; if (ps) acc.poss += m.st[xs][0] / ps;
          for (const g of m.gl) if (g.t === xs) acc.kinds[g.k] = (acc.kinds[g.k] || 0) + 1;
        }
        for (const S of sims) {
          const m = S.__m; if (!m || S.__cnt || (m.a !== X && m.b !== X)) continue; S.__cnt = 1;
          const xs = m.a === X ? 0 : 1, xside = (xs == 0) === m.simHome ? 0 : 1;
          for (const e of S.__ev) { const g = e.gen || 'pos';
            if (e.s === xside) { acc.gen[g] = (acc.gen[g] || 0) + 1; if (e.x === 'g') acc.genG[g] = (acc.genG[g] || 0) + 1; }
            else if (e.x === 'g') acc.genC[g] = (acc.genC[g] || 0) + 1; }
        }
      }
      if (r.phase === 'end' || r.phase === 'fin' || t > 3900) break;
      if (acc.pj >= N) break;
    }
    E.removeRoom && E.removeRoom(room);
  }
  const f = (x, d = 2) => (x / acc.pj).toFixed(d);
  const pct = o => { const tot = GEN.reduce((s, g) => s + (o[g] || 0), 0) || 1; return GEN.map(g => g + ' ' + Math.round(100 * (o[g] || 0) / tot) + '%').join(' · '); };
  console.log(`\n== ${name} (${acc.pj} partidos) ${JSON.stringify(cfg)}`);
  console.log(`  goles ${f(acc.gf)} - ${f(acc.gc)} · remates ${f(acc.sf, 1)} - ${f(acc.sc, 1)} · posesión ${Math.round(100 * acc.poss / acc.pj)}% · G/E/P ${acc.w}/${acc.d}/${acc.l}`);
  console.log(`  goles por tipo: ` + ['att', 'cor', 'fk', 'pen', 'og'].map(k2 => k2 + ' ' + f(acc.kinds[k2] || 0)).join(' · '));
  console.log(`  remates de jugada: ` + pct(acc.gen));
  console.log(`  goles de jugada:   ` + pct(acc.genG) + `  (${GEN.map(g => acc.genG[g] || 0).join('/')})`);
  console.log(`  goles recibidos:   ` + pct(acc.genC));
}

const t0 = Date.now();
for (const [name, cfg] of Object.entries(CONF)) { if (SOLO && !SOLO.split(',').includes(name)) continue; run(name, cfg); }
console.log('\n' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
