// Banner del perfil (Chromium, respuestas simuladas): editar con vista previa, guardar, cancelar y volver al del club; y cómo lo ven los demás.
// node test-ui-banner.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const Logros = require('./shared/logros.js'), Banner = require('./shared/banner.js'), DTP = require('./public/dt.js');
const PORT = 43000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const logros = Logros.calcular([], {}).map((l, i) => ({ ...l, ok: i % 4 === 0, prog: 0 })), nv = (n, t) => ({ puntos: 412, torneos: t, campeonatos: 2, podios: 4, pos: 3, nivel: n, nombreNivel: DTP.nombreNivel(n), ultimoNivel: 12, torneosNivel: t });
const mano = { jugados: 9, ganados: 6, perdidos: 3, ultimos: [], nivel: 1180, racha: 2, mejorRacha: 3, clubes: [] };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    for (const [nom, o] of [['celular', devices['Pixel 5']], ['chico', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }], ['escritorio', { viewport: { width: 1280, height: 800 } }]]) {
      const c = await browser.newContext({ ...o }); await c.addInitScript(() => { localStorage.guiaVista = '1'; localStorage.nm = 'Prueba'; });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); let guardado = null, falla = 0, sinMano = 0; const envios = [];
      const base = () => ({ enabled: true, usuario: 'TecnicoPrueba', creado: '2026-03-01T00:00:00Z', clubFavorito: 'quilmes', descripcion: 'El que no hace, ve', banner: Banner.leer(guardado, logros), manoAMano: sinMano ? { jugados: 0 } : mano, logros, historial: [] });
      const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      await p.route('**/api/auth/perfil', r => js(r, { ...base(), perfilCompleto: true, dt: { online: nv(1410, 6), offline: nv(1000, 0) }, clubes: [], mejor: null, resumen: { carreras: 6, campeonatos: 2, online: 6, offline: 0, clubes: 2, pj: 60, g: 30, e: 15, p: 15, gf: 90, gc: 60, pts: 105 } }));
      await p.route('**/api/tecnico?*', r => js(r, { ...base(), resumen: nv(1410, 6), resumenOffline: nv(1000, 0) }));
      await p.route('**/api/auth/banner', r => { const b = JSON.parse(r.request().postData()).banner; envios.push(b); if (falla) return js(r, { error: 'No se pudo guardar el banner' }, 503); const x = Banner.validar(b); if (x.error) return js(r, { error: x.error }, 400); guardado = x.v; js(r, { ok: 1 }); });
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      const abrir = async () => { await p.evaluate(() => { AUTH = { usuario: 'TecnicoPrueba', tok: 'x' }; goM('m20'); perfilLoad(); }); await p.waitForSelector('#pffav .pban', { timeout: 8000 }); };
      const foto = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '-' + nom + '.png') }); };
      const fondo = q => p.evaluate(q => document.querySelector(q).style.background, q), desb = () => p.evaluate(() => { const b = document.querySelector('#bned .pcb'), s = b.querySelector('.be-s'), r = b.getBoundingClientRect(); return s.scrollWidth > s.clientWidth + 1 || b.scrollWidth > b.clientWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1; });
      await abrir(); const f0 = await fondo('#pffav .pban');
      ok(f0 === await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<div ' + kitHero('quilmes') + '></div>'; return d.firstChild.style.background; }) && !await p.$('#pffav .pbi,#pffav .pbm'), nom + ' · sin tocar nada, el banner es el del club');
      // la cruz: los dos brazos con el mismo grosor en el banner real de este tamaño y en una franja ancha
      const cruz = await p.evaluate(() => { const r = document.querySelector('#pffav .pban').getBoundingClientRect(), d = document.createElement('div'); d.id = 'zcz'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; const fz = kitBg('quilmes', { d: 'cross', c: ['#000000', '#ffffff'] }); [[Math.round(r.width), Math.round(r.height)], [340, 60]].forEach(([w, h]) => { const x = document.createElement('div'); x.style.width = w + 'px'; x.style.height = h + 'px'; x.style.background = fz; d.append(x); }); document.body.append(d); return [...d.children].map(x => [x.offsetWidth, x.offsetHeight]); });
      for (const [i, [w, h]] of cruz.entries()) {
        const png = (await p.locator('#zcz > div').nth(i).screenshot()).toString('base64');
        const [v, z] = await p.evaluate(async ([png, w, h]) => { const m = new Image(); m.src = 'data:image/png;base64,' + png; await m.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(m, 0, 0, w, h); const n = (...q) => { const d = x.getImageData(...q).data; let t = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 127) t++; return t; }; return [n(0, 2, w, 1), n(2, 0, 1, h)]; }, [png, w, h]);
        ok(v > 5 && Math.abs(v - z) <= 2, nom + ' · la cruz tiene los dos brazos iguales en ' + w + '×' + h + ' (' + v + ' y ' + z + ')');
      }
      await p.evaluate(() => document.querySelector('#zcz').remove());
      await p.click('#bnedit'); await p.waitForSelector('#bned:not([hidden])');
      ok(!await desb() && await fondo('#be-p .pban') === f0 && await p.locator('#bned [data-bnd]:visible').count() === (await p.evaluate(() => document.querySelector('#bned .be-d').classList.contains('be-todo')) ? 28 : 8), nom + ' · el editor entra en pantalla y arranca igual al banner actual');
      ok(!await p.$('#be-p button') && await p.evaluate(() => document.querySelectorAll('#pfr').length) === 1, nom + ' · la vista previa no repite botones');
      // cancelar no cambia nada
      if (await p.isVisible('[data-bnm]')) await p.click('[data-bnm]');
      await p.click('[data-bnd=quadri]'); ok(await p.locator('#bned .be-k label:visible').count() === 4 && await fondo('#be-p .pban') !== f0, nom + ' · cuatro colores: aparecen los cuatro y cambia la vista previa');
      await p.click('[data-bnd=sash]'); ok(await p.locator('#bned .be-k label:visible').count() === 2, nom + ' · la banda usa dos colores');
      await p.click('.be-f [data-bnx]'); ok(!await p.isVisible('#bned') && await fondo('#pffav .pban') === f0 && !envios.length, nom + ' · cancelar no guarda ni cambia el banner');
      // editar todo y guardar
      await p.click('#bnedit'); if (await p.isVisible('[data-bnm]')) await p.click('[data-bnm]'); await p.click('[data-bnd=v]'); await p.click('[data-bnw="3"]');
      await p.evaluate(() => { const i = document.querySelector('[data-bnc="1"]'); i.value = '#e0c0ff'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('[data-bni=dt]'); const L = p.locator('#bned [data-bng]'), n = await L.count(); for (let i = 0; i < 3; i++) await L.nth(i).click();
      ok(n === logros.filter(l => l.ok).length && await p.locator('#bned [data-bng]:disabled').count() === n - 3 && await p.textContent('#be-n') === '3/3', nom + ' · solo logros desbloqueados y hasta tres');
      ok(await p.locator('#be-p .pbm').count() === 3 && /Técnico/.test(await p.textContent('#be-p .pbi')) && !await desb(), nom + ' · la vista previa muestra insignia y logros'); await foto('editor-abajo');
      await p.evaluate(() => { document.querySelector('.be-s').scrollTop = 0; }); await foto('editor');
      falla = 1; await p.click('#be-ok'); await p.waitForFunction(() => /No se pudo/.test(document.querySelector('#be-er').textContent)); ok(await p.isVisible('#bned') && await fondo('#pffav .pban') === f0, nom + ' · si falla, avisa y no pierde lo elegido');
      falla = 0; await p.click('#be-ok'); await p.waitForSelector('#bned', { state: 'hidden' });
      const g = JSON.parse(guardado); ok(g.d === 'v' && g.c.join() === '#0f6b3a,#e0c0ff' && g.n === 'dt' && g.l.length === 3 && await p.locator('#pffav .pbm').count() === 3, nom + ' · guarda y se ve en el perfil (' + g.d + ' ' + g.c.join(' ') + ')');
      ok(await p.evaluate(() => document.activeElement.id) === 'bnedit', nom + ' · al cerrar, el foco vuelve al botón');
      await abrir(); const f1 = await fondo('#pffav .pban'); ok(f1 !== f0 && await p.locator('#pffav .pbm').count() === 3, nom + ' · sigue igual al volver a entrar'); ok(await p.evaluate(() => { const y = [...document.querySelector('#pffav .pbx').children].map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }); return Math.max(...y) - Math.min(...y) < 3; }), nom + ' · insignia, logros y botón entran en un renglón'); ok(await p.evaluate(() => { const b = document.querySelector('#pffav .pbi b'); return b.scrollWidth <= b.clientWidth; }), nom + ' · el nombre de la insignia se lee entero'); await foto('perfil');
      await p.click('#pfpen'); ok(await p.isVisible('#pffav #pfin'), nom + ' · la frase se sigue editando con el lápiz');
      // cómo lo ven los demás
      await p.evaluate(() => pcOpen('TecnicoPrueba')); await p.waitForSelector('#pcard .pch'); ok(await p.locator('#pcard .pch .pbm').count() === 3 && await p.locator('#pcard .pch .pbi').count() === 1 && await p.evaluate(() => { const b = document.querySelector('#pcard .pcb'); return b.scrollWidth <= b.clientWidth + 1; }), nom + ' · se ve en la tarjeta de jugador'); ok(await p.evaluate(() => document.querySelector('#pcard .pct').getBoundingClientRect().left > document.querySelector('#pcard .pcc').getBoundingClientRect().right), nom + ' · en la tarjeta, el nombre va al lado del escudo'); await foto('tarjeta');
      await p.evaluate(() => { pcClose(); tecnicoProfileLoad('TecnicoPrueba'); }); await p.waitForSelector('#pubprofile .pban'); ok(await fondo('#pubprofile .pban') === f1 && !await p.$('#pubprofile #bnedit,#pubprofile .pen'), nom + ' · se ve en el perfil público, sin botones de editar'); await foto('publico');
      // volver al del club; insignia sin mano a mano jugado; Escape
      sinMano = 1; await abrir(); await p.click('#bnedit'); ok(await p.isDisabled('[data-bni=mm]') && await p.isEnabled('[data-bni=dt]'), nom + ' · sin mano a mano jugado, esa insignia no se puede elegir');
      await p.click('[data-bnr]'); ok(await fondo('#be-p .pban') === f0 && !await p.isVisible('[data-bnr]') && await p.locator('#be-p .pbm').count() === 3, nom + ' · «Volver al de mi club» recupera diseño y colores');
      await p.keyboard.press('Escape'); ok(!await p.isVisible('#bned'), nom + ' · Escape cierra');
      await p.click('#bnedit'); await p.click('[data-bnr]'); await p.click('[data-bni=""]'); for (let i = 0; i < 3; i++) await p.locator('#bned [data-bng].on').first().click(); await p.click('#be-ok'); await p.waitForSelector('#bned', { state: 'hidden' });
      ok(guardado === null && envios[envios.length - 1] === null && await fondo('#pffav .pban') === f0, nom + ' · todo quitado queda como al principio');
      await c.close();
    }
    ok(!errs.length, 'sin errores en la página ' + errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FALLA ' + (e.stack || e)); fails++; } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
