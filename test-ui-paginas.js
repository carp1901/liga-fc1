// Interfaz del partido en tres páginas (Plantel · Partido · Competición), pestañas bajo la cancha y menú de engranaje.
// Chromium (Playwright): escritorio 1440 px, tablet 900 px y celular Pixel 5. node test-ui-paginas.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 37000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function partido(p) {   // torneo offline contra la IA hasta que se ve el partido
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { await offline(); });
  await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
  await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
  await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }); await p.click('#pk [data-rvr]');   // rivales al azar
  await p.waitForFunction(() => S && S.phase !== 'pick' && !document.querySelector('#pl').hidden, null, { timeout: 15000 });
  await sleep(700);
}
const rects = p => p.evaluate(() => [...document.querySelectorAll('#pgs>.pg')].sort((a, b) => a.dataset.p - b.dataset.p).map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), w: Math.round(r.width) }; }));

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    console.log('== Escritorio 1440 px: las tres páginas a la vez');
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await partido(p);
      let r = await rects(p);
      const club = r[3]; r = r.slice(0, 3); ok(r.length === 3 && club && club.w === 0 && r.every(x => x.w > 200) && r[0].x < r[1].x && r[1].x < r[2].x && r[2].x + r[2].w <= 1440, 'tres páginas visibles (Club aparte), una al lado de la otra (' + r.map(x => x.w).join(' / ') + ' px)');
      ok(r[1].w > r[0].w && r[1].w > r[2].w, 'el centro (partido) es la más ancha');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'escritorio.png') });
      await p.click('[data-fold="0"]'); await sleep(200); r = await rects(p);
      ok(r[0].w < 60, 'el costado izquierdo se pliega (' + r[0].w + ' px)');
      await p.click('[data-fold="0"]'); await sleep(200); r = await rects(p);
      ok(r[0].w > 200, 'y se vuelve a desplegar');
      await p.click('#gear'); await sleep(150);
      const g = await p.evaluate(() => { const m = document.querySelector('#gearm'), x = m.querySelector('.gx'); return { vis: !m.hidden, txt: m.textContent, bg: x && getComputedStyle(x).backgroundColor }; });
      ok(g.vis && /Salir/.test(g.txt) && /Sonido/.test(g.txt) && /Velocidad/.test(g.txt) && /Guardar/i.test(g.txt) && /Omitir animaciones/.test(g.txt), 'el engranaje abre su menú: guardar, omitir animaciones, velocidad, sonido y salir' + (g.vis ? '' : ' (no se abrió)') + ' [' + g.txt.replace(/\s+/g, ' ').slice(0, 160) + ']');
      ok(/rgb\(122, 31, 31\)/.test(g.bg || ''), 'Salir está en rojo');
      await p.keyboard.press('Escape'); ok(await p.evaluate(() => document.querySelector('#gearm').hidden), 'Escape cierra el menú');
      ok(!(await p.evaluate(() => [...document.querySelectorAll('#hd button')].some(b => /Salir/.test(b.textContent)))), 'Salir ya no está duplicado en la cabecera');
      ok(await p.evaluate(() => !document.querySelector('#gol').hidden && /Goleadores|Asistencias/.test(document.querySelector('#gol').textContent)), 'goleadores y asistencias en un box de Competición');
      ok(await p.evaluate(() => !document.querySelector('#cal') && !!document.querySelector('#club .calg [data-cld]') && !!document.querySelector('#club [data-clm]')), 'el calendario está en Club, por mes y con días tocables');
      ok(errs.length === 0, 'sin errores de JavaScript' + (errs.length ? ': ' + errs[0] : ''));
      await ctx.close();
    }
    console.log('\n== Tablet 900 px: una página por vez, con flechas');
    {
      const ctx = await browser.newContext({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await partido(p);
      const vis = async () => (await rects(p)).findIndex(x => x.x >= -5 && x.x < 450);
      ok(await vis() === 1, 'arranca en la página del partido');
      ok(await p.evaluate(() => [...document.querySelectorAll('#gtop .pgb [data-pg]')].map(b => b.textContent.trim()).join('|')) === 'Club|Plantel|Partido|Competición|Extras', 'barra de abajo con Club, Plantel, Partido, Competición y Extras');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'tablet.png') });
      await p.click('#gtop [data-pg="2"]'); await sleep(700);
      ok(await vis() === 2, 'el botón «Competición» lleva a Competición');
      await p.click('#gtop [data-pg="3"]'); for (let i = 0; i < 15 && await vis() !== 3; i++) await sleep(200);
      ok(await vis() === 3 && /Calendario/.test(await p.evaluate(() => document.querySelector('#club').textContent)), 'el botón «Club» lleva a Club, con el calendario');
      await p.click('#gtop [data-pg="0"]'); for (let i = 0; i < 15 && await vis() !== 0; i++) await sleep(200);   // desde Club el desplazamiento cambia
      ok(await vis() === 0, 'el botón «Plantel» lleva a Plantel y tácticas');
      ok(await p.evaluate(() => { const r = document.querySelector('#tp').getBoundingClientRect(); return r.width > 0 && r.left >= 0; }), 'Titulares y cambios se ve en Plantel');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'tablet-plantel.png') });
      // decisión pendiente: vuelve sola al partido (se simula el gancho de penShow)
      await p.evaluate(() => { PGN.cur = 0; if (!pgWide() && PGN.cur !== 1) goPg(1); });
      await sleep(700); ok(await vis() === 1, 'con una decisión pendiente vuelve a la página del partido');
      ok(/goPg\(1\)/.test(await p.evaluate(() => penShow.toString())), 'penShow vuelve a la página del partido al mostrar una decisión');
      await p.click('#tabs [data-tab="1"]'); await sleep(600);
      ok(await p.evaluate(() => { const w = document.querySelector('#tabs .tabw'); return w.scrollLeft > w.clientWidth * .8; }), 'la pestaña «Relato» se desliza al minuto a minuto');
      ok(/GOL/i.test(await p.evaluate(() => mxmHTML({ a: Object.keys(TM)[0], b: Object.keys(TM)[1], evs: [{ k: 'att', x: 'g', m: 12, t: 0, n: 'Pérez' }, { k: 'foul', x: 'f', m: 20, t: 1, cd: 'y', fn: 'Gómez' }] }))), 'el relato describe goles y tarjetas');
      ok(errs.length === 0, 'sin errores de JavaScript' + (errs.length ? ': ' + errs[0] : ''));
      await ctx.close();
    }
    console.log('\n== Celular Pixel 5: deslizar entre páginas sin interferir con la cancha');
    {
      const ctx = await browser.newContext({ ...devices['Pixel 5'], deviceScaleFactor: SHOTS ? 2 : devices['Pixel 5'].deviceScaleFactor }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await partido(p);
      const vw = p.viewportSize().width, vis = async () => (await rects(p)).findIndex(x => x.x >= -5 && x.x < vw / 2);
      ok(await vis() === 1, 'arranca en la página del partido');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'celular.png') });
      const cdp = await ctx.newCDPSession(p);
      const swipe = async (x0, y, x1) => { const pts = 8; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= pts; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / pts, y }] }); await sleep(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800); };
      const cv = await p.evaluate(() => { const r = document.querySelector('#cv').getBoundingClientRect(); return { y: r.top + r.height / 2 }; });
      await swipe(vw * .85, cv.y, vw * .1);
      ok(await vis() === 1, 'deslizar sobre la cancha no cambia de página');
      await p.evaluate(() => document.querySelector('#hd').scrollIntoView({ block: 'center' })); await sleep(200);
      const hy = await p.evaluate(() => { const r = document.querySelector('#hd').getBoundingClientRect(); return r.top + 12; });
      await swipe(vw * .85, hy, vw * .1);
      ok(await vis() === 2, 'deslizar sobre la cabecera pasa a Competición');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'celular-competicion.png') });
      await p.click('#gtop [data-pg="1"]'); await sleep(700);
      ok(await vis() === 1, 'el botón «Partido» vuelve al centro');
      // bajar la pantalla tocando sobre la cancha no te devuelve arriba (antes el fin del toque reacomodaba la página y subía)
      await p.evaluate(() => scrollTo(0, 0)); await sleep(200);
      const cvy = await p.evaluate(() => { const r = document.querySelector('#cv').getBoundingClientRect(); return r.top + r.height / 2; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vw / 2, y: cvy }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vw / 2, y: cvy - i * 30 }] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(900);
      const y1 = await p.evaluate(() => scrollY);
      await p.evaluate(() => dispatchEvent(new Event('resize'))); await sleep(400);
      const y2 = await p.evaluate(() => scrollY);
      ok(y1 > 100 && Math.abs(y2 - y1) < 5, 'bajar la pantalla sobre la cancha la deja abajo, aun si el navegador redimensiona (' + Math.round(y1) + ' → ' + Math.round(y2) + ' px)');
      // fixture, relato y carta: se adelanta la primera fecha sin esperas de animación
      await p.evaluate(async () => { ENG.CFG.fastWaits = true; const room = Object.keys(ENG.rooms)[0]; for (let t = 0; t < 4000 && !(S.fh && S.fh.length); t++) { const R = ENG.rooms[room]; if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: Object.keys(R.pl).find(k => !R.pl[k].bot), v: true }); for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L'; } } ENG.tickRoom(room); await new Promise(r => requestAnimationFrame(() => r())); } await new Promise(r => setTimeout(r, 600)); });   // un cuadro por minuto, como en el juego: el relato junta cada jugada
      const rel = await p.evaluate(() => document.querySelectorAll('#mxm .mx').length);
      await sleep(2500);
      const rel2 = await p.evaluate(() => document.querySelectorAll('#mxm .mx').length);
      ok(rel >= 5 && rel2 >= rel, 'el relato junta todas las jugadas y no las pierde (' + rel + ' → ' + rel2 + ')');
      ok(await p.evaluate(() => [...document.querySelectorAll('#mxm .mx')].some(x => /<b>/.test(x.innerHTML))), 'cada incidencia dice qué jugador la hizo');
      await p.evaluate(() => { goPg(2, true); FXS = 0; render(); }); await sleep(500);
      ok(await p.evaluate(() => /Fixture/.test(document.querySelector('#fxt').textContent) && document.querySelectorAll('#fxt .fxr').length >= 2), 'Competición muestra el fixture de la fecha');
      const tocables = await p.locator('#fxt [data-mk]').count();
      ok(tocables > 0, 'los partidos terminados se pueden tocar (' + tocables + ')');
      if (tocables) {
        if (await p.evaluate(() => !!TAPA || !$('#shm').hidden)) { await p.waitForSelector('#shm:not([hidden]) #shi img'); await p.click('#shx'); }   // la tapa del diario se abre sola al terminar la fecha
        await p.locator('#fxt [data-mk]').first().click();
        await p.waitForFunction(() => !document.querySelector('#mcard').hidden && /incidencias/i.test(document.querySelector('#mcard').innerText), null, { timeout: 6000 }).catch(() => {});
        const c = await p.evaluate(() => document.querySelector('#mcard').innerText);
        ok(/incidencias/i.test(c) && /estadísticas/i.test(c) && /Posesión/.test(c), 'la carta del partido muestra incidencias y estadísticas');
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'carta.png') });
        await p.mouse.click(5, 5); await sleep(200);
        ok(await p.evaluate(() => document.querySelector('#mcard').hidden), 'tocar afuera cierra la carta');
      }
      ok(errs.length === 0, 'sin errores de JavaScript' + (errs.length ? ': ' + errs[0] : ''));
      await ctx.close();
    }
  } catch (e) { ok(false, 'excepción: ' + (e && e.stack || e)); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
