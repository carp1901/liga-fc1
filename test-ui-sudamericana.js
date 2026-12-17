// Copa Sudamericana 2026 en Copas internacionales (Chromium, Pixel 5): la tarjeta, los grupos reales, el aviso del formato y,
// al elegir un club, la fase de grupos y la llave con el playoff contra los terceros de la Libertadores.
// node test-ui-sudamericana.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 40000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'sudamericana-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(() => { buildCups(); goM('m3') }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#bci').click()); await p.waitForTimeout(300);
    const cards = await p.evaluate(() => [...document.querySelectorAll('#m41:not([hidden]) #cli .cupc')].map(b => ({ id: b.dataset.cup, txt: b.textContent })));
    ok(cards.length === 2 && cards[0].id === 'libertadores' && cards[1].id === 'sudamericana' && /Copa Sudamericana 2026/.test(cards[1].txt) && /32 clubes/.test(cards[1].txt) && /terceros de la Libertadores/.test(cards[1].txt), 'Copas internacionales: la Libertadores y la Sudamericana, con su formato en la tarjeta');
    await foto(p, '1-seccion');
    await p.click('#cli [data-cup="sudamericana"]'); await p.waitForTimeout(300);
    const m4 = await p.evaluate(() => ({ tit: $('#ct4').textContent, fmt: $('#cfm').closest('label').hidden, cnp: $('#cnp').closest('label').hidden, info: !$('#cfi').hidden && $('#cfi').textContent,
      grupos: [...document.querySelectorAll('#cg [data-tm]')].length, h: document.querySelector('#cg').textContent, back: $('#m4 .bk').dataset.back }));
    ok(/Copa Sudamericana 2026/.test(m4.tit) && m4.fmt && m4.cnp && /playoff contra los terceros/.test(m4.info || '') && /final a partido único/.test(m4.info || ''), 'formato fijo con el aviso del playoff contra los terceros de la Libertadores');
    ok(m4.grupos === 32 && /Grupo A/.test(m4.h) && /Grupo H/.test(m4.h) && m4.back === '41', 'los 32 clubes del Grupo A al H; «volver» lleva a Copas internacionales');
    await foto(p, '2-grupos');
    // otra vez a la Libertadores: el aviso vuelve a ser el suyo
    await p.evaluate(() => openCup('libertadores')); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /Pasan los dos primeros/.test($('#cfi').textContent)), 'la Libertadores conserva su aviso');
    await p.evaluate(() => openCup('sudamericana')); await p.waitForTimeout(200);
    await p.click('#cg [data-tm="tigre"]');
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cfg && S.cfg.div === 'cup:sudamericana' && ['pre', 'lobby', 'play', 'live'].includes(S.phase), null, { timeout: 15000 });
    const v = await p.evaluate(() => ({ fmt: S.cfg.fmt, legs: S.cfg.legs, fu: S.cfg.fu, n: S.cfg.n, l3: S.cfg.l3, me: S.me && S.me.team }));
    ok(v.fmt === 'grupos' && v.legs === 2 && v.fu === 1 && v.n === 32 && Array.isArray(v.l3) && v.l3.length === 8 && v.me === 'tigre', 'arranca con Tigre: grupos de 32, ida y vuelta, final única y 8 terceros de la Libertadores');
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); goPg(2, true) }); await p.waitForTimeout(500);
    ok(/Copa Sudamericana 2026/.test(await p.evaluate(() => document.querySelector('#pgs').textContent)), 'la página de competición nombra la copa');
    await foto(p, '3-competicion');
    await p.evaluate(() => { ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0];
      for (let t = 0; t < 3e6 && R.cfg.fmt !== 'copa'; t++) { if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L' } } ENG.tickRoom(room) } });
    await p.waitForFunction(() => S && S.cfg.fmt === 'copa' && Array.isArray(S.br), null, { timeout: 20000, polling: 200 }).catch(() => {});
    const br = await p.evaluate(() => S && Array.isArray(S.br) && { rondas: S.br.map(r => r.length), byes: S.br[0].filter(t => t.bye).length, txt: (post({ a: 'pause', v: 1 }), render(), goPg(2, true), document.querySelector('#pgs').textContent) });
    ok(br && JSON.stringify(br.rondas) === '[16,8,4,2,1]' && br.byes === 8, 'después de los grupos: playoff (8 cruces y 8 que esperan), octavos, cuartos, semis y final');
    ok(br && /Playoffs/.test(br.txt) && /partido único/.test(br.txt), 'la llave muestra la ronda «Playoffs» y la final a partido único');
    // el pase a la llave muestra el sorteo animado (igual que la Libertadores): se lo deja terminar solo («Sortear todo») y se cierra
    await p.waitForTimeout(600); const dr = await p.evaluate(() => { const t = document.body.innerText; return /SORTEO|Sorteo/.test(t) && /Equipos/.test(t) });
    if (dr) { await foto(p, '4-sorteo'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Sortear todo/.test(x.textContent)); if (b) b.click() }); await p.waitForTimeout(800); await foto(p, '5-sorteo-fin'); await p.evaluate(() => { if (typeof drawClose === 'function') drawClose() }) }
    await p.waitForTimeout(400); await p.evaluate(() => { const k = document.querySelector('.kolg'); if (k) k.scrollIntoView({ block: 'center' }) }); await foto(p, '6-llave');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  await browser.close(); srv.kill();
  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
