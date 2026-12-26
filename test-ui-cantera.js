// Extras · Cantera: ver la reserva, subir y bajar jugadores, plantel completo y fuera de fecha (Pixel 5). node test-ui-cantera.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 40000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(async () => { CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'river' } }); CAR.dtn = 'Profe'; await cxSeason(); post({ a: 'pause', v: 1 }); render(); });
    await p.waitForTimeout(400); await p.click('#gtop [data-pg="4"]'); await p.waitForTimeout(900);
    const card = await p.textContent('#extras [data-ex=can]');
    ok(/Cantera\d+ jugadores · Promesa: /.test(card), 'tarjeta de Extras: ' + card);
    await p.click('#extras [data-ex=can]'); await p.waitForTimeout(300);
    const l = await p.evaluate(() => ({ n: document.querySelectorAll('#extras [data-cno]').length, r: CAR.res.l.length, real: CAR.res.l.filter(x => x.real).length, pie: document.querySelector('#extras .cnft').textContent, pr: document.querySelectorAll('#extras .cnpr').length, ancho: document.documentElement.scrollWidth - innerWidth }));
    ok(l.n === l.r && l.real > 10 && /reserva 2026/.test(l.pie) && /estimadas/.test(l.pie) && l.pr === 3 && l.ancho <= 0, 'lista completa, con reales, 3 promesas y la aclaración de las medias ' + JSON.stringify(l));
    // plantel completo: avisa y ofrece bajar
    await p.evaluate(() => { const q = CAR.rosters.river; while (q.length < 32) q.push({ ...q[5], uid: 'extra' + q.length }); mkRe(); });
    await p.locator('#extras [data-cno]').first().click(); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.querySelector('#extras [data-cns]') && /completo \(32\)/.test(document.querySelector('#extras .mkx').textContent)), 'con 32 no deja subir y explica cómo hacer lugar');
    // subir: aparece en el plantel del partido y no cambia el once
    const a = await p.evaluate(() => { CAR.rosters.river.length = 28; DATA.loadSquads(CAR.rosters); ENG.mkRetacAll(room, ['river']); render(); mkRe(); return JSON.stringify(S.me.tac.xi); });
    await p.waitForTimeout(200); const nom = await p.evaluate(() => { const b = document.querySelector('#extras [data-cns]'); return ENG.resInit(CAR).l.find(x => x.uid === b.dataset.cns).n; });
    await p.click('#extras [data-cns]'); await p.waitForTimeout(500);
    const s = await p.evaluate(n => ({ pl: CAR.rosters.river.some(x => x.n === n), res: CAR.res.l.some(x => x.n === n), sq: S.sq ? S.sq.some(x => x.n === n) : DATA.squad('river').some(x => x.n === n), xi: JSON.stringify(S.me.tac.xi) }), nom);
    ok(s.pl && !s.res && s.sq && s.xi === a, 'subir a ' + nom + ': está en el plantel, ya no en la reserva y el once queda igual ' + JSON.stringify([s.pl, s.res, s.sq, s.xi === a]));
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent === 'Bien' && x.offsetParent); if (b) b.click(); }); await p.waitForTimeout(300);
    // bajar al mismo
    await p.click('#extras [data-cnt=pr]'); await p.waitForTimeout(200);
    await p.locator('#extras [data-cno]', { hasText: nom }).click(); await p.waitForTimeout(200); await p.click('#extras [data-cnb]'); await p.waitForTimeout(300);
    await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent === 'Bajar' && x.offsetParent).click()); await p.waitForTimeout(500);
    ok(await p.evaluate(n => CAR.res.l.some(x => x.n === n) && !CAR.rosters.river.some(x => x.n === n) && S.me.tac.xi.length === 11 && S.me.tac.xi.every(i => CAR.rosters.river[i]), nom), 'bajar: vuelve a la reserva y el once sigue siendo válido');
    // durante el partido no se puede
    await p.evaluate(() => { ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); post({ a: 'ready', v: 1 }); }); await p.waitForFunction(() => S.phase === 'm1', null, { timeout: 40000 });
    await p.evaluate(() => { goPg(4); CANT = { t: 're', o: ENG.resInit(CAR).l[0].uid }; mkRe(); }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('#extras [data-cns]') && /entre fechas/.test(document.querySelector('#extras .mkx').textContent)), 'durante el partido se ve pero no se cambia');
    ok(!errs.length, 'sin errores de JavaScript ' + errs.slice(0, 2));
  } catch (e) { ok(false, String(e).slice(0, 400)); } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' fallas' : 'todo bien'); process.exit(fails ? 1 : 0);
})();
