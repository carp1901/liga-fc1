// Cuenta (código de recuperación), salas oficiales en la lista y encabezado de la sala de espera, en Chromium con la API simulada.
// node test-ui-cuenta.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 38000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  const abrir = async () => { const p = await (await browser.newContext(devices['Pixel 5'])).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { localStorage.nm = 'Vos'; }); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => { const d = document.querySelector('#bnv'); if (d) d.hidden = true; }); return p; };
  const enSala = p => p.waitForFunction(() => typeof S !== 'undefined' && S && S.phase === 'pick' && document.querySelector('#hd .lt'));
  const cabe = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#hd .lt-h,#hd .lt-g,#hd .lt-cs,#hd .lt-x')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  try {
    console.log('== cuenta');
    { const p = await abrir(), ped = [];
      await p.route(/\/api\/(amigos|chat|admin)/, r => r.fulfill({ json: {} }));   // el servidor de prueba no conoce esta sesión: su 401 la cerraría
      await p.route('**/api/auth/*', r => { const k = r.request().url().split('/').pop().split('?')[0]; if (r.request().method() === 'POST') ped.push([k, r.request().postDataJSON()]);
        return r.fulfill(k === 'registro' || k === 'recuperar' ? { json: { token: 't', usuario: 'Tano', codigo: k === 'registro' ? 'AAAA-BBBB-CCCC' : 'DDDD-EEEE-FFFF' } } : k === 'codigo' ? { json: { codigo: 'GGGG-HHHH-JJJJ' } } : { json: { enabled: false } }); });
      const cod = () => p.textContent('.codw output');
      await p.evaluate(() => goM('m19'));
      ok(await p.evaluate(() => { const f = document.querySelector('#ap').form; return f && f === document.querySelector('#au').form && document.querySelector('#alg').type === 'submit'; }), 'usuario y contraseña están en un formulario de verdad (el navegador ofrece guardarla)');
      await p.fill('#au', 'Tano'); await p.fill('#ap', 'secreta1'); await p.click('#arg'); await p.waitForSelector('.codw');
      ok(await cod() === 'AAAA-BBBB-CCCC', 'crear la cuenta muestra el código');
      await p.keyboard.press('Escape'); await p.mouse.click(5, 5); ok(await p.isVisible('.codw'), 'no se cierra sin querer');
      await p.click('[data-ck]'); await p.waitForFunction(() => currentMenu() === 'm0'); ok(await p.evaluate(() => AUTH && AUTH.usuario === 'Tano'), 'después entra con la sesión abierta');
      await p.evaluate(() => { goM('m20'); document.querySelector('.pfcod').open = true; }); await p.fill('#pfcp', 'secreta1'); await p.click('#pfcb'); await p.waitForSelector('.codw');
      ok(await cod() === 'GGGG-HHHH-JJJJ', 'el perfil crea un código nuevo'); await p.click('[data-ck]');
      await p.evaluate(() => { setAuth(null); goM('m19'); }); await p.click('#arc');
      ok(await p.isVisible('#arf') && !await p.isVisible('#afm'), '«Olvidé mi contraseña» cambia de formulario');
      await p.click('#arb'); ok(/Completá/.test(await p.textContent('#aer')), 'pide los tres datos');
      await p.fill('#aru', 'Tano'); await p.fill('#arq', 'AAAA-BBBB-CCCC'); await p.fill('#arp', 'otraclave'); await p.click('#arb'); await p.waitForSelector('.codw');
      const u = ped[ped.length - 1]; ok(u[0] === 'recuperar' && u[1].codigo === 'AAAA-BBBB-CCCC' && u[1].clave === 'otraclave' && await cod() === 'DDDD-EEEE-FFFF', 'recupera la cuenta y muestra el código que reemplaza al usado');
      await p.context().close(); }
    console.log('\n== salas oficiales en la lista');
    { const p = await abrir(); let sala = null;
      const of = (code, h, arr) => ({ code, oficial: 1, tpl: 'bnac', name: 'B Nacional', cat: 'clasico', comp: 'Primera Nacional', region: '', fmt: 'liga1', n: 8, h, free: 8 - h, vac: 0, status: 'esperando', left: 0, arr, phase: 'pick', round: 0, total: 0, rd: 0, spec: 0 });
      let lista = [of('of:bnac', 0, null)]; await p.route('**/api/salas', r => r.fulfill({ json: lista }));
      await p.route('**/api/pub', r => { sala = r.request().postDataJSON(); return r.fulfill({ status: 400, json: { error: 'prueba' } }); });
      await p.evaluate(() => { goM('m13'); return pubLoad(); });
      ok(await p.locator('#pof [data-pw]').count() === 0, 'una sala vacía no ofrece «Mirar»');
      await p.click('[data-pj="of:bnac"]'); await p.click('.uicf [data-uicf="1"]'); await p.waitForFunction(() => /prueba/.test(document.querySelector('#pe').textContent));
      ok(sala && sala.op === 'play' && sala.room === 'of:bnac', '«Unirme» pregunta y pide entrar');
      lista = [of('pubaaaaa', 3, 95000)]; await p.evaluate(() => pubLoad());
      ok(/arranca en 1:35/.test(await p.textContent('#pof')) && await p.locator('#pof [data-pw]').count() === 1, 'con gente muestra cuánto falta y se puede mirar');
      await p.context().close(); }
    console.log('\n== encabezado de la sala de espera');
    { const p = await abrir();
      await p.evaluate(() => post({ a: 'create', room: 'cab01', cfg: { div: 'ar2', fmt: 'liga1', n: 20 } }).then(() => { room = 'cab01'; start(); })); await enSala(p);
      ok(await p.evaluate(() => /Sala privada/i.test(document.querySelector('.lt').textContent) && document.querySelectorAll('.lt-c').length === 12 && /\+9/.test(document.querySelector('.lt-c.mas').textContent)), 'privada de 20: once lugares y «+9»');
      ok(await p.isVisible('.lt-x') && await p.locator('[data-pclose]').count() === 0 && await cabe(p), 'privada: botón «Salir», nada se sale de la pantalla');
      await p.context().close(); }
    { const p = await abrir();
      await p.evaluate(async () => { const r = await pubApi({ op: 'create', div: 'ar2', fmt: 'liga1', n: 8, title: 'Los del barrio de siempre 2027' }); room = r.room; start(); }); await enSala(p);
      ok(await p.locator('[data-pclose]').count() === 1 && /Se cierra en \d:\d\d/.test(await p.textContent('#hd')) && await cabe(p), 'pública propia: «Cerrar sala», cuánto falta para cerrarse y nombre largo sin desborde');
      await p.evaluate(() => { const v = JSON.parse(JSON.stringify(S)); v.pb.of = 1; v.pb.left = null; v.pb.arr = 60000; S = v; render(); });
      ok(await p.evaluate(() => { const t = document.querySelector('#hd').textContent; return /Sala oficial/i.test(t) && /Arranca en 1:00/.test(t) && !document.querySelector('[data-pclose]') && !document.querySelector('[data-addai]'); }), 'oficial: cuenta regresiva, sin «Cerrar sala» ni «Agregar IA»');
      await p.context().close(); }
    ok(!errs.length, 'sin errores en la página' + (errs[0] ? ': ' + errs[0] : ''));
  } catch (e) { ok(false, String(e.message).slice(0, 400)); }
  await browser.close(); srv.kill(); console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
