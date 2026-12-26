// Torneos del interior en Chromium (celular y escritorio): aparecen primero, grilla por categoría, jugar, cerrar y reanudar, terminar. node test-ui-interior.js
// CAPTURAS=carpeta guarda además las pantallas.
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 46000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', CAP = process.env.CAPTURAS;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const hastaDe = p => c => p.evaluate(async c => { const f = eval(c), r = ENG.rooms[room]; ENG.CFG.fastWaits = true; clearInterval(r.timer); for (let t = 0; t < 400000 && !f(r); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L' } } if (['pre', 'lobby'].includes(r.phase)) r.order.forEach(pid => { if (!r.pl[pid].bot) ENG.act({ a: 'ready', room, pid, v: true }) }); ENG.tickRoom(room); if (t % 100 === 0) await new Promise(res => setTimeout(res, 0)) } return f(r); }, c);
async function recorrido(browser, nom, op, id, club, n, fmt, titulo) {
  const ctx = await browser.newContext(op); ctx.setDefaultTimeout(15000); const p = await ctx.newPage(), errs = [], foto = async x => { if (CAP) { await p.waitForTimeout(500); await p.screenshot({ path: `${CAP}/${nom}-${id}-${x}.png` }); } };
  p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { localStorage.intro = '1'; });
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
  await p.click('#bof'); await p.click('[data-sn="0"]'); await p.evaluate(() => goM('m18')); await p.click('#btb'); await p.waitForSelector('#m3:not([hidden])');
  ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#cl [data-cup]')].map(b => b.dataset.cup); return c.length === 10 && !c.includes('regional') && !c.includes('interior'); }), nom + ': los torneos del interior no están entre los barriales'); await foto('0-barriales'); await p.evaluate(() => goM('m18')); await p.click('#bin'); await p.waitForSelector('#m45:not([hidden])');
  ok(await p.evaluate(() => [...document.querySelectorAll('#clt [data-cup]')].slice(0, 2).map(b => b.dataset.cup).join() === 'regional,interior' && document.querySelectorAll('#clt [data-cup]').length === 2 && document.documentElement.scrollWidth <= innerWidth), nom + ': los dos torneos del interior van primero, con las 10 copas regionales');
  await foto('1-lista'); await p.click(`#clt [data-cup="${id}"]`); await p.waitForSelector('#m4:not([hidden])'); if (id === 'regional') await p.click('#crf [data-crf="0"]');   // el torneo corto; el formato real lo prueba test-ui-regional.js
  const g = await p.evaluate(() => ({ n: document.querySelectorAll('#cg [data-tm]').length, t: $('#m4').innerText, f: $('#cfm').value, q: $('#cnp').value, l: koCfg('cfm').legs || 0, an: document.documentElement.scrollWidth <= innerWidth }));
  const reg = id === 'regional', eq = reg ? 32 : n;   // el Regional tiene 230 clubes: por región, 32 por torneo y el resto al azar
  ok(g.n === n && (reg ? /Litoral Norte/i.test(g.t) && /plantel publicado/.test(g.t) && !/Todos \(/.test(g.t) : /Argentino del Interior/i.test(g.t)) && +g.q === eq && !/Sin categoría/i.test(g.t) && g.f === fmt && g.l === (fmt === 'copa' ? 2 : 0) && g.an, nom + ': ' + n + ' clubes, ' + (fmt === 'copa' ? 'mata-mata a ida y vuelta' : 'liga a una rueda') + ' de entrada');
  await foto('2-clubes'); if (CAP) { await p.evaluate(() => document.querySelector('#cg').scrollIntoView()); await foto('3-grilla'); }
  if (reg) {
    const ped = () => p.evaluate(() => performance.getEntriesByType('resource').filter(e => /crests\/ra_/.test(e.name)).length);
    await p.waitForTimeout(600); const n0 = await ped(); ok(n0 < 110, nom + ': los escudos se piden al verlos (' + n0 + ' de 135)');
    await p.click('#cg [data-cgg="cup|7"]'); await p.evaluate(() => document.querySelector('#cg [data-tm="ra_boxingclub"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(900); await foto('3b-patagonia');
    ok(await p.evaluate(() => { const v = [...document.querySelectorAll('#cg [data-tm]')].filter(b => b.offsetParent); return v.length === 39 && CRS.ra_boxingclub === 'ok' && !!v.find(b => b.dataset.tm === 'ra_boxingclub').querySelector('img') && performance.getEntriesByType('resource').every(e => !/crests\/ra_radatilly/.test(e.name)); }), nom + ': el filtro por región muestra los 39 de la Patagonia; sin escudo no se pide nada');
  }
  await p.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, `#cg [data-tm="${club}"]`); await p.click(`#cg [data-tm="${club}"]`); if (reg) { await p.waitForSelector('#m5:not([hidden])'); await p.click('#rvf2'); await foto('3c-rivales'); await p.click('#rvc2'); }
  await p.waitForFunction(() => S && S.phase === 'pre', null, { timeout: 15000 });
  ok(await p.evaluate(([c, n, f]) => S.me.team === c && S.me.sq.length >= 16 && S.cfg.fmt === f && ENG.rooms[room].order.length === n && CRS[c] === 'ok', [club, eq, fmt]), nom + ': arranca con su plantel y su escudo');
  await foto('4-previa'); const hasta = hastaDe(p); await hasta("r=>r.phase=='lobby'&&r.round>=1"); await p.waitForFunction(() => { const c = careerGet()[0]; return c && SAVEDAT >= c.at && ENG.rooms[room].round >= 1 }, null, { timeout: 15000 }); await foto('5-tabla');
  await p.waitForTimeout(700); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400); await p.click('#bcont'); await p.waitForFunction(() => S && S.phase, null, { timeout: 10000 });
  ok(await p.evaluate(c => S.me.team === c && ENG.rooms[room].round >= 1, club), nom + ': se reanuda donde quedó');
  await hasta("r=>r.phase=='end'"); await p.waitForFunction(() => S && S.phase === 'end', null, { timeout: 15000 }); await p.waitForTimeout(700);
  ok(await p.evaluate(() => champInfo({ ...S, champ: S.me.team }).title) === 'Campeón del ' + titulo, nom + ': «Campeón del ' + titulo + '»'); await foto('6-final');
  await p.evaluate(() => { careerGet(); goHome(); buildCups(); openCup('cuyo'); });
  ok(await p.evaluate(() => $('#cfm').value === 'liga1' && document.querySelectorAll('#cg [data-tm="desamparados"],#cg [data-tm="pacificoga"]').length === 2), nom + ': la Copa de Cuyo abre como siempre y suma a Desamparados y Pacífico');
  ok(!errs.length, nom + ': sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : '')); await ctx.close();
}
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL0)).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 200)); }
  const browser = await chromium.launch();
  try { await Promise.all([recorrido(browser, 'Celular', devices['Pixel 5'], 'regional', 'ra_boxingclub', 230, 'copa', 'Torneo Regional Amateur 2026'),
    recorrido(browser, 'Escritorio', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: CAP ? 2 : 1 }, 'interior', 'desamparados', 16, 'liga1', 'Torneo Argentino del Interior 2027')]);
  } catch (e) { ok(false, 'sin excepciones: ' + e.message.slice(0, 300)); }
  await browser.close(); srv.kill(); console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
