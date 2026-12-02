// Escena de sorteo de copa (Chromium): revela la 1.ª ronda del cuadro del motor cruce por cruce, una sola vez, con «Ver sorteo» para
// repetirla. Copa AUF (pases libres en mitades opuestas), Copa Argentina (Primera vs Ascenso) y mata-mata al azar. node test-ui-sorteo.js [capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 38500 + Math.floor(Math.random() * 400), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const abierta = p => p.evaluate(() => !document.querySelector('#drw').hidden);
const enEscena = p => p.evaluate(() => [...document.querySelectorAll('#drw .dw-r')].map(r => { const b = [...r.querySelectorAll('b')].map(x => x.textContent.trim()); return r.classList.contains('bye') ? 'bye:' + b[0] : b.join(' vs '); }));
const delCuadro = p => p.evaluate(() => S.br[0].map(t => t.bye ? 'bye:' + TM[t.a].name : (TM[t.a].name + ' vs ' + TM[t.b].name)));
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    for (const [nom, opts] of [['escritorio', { viewport: { width: 1280, height: 900 } }], ['celular', devices['Pixel 5']]]) {
      console.log('== ' + nom);
      const ctx = await browser.newContext({ ...opts, ...(SHOTS && !opts.isMobile ? { deviceScaleFactor: 2 } : {}) }), errs = []; let p = await ctx.newPage();
      p.on('pageerror', e => errs.push(String(e)));
      // 1) Copa AUF suelta
      await p.addInitScript(() => { try { localStorage.lg = 'uy' } catch (e) {} });
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.evaluate(() => { LG = 'uy'; return cupGo('uy_cerrito'); });
      await p.waitForFunction(() => !document.querySelector('#drw').hidden, null, { timeout: 15000 }).catch(() => {});
      ok(await abierta(p), 'Copa AUF suelta: se abre la escena de sorteo');
      ok(await p.evaluate(() => document.querySelectorAll('#drw .dw-pot').length == 2), 'dos bombos (Segunda y Primera)');
      await sleep(2300);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-1-auf-sorteando.png') });
      const prim = await enEscena(p);
      const byes = prim.filter(x => x.startsWith('bye:')); ok(byes.length == 2 && byes.some(x => x.includes('Nacional')) && byes.some(x => x.includes('Peñarol')) && await p.evaluate(() => DRW && DRW.P.steps[0].k == 'bye' && DRW.P.steps[1].k == 'bye'), 'primero salen los 2 pases libres: Nacional y Peñarol');
      ok(await p.evaluate(() => document.querySelector('#drw [data-col="0"] .bye') && document.querySelector('#drw [data-col="1"] .bye')), 'cada pase libre en una mitad distinta del cuadro');
      await p.click('#dwa'); await sleep(300);
      const esc = await enEscena(p), cua = await delCuadro(p);
      ok(esc.length == 16 && esc.filter(x => !x.startsWith('bye')).length == 14, 'Sortear todo: 2 pases libres y 14 cruces');
      const norm = s => s.replace(/^bye:/, '').replace(/\s+/g, '');
      ok(cua.every(c => esc.includes(c)), 'los cruces de la escena son exactamente los del cuadro del motor');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-2-auf-completo.png') });
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desplazamiento horizontal');
      await p.click('#dwok'); await sleep(200);
      ok(!(await abierta(p)), '«Continuar» cierra la escena');
      await p.evaluate(() => { for (const k in cache) delete cache[k]; render(); }); await sleep(300);
      ok(!(await abierta(p)), 'no se repite al volver a dibujar');
      const btn = await p.evaluate(() => !!document.querySelector('[data-drw]'));
      ok(btn, 'queda el botón «Ver sorteo»');
      if (btn) { await p.evaluate(() => document.querySelector('[data-drw]').click()); await sleep(300); ok(await abierta(p), '«Ver sorteo» la vuelve a abrir'); await p.click('#dws'); }
      // 2) Copa Argentina suelta
      const nueva = async () => { await p.close(); p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); };   // cada escenario en una página nueva (una sala por vez, como en el juego)
      await nueva(); await p.evaluate(() => { LG = 'ar'; try { localStorage.lg = 'ar' } catch (e) {} return cupGo('boca'); });
      await p.waitForFunction(() => !document.querySelector('#drw').hidden, null, { timeout: 15000 }).catch(() => {});
      ok(await abierta(p) && await p.evaluate(() => [...document.querySelectorAll('#drw .dw-pw span')].map(x => x.textContent).join(' ').includes('Ascenso')), 'Copa Argentina: escena con bombos Primera y Ascenso');
      await sleep(1500); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-3-arg-sorteando.png') });
      await p.click('#dwa'); await sleep(300);
      const e2 = await enEscena(p), c2 = await delCuadro(p);
      ok(e2.length == 32 && c2.every(c => e2.includes(c)), 'Copa Argentina: 32 cruces, iguales al cuadro');
      await p.click('#dwok');
      // 3) mata-mata offline de 8 con cruces al azar; con «Los elijo yo» no aparece
      for (const seed of ['rand', 'pick']) {
        await nueva(); await p.evaluate(async seed => { OFF = true; room = 'cpu' + Math.random().toString(36).slice(2, 7); const e = await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'ar1', fmt: 'copa', n: 8, legs: 1, seed } }); if (!e) start(); }, seed);
        await p.waitForFunction(() => S && S.phase == 'pick', null, { timeout: 10000 }).catch(() => {});
        await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
        await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }).catch(() => {}); await p.evaluate(() => { const b = document.querySelector('#pk [data-rvr]'); if (b) b.click(); });   // rivales al azar
        await p.waitForFunction(() => S && S.br, null, { timeout: 15000 }).catch(() => {});
        await sleep(600);
        ok(seed == 'rand' ? await abierta(p) && await p.evaluate(() => document.querySelectorAll('#drw .dw-pot').length == 1) : !(await abierta(p)), seed == 'rand' ? 'mata-mata con cruces al azar: escena con un solo bombo' : 'mata-mata con «Los elijo yo»: sin escena');
        if (seed == 'rand') { await p.click('#dwa'); await sleep(200); ok((await enEscena(p)).length == 4, 'mata-mata de 8: 4 cruces'); await p.click('#dwok'); }
      }
      ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
