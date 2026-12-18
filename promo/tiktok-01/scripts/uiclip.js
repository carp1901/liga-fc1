// Clip nítido (1080x1920) de la interfaz real: elección de San Martín de Burzaco y el plantel nuevo cambiando de formación.
// Captura cuadros con CDP (clip escala 2) y guarda timestamps; después ffmpeg los arma a 30 fps.
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
const OUT = __dirname + '/ui/', PORT = 39620, sleep = ms => new Promise(r => setTimeout(r, ms));
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + 'f', { recursive: true });
let rec = false, n = 0; const idx = [], marks = [];
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: '/home/user/liga-fc1', env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' } });
  await new Promise(r => srv.stdout.on('data', d => /localhost/.test(d) && r()));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(), s = await ctx.newCDPSession(p);
  const loop = (async () => { while (true) { if (rec === null) break; if (!rec) { await sleep(20); continue; }
      const sy = await p.evaluate(() => scrollY).catch(() => 0);
      const r = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true, clip: { x: 0, y: sy, width: 540, height: 960, scale: 2 } }).catch(() => null);
      if (r) { const fn = String(n++).padStart(5, '0') + '.jpg'; fs.writeFileSync(OUT + 'f/' + fn, Buffer.from(r.data, 'base64')); idx.push([Date.now(), fn]); } } })();
  const mark = m => { marks.push([Date.now(), m]); console.log(m); };
  await p.goto('http://127.0.0.1:' + PORT + '/'); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { OFF = true; room = 'cup' + Math.random().toString(36).slice(2, 7); await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'cup:sur', fmt: 'liga1', n: 10 } }); start(); });
  await p.waitForSelector('#pk [data-p]'); await sleep(600);
  rec = true; mark('pick'); await sleep(400);
  const y = await p.evaluate(() => { const e = document.querySelector('#pk [data-p=sanmartinburzaco]'); return e.getBoundingClientRect().top + scrollY - 420; });
  for (let i = 1; i <= 36; i++) { await p.evaluate(v => scrollTo(0, v), y * (1 - Math.cos(Math.PI * i / 36)) / 2); await sleep(25); }
  await sleep(600); mark('tap');
  await p.locator('#pk [data-p=sanmartinburzaco]').tap(); await sleep(900); mark('paso2');
  await p.evaluate(() => scrollTo(0, 0)); await sleep(200);
  for (const nm of ['Claypole', 'Brown (A)', 'Temperley', 'Los Andes', 'Banfield', 'Lanús', 'Defensa y J.', 'Arsenal', 'Talleres (RE)']) { await p.locator('button.cbx:has-text("' + nm + '")').tap(); await sleep(140); }
  await sleep(300); mark('confirmar'); await p.locator('button:has-text("Confirmar rivales")').tap();
  await p.waitForFunction(() => S && S.phase == 'pre'); await sleep(1200); mark('pre');
  rec = false;
  await p.locator('button[role=tab][data-pg="0"]:visible').first().tap(); await sleep(700);
  await p.evaluate(() => { const e = document.querySelector('#tp .pp'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 150); }); await sleep(500);
  rec = true; mark('plantel'); await sleep(900);
  // formaciones distintas: la cancha se reacomoda con cada una (botones de la táctica, sin mover la pantalla)
  for (const v of [1, 2, 5, 7]) { await p.evaluate(v => document.querySelector('#tc .fmb[data-v="' + v + '"]').click(), v);
    const nm = await p.evaluate(() => { const e = document.querySelector('#tc .fmb.on'); return e ? (e.getAttribute('aria-label') || e.title || e.textContent || '').trim() : ''; });
    mark('formacion ' + v + ' ' + nm); await sleep(1100); }
  await p.evaluate(() => document.querySelector('#tp .ppld [data-k="ld"][data-v="2"]') && document.querySelector('#tp .ppld [data-k="ld"][data-v="2"]').click()); mark('linea alta'); await sleep(1000);
  rec = null; await loop;
  fs.writeFileSync(OUT + 'index.json', JSON.stringify({ idx, marks }));
  console.log('cuadros', n, 'fps', (n / ((idx[idx.length - 1][0] - idx[0][0]) / 1000)).toFixed(1));
  srv.kill(); await b.close();
})();
