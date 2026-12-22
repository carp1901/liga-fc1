// Pantallas del pedido de diciembre en Chromium (celular): filtros de la copa como fichas y siempre con planteles equilibrados,
// menú del engranaje con interruptores (incluye «Decisiones en pelota parada»), «Volver al menú» al terminar, y el acento
// legible con una paleta personalizada de fondo claro. node test-ui-configuracion.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 43000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { localStorage.pal = 'mio'; localStorage.palc = '#0c1356,#ffffff'; });   // azul marino sobre blanco: el caso que no se leía
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    const cr = await p.evaluate(() => { const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] }, a = L(getComputedStyle(document.documentElement).getPropertyValue('--ac').trim()), b = L('#1c3a2b'); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) });
    ok(cr >= 4.5, 'paleta azul marino y blanca: el acento se lee sobre el verde del juego (contraste ' + cr.toFixed(1) + ')');
    // carrera personalizada: hasta 30 equipos
    ok(await p.evaluate(() => { cxSetLg(); $('#cxk').value = 2; cxNOpts(2); return [...$('#cxn').options].map(o => +o.value).includes(30) }), 'carrera personalizada: se pueden elegir 30 equipos por categoría');
    // copa
    await p.evaluate(() => { buildCups(); openCup('sur') });
    ok(await p.evaluate(() => !document.querySelector('#ceq') && ['cfm', 'cnp', 'csp'].every(i => $('#' + i + '+.segc') && $('#' + i + '+.segc').children.length > 1)), 'copa: formato, cantidad y velocidad como fichas, sin la opción de equilibrar planteles');
    await p.click('#cfm+.segc [data-sv=copa]'); await p.click('#cnp+.segc [data-sv="4"]').catch(() => {}); await p.click('#csp+.segc [data-sv="2"]');
    ok(await p.evaluate(() => $('#cfm').value == 'copa' && $('#csp').value == '2'), 'copa: tocar una ficha cambia el valor');
    await p.evaluate(() => { SKE = true; startCup('sur', cupFind('sur').clubs[0], 'random') });
    await p.waitForFunction(() => S && S.me && S.me.team && S.phase != 'pick', null, { timeout: 15000 }); await p.waitForTimeout(600);
    ok(await p.evaluate(() => ENG.rooms[room].cfg.mix == 1), 'copa: siempre con planteles equilibrados');
    await p.evaluate(() => drawClose());
    // engranaje
    await p.click('#gear'); await p.click('[data-gdec]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => PREF.dec == 'no' && localStorage.dec == 'no' && ENG.rooms[room].cfg.nodec == 1 && !$('#gearm').hidden && $('[data-gdec]').getAttribute('aria-checked') == 'false'), 'configuración: el interruptor de pelota parada apaga las decisiones y el menú sigue abierto');
    await p.click('[data-gdec]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => PREF.dec == 'si' && !ENG.rooms[room].cfg.nodec), 'configuración: y las vuelve a encender');
    await p.click('[data-gspd="3"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => ENG.rooms[room].spd == 3 && $('[data-gspd="3"]').classList.contains('on') && ($('#gearm').textContent.match(/Velocidad/g) || []).length == 1), 'configuración: la velocidad se cambia con un toque y su título aparece una sola vez');
    await p.click('[data-gcl]'); ok(await p.evaluate(() => $('#gearm').hidden), 'configuración: la ✕ cierra el menú');
    // final
    await p.evaluate(async () => { const r = ENG.rooms[room]; ENG.CFG.fastWaits = true; for (let t = 0; t < 60000 && r.phase !== 'end'; t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L' } } if (['pre', 'lobby'].includes(r.phase)) r.order.forEach(pid => { if (!r.pl[pid].bot) ENG.act({ a: 'ready', room, pid, v: true }) }); ENG.tickRoom(room); if (t % 500 === 0) await new Promise(res => setTimeout(res, 0)) } });
    await p.waitForFunction(() => S.phase == 'end', null, { timeout: 10000 }); await p.waitForTimeout(1000);
    for (const q of ['#chskip', '#chok']) { await p.evaluate(q => { const b = document.querySelector(q); if (b && !$('#chm').hidden) b.click() }, q); await p.waitForTimeout(400) }
    await p.evaluate(() => pzClose()); await p.waitForSelector('.fcm', { timeout: 5000 }).catch(() => {});
    await p.click('.fcm', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !$('#menu').hidden && !S), 'torneo terminado: «Volver al menú» sale al menú');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
