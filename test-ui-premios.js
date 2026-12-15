// Gala de premios (Chromium): aparece al terminar el torneo, una sola vez, después de la escena de campeón; la tarjeta de un
// jugador propio se destaca con el acento de la paleta; se vuelve a abrir desde «Premios del torneo»; el cierre de temporada
// de la carrera muestra los premios y el palmarés. node test-ui-premios.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function partido(p) {
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { await offline(); });
  await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
  await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
  await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }); await p.click('#pk [data-rvr]');
  await p.waitForFunction(() => S && S.phase !== 'pick' && !document.querySelector('#pl').hidden, null, { timeout: 15000 });
  await sleep(500);
}
// termina el torneo con estadísticas armadas: un jugador de campo de mi club es el mejor; el arquero titular del rival, el mejor arquero
const terminar = (p, quien, tid) => p.evaluate(([quien, tid]) => {
  const r = ENG.rooms[room], yo = S.me.team, otro = Object.keys(r.table).find(t => t != yo), sq = t => DATA.squad(t);
  const mi = sq(yo).findIndex(x => x.p == 'DEL'), arq = sq(otro).findIndex(x => x.p == 'POR');
  r.pst = { [yo + ':' + mi]: [3, 260], [otro + ':' + arq]: [3, 210, 1, 2], [otro + ':' + sq(otro).findIndex(x => x.p == 'MED')]: [3, 190] }; r.ptp = { [yo]: 3, [otro]: 3 };
  r.sc = { [yo + ':' + mi]: { t: yo, n: sq(yo)[mi].n, g: 4, a: 1 } };
  r.phase = 'end'; r.ms = []; r.pz = null; r.champ = quien == 'yo' ? yo : otro; r.tid = tid; post({ a: 'pause', v: 1 });
  return { mio: sq(yo)[mi].n };
}, [quien, tid]);
const gala = p => p.evaluate(() => !document.querySelector('#pzm').hidden);
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    for (const [nom, opts] of [['escritorio', { viewport: { width: 1280, height: 860 } }], ['celular', devices['Pixel 5']]]) {
      console.log('== ' + nom);
      const ctx = await browser.newContext({ ...opts, ...(SHOTS && !opts.isMobile ? { deviceScaleFactor: 2 } : {}) }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await partido(p);
      ok(!(await gala(p)), 'durante el torneo no hay gala');
      const { mio } = await terminar(p, 'otro', 'prem-a');
      await p.waitForFunction(() => !document.querySelector('#pzm').hidden, null, { timeout: 5000 }).catch(() => {});
      ok(await gala(p), 'al terminar el torneo aparece la gala');
      const c1 = await p.evaluate(() => { const c = document.querySelector('#pzc .pzc'), cs = getComputedStyle(c), ac = getComputedStyle(document.documentElement).getPropertyValue('--ac').trim(), t = document.createElement('i'); t.style.color = ac; document.body.appendChild(t); const acRgb = getComputedStyle(t).color; t.remove(); return { k: c.dataset.k, mio: c.classList.contains('mio'), borde: cs.borderTopColor, acRgb, txt: c.textContent, puntos: document.querySelectorAll('#pzd i').length } });
      ok(c1.k === 'mvp' && c1.txt.includes(mio), 'la primera tarjeta es el mejor jugador (' + mio + ')');
      ok(c1.mio && c1.borde === c1.acRgb && /De tu equipo/.test(c1.txt), 'el premio de mi club se destaca con el acento de la paleta (' + c1.borde + ') y dice «De tu equipo»');
      ok(!/#f2b705|rgb\(242, 183, 5\)|rgb\(255, 210, 58\)/i.test(c1.borde), 'sin borde amarillo');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-1-gala-mio.png') });
      await p.click('#pzok'); await sleep(150);
      const c2 = await p.evaluate(() => { const c = document.querySelector('#pzc .pzc'); return { k: c.dataset.k, mio: c.classList.contains('mio') } });
      ok(c2.k === 'gol' && c2.mio, '«Siguiente» pasa al goleador');
      let pasos = 0; while (await p.evaluate(() => document.querySelector('#pzok').textContent !== 'Listo') && pasos++ < 10) await p.click('#pzok');
      const ult = await p.evaluate(() => document.querySelector('#pzc .pzc').dataset.k);
      ok(ult === 'dt', 'la última tarjeta es el DT del torneo');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-2-gala-dt.png') });
      await p.click('#pzok'); await sleep(200);
      ok(!(await gala(p)), '«Listo» cierra la gala');
      await p.evaluate(() => { for (const k in cache) delete cache[k]; render(); }); await sleep(400);
      ok(!(await gala(p)), 'no se repite al volver a dibujar la pantalla');
      const btn = await p.evaluate(() => { const b = document.querySelector('#gol [data-pz]'); return !!b && b.offsetParent !== null });
      ok(btn, 'en goleadores queda «Premios del torneo»');
      await p.click('#gol [data-pz]'); await sleep(200);
      ok(await gala(p) && await p.evaluate(() => document.querySelector('#pzc .pzc').dataset.k === 'mvp'), 'el botón vuelve a abrir la gala desde el principio');
      await p.click('#pzsk'); await sleep(150);
      ok(!(await gala(p)), '«Cerrar» la cierra en cualquier tarjeta');
      // mi club campeón: primero la escena de campeón, después la gala
      await terminar(p, 'yo', 'prem-b');
      await p.waitForFunction(() => !document.querySelector('#chm').hidden, null, { timeout: 5000 }).catch(() => {});
      ok(await p.evaluate(() => !document.querySelector('#chm').hidden) && !(await gala(p)), 'si salgo campeón, primero la escena de campeón y la gala espera');
      await p.click('#chskip'); await sleep(300); await p.click('#chok'); await sleep(400);
      await p.waitForFunction(() => !document.querySelector('#pzm').hidden, null, { timeout: 5000 }).catch(() => {});
      ok(await gala(p), 'al cerrar la escena de campeón aparece la gala');
      await p.click('#pzsk'); await sleep(150);
      ok(await p.evaluate(() => { const s = JSON.parse(localStorage.pzSeen || '[]'); return s.includes('pz:prem-a') && s.includes('pz:prem-b') }), 'cada torneo queda marcado como visto en el dispositivo');
      // cierre de temporada de la carrera: premios de la temporada y palmarés
      const pal = await p.evaluate(() => {
        const yo = S.me.team, pz = S.pz, prev = CAR;
        CAR = { cats: [{ name: 'Primera División' }], me: { club: yo, cat: 0 }, season: 2028, cid: 'prueba', hist: [{ y: 2026, cat: 'Primera División', pos: 4, champ: false, res: '', club: yo, pz: pz.map(a => a.k == 'mvp' ? { ...a, t: 'river', n: 'Otro Jugador' } : a) }, { y: 2027, cat: 'Primera División', pos: 1, champ: true, res: '', club: yo, pz }], last: { season: 2027, me: { club: yo, pos: 1, from: 0, to: 0, champ: true, res: 'queda' }, cats: [], pz } };
        seasonUI(S); const box = document.querySelector('#pzsea'), d = document.querySelector('#palm'); d.open = true;
        const out = { box: box ? box.textContent : '', mio: !!(box && box.querySelector('.pzl.mio')), pal: d ? d.textContent : '', orden: d ? [...d.querySelectorAll('.pzh>b')].map(b => b.textContent) : [] };
        return out;
      });
      ok(/Balón de Oro 2027/.test(pal.box) && pal.mio, 'cierre de temporada: «Premios de la temporada» con el Balón de Oro y el premio propio destacado');
      ok(pal.orden.join(',') === '2027,2026' && /Balón de Oro: Otro Jugador/.test(pal.pal) && /De tu equipo: /.test(pal.pal), 'palmarés: temporadas de la más nueva a la más vieja, con Balón de Oro y premios propios');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-3-temporada.png'), fullPage: false });
      await p.evaluate(() => { CAR = null; $('#rnd').hidden = true; $('#gm').classList.remove('rq') });
      ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
