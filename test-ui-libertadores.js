// Copa Libertadores 2026 en Torneos (Chromium, Pixel 5): la tarjeta aparece primera, los grupos reales con escudos, el formato
// fijo y, al elegir un club, el torneo arranca con su grupo, la fase de grupos y después la llave. node test-ui-libertadores.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'libertadores-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(() => { buildCups(); goM('m3') }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('#cl [data-cup="libertadores"]') && /Copas internacionales/.test(document.querySelector('#bci').textContent)), 'la Libertadores no está en Torneos barriales y tiene su propio botón');
    await p.evaluate(() => { goBack() }); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#bci').click()); await p.waitForTimeout(300);
    const card = await p.evaluate(() => { const b = document.querySelector('#m41:not([hidden]) #cli .cupc'); return b && { id: b.dataset.cup, txt: b.textContent, h: document.querySelector('#m41 .mt').textContent } });
    ok(card && card.id === 'libertadores' && /Copa Libertadores 2026/.test(card.txt) && /32 clubes/.test(card.txt) && card.h === 'Copas internacionales', 'sección propia «Copas internacionales» con la tarjeta de la Libertadores');
    await foto(p, '1-seccion');
    await p.click('#cli [data-cup="libertadores"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => $('#m4 .bk').dataset.back === '41'), '«volver» desde la copa lleva a Copas internacionales');
    const m4 = await p.evaluate(() => ({ tit: $('#ct4').textContent, fmt: $('#cfm').closest('label').hidden, cnp: $('#cnp').closest('label').hidden, info: !$('#cfi').hidden && $('#cfi').textContent,
      grupos: [...document.querySelectorAll('#cg [data-tm]')].length, h: document.querySelector('#cg').textContent }));
    ok(/Copa Libertadores 2026/.test(m4.tit) && m4.fmt && m4.cnp && /final a partido único/.test(m4.info || ''), 'formato fijo: sin selector de formato ni cantidad, con el aviso del formato');
    ok(m4.grupos === 32 && /Grupo A/.test(m4.h) && /Grupo H/.test(m4.h), 'los 32 clubes agrupados del Grupo A al H');
    await foto(p, '2-grupos');
    await p.evaluate(() => { const b = document.querySelector('#cg [data-tm="br_flamengo"]'); b.scrollIntoView({ block: 'center' }) }); await foto(p, '3-grupo-a');
    await p.click('#cg [data-tm="rosario"]');
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cfg && S.cfg.div === 'cup:libertadores' && ['pre', 'lobby', 'play', 'live'].includes(S.phase), null, { timeout: 15000 });
    const v = await p.evaluate(() => ({ fmt: S.cfg.fmt, legs: S.cfg.legs, fu: S.cfg.fu, n: S.cfg.n, me: S.me && S.me.team }));
    ok(v.fmt === 'grupos' && v.legs === 2 && v.fu === 1 && v.n === 32 && v.me === 'rosario', 'arranca con Rosario Central, grupos de 32, ida y vuelta y final única');
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); goPg(2, true) }); await p.waitForTimeout(500);
    const comp = await p.evaluate(() => document.querySelector('#pgs').textContent);
    ok(/Copa Libertadores 2026/.test(comp), 'la página de competición nombra la copa');
    await foto(p, '4-competicion');
    // terminar la fase de grupos en el motor y ver la llave con final única
    // (a velocidad real son 6 fechas: se adelantan en el motor, como en los tests rápidos)
    await p.evaluate(() => { ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0];
      for (let t = 0; t < 3e6 && R.cfg.fmt !== 'copa'; t++) { if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L' } } ENG.tickRoom(room) } });
    await p.waitForFunction(() => S && S.cfg.fmt === 'copa' && Array.isArray(S.br), null, { timeout: 20000, polling: 200 }).catch(() => {});
    const br = await p.evaluate(() => S && Array.isArray(S.br) && { rondas: S.br.map(r => r.length), txt: (post({ a: 'pause', v: 1 }), render(), goPg(2, true), document.querySelector('#pgs').textContent) });
    ok(br && JSON.stringify(br.rondas) === '[8,4,2,1]' && /partido único/.test(br.txt), 'después de los grupos, la llave de octavos con la final a partido único');
    await p.waitForTimeout(400); await p.evaluate(() => { const k = document.querySelector('.kolg'); if (k) k.scrollIntoView({ block: 'center' }) }); await foto(p, '5-llave');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
