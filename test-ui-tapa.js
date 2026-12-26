// Tapa del diario automática (Pixel 5): sale una vez por partido propio al entrar a la entre fecha, también con «Omitir animaciones»; en la última
// fecha espera a la consagración y los premios; no se repite al recargar; se cierra sola si empieza otro partido. De paso, la espera después de los
// penales: cuando termina la tanda del jugador, las demás se resuelven en el momento. node test-ui-tapa.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 45000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.intro = '1'; });
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(() => { ENG.CFG.fastWaits = true; OFF = true; room = 'tapa1'; CUR = { slot: 0 }; CAR = null; SPD = 1; window.__N = 0; const f = shareMatch; shareMatch = md => { __N++; window.__MD = md; return f(md); };
      ENG.act({ a: 'create', off: 1, speed: 1, room, pid, name: 'DT', cfg: { div: 'ar1', fmt: 'liga1', n: 4 } }); start(); ENG.act({ a: 'pick', room, pid, team: 'boca' }); ENG.act({ a: 'rivals', room, pid, random: 1 }); clearInterval(ENG.rooms[room].timer); });
    // adelanta el motor hasta la condición, dejando dibujar cada fase
    const hasta = c => p.evaluate(async c => { const f = eval(c), r = ENG.rooms[room]; clearInterval(r.timer); for (let t = 0; t < 60000 && !f(r); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L'; } } if (['pre', 'lobby'].includes(r.phase)) ENG.act({ a: 'ready', room, pid, v: true }); ENG.tickRoom(room); if (t % 25 === 0) { render(); await new Promise(q => setTimeout(q, 4)); } } render(); }, c);
    await hasta("r=>r.phase=='lobby'&&r.round==1");
    await p.waitForSelector('#shm:not([hidden]) #shi img', { timeout: 15000 });
    const t1 = await p.evaluate(() => ({ n: __N, k: __MD.k, mio: [__MD.a, __MD.b].includes('boca'), bt: $('#shx').textContent, w: document.documentElement.scrollWidth <= innerWidth + 1 }));
    ok(t1.n === 1 && t1.k === 0 && t1.mio && t1.bt === 'Continuar' && t1.w, 'después de la fecha 1 aparece sola la tapa del partido propio, con «Continuar»');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'tapa.png') });
    await p.click('#shx'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => $('#shm').hidden && __N === 1), 'al cerrarla no vuelve a salir');
    await p.evaluate(() => { SKE = 1; ENG.act({ a: 'skipend', room, pid, auto: true }); }); await hasta("r=>r.phase=='lobby'&&r.round==2");
    await p.waitForSelector('#shm:not([hidden]) #shi img', { timeout: 15000 });
    ok(await p.evaluate(() => __N === 2 && __MD.k === 1), 'con «Omitir animaciones» también sale (fecha 2)');
    await hasta("r=>r.phase=='m1'"); await p.waitForTimeout(300);
    ok(await p.evaluate(() => $('#shm').hidden), 'si empieza el partido siguiente, la tapa se cierra sola');
    await hasta("r=>r.phase=='end'"); await p.waitForTimeout(700);
    const fin = await p.evaluate(() => ({ n: __N, otra: !!(CHS || CHQ.length || PZ) }));
    ok(fin.n === 2 && fin.otra, 'al terminar el torneo primero salen la consagración o los premios');
    for (let i = 0; i < 40 && await p.evaluate(() => !!(CHS || CHQ.length || PZ)); i++) { await p.evaluate(() => { if (CHS) champNext(); else if (PZ) pzClose(); }); await p.waitForTimeout(200); }
    await p.waitForSelector('#shm:not([hidden]) #shi img', { timeout: 15000 });
    ok(await p.evaluate(() => __N === 3 && __MD.k === 2), 'y después la tapa de la última fecha');
    // al recargar: el torneo terminado y, después, una copa guardada en la ranura 2 y vista hasta su primera entre fecha
    const seguir = async () => { await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.waitForFunction(() => $('#bcont').dataset.slot, null, { timeout: 10000 }); await p.click('#bcont'); await p.waitForFunction(() => S && S.phase, null, { timeout: 10000 }); await p.waitForTimeout(1500); };
    await seguir(); ok(await p.evaluate(() => S.phase == 'end' && $('#shm').hidden), 'al recargar y abrir el torneo terminado no se repite');
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => { slotsDraw(); goM('m8'); }); await p.click('[data-sn="1"]'); await p.click('#btb'); await p.click('[data-cup="oeste"]'); await p.click('#cg [data-cgg="cup|0"]'); await p.click('#cg [data-tm]');
    await p.waitForFunction(() => S && S.phase == 'pre', null, { timeout: 15000 }); await p.evaluate(() => { ENG.CFG.fastWaits = true; if (DRW) drawClose(); }); await hasta("r=>r.phase=='lobby'&&r.round==1");
    await p.waitForSelector('#shm:not([hidden]) #shi img', { timeout: 15000 }); await p.waitForTimeout(500);
    await seguir();
    ok(await p.evaluate(() => S.round == 1 && $('#shm').hidden), 'al recargar y seguir la copa guardada no se repite');
    // penales: copa de 8 con la tanda del jugador terminada y otras a medio patear
    const ps = await p.evaluate(async () => {
      clearInterval(ENG.rooms[room].timer); room = 'tapa2'; CUR = null; ENG.CFG.fastWaits = false; ENG.act({ a: 'create', off: 1, speed: 1, room, pid, name: 'DT', cfg: { div: 'ar1', fmt: 'copa', n: 8, legs: 1, seed: 'rand' } }); ENG.act({ a: 'pick', room, pid, team: 'boca' }); ENG.act({ a: 'rivals', room, pid, random: 1 });
      const r = ENG.rooms[room]; clearInterval(r.timer); ENG.CFG.fastWaits = true; for (let t = 0; t < 40000 && r.phase != 'm2'; t++) { if (r.phase == 'pre') ENG.act({ a: 'ready', room, pid, v: true }); ENG.tickRoom(room); }
      for (let t = 0; t < 40000 && ['m2', 'fin', 'awd'].includes(r.phase); t++) { r.ms.forEach(m => { m.ga = m.gb = 0; }); ENG.tickRoom(room); } if (r.phase != 'psel') return { err: 'fase ' + r.phase };
      ENG.CFG.fastWaits = false; ENG.act({ a: 'pready', room, pid }); const mio = r.ps.items.find(i => i.pa == pid || i.pb == pid);
      ENG.tickRoom(room); ENG.tickRoom(room); ENG.tickRoom(room); ENG.act({ a: 'psofin', room, pid }); const corta = r.phase != 'pso' || mio.fin;
      let t = 0; for (; t < 400 && !(mio.fin && r.ps && r.ps.step >= mio.kicks.length); t++) { if (mio.pend) { mio.pend.sh = mio.pend.sh || 'C'; mio.pend.dv = mio.pend.dv || 'L'; } r.pl[pid].busy = 0; ENG.tickRoom(room); if (!r.ps) break; }
      const n = r.ps ? r.ps.items.length : 0; let e = 0; for (; e < 100 && r.phase == 'pso'; e++) ENG.tickRoom(room);
      const fase = r.phase; return { n, e, fase, corta }; });
    ok(!ps.err && ps.n === 4 && ps.e <= 8, 'terminada la tanda propia, las otras 3 no hacen esperar: la fecha cierra en ' + ps.e + ' segundos' + (ps.err ? ' (' + ps.err + ')' : ''));
    ok(!ps.err && !ps.corta, '«Continuar» no saltea la tanda propia mientras se patea');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } catch (e) { console.error(e); fails++; } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
