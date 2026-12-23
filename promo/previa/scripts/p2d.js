// 2D cuadro a cuadro con reloj virtual y azar con semilla: node p2d.js puerto semilla club rival modo(buscar|grabar) [desde hasta carpeta]
const L = require('./lib.js'), { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
(async () => { const [, , port, seed, A, B, modo, desde, hastaT, dir] = process.argv, T0 = Date.now();
 const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/../juego', env: { ...process.env, PORT: port, DATABASE_URL: '' } }); await new Promise(r => srv.stdout.on('data', d => /localhost/.test(d) && r()));
 const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', String(e).slice(0, 150)));
 await p.clock.install({ time: new Date('2026-12-20T15:00:00') });
 await p.addInitScript(s => { let a = s >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; localStorage.intro = '1'; localStorage.lg = 'ar'; }, +seed);
 await p.goto('http://127.0.0.1:' + port + '/'); await p.evaluate(() => CSTORE.whenReady); await p.clock.pauseAt(new Date('2026-12-20T15:01:00'));
 p.evaluate(async ([a, b]) => { SKE = 1; SPD = 1; OFF = true; room = 'dos'; $('#nm').value = 'DT'; let e = await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'cup:sur', fmt: 'liga1', n: 10 } }); if (!e) e = await post({ a: 'pick', team: a }); if (!e) e = await post({ a: 'rivals', random: 1 }); window.__e = e; start(); }, [A, B]).catch(e => console.log(String(e).slice(0, 200)));
 for (let i = 0; i < 30; i++) await p.clock.runFor(100);
 console.log(await p.evaluate(() => JSON.stringify([S && S.phase, S && S.ms && S.ms.map(m => [m.a, m.b]), window.__e]))); await p.screenshot({ path: 'cap/2d-pre.png' });
 await p.evaluate(() => { if (DRW) drawClose(); ENG.act({ a: 'ready', room, pid, v: true }); });
 let v = 0, last = '', n = 0; const dt = 1000 / 30; const lim = modo == 'buscar' ? 460 : +hastaT;
 if (modo != 'buscar') fs.mkdirSync(dir, { recursive: true });
 const cdp = await ctx.newCDPSession(p); let fr = 0;
 while (v < lim) { const g = modo == 'grabar' && v >= +desde - 1e-6; const st = g ? 1000 / 30 : 100; if (g) { const k = Math.round((fr + 1) * 1000 / 30) - Math.round(fr * 1000 / 30); await p.clock.runFor(k); v += k / 1000; const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true, clip: { x: 0, y: 90, width: 540, height: 400, scale: 2 } }); fs.writeFileSync(dir + '/' + String(fr++).padStart(4, '0') + '.jpg', Buffer.from(r.data, 'base64')); } else { await p.clock.runFor(100); v += .1; }
  if (++n % 5 == 0) { const s = await p.evaluate(() => { const m = S && S.ms && S.ms.find(m => [m.a, m.b].includes(S.me.team)); return m ? [S.phase, m.a, m.b, m.ga + '-' + m.gb].join(' ') : S && S.phase; }); if (s != last) { console.log(v.toFixed(1), 'cuadro', fr, s); last = s; } } }
 await b.close(); srv.kill(); })().catch(e => { console.log(String(e).slice(0, 400)); process.exit(1); });
