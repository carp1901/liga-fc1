// graba a 30 cps cómo se eligen a dedo los 19 rivales (toques reales, reloj virtual). node liga3.js puerto carpeta
const L = require('./liga.js'), fs = require('fs'); (async () => {
  const [, , port, dir] = process.argv, { p, ctx, fin } = await L.abrir(port, 7), run = ms => p.clock.runFor(ms); fs.mkdirSync(dir, { recursive: true });
  await p.evaluate(() => { const d = document.querySelector('#bnv'); if (d) d.hidden = true; goM('m26'); }); await run(300); await p.click('#bsolo'); await run(300); await p.click('#bfree'); await run(300); await p.selectOption('#ofm', 'liga1'); await p.selectOption('#onp', '20'); await run(500);
  const cdp = await ctx.newCDPSession(p); let fr = 0, sy = 0; const log = [];
  const foto = async () => { const k = Math.round((fr + 1) * 1000 / 30) - Math.round(fr * 1000 / 30); await run(k); const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: 0, y: sy, width: 540, height: 960, scale: 2 } }); fs.writeFileSync(dir + '/' + String(fr++).padStart(4, '0') + '.jpg', Buffer.from(r.data, 'base64')); };
  const N = async n => { for (let i = 0; i < n; i++) await foto(); }, io = x => x * x * (3 - 2 * x);
  await N(24); log.push(['empezar', fr]); await p.tap('#bo2'); await N(18); log.push(['yo', fr]);
  const pos = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2 + scrollY]; }, s);
  const ir = async (y, n) => { const a = sy, b = Math.max(0, Math.min(y, await p.evaluate(() => document.documentElement.scrollHeight - innerHeight))); for (let i = 1; i <= n; i++) { sy = Math.round(a + (b - a) * io(i / n)); await p.evaluate(y => scrollTo(0, y), sy); await foto(); } sy = b; };
  let q = await pos(`#pk [data-p="${L.YO}"]`); await ir(q[1] - 480, 20); await N(4); log.push(['ferro', fr, q[0], q[1] - sy]); await p.touchscreen.tap(q[0], q[1] - sy); await N(4); await p.evaluate(() => scrollTo(0, 0)); sy = 0; await N(16);
  for (const i of L.RIV.map(x => x)) { }
  const P = []; for (const i of L.RIV) P.push([i, ...(await pos(`#pk [data-rv="${i}"]`))]); P.sort((a, b) => a[2] - b[2] || a[1] - b[1]); console.log(P.map(x => x[0]).join(' '));
  let c = 0; for (const [i, x, y] of P) { const d = Math.max(0, y - 520), n = Math.abs(d - sy) > 400 ? 14 : Math.abs(d - sy) > 5 ? 6 : 0; if (n) await ir(d, n); await p.touchscreen.tap(x, y - sy); log.push([i, fr, Math.round(x), Math.round(y - sy), ++c]); await N(5); }
  console.log(await p.evaluate(() => document.querySelector('#pk').innerText.slice(0, 110))); await N(6); await ir(0, 16); await N(14); const z = await pos('#pk [data-rvc]'); log.push(['confirmar', fr, z[0], z[1] - sy]); await p.touchscreen.tap(z[0], z[1] - sy); await N(45);
  fs.writeFileSync(dir + '/log.json', JSON.stringify(log)); console.log(fr, JSON.stringify(log)); await fin();
})().catch(e => { console.log(String(e).slice(0, 600)); process.exit(1); });
