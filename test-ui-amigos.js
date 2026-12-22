// Amigos (Chromium, celular): lista con escudo del club, solicitudes, quitar con confirmación, carta de perfil al tocar,
// compartir tu usuario y lista vacía. El servidor se simula. node test-ui-amigos.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    const foto = n => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'amigos-' + n + '.png') }) : null;
    // servidor simulado: guarda el estado y anota los pedidos
    const D = { enabled: true, amigos: [], recibidas: [], enviadas: [] }, pedidos = [], json = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    await p.route('**/api/auth/**', r => json(r, { enabled: true, perfilCompleto: true, usuario: 'Dueño', clubFavorito: 'racing', historial: [] }));
    await p.route('**/api/tecnico**', r => json(r, { enabled: true, usuario: 'Beto', creado: '2026-11-20T12:00:00Z', clubFavorito: 'independiente', resumen: { puntos: 12, torneos: 3, campeonatos: 1, podios: 2 }, historial: [], logros: [] }));
    await p.route('**/api/amigos**', async r => {
      const u = new URL(r.request().url()).pathname, b = r.request().postDataJSON && r.request().method() === 'POST' ? r.request().postDataJSON() : null; if (b) pedidos.push([u, b]);
      if (u.endsWith('/solicitar')) { if (b.usuario === 'Nadie') return json(r, { error: 'No existe ese usuario' }, 400); D.enviadas.push({ sol: 9, id: 5, usuario: b.usuario, club: null, fecha: '2026-12-20T12:00:00Z' }); return json(r, { ok: 1, estado: 'pendiente', usuario: b.usuario }); }
      if (u.endsWith('/responder')) { const x = D.recibidas.splice(D.recibidas.findIndex(q => q.sol === b.id), 1)[0]; if (b.accion === 'aceptar') D.amigos.push({ id: x.id, usuario: x.usuario, club: x.club, desde: '2026-12-22T12:00:00Z' }); return json(r, { ok: 1 }); }
      if (u.endsWith('/cancelar')) { D.enviadas = D.enviadas.filter(q => q.sol !== b.id); return json(r, { ok: 1 }); }
      if (u.endsWith('/quitar')) { D.amigos = D.amigos.filter(q => q.id !== b.id); return json(r, { ok: 1 }); }
      return json(r, D);
    });
    await p.addInitScript(() => { try { localStorage.intro = '1'; localStorage.guia = '["*"]'; localStorage.lfcAuth = JSON.stringify({ tok: 't', usuario: 'Dueño' }); } catch (e) {} });
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    const txt = () => p.evaluate(() => document.querySelector('#amb').textContent), espera = re => p.waitForFunction(s => new RegExp(s).test(document.querySelector('#amb').textContent), re, { timeout: 8000 });
    await p.click('#bamg'); await espera('Todavía no tenés amigos');
    ok(await p.evaluate(() => document.querySelector('#amyo').textContent === 'Dueño'), 'muestra tu usuario para compartirlo'); await foto('1-vacia');

    D.amigos.push({ id: 3, usuario: 'Carla<b>', club: null, desde: '2026-12-10T12:00:00Z', enLinea: false }, { id: 2, usuario: 'Beto', club: 'independiente', desde: '2026-12-01T12:00:00Z', enLinea: true });
    D.recibidas.push({ sol: 7, id: 4, usuario: 'Dani', club: 'boca', fecha: '2026-12-21T12:00:00Z' });
    await p.evaluate(() => amgLoad()); await espera('Beto');
    const l = await p.evaluate(() => ({ n: [...document.querySelectorAll('#amb .amr')].map(e => e.className), esc: !!document.querySelector('#amb .amr:nth-of-type(1) .cw, #amb .amr .cw'), ini: [...document.querySelectorAll('#amb .amv')].map(e => e.textContent), b: document.querySelectorAll('#amb b b').length, badge: document.querySelector('#bamg .nb').textContent, fuera: [...document.querySelectorAll('#m21 *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }));
    ok(l.n.length === 3 && /pide/.test(l.n[0]) && l.esc && l.ini.join() === 'C', 'solicitud arriba, escudo del club de cada uno y la inicial si no eligió');
    ok(l.b === 0 && /Carla<b>/.test(await txt()), 'los nombres se muestran como texto'); ok(l.badge === '1' && l.fuera === 0, 'avisa 1 solicitud pendiente y nada se sale de la pantalla');
    const el = await p.evaluate(() => [...document.querySelectorAll('#amb .amr:not(.pide)')].map(e => [e.querySelector('b').textContent, e.querySelector('.amon').textContent, !!e.querySelector('.ama.on')].join('/')));
    ok(el.join() === 'Beto/En línea/true,Carla<b>/Desconectado/false' && /1 en línea/.test(await txt()), 'muestra quién está en línea, primero los conectados');
    ok(/Independiente · desde 01\/12\/26/.test(await txt()), 'cada amigo muestra su club y desde cuándo'); await foto('2-lista');

    await p.click('#amb [data-pc="Beto"]'); await p.waitForSelector('#pcard:not([hidden]) .pcs', { timeout: 5000 });
    ok(/Ya son amigos/.test(await p.evaluate(() => document.querySelector('#pcard').textContent)), 'tocar a un amigo abre su carta de perfil'); await p.click('#pcard [data-pcx]');

    await p.click('#amb [data-amg="aceptar:7"]'); await p.waitForFunction(() => document.querySelectorAll('#amb .amr').length === 3 && !document.querySelector('#amb .pide'), null, { timeout: 5000 });
    ok(pedidos.some(q => q[0].endsWith('/responder') && q[1].id === 7 && q[1].accion === 'aceptar'), 'aceptar una solicitud la pasa a la lista');
    await p.fill('#amu', 'Nadie'); await p.click('#amx'); await p.waitForFunction(() => /No existe/.test(document.querySelector('#ame').textContent)); ok(true, 'si el usuario no existe, lo dice');
    await p.fill('#amu', 'Ema'); await p.press('#amu', 'Enter'); await espera('Esperando respuesta'); ok(/Solicitud enviada a Ema/.test(await p.evaluate(() => document.querySelector('#ame').textContent)), 'agregar por usuario deja la solicitud a la vista'); await foto('3-enviada');
    await p.click('#amb [data-amg="cancelar:9"]'); await p.waitForFunction(() => !document.querySelector('#amb .esp')); ok(true, 'se puede cancelar la solicitud');

    await p.click('#amb [data-amg="quitar:2"]'); await p.waitForFunction(() => /¿Quitar a Beto/.test(document.body.innerText)); ok(D.amigos.some(x => x.id === 2), 'quitar pide confirmación antes');
    await p.getByRole('button', { name: 'Quitar', exact: true }).last().click(); await p.waitForFunction(() => !/Beto/.test(document.querySelector('#amb').textContent), null, { timeout: 5000 });
    ok(!D.amigos.some(x => x.id === 2), 'al confirmar, sale de la lista');

    await p.evaluate(() => { window._t = ''; Object.defineProperty(navigator, 'share', { value: o => { window._t = o.text; return Promise.resolve(); }, configurable: true }); });
    await p.click('#amsh'); ok(/Mi usuario es Dueño/.test(await p.evaluate(() => window._t)), 'compartir manda tu usuario y la dirección del juego');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message.slice(0, 400)); }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
