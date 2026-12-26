// Link directo a la sala, invitar amigos y nombre de la sala. node test-ui-sala-link.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'); const PORT = 8050 + process.pid % 240, U = 'http://127.0.0.1:' + PORT + '/', D = process.env.CAP; let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise((res, rej) => { srv.stdout.on('data', d => /localhost/.test(d) && res()); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const b = await chromium.launch(), er = [], mk = async o => { const c = await b.newContext(o || {}); await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: U.slice(0, -1) }); const p = await c.newPage(); p.on('pageerror', e => er.push(e.message)); return p; };
  try {
    const A = await mk(devices['iPhone 13']); await A.goto(U); await A.waitForFunction(() => typeof enter === 'function'); await A.evaluate(() => { $('#nm').value = 'Ana'; $('#cdc').value = 'link22'; $('#np').value = '4'; return enter('create'); }); await A.waitForSelector('[data-invsala]');
    await A.click('.lt-ed'); await A.fill('#nomsala', '  Los <b>Pibes  '); await A.click('[data-nok]'); await A.waitForFunction(() => /Pibes/.test(document.querySelector('.lt-n h2').textContent)); ok(await A.textContent('.lt-n h2') === 'Los bPibes', 'el anfitrión cambia el nombre de la sala (sin etiquetas)');
    if (D) await A.screenshot({ path: D + '/link1.png' });
    await A.click('[data-linksala]'); const link = await A.evaluate(() => navigator.clipboard.readText()); ok(link === U + '?sala=link22', 'copiar link: ' + link);
    await A.evaluate(() => { window.AB = []; window.open = u => { AB.push(u); return null; }; }); await A.click('[data-invsala]'); await A.waitForSelector('.lb-sh.vd'); if (D) await A.screenshot({ path: D + '/link2.png' }); await A.click('[data-wa]');
    ok(decodeURIComponent((await A.evaluate(() => AB[0])) || '').includes('sala «Los bPibes». Entrá acá: ' + link), 'WhatsApp lleva el nombre y el link'); await A.click('.lb-sh [data-hx]');
    const B = await mk(devices['iPhone 13']); await B.goto(link); await B.waitForSelector('#linknm'); const t = await B.textContent('.lb-sh'); if (D) await B.screenshot({ path: D + '/link3.png' }); ok(/Ana te invita a/.test(t) && /Los bPibes/.test(t) && /1\/4/.test(t), 'el link muestra quién invita, la sala y los lugares'); ok(!/sala=/.test(B.url()), 'la dirección queda limpia');
    await B.click('[data-ent]'); ok(await B.isVisible('#linknm'), 'sin nombre no entra'); await B.fill('#linknm', 'Beto'); await B.click('[data-ent]'); await B.waitForFunction(() => S && S.n === 2); ok(!(await B.isVisible('.lt-ed')) && await B.textContent('.lt-n h2') === 'Los bPibes', 'entra directo, ve el nombre y no lo puede editar');
    ok(await B.evaluate(() => post({ a: 'rname', v: 'X' })) === 'Solo el anfitrión puede cambiar el nombre', 'el motor solo deja al anfitrión');
    await B.goto(link); await B.waitForFunction(() => S && S.n === 2); ok(!(await B.$('#linknm')), 'quien ya está en la sala vuelve directo con el mismo link');
    const C = await mk(); await C.goto(U + '?sala=noexiste1'); await C.waitForSelector('.uicf'); ok(/ya no existe/.test(await C.textContent('.uicf')), 'un link vencido avisa');
    await A.evaluate(() => { AUTH = AUTH || { usuario: 'ana', token: 'x' }; AMG = { amigos: [{ id: 7, usuario: 'Caro', enLinea: true }, { id: 8, usuario: 'Dani', enLinea: false }], recibidas: [], enviadas: [], invitaciones: [{ de: 7, code: 'otra22', l: 9e4, sala: 'La Doce' }] }; INVAT = performance.now(); window.MA = []; amgLoad = async () => {}; manoAmigo = async (r, x) => { MA.push([r, x.id, x.code]); return { ok: 1 }; }; }); await A.click('[data-invsala]'); await A.waitForSelector('[data-isala]'); if (D) await A.screenshot({ path: D + '/link4.png' });
    await A.click('[data-isala="7"]'); await A.waitForFunction(() => /Invitado/.test($('[data-isala="7"]').textContent)); ok(JSON.stringify(await A.evaluate(() => MA)) === '[["sala",7,"link22"]]' && !(await A.$('[data-isala="8"]')), 'invita al amigo en línea; el desconectado no tiene botón');
    ok(!er.length, 'sin errores en la página ' + er.slice(0, 2));
  } finally { await b.close(); srv.kill(); }
  console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('FALLA ' + e.message); process.exit(1); });
