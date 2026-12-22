// Registro de cuentas del panel del dueño (Pixel 5), con el servidor simulado: lista, búsqueda, filtro, «Ver más», banear con motivo y
// confirmación, desbanear; quien no es la cuenta dueña no ve nada. La API real se prueba en tests/. node test-ui-cuentas.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 47000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    let duena = true; const post = [], clubes = ['boca', 'river', 'racing', null, 'sacachispas'];
    const db = [{ id: 1, usuario: 'DuenaJuego', club: 'boca', duena: true, torneos: 12 }, { id: 2, usuario: '<b>Malo</b>', club: null, torneos: 0 }];
    for (let i = 3; i <= 36; i++) db.push({ id: i, usuario: 'Jugador' + i, club: clubes[i % 5], torneos: i % 4 });
    db.forEach((c, i) => Object.assign(c, { duena: !!c.duena, baneada: null, creada: new Date(Date.UTC(2026, 11, 21) - i * 864e5).toISOString(), ultimoIngreso: i % 3 ? new Date(Date.UTC(2026, 11, 22, 1)).toISOString() : null }));
    await p.route('**/api/**', async r => {
      const u = new URL(r.request().url()), j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname.startsWith('/api/admin/') && !duena) return j({ error: 'No autorizado' }, 403);
      if (u.pathname == '/api/admin/metricas') return j({ dias: [{ dia: '2026-12-22', partidos: 4, torneos: 1, manoamano: 0, cuentas: 2, errores: 0 }], cuentasTotales: 36 });
      if (u.pathname == '/api/admin/cuentas') { const q = u.searchParams.get('q').toLowerCase(), pg = +u.searchParams.get('pagina'), L = db.filter(c => c.usuario.toLowerCase().includes(q) && (u.searchParams.get('estado') != 'baneadas' || c.baneada)); return j({ cuentas: L.slice(pg * 30, pg * 30 + 30), total: L.length, pagina: pg, porPagina: 30, baneos: true }); }
      if (u.pathname == '/api/admin/banear') { const b = r.request().postDataJSON(); post.push(b); db.find(c => c.id == b.id).baneada = { razon: b.razon, desde: '2026-12-22T03:30:00Z' }; return j({ ok: 1 }); }
      if (u.pathname == '/api/admin/desbanear') { const b = r.request().postDataJSON(); post.push(b); db.find(c => c.id == b.id).baneada = null; return j({ ok: 1 }); }
      if (u.pathname == '/api/auth/yo') return j({ usuario: 'DuenaJuego' });
      if (u.pathname == '/api/auth/login') return j({ error: 'Esta cuenta está suspendida. Motivo: Trampas', baneada: true }, 403);
      return j({ enabled: false });
    });
    await p.addInitScript(() => { localStorage.intro = '1'; localStorage.guia = '["*"]'; if (!localStorage.sinCuenta) localStorage.lfcAuth = JSON.stringify({ tok: 'x', usuario: 'DuenaJuego' }); });
    const abrir = async () => { await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => { goM('m20'); perfilLoad(); }); await p.waitForTimeout(500); };
    await abrir(); await p.waitForSelector('#cuel .cuer');
    const l = await p.evaluate(() => ({ n: document.querySelectorAll('.cuer').length, t: document.querySelector('#cuen').textContent, f1: document.querySelectorAll('.cuer')[0].innerText, f2: document.querySelectorAll('.cuer')[1].innerText, b1: !!document.querySelector('[data-cueab="1"]'), inj: !!document.querySelector('.cued b b') }));
    ok(l.n === 30 && l.t === '36 cuentas' && /Boca Juniors/.test(l.f1) && /Creada 2\d\/12\/2026/.test(l.f1) && /12 torneos/.test(l.f1), 'lista con nombre, club elegido, fecha de creación y torneos (30 de 36)');
    ok(!l.b1 && /Vos/.test(l.f1), 'la cuenta dueña no se puede banear'); ok(!l.inj && l.f2.includes('<b>Malo</b>') && /Sin club/.test(l.f2), 'los nombres se muestran como texto');
    if (SHOTS) { await p.locator('#pfcue').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('#pfcue').scrollIntoView()); await p.screenshot({ path: path.join(SHOTS, 'cuentas-1.png') }); }
    await p.click('[data-cuemas]'); await p.waitForFunction(() => document.querySelectorAll('.cuer').length == 36); ok(!await p.$('[data-cuemas]'), '«Ver más» completa la lista');
    await p.fill('#cueq', 'jugador7'); await p.waitForFunction(() => document.querySelectorAll('.cuer').length == 1); ok(await p.evaluate(() => document.activeElement.id == 'cueq'), 'el buscador filtra sin perder el foco');
    await p.click('[data-cueab="7"]'); await p.click('.cuef [type=submit]'); await p.waitForTimeout(150); ok(!post.length, 'sin motivo no banea');
    await p.click('[data-cuem="Trampas"]'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cuentas-2.png') });
    await p.click('.cuef [type=submit]'); await p.waitForSelector('[data-uicf="0"]'); await p.click('[data-uicf="0"]'); await p.waitForTimeout(150); ok(!post.length, 'cancelar la confirmación no banea');
    await p.click('.cuef [type=submit]'); await p.click('[data-uicf="1"]'); await p.waitForSelector('.cuer.ban');
    ok(JSON.stringify(post) === '[{"id":7,"razon":"Trampas"}]' && await p.evaluate(() => /Motivo: Trampas \(22\/12\/2026\)/.test(document.querySelector('.cuer').innerText)), 'banear manda el motivo y la fila queda marcada');
    await p.fill('#cueq', ''); await p.click('[data-cuest="baneadas"]'); await p.waitForFunction(() => /1 baneada/.test(document.querySelector('#cuen').textContent)); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cuentas-3.png') });
    await p.click('[data-cuedes="7"]'); await p.click('[data-uicf="1"]'); await p.waitForFunction(() => /No hay cuentas baneadas/.test(document.querySelector('#cuel').textContent)); ok(post.length === 2 && post[1].id === 7, 'el filtro muestra las baneadas y «Desbanear» la libera');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desborde horizontal');
    duena = false; await abrir(); ok(await p.evaluate(() => $('#pfcue').hidden && $('#pfadm').hidden), 'con otra cuenta el panel no aparece');
    await p.evaluate(() => { localStorage.sinCuenta = '1'; localStorage.removeItem('lfcAuth'); }); await p.goto(URL0); await p.evaluate(() => { goM('m19'); $('#au').value = 'Jugador7'; $('#ap').value = 'clave-123'; return authGo('login'); });
    ok(await p.evaluate(() => /suspendida\. Motivo: Trampas/.test($('#aer').textContent) && !AUTH), 'quien está baneado ve el motivo y no entra');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } catch (e) { console.error(e); fails++; } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
