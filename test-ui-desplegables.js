// Desplegables: el menú del dispositivo no se abre nunca. En cada <select> de los menús se toca el recuadro, sus bordes y la etiqueta (con dedo o
// mouse) y se usa el teclado; siempre abre el nuestro. node test-ui-desplegables.js [capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41200 + Math.floor(Math.random() * 400), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const correr = async (browser, nom, opts) => {
  const ctx = await browser.newContext(opts), p = await ctx.newPage(), errs = [], di = (c, m) => ok(c, nom + ': ' + m); p.on('pageerror', e => errs.push(String(e)));
  await ctx.addInitScript(() => { try { localStorage.lg = 'ar'; localStorage.guiaVista = '1'; } catch (e) {} });
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  const tocar = (x, y) => opts.hasTouch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
  const estado = () => p.evaluate(() => { const o = document.querySelector('#ddo'), a = document.activeElement; const r = { propio: !!o, nativo: !!a && a.tagName == 'SELECT', n: o ? o.querySelectorAll('.ddl button').length : 0 }; if (o) o.querySelector('.ddt button').click(); if (a && a.blur) a.blur(); return r; });
  let vistos = 0; const mal = [];
  const probar = async raiz => {
    const n = await p.evaluate(r => { window.__q = [...document.querySelectorAll(r + ' select')].filter(q => q.offsetParent && !q.disabled); return __q.length; }, raiz);
    for (let i = 0; i < n; i++) {
      const g = await p.evaluate(i => { const q = __q[i]; q.scrollIntoView({ block: 'center' }); const b = q.getBoundingClientRect(), l = q.closest('label'), P = [['centro', b.x + b.width / 2, b.y + b.height / 2], ['flecha', b.right - 6, b.y + b.height / 2], ['borde', b.x + 10, b.y + 6]];
        if (l) { const d = l.getBoundingClientRect(); P.push(['etiqueta', d.x + 9, d.y + 5]); const t = l.firstElementChild; if (t && t !== q) { const e = t.getBoundingClientRect(); if (e.width) P.push(['texto', e.x + e.width / 2, e.y + e.height / 2]); } }
        return { id: q.id || q.dataset.psel || q.getAttribute('aria-label') || 'select', ops: [...q.options].filter(o => !o.hidden).length, P: P.filter(([, x, y]) => { const e = document.elementFromPoint(x, y); return e && (e === q || e.contains(q) || (l && l.contains(e))); }) }; }, i);
      if (!g.ops) continue; vistos++;
      for (const [d, x, y] of g.P) { await tocar(x, y); const e = await estado(); if (!e.propio || e.nativo || e.n != g.ops) mal.push(raiz + ' ' + g.id + ' ' + d + ' ' + JSON.stringify(e)); }
      await p.evaluate(i => __q[i].focus(), i); await p.keyboard.press(['Enter', ' ', 'ArrowDown'][i % 3]); const k = await p.evaluate(() => ({ propio: !!document.querySelector('#ddo'), en: !!document.activeElement.closest('#ddo') })); if (!k.propio || !k.en) mal.push(raiz + ' ' + g.id + ' teclado ' + JSON.stringify(k));
      await p.keyboard.press('Escape'); if (await p.evaluate(i => !!document.querySelector('#ddo') || document.activeElement !== __q[i], i)) mal.push(raiz + ' ' + g.id + ' Escape no devuelve el foco'); await p.evaluate(() => document.activeElement.blur());
    } };
  await p.evaluate(() => { openCmp(); openClub('ferro'); });
  // todos los menús, con lo que está escondido a la vista
  for (const m of await p.evaluate(() => [...document.querySelectorAll('#menu .sc')].filter(s => s.querySelector('select')).map(s => s.id))) { await p.evaluate(m => { goM(m); document.querySelectorAll('#' + m + ' label[hidden],#' + m + ' #rkfpan').forEach(l => l.hidden = false); }, m); await p.waitForTimeout(60); await probar('#' + m); }
  // y los de adentro de la partida: tablas y fixture
  await p.evaluate(async () => { ENG.CFG.fastWaits = true; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'quilmes' } }); await cxSeason(); post({ a: 'pause', v: 1 }); render(); goPg(2); }); await p.waitForTimeout(500); await probar('#tb'); await probar('#fxt');
  di(vistos >= 20 && !mal.length, vistos + ' menús: recuadro, borde, flecha, etiqueta y teclado abren siempre el nuestro' + (mal.length ? ' (' + mal.length + ') → ' + mal.slice(0, 6).join(' | ') : ''));
  await p.reload(); await p.evaluate(() => CSTORE.whenReady);
  // elegir cambia el valor y avisa una sola vez; tocar lo ya elegido no avisa
  await p.evaluate(() => { goM('m2'); window.__c = 0; document.querySelector('#ofm').addEventListener('change', () => __c++); });
  const abre = async sel => { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); const b = await p.locator(sel).boundingBox(); await tocar(b.x + b.width / 2, b.y + b.height / 2); };
  await abre('#ofm'); await p.waitForTimeout(250); const an = await p.evaluate(() => { const b = [...document.querySelectorAll('#ddo .ddl button')], d = document.querySelector('#ddo .ddb').getBoundingClientRect(); return { alto: Math.min(...b.map(x => x.getBoundingClientRect().height)), on: document.querySelectorAll('#ddo .on').length, dentro: d.left >= 0 && d.right <= innerWidth && d.top >= 0 && d.bottom <= innerHeight + 1 }; });
  di(an.alto >= 44 && an.on == 1 && an.dentro, 'opciones de 44 px, una marcada y todo en pantalla ' + JSON.stringify(an)); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-desplegable.png') });
  await p.click('#ddo .ddl button:has-text("Grupos")'); di(await p.evaluate(() => ofm.value == 'grupos' && __c == 1 && !document.querySelector('#ddo')), 'elegir cambia el valor y avisa una vez');
  await abre('#ofm'); await p.click('#ddo .on'); di(await p.evaluate(() => __c == 1), 'tocar la opción ya elegida no cambia nada');
  // buscador sin acentos y cierre tocando afuera
  await p.evaluate(() => { goM('m28'); openCmp(); }); await p.waitForTimeout(100); await abre('#cpa'); await p.fill('#ddo input', 'velez'); const q = await p.evaluate(() => [...document.querySelectorAll('#ddo .ddl button:not([hidden])')].map(b => b.textContent.trim())); di(q.length >= 1 && q.length < 5 && q.some(t => /Vélez/.test(t)), 'el buscador ignora los acentos: ' + q.join()); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-buscador.png') });
  await p.fill('#ddo input', 'zzzz'); di(await p.evaluate(() => !document.querySelector('#ddo .ddl p').hidden), 'sin resultados lo dice'); await tocar(4, 4); di(await p.evaluate(() => !document.querySelector('#ddo')), 'tocar afuera lo cierra');
  di(!errs.length, 'sin errores de JavaScript ' + errs.slice(0, 2).join(' | ')); await ctx.close(); };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try { await Promise.all([correr(browser, 'celular', { ...devices['Pixel 5'] }), correr(browser, 'escritorio', { viewport: { width: 1280, height: 800 } })]); } catch (e) { ok(false, 'error: ' + (e.stack || e)); }
  await browser.close(); srv.kill(); console.log(fails ? '\n' + fails + ' FALLA(S)' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
