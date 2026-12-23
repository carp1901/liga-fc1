// Uruguay en Chromium: cada vista de la tabla (Torneo Inicial, Apertura, Clausura, Anual y Descenso; en Segunda, Competencia, Fase Regular y Anual),
// fecha a fecha en una temporada completa, tiene números válidos y los partidos jugados que corresponden. Antes el Clausura y la Fase Regular mostraban NaN.
// También una temporada empezada con el formato anterior (Intermedio). node test-ui-uruguay-tablas.js
'use strict';
const { chromium } = require('playwright'), { spawn } = require('child_process');
const PORT = 35000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const PJ = {   // partidos jugados que tiene que mostrar cada vista antes de la fecha r (contada desde 0)
  2: { i: r => Math.min(r, 7), a: r => Math.max(0, Math.min(r - 8, 15)), c: r => Math.max(0, r - 23), y: r => r - (r > 7 ? 1 : 0) },
  1: { a: r => Math.min(r, 15), i: r => Math.max(0, Math.min(r - 15, 7)), c: r => Math.max(0, r - 23), y: r => r - (r > 22 ? 1 : 0) },
  s: { c: r => Math.max(0, r - 8) } };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    for (const [club, f, nom] of [['uy_wanderers', 2, 'Primera 2027'], ['uy_wanderers', 1, 'Primera, formato anterior'], ['uy_fenix', 's', 'Segunda']]) {
      const o = await p.evaluate(([club, f]) => {
        OFF = true; Object.assign(ENG.CFG, { offline: true, externalClock: true, fastWaits: true }); const car = CAR = ENG.realNew({ lg: 'uy', me: { club } }), cfg = ENG.careerCfg(car); if (f == 1) cfg.uy = 1;
        const room = 'tb' + f, A = x => ENG.act({ room, pid: 'yo', name: 'Yo', ...x }), e = A({ a: 'create', off: 1, speed: 100, cfg }) || A({ a: 'pick', team: club }); if (e) return { e };
        A({ a: 'skipend', auto: 1 }); const R = ENG.rooms[room], out = []; let last = -1, tabs = null;
        for (let i = 0; i < 400000; i++) {
          if (['pre', 'lobby', 'end'].includes(R.phase)) {
            if (R.round != last) { last = R.round; const tb = Object.fromEntries(Object.entries(R.table).map(([id, q]) => [id, { id, ...q }])), v = {}; UVV = null; const act = uyZv(R, tb, { team: club });
              for (const k of f == 's' ? ['i', 'c', 'y'] : ['i', 'a', 'c', 'y', 'p']) { UVV = k; const z = uyZv(R, tb, { team: club }), q = z.multi ? z.multi.flatMap(m => m.rows) : z.rows; v[k] = { t: z.title, n: q.length, min: Math.min(...q.map(x => x.pj)), max: Math.max(...q.map(x => x.pj)), mal: q.some(x => ['pj', 'g', 'gf', 'ga', 'pts'].some(c => x[c] !== '' && !Number.isFinite(+x[c]))) }; }
              UVV = null; out.push({ r: last, act: act.title, v }); }
            if (R.phase == 'end') break; A({ a: 'ready', v: true }); }
          if (R.phase == 'cer' || R.phase == 'ht') A({ a: 'skip' }); if ((R.phase == 'psel' || R.phase == 'pso') && R.ps) R.ps.items.forEach(it => { it.ok = [true, true]; }); ENG.tickRoom(room); }
        clearInterval(R.timer); delete ENG.rooms[room]; return { out, fin: R.phase, total: R.total };
      }, [club, f]);
      if (o.e) { ok(false, nom + ': ' + o.e); continue; }
      ok(o.fin == 'end' && o.out.length == o.total + 1, nom + ': temporada completa (' + o.total + ' fechas)');
      const mal = o.out.flatMap(x => Object.entries(x.v).filter(([, q]) => q.mal).map(([k]) => k + x.r)); ok(!mal.length, nom + ': todas las tablas con números válidos' + (mal.length ? ': ' + mal.slice(0, 5) : ''));
      const dif = o.out.flatMap(x => Object.entries(PJ[f]).filter(([k, g]) => x.v[k].n && (x.v[k].min != g(x.r) || x.v[k].max != g(x.r))).map(([k, g]) => k + x.r + ': ' + x.v[k].min + '-' + x.v[k].max + ' y no ' + g(x.r))); ok(!dif.length, nom + ': cada tabla cuenta solo los partidos de su torneo' + (dif.length ? ': ' + dif.slice(0, 4).join(' | ') : ''));
      if (f == 2) ok(o.out[0].act == 'Torneo Inicial' && o.out[8].act == 'Apertura' && o.out[23].act == 'Clausura', nom + ': se abre en el torneo que se está jugando');
    }
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
