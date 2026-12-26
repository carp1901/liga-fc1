// Guardado de copas offline en Chromium (celular): se abren las 10 copas regionales (también las que tienen clubes sin categoría en 2027),
// una copa empezada desde el menú se guarda sola entre fechas, salir en medio de un partido avisa y no pierde lo jugado,
// y al volver a abrir la página se retoma en la misma fecha. node test-ui-guardado-copas.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 44000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.intro = '1'; });
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    const ab = await p.evaluate(() => { buildCups(); return DATA.CUPS.map(c => { try { openCup(c.id); return document.querySelectorAll('#cg [data-tm]').length == c.clubs.length ? '' : c.id } catch (e) { return c.id + ': ' + e.message } }).filter(Boolean) });
    ok(!ab.length, 'las copas regionales se abren con todos sus clubes' + (ab.length ? ' (fallan ' + ab.join(', ') + ')' : ''));
    await p.evaluate(() => goHome()); await p.click('#bof'); await p.click('[data-sn="0"]'); await p.click('#btb'); await p.click('[data-cup="oeste"]'); await p.click('#cg [data-cgg="cup|0"]'); await p.click('#cg [data-tm]');
    await p.waitForFunction(() => S && S.phase == 'pre', null, { timeout: 15000 });
    const hasta = c => p.evaluate(async c => { const f = eval(c), r = ENG.rooms[room]; ENG.CFG.fastWaits = true; for (let t = 0; t < 60000 && !f(r); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L' } } if (['pre', 'lobby'].includes(r.phase)) r.order.forEach(pid => { if (!r.pl[pid].bot) ENG.act({ a: 'ready', room, pid, v: true }) }); ENG.tickRoom(room); if (t % 100 === 0) await new Promise(res => setTimeout(res, 0)) } clearInterval(r.timer); }, c);
    await hasta("r=>r.phase=='lobby'&&r.round==2"); await p.waitForTimeout(800);
    const tabla = await p.evaluate(() => JSON.stringify(ENG.rooms[room].table));
    await hasta("r=>r.phase=='m1'"); await p.waitForTimeout(500);
    await p.evaluate(() => { drawClose(); $('#gear').click() });
    ok(await p.evaluate(() => /Se guarda solo al terminar cada fecha/.test($('#gearm').textContent) && !/solo en carreras/.test($('#gearm').textContent)), 'durante el partido el menú dice que la copa se guarda sola');
    await p.click('#gearm .gx'); await p.waitForSelector('[data-uicf="1"]', { timeout: 5000 });
    ok(await p.evaluate(() => /guardado hasta la fecha 2/.test(document.body.innerText)), 'salir en medio de un partido avisa hasta dónde queda guardado');
    await Promise.all([p.waitForNavigation(), p.click('[data-uicf="1"]')]); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /Tu copa/.test($('#bcont').textContent) && /2\/27/.test($('#bcont').textContent) && /Próximo · (Local|Visitante)/.test($('#bcont').textContent)), 'el inicio ofrece continuar la copa, con la fecha y el próximo rival');
    await p.click('#bcont'); await p.waitForFunction(() => S && S.phase, null, { timeout: 10000 });
    ok(await p.evaluate(t => S.phase == 'lobby' && S.round == 2 && JSON.stringify(ENG.rooms[room].table) == t, tabla), 'se retoma en la fecha 2 con la misma tabla');
    // un invitado que salió campeón offline deja el título pendiente de envío: al volver a abrir el juego tiene que andar igual (antes el script se cortaba y no abría más)
    await p.evaluate(() => { localStorage.pendTit = JSON.stringify([{ tid: 'x1', club: 'boca' }]); }); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400);
    ok(await p.evaluate(() => $('#bcont').dataset.slot === '0' && JSON.parse(localStorage.pendTit).length === 1), 'con un título offline pendiente y sin cuenta el juego abre y lo conserva');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
