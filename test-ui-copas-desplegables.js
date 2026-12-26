// Todas las copas con más de una categoría muestran los clubes en menús desplegables, al elegir club y al elegir rivales. node test-ui-copas-desplegables.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 41000 + Math.floor(Math.random() * 900); let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'ignore'] }); let b;
  try {
    await new Promise((res, rej) => { srv.stdout.on('data', d => /localhost/.test(d) && res()); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
    b = await chromium.launch(); const er = [], p = await (await b.newContext(devices['iPhone 13'])).newPage(); p.on('pageerror', e => er.push(e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/'); await p.evaluate(() => CSTORE.whenReady);
    const est = q => p.evaluate(q => { const w = document.querySelector(q + ' .cgw'); return { g: w.querySelectorAll('section').length, h: w.querySelectorAll('.cgh').length, n: w.querySelectorAll('.cbx').length, v: [...w.querySelectorAll('.cbx')].filter(x => x.offsetParent).length }; }, q);
    const ids = await p.evaluate(() => { buildCups(); buildIntl(); return [...DATA.CUPS, ...DATA.INTL].map(c => c.id); }); let varias = 0;
    for (const id of ids) {
      await p.evaluate(id => openCup(id), id); const e = await est('#cg');
      if (e.g > 1) { varias++; ok(e.h === e.g && e.v === 0, id + ': ' + e.g + ' categorías cerradas al entrar'); } else ok(e.h === 0 && e.v === e.n, id + ': una sola categoría, clubes a la vista');
      if (await p.evaluate(id => !!(DATA.PREVIAS || {})[id], id)) { await p.click('#cixf [data-cix=p]'); const x = await est('#cg'); ok(x.g > 1 && x.h === x.g && x.v === 0, id + ', fase previa: ' + x.g + ' grupos cerrados'); }
    }
    ok(varias >= 12, 'se revisaron ' + varias + ' copas con varias categorías');
    for (const id of ['norte', 'caba', 'cordoba']) {
      await p.evaluate(id => openCup(id), id); await p.click('#cg .cgh'); let e = await est('#cg'); ok(e.v > 0 && e.v < e.n, id + ': al tocar una categoría se ven solo sus clubes');
      await p.selectOption('#cnp', '8', { force: true }); await p.click('#cg .cbx:visible'); await p.waitForSelector('#cg5 .cgw'); e = await est('#cg5'); ok(e.h === e.g && e.v === 0, id + ': los rivales también vienen en menús cerrados');
      await p.click('#cg5 .cgh'); await p.click('#cg5 .cbx:visible'); e = await est('#cg5'); ok(e.v > 0 && /1\/7/.test(await p.textContent('#cc5')), id + ': se elige un rival y su categoría sigue abierta');
    }
    ok(!er.length, 'sin errores en la página ' + er.slice(0, 2));
  } finally { if (b) await b.close(); srv.kill(); }
  console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('FALLA ' + e.message); process.exit(1); });
