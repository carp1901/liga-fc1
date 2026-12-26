// Selector de clubes de una sala online: siempre desplegable, también con una sola categoría. node test-ui-selector-online.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 41000 + Math.floor(Math.random() * 900), U = 'http://127.0.0.1:' + PORT + '/'; let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /localhost/.test(d) && res()); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const b = await chromium.launch(), er = [];
  try {
    for (const [div, cats] of [['ar1', 1], ['all', 8]]) {
      const c = await b.newContext(devices['iPhone 13']), p = await c.newPage(); p.on('pageerror', e => er.push(e.message)); await p.goto(U); await p.waitForFunction(() => typeof enter === 'function');
      await p.evaluate(d => { $('#nm').value = 'Ana'; $('#cdc').value = 'sel' + d; $('#np').value = '4'; $('#dv').value = d; return enter('create'); }, div); await p.waitForSelector('#pk .cgw');
      const e = () => p.evaluate(() => ({ h: document.querySelectorAll('#pk .cgh').length, v: [...document.querySelectorAll('#pk .cbx')].filter(x => x.offsetParent).length }));
      let x = await e(); ok(x.h === cats && x.v === 0, div + ': ' + cats + (cats > 1 ? ' categorías cerradas' : ' categoría cerrada') + ' al entrar');
      await p.click('#pk .cgh'); x = await e(); ok(x.v === 30, div + ': al tocarla muestra sus clubes'); await p.waitForTimeout(2500); x = await e(); ok(x.v === 30, div + ': sigue abierta cuando la sala se actualiza');
      await p.fill('#pk [data-cgq]', 'boca'); await p.click('#pk [data-p="boca"]'); await p.waitForFunction(() => S.me.team === 'boca', null, { timeout: 8000 }); ok(true, div + ': el buscador encuentra y elige sin abrir nada'); await c.close();
    }
    ok(!er.length, 'sin errores en la página ' + er.slice(0, 2));
  } finally { await b.close(); srv.kill(); }
  console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('FALLA ' + e.message); process.exit(1); });
