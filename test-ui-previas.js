// Copas internacionales: empezar en la fase previa y jugar con otro equipo (Chromium, celular y escritorio).
// node test-ui-previas.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    for (const [tam, opt] of [['celular', { ...devices['Pixel 5'] }], ['escritorio', { viewport: { width: 1366, height: 820 } }]]) {
      console.log('\n== ' + tam);
      const ctx = await browser.newContext(opt), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
      const foto = n => SHOTS ? p.screenshot({ path: path.join(SHOTS, tam + '-' + n + '.png') }) : null;
      const est = () => p.evaluate(() => ({ t: $('#ct4').textContent, q: $('#cgt').textContent, f: $('#cfi').textContent, clubes: [...document.querySelectorAll('#cg [data-tm]')].map(b => b.dataset.tm), txt: $('#cg').textContent, on: (document.querySelector('#cixf .on') || {}).textContent, vis: !$('#cix').hidden, sel: !$('#cixf').hidden, ancho: document.documentElement.scrollWidth <= innerWidth + 1 }));
      // la lista larga viene con las categorías cerradas: abre la del club antes de tocarlo
      const elige = async sel => { await p.evaluate(q => { const c = document.querySelector(q).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, sel); await p.click(sel); };
      const avanza = cond => p.evaluate(async cond => {
        ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order.find(q => !R.pl[q].bot), T = R.pl[me].team, f = new Function('R', 'return ' + cond);
        for (let t = 0; t < 3e6 && !f(R) && R.phase !== 'end'; t++) {
          if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true });
          for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L'; } if (R.cfg.prv && R.phase === 'm2' && R.min >= 88) { if (R.pl[m.a].team === T) { m.ga = 5; m.gb = 0; } else if (R.pl[m.b].team === T) { m.ga = 0; m.gb = 5; } } }
          ENG.tickRoom(room);
        }
        post({ a: 'pause', v: 1 }); await new Promise(r => setTimeout(r, 700)); render(); return R.cfg.div + ' ' + R.cfg.fmt + ' ' + R.phase;
      }, cond);
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.evaluate(() => { buildCups(); buildIntl(); openCup('libertadores'); }); await p.waitForTimeout(300);
      let e = await est();
      ok(e.vis && e.on === 'Fase de grupos' && e.clubes.length === 32 && /32 clubes/.test(e.t) && /Elegí tu club/.test(e.q), 'arranca en la fase de grupos, con los 32 clubes');
      await p.click('#cixf [data-cix=p]'); e = await est();
      ok(e.on === 'Fase previa' && e.clubes.length === 19 && /19 clubes/.test(e.t) && /Fase 1/.test(e.txt) && /Entran en la Fase 2/.test(e.txt) && /Tres fases/.test(e.f), 'fase previa: 19 clubes, separados por la fase en la que entran');
      await foto('1-previa');
      await p.click('#cixo'); e = await est();
      ok(/Elegí tu equipo/.test(e.q) && !e.sel && e.clubes.includes('huracan') && !e.clubes.includes('argentinos') && e.clubes.includes('br_flamengo') && !e.clubes.some(id => /hist|^h\d/.test(id)), 'jugar con otro equipo: clubes del juego que no están en la previa');
      await foto('2-tu-equipo');
      await elige('#cg [data-tm=huracan]'); e = await est();
      ok(/A quién reemplaza/.test(e.q) && e.clubes.length === 19, 'después se elige a quién reemplaza');
      await foto('3-reemplaza');
      await p.evaluate(() => document.querySelector('#m4 .bk').click()); e = await est(); ok(/Elegí tu equipo/.test(e.q), '«volver» deshace un paso');
      await p.evaluate(() => document.querySelector('#m4 .bk').click()); e = await est(); ok(/Elegí tu club/.test(e.q) && e.ancho, 'otro «volver» deja la pantalla como al principio, sin desbordes');
      await p.click('#cixo'); await elige('#cg [data-tm=huracan]'); await elige('#cg [data-tm=br_botafogo]');
      await p.waitForFunction(() => typeof S !== 'undefined' && S && S.phase === 'pre', null, { timeout: 15000 });
      await p.evaluate(() => { post({ a: 'pause', v: 1 }); goPg(2, true); }); await p.waitForTimeout(700);
      const pg = () => p.evaluate(() => ({ me: S.me && S.me.team, rn: S.rn, tb: document.querySelector('#tb').innerText, hd: document.querySelector('#hd').innerText, ancho: document.documentElement.scrollWidth <= innerWidth + 1 }));
      let v = await pg();
      ok(v.me === 'huracan' && v.rn === 'Fase 2' && /fase 2/i.test(v.tb) && /fase 3/i.test(v.tb) && !/avos|octavos/i.test(v.tb) && /Fase 2/.test(v.hd) && v.ancho, 'Huracán empieza en la Fase 2 y la llave nombra sus fases');
      await foto('4-llave');
      const d = await avanza("R.phase === 'pre' && R.cfg.fmt === 'grupos'");
      await p.evaluate(() => goPg(2, true)); await p.waitForTimeout(500);
      const g = await p.evaluate(() => ({ gr: S.grp.map(z => z.slice()), aviso: document.querySelector('#pgs') && /Pasaste la fase previa/.test(document.querySelector('#pgs').textContent), real: DATA.INTL.find(c => c.id === 'libertadores').grupos, prev: DATA.PREVIAS.libertadores.llave.flat() }));
      ok(/^cup:libertadores grupos/.test(d) && g.gr.flat().includes('huracan') && g.aviso, 'gana la previa: aviso y grupos de la Libertadores');
      ok(g.real.every((z, i) => z.filter(id => !g.prev.includes(id)).every(id => g.gr[i].includes(id))), 'los clasificados directos siguen en su grupo real');
      await p.evaluate(() => { const s = document.querySelector('[data-psel=kv]'); s.value = 'p'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(400); v = await pg();
      ok(/Fase previa/.test(v.tb) && /fase 1/i.test(v.tb) && /Entra en la Fase 2/.test(v.tb) && v.ancho, 'la fase previa se puede volver a ver');
      await foto('5-ver-previa');

      // Sudamericana: partido único por país, y otro equipo en la fase de grupos
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.evaluate(() => { buildCups(); buildIntl(); openCup('sudamericana'); }); await p.click('#cixf [data-cix=p]'); e = await est();
      ok(e.clubes.length === 32 && /Bolivia/.test(e.txt) && /Venezuela/.test(e.txt) && !/Argentina|Brasil/.test(e.txt) && /partido único/.test(e.f), 'Sudamericana: 32 clubes de 8 países, a partido único');
      await foto('6-sudamericana');
      await p.click('#cixf [data-cix=g]'); await p.click('#cixo'); await elige('#cg [data-tm=huracan]'); await elige('#cg [data-tm=cl_palestino]');
      await p.waitForFunction(() => typeof S !== 'undefined' && S && S.phase === 'pre', null, { timeout: 15000 });
      const s = await p.evaluate(() => { post({ a: 'pause', v: 1 }); return { me: S.me.team, gr: S.grp, real: DATA.INTL.find(c => c.id === 'sudamericana').grupos, l3: S.cfg.l3 }; });
      ok(s.me === 'huracan' && s.real.every((z, i) => z.every((id, j) => s.gr[i].includes(id === 'cl_palestino' ? 'huracan' : id))) && s.l3.length === 8, 'Huracán por Palestino: el resto de los grupos no cambia');
      ok(!errs.length, 'sin errores en la página' + (errs.length ? ': ' + errs[0] : '')); await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
