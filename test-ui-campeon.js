// Escena de campeón (Chromium): se festeja solo el título del club del jugador, una vez; «Saltar» va al cuadro final y
// «Compartir consagración» abre el modal de tarjetas con la imagen. node test-ui-campeon.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 38000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function partido(p) {
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { await offline(); });
  await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
  await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
  await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }); await p.click('#pk [data-rvr]');
  await p.waitForFunction(() => S && S.phase !== 'pick' && !document.querySelector('#pl').hidden, null, { timeout: 15000 });
  await sleep(500);
}
// termina el torneo con el campeón indicado (el motor ya está probado aparte: acá importa la interfaz)
const terminar = (p, quien, extra) => p.evaluate(([quien, extra]) => { const r = ENG.rooms[room]; r.phase = 'end'; r.ms = []; r.champ = quien == 'yo' ? S.me.team : Object.keys(r.table).find(t => t != S.me.team); r.tid = 'prueba-' + quien; PZSEEN.add('pz:' + r.tid);   /* la gala de premios tiene su propio test (test-ui-premios.js) */ Object.assign(r.cfg, extra || {}); return post({ a: 'pause', v: 1 }); }, [quien, extra]);
const visible = p => p.evaluate(() => !document.querySelector('#chm').hidden);
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    for (const [nom, opts] of [['escritorio', { viewport: { width: 1280, height: 860 } }], ['celular', devices['Pixel 5']]]) {
      console.log('== ' + nom);
      const ctx = await browser.newContext({ ...opts, ...(SHOTS && !opts.isMobile ? { deviceScaleFactor: 2 } : {}) }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await partido(p);
      await terminar(p, 'otro'); await sleep(600);
      ok(!(await visible(p)), 'si sale campeón otro club, no hay escena');
      await terminar(p, 'yo', { zone: 1 }); await sleep(600);
      ok(!(await visible(p)), 'una sala por zonas (campeón no oficial) no dispara la escena');
      await p.evaluate(() => { delete ENG.rooms[room].cfg.zone; }); await terminar(p, 'yo'); 
      await p.waitForFunction(() => !document.querySelector('#chm').hidden, null, { timeout: 5000 }).catch(() => {});
      ok(await visible(p), 'mi club campeón: aparece la escena');
      ok(await p.evaluate(() => document.querySelector('#chc').contains(document.querySelector('#cv'))), 'la escena usa el mismo lienzo del 2D');
      if (SHOTS) for (const [ms, n] of [[2600, '1-reunion'], [4800, '2-festejo'], [7600, '3-copa'], [9800, '4-placa']]) { await p.evaluate(ms => { CHS.t0 = performance.now() - ms; }, ms); await sleep(120); await p.screenshot({ path: path.join(SHOTS, nom + '-' + n + '.png') }); }
      await p.click('#chskip'); await sleep(400);
      ok(await p.evaluate(() => !document.querySelector('#cha').hidden && document.querySelector('#chskip').hidden), '«Saltar» lleva al cuadro final con los botones');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-5-final.png') });
      await p.click('#chsh');
      await p.waitForFunction(() => { const i = document.querySelector('#shi img'); return i && i.naturalWidth > 0; }, null, { timeout: 8000 }).catch(() => {});
      const sh = await p.evaluate(() => { const i = document.querySelector('#shi img'); return { vis: !document.querySelector('#shm').hidden, w: i ? i.naturalWidth : 0, h: i ? i.naturalHeight : 0, dl: !document.querySelector('#shd').hidden }; });
      ok(sh.vis && sh.w === 1080 && sh.h === 1350 && sh.dl, 'COMPARTIR CONSAGRACIÓN abre el modal con la tarjeta de campeón (' + sh.w + '×' + sh.h + ') y la descarga');
      if (SHOTS) { await p.evaluate(() => { document.querySelector('#shi img').style.maxHeight = '80vh'; }); await p.screenshot({ path: path.join(SHOTS, nom + '-6-tarjeta-modal.png') }); if (nom == 'escritorio') { const b = await p.evaluate(() => document.querySelector('#shi img').src); require('fs').writeFileSync(path.join(SHOTS, 'tarjeta-campeon.png'), Buffer.from(b.split(',')[1], 'base64')); } }
      await p.click('#shx'); await p.click('#chok'); await sleep(300);
      ok(await p.evaluate(() => document.querySelector('#chm').hidden && document.querySelector('#pl').contains(document.querySelector('#cv'))), '«Continuar» cierra la escena y el lienzo vuelve a la cancha');
      await p.evaluate(() => { for (const k in cache) delete cache[k]; render(); }); await sleep(400);
      ok(!(await visible(p)), 'no se repite al volver a dibujar la pantalla');
      ok(await p.evaluate(() => JSON.parse(localStorage.chSeen || '[]').includes('t:prueba-yo')), 'el título queda marcado como visto en el dispositivo');
      ok(await p.evaluate(() => !!document.querySelector('[data-chs="t:prueba-yo"]')), 'en el fin de torneo queda «Compartir consagración» para volver a compartirla');
      ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
