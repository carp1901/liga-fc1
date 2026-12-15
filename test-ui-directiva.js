// Objetivos de la directiva en la carrera (Chromium, celular): objetivo y confianza durante la temporada, balance al cerrar,
// advertencia, despido con 3 ofertas y cambio de club. node test-ui-directiva.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'directiva-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    // carrera de 4 categorías con el DT en el club más débil de Primera (objetivo: salvarse)
    await p.evaluate(async () => {
      ENG.CFG.fastWaits = true; CUR = { slot: 1 };
      const c0 = ENG.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: 'boca', cat: 0 } }), deb = c0.cats[0].teams.slice().sort((a, b) => ENG.preNum(a) - ENG.preNum(b))[0];
      CAR = ENG.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: deb, cat: 0 }, picks: [c0.cats[0].teams.filter(x => x != deb), [], []] });
      await cxSeason();
      await new Promise((r, j) => { const t0 = Date.now(), iv = setInterval(() => { if (S && S.phase == 'pre') { clearInterval(iv); r(); } else if (Date.now() - t0 > 20000) { clearInterval(iv); j(new Error('no llegó a pretemporada')); } }, 20); });
      post({ a: 'pause', v: 1 }); render();
    });
    await p.waitForSelector('#cldir:not([hidden])', { timeout: 5000 }).catch(() => {});
    const bar = await p.evaluate(() => { const b = document.querySelector('#cldir'); return { vis: !b.hidden, txt: b.textContent, w: b.querySelector('.dirb i') && b.querySelector('.dirb i').style.width, col: b.querySelector('.dirb i') && getComputedStyle(b.querySelector('.dirb i')).backgroundColor, obj: CAR.dir && CAR.dir.obj && CAR.dir.obj.txt }; });
    ok(bar.vis && /Objetivo/.test(bar.txt) && bar.txt.includes(bar.obj) && bar.w === '50%', 'durante la temporada: objetivo («' + bar.obj + '») y confianza al 50 %');
    ok(!/rgb\(2[0-5]\d, 2[0-5]\d, [0-9]{1,2}\)/.test(bar.col), 'la barra de confianza no es amarilla (' + bar.col + ')');
    await p.evaluate(() => goPg(3, true)); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#cldir').scrollIntoView({ block: 'center' })); await foto(p, '1-temporada'); await p.evaluate(() => goPg(1, true));

    // cierre perdiendo (último) → advertencia
    const cierra = async (pos) => p.evaluate(async pos => {
      const me = CAR.me, t = CAR.cats[me.cat].teams.filter(x => x != me.club); t.splice(pos - 1 < 0 ? t.length : pos - 1, 0, me.club);
      const tbl = t.map((id, i) => ({ id, pj: 10, gf: 20 - i, ga: i, pts: 100 - i * 10, g: 10 - i, e: 0, p: i }));
      const r = ENG.careerClose(CAR, tbl); CAR = r.car; CAR.last = r.summary; render(); return r.summary.me.dir;
    }, pos);
    const d1 = await cierra(0);
    const s1 = await p.evaluate(() => { const b = document.querySelector('#dirsea'); return { txt: b && b.textContent, btn: !!document.querySelector('#rnd [data-cd]') }; });
    ok(d1 && !d1.ok && d1.strikes === 1 && /No cumplido/.test(s1.txt) && /advertencia/i.test(s1.txt) && s1.btn, 'al cerrar sin cumplir: «No cumplido», primera advertencia y botón para seguir');
    await p.evaluate(() => document.querySelector('#dirsea').scrollIntoView({ block: 'center' })); await foto(p, '2-advertencia');
    await p.click('#rnd [data-cd]');
    await p.evaluate(() => { const o = ENG.rooms[room]; if (o) { clearInterval(o.timer); delete ENG.rooms[room]; } return cxSeason(); });
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); render(); });
    ok(/advertencia/i.test(await p.textContent('#cldir')), 'la temporada siguiente recuerda la advertencia');

    // segunda temporada sin cumplir → despido y ofertas
    const viejo = await p.evaluate(() => CAR.me.club);
    const d2 = await cierra(0);
    const s2 = await p.evaluate(() => ({ of: [...document.querySelectorAll('#dirsea [data-of]')].map(b => b.dataset.of), btn: !!document.querySelector('#rnd [data-cd]'), txt: document.querySelector('#dirsea').textContent }));
    ok(d2 && d2.despido && s2.of.length === 3 && !s2.of.includes(viejo) && !s2.btn && /despedirte/.test(s2.txt), 'dos seguidas: despido, 3 ofertas y sin botón de empezar');
    await p.evaluate(() => document.querySelector('#dirsea').scrollIntoView({ block: 'end' })); await foto(p, '3-despido');

    // si se recarga con las ofertas pendientes, se vuelven a mostrar
    await p.evaluate(() => { CAR.last = null; render(); });
    ok(await p.evaluate(() => /Te despidieron/.test(document.querySelector('#rnd').textContent) && document.querySelectorAll('#rnd [data-of]').length === 3), 'con ofertas pendientes y sin resumen: pantalla «Te despidieron»');
    await p.click('#rnd [data-of]');
    await p.waitForFunction(id => CAR && CAR.me.club === id && S && S.me && S.me.team === id, s2.of[0], { timeout: 20000 }).catch(() => {});
    const fin = await p.evaluate(() => ({ club: CAR.me.club, team: S && S.me && S.me.team, of: CAR.dir.ofertas, obj: CAR.dir.obj && CAR.dir.obj.club }));
    ok(fin.club === s2.of[0] && fin.team === s2.of[0] && !fin.of && fin.obj === s2.of[0], 'al elegir una oferta: nuevo club en la sala y objetivo nuevo');
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); render(); });
    await p.waitForSelector('#cldir:not([hidden])', { timeout: 5000 }).catch(() => {});
    ok(await p.evaluate(() => !document.querySelector('#cldir').hidden), 'con el club nuevo se ve el objetivo');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
