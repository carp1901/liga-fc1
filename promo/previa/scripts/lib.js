const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
exports.sleep = ms => new Promise(r => setTimeout(r, ms));
exports.abrir = async (port, o = {}) => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/../juego', env: { ...process.env, PORT: String(port), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /localhost/.test(d) && r()); setTimeout(() => j(new Error('server')), 20000); });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...o });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', String(e).slice(0, 200)));
  await p.addInitScript(() => { localStorage.intro = '1'; localStorage.lg = 'ar'; });
  await p.goto('http://127.0.0.1:' + port + '/'); await p.evaluate(() => CSTORE.whenReady);
  return { p, ctx, b, fin: async () => { await b.close(); srv.kill(); } };
};
// adelanta el motor hasta la condición (mismo recorrido que test-ui-tapa.js)
exports.hasta = (p, c, max = 120000) => p.evaluate(async ([c, max]) => { const f = eval(c), r = ENG.rooms[room]; clearInterval(r.timer); let t = 0; for (; t < max && !f(r); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L'; } } if (r.paused) r.paused = false; if (['pre', 'lobby'].includes(r.phase)) ENG.act({ a: 'ready', room, pid, v: true }); ENG.tickRoom(room); if (t % 400 === 0) await new Promise(q => setTimeout(q, 0)); } render(); return { t, ph: r.phase, rd: r.round }; }, [c, max]);
