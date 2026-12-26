// Extras en la carrera personalizada desde la pantalla (Pixel 5): creada desde el menú, tarjetas habilitadas con datos y mercado con caja;
// una personalizada guardada antes del cambio (sin planteles) también los abre. node test-ui-extras-personalizada.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 46000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.intro = '1'; localStorage.guia = '["*"]'; });
    const mira = () => p.evaluate(() => [...document.querySelectorAll('#extras .exc')].map(b => ({ k: b.dataset.ex, d: b.disabled, t: b.textContent })));
    for (const vieja of [false, true]) {
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.evaluate(async vieja => { const c = ENG.careerNew({ k: 2, n: 8, ud: 2, fmt: 'liga1', me: { club: 'boca', cat: 0 } }); if (vieja) delete c.rosters; CUR = { slot: 0 }; CAR = c; await cxSeason(); }, vieja);
      await p.waitForFunction(() => S && S.phase == 'pre', null, { timeout: 15000 }); await p.waitForTimeout(600);
      await p.click('#gtop [data-pg="4"]'); await p.waitForTimeout(1200);
      const t = await mira(), n = vieja ? 'guardada antes del cambio' : 'nueva';
      ok(t.length === 6 && t.every(x => !x.d) && /En cajaUS\$/.test(t[0].t) && /Abierto/.test(t[0].t), n + ': las 5 secciones habilitadas y el mercado muestra caja y ventana');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'extras-pers-' + (vieja ? 'vieja' : 'nueva') + '.png') });
      await p.click('#extras [data-ex="mer"]'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => document.querySelectorAll('#extras .mkr').length > 10), n + ': el mercado lista los jugadores');
      await p.click('#extras [data-ex=""]');
      await p.evaluate(async () => { const r = ENG.rooms[room]; clearInterval(r.timer); ENG.CFG.fastWaits = true; for (let t = 0; t < 60000 && !(r.phase == 'lobby' && r.round == 1); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L'; } } if (r.phase == 'pre') ENG.act({ a: 'ready', room, pid, v: true }); ENG.tickRoom(room); } render(); });
      await p.waitForFunction(() => S.phase == 'lobby' && S.round == 1); await p.waitForTimeout(500);
      const h = await p.evaluate(() => { extrasUI(S, 1); return { hh: Object.keys(CAR.hh || {}).length, t: document.querySelector('#extras [data-ex="h2h"]').textContent, m: document.querySelector('#extras [data-ex="mer"]').textContent }; });
      ok(h.hh === 4 && /rival|Contra/.test(h.t) && /Cerrado/.test(h.m), n + ': al jugar la fecha se llena el historial y el mercado cierra (' + h.t + ')');
    }
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desborde horizontal');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } catch (e) { console.error(e); fails++; } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
