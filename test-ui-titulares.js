// Titulares y compartir resultado (Chromium): al terminar una fecha, el fixture muestra «Titulares de la fecha» (con el partido
// propio), la carta del partido trae el mismo titular, y «Compartir resultado» / «Compartir mi resultado» generan la imagen
// de 1080×1350. node test-ui-titulares.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 40000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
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
// primera fecha terminada con goles armados: mi partido es una remontada 2-1 con gol al 88'
const fecha = p => p.evaluate(() => {
  const r = ENG.rooms[room], yo = S.me.team, prs = r.fx[0], nom = (t, j) => DATA.squad(t)[j].n;
  r.hist = [prs.map(([a, b], j) => { const mio = a == yo || b == yo, sa = a == yo ? 0 : 1;
    if (mio) return { a, b, ga: sa ? 1 : 2, gb: sa ? 2 : 1, pen: '', d: { st: [[50, 10, 4, 3, 10, 1, 0, 1], [50, 8, 3, 2, 12, 2, 0, 2]], xg: [1.4, 0.9], of: [1, 2], ev: [[12, 1 - sa, 'g', nom(sa ? a : b, 10), ''], [55, sa, 'g', nom(yo, 9), nom(yo, 8)], [88, sa, 'p', nom(yo, 10), '']] } };
    return j % 2 ? { a, b, ga: 0, gb: 0, pen: '', d: { st: [[], []], xg: [0, 0], of: [0, 0], ev: [] } } : { a, b, ga: 4, gb: 0, pen: '', d: { st: [[], []], xg: [0, 0], of: [0, 0], ev: [[5, 0, 'g', nom(a, 9), ''], [30, 0, 'g', nom(a, 9), ''], [60, 0, 'g', nom(a, 10), ''], [80, 0, 'og', nom(b, 4), '']] } } })];
  r.round = 1; r.phase = 'lobby'; r.t = 999; r.ms = []; post({ a: 'pause', v: 1 });
  return { yo, rival: prs.flat().find((t, i, arr) => { const k = arr.indexOf(yo); return k >= 0 && i == (k % 2 ? k - 1 : k + 1) }) };
});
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
      ok(!(await p.evaluate(() => !!document.querySelector('#fxt .fxtl'))), 'antes de jugar la primera fecha no hay titulares');
      const { yo } = await fecha(p);
      await p.waitForFunction(() => S && S.phase === 'lobby' && (S.fh || []).length === 1, null, { timeout: 5000 }); await p.evaluate(() => render()); await sleep(400);
      if (nom == 'celular') await p.evaluate(() => { const t = [...document.querySelectorAll('[data-tab]')].find(b => /Competici/.test(b.textContent)); if (t) t.click(); });
      await p.evaluate(() => { const x = document.querySelector('#fxt'); if (x) x.scrollIntoView({ block: 'start' }); }); await sleep(300);
      const tl = await p.evaluate(() => { const b = document.querySelector('#fxt .fxtl'); return b ? { n: b.querySelectorAll('.fxtt').length, me: (b.querySelector('.fxtt.me') || {}).textContent || '', txt: b.textContent, sh: !!b.querySelector('[data-shm]') } : null });
      ok(tl && tl.n === 3 && /Fecha 1/.test(tl.txt), 'al terminar la fecha, mientras espera la siguiente, el fixture muestra 3 titulares de la Fecha 1');
      ok(tl && /de atrás|remontada|se levantó|dio vuelta/i.test(tl.me) && tl.me.includes(await p.evaluate(t => TM[t].name, yo)), 'mi partido está entre los titulares y es la remontada: «' + (tl && tl.me) + '»');
      ok(tl && /Baile|goleó|pasó por encima|Paliza|aplastó/.test(tl.txt), 'también entra una goleada de la fecha');
      ok(tl && tl.sh, 'está el botón «Compartir mi resultado»');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-1-titulares.png') });
      // carta del partido: mismo titular
      await p.click('#fxt .fxtt.me'); await p.waitForFunction(() => !!document.querySelector('#mcard .mctt'), null, { timeout: 5000 }).catch(() => {});
      const mc = await p.evaluate(() => ({ t: (document.querySelector('#mcard .mctt') || {}).textContent || '', b: !!document.querySelector('#mcard [data-mcsh]') }));
      ok(mc.t && mc.t === tl.me, 'la carta del partido muestra el mismo titular');
      ok(mc.b, 'la carta tiene «Compartir resultado»');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, nom + '-2-carta.png') });
      await p.click('#mcard [data-mcsh]');
      await p.waitForFunction(() => { const i = document.querySelector('#shi img'); return i && i.naturalWidth > 0; }, null, { timeout: 8000 }).catch(() => {});
      const img = await p.evaluate(() => { const i = document.querySelector('#shi img'); return { vis: !document.querySelector('#shm').hidden, w: i ? i.naturalWidth : 0, h: i ? i.naturalHeight : 0, dl: !document.querySelector('#shd').hidden, alt: i ? i.alt : '' } });
      ok(img.vis && img.w === 1080 && img.h === 1350 && img.dl && img.alt === 'Resultado del partido', 'la imagen del resultado es de 1080×1350 y se puede descargar');
      const tb = await p.evaluate(() => { const t = mdTabla(S), c = mdTabla({ ...S, cfg: { ...S.cfg, fmt: 'copa' } }), g = mdTabla({ ...S, cfg: { ...S.cfg, fmt: 'grupos' } }); return { n: t ? t.length : 0, ord: !!t && t.every((q, j) => !j || t[j - 1].pts >= q.pts), fmt: S.cfg.fmt, c, g }; });
      ok(tb.n === 5 && tb.ord && tb.c === null && tb.g === null, 'en liga la imagen lleva la mini tabla con los 5 primeros ordenados; en copa y grupos no (formato ' + tb.fmt + ')');
      if (SHOTS && nom == 'escritorio') { const b64 = await p.evaluate(() => document.querySelector('#shi img').src.split(',')[1]); require('fs').writeFileSync(path.join(SHOTS, 'tarjeta-resultado.png'), Buffer.from(b64, 'base64')); }
      ok(await p.evaluate(() => document.querySelector('#mcard').hidden), 'al compartir se cierra la carta, así la ventana de compartir queda a la vista');
      await p.click('#shx'); await sleep(300);
      // atajo: pide el detalle y comparte
      await p.evaluate(() => { SHB = null; }); await p.click('#fxt [data-shm]');
      await p.waitForFunction(() => { const i = document.querySelector('#shi img'); return !document.querySelector('#shm').hidden && i && i.naturalWidth > 0; }, null, { timeout: 8000 }).catch(() => {});
      ok(await p.evaluate(() => { const i = document.querySelector('#shi img'); return !!i && i.naturalWidth === 1080 && !!SHB; }), '«Compartir mi resultado» genera la imagen sin abrir la carta a mano');
      await p.click('#shx'); await sleep(200);
      // rivalidades: en la fecha que viene juego contra mi rival principal; hay un clásico ajeno y un cruce sin rivalidad
      const rv = await p.evaluate(() => {
        const r = ENG.rooms[room], yo = S.me.team, mi = ENG.RIV[yo][0][0], k = r.round, prs = r.fx[k], im = prs.findIndex(x => x.includes(yo));
        const cl = [['boca', 'river'], ['rosario', 'newells'], ['colon', 'union']].find(x => !x.includes(yo) && !x.includes(mi));
        const nada = [['velez', 'tigre'], ['lanus', 'olimpo'], ['aldosivi', 'madryn']].find(x => !ENG.rival(x[0], x[1]) && !x.includes(yo) && !x.includes(mi));
        prs[im] = prs[im][0] == yo ? [yo, mi] : [mi, yo]; const o = [0, 1, 2].filter(j => j != im); prs[o[0]] = cl; prs[o[1]] = nada;
        post({ a: 'pause', v: 1 }); return { yo, mi, tipo: ENG.rival(yo, mi), cl, nada, nmi: TM[mi].name, ncl: TM[cl[0]].name, nn: TM[nada[0]].name };
      });
      await p.waitForFunction(m => S && S.next && S.next.o === m, rv.mi, { timeout: 5000 }).catch(() => {}); await p.evaluate(() => render()); await sleep(300);
      const mk = await p.evaluate(rv => { const rows = [...document.querySelectorAll('#fxt .fxr')], fila = n => rows.find(x => x.textContent.includes(n)), b = x => x && x.querySelector('[data-rv]');
        const c = b(fila(rv.ncl)), m = b(fila(rv.nmi)), nx = document.querySelector('.nxc [data-rv]'), st = c ? getComputedStyle(c) : null;
        const pp = [...document.querySelectorAll('.m1.vx')].find(x => x.textContent.includes(rv.ncl)), pb = pp && pp.querySelector('[data-rv]');
        return { pc: pb && pb.dataset.rv, c: c && c.dataset.rv, ct: c && c.title, ctx: c && c.textContent, bc: st && st.borderTopColor, ac: getComputedStyle(document.documentElement).getPropertyValue('--ac').trim(), m: m && m.dataset.rv, n: !!b(fila(rv.nn)), nx: nx && nx.dataset.rv, nxt: nx && nx.textContent };
      }, rv);
      ok(mk.c === 'c' && mk.ctx === 'Clásico' && !!mk.ct && mk.ct !== 'Clásico', 'el fixture marca el clásico ajeno con «Clásico» y su nombre en el título («' + mk.ct + '»)');
      ok(mk.m === (rv.tipo === 'c' ? 'c' : 'r') && mk.nx === mk.m && mk.nxt === (rv.tipo === 'c' ? 'Clásico' : 'Rival'), 'mi partido contra ' + rv.nmi + ' lleva «' + mk.nxt + '» en el fixture y en «Próximo rival»');
      ok(mk.pc === 'c', 'en «Próximos partidos» el clásico también lleva la marca');
      ok(!mk.n, 'un cruce sin rivalidad (' + rv.nn + ') no lleva marca');
      ok(!/rgb\(242, 183, 5\)|rgb\(117, 170, 219\)/.test(mk.bc || ''), 'el borde del «Clásico» usa el acento del tema, sin amarillo ni celeste (' + mk.bc + ')');
      if (SHOTS) { await p.evaluate(() => { const x = document.querySelector('.nxc') || document.querySelector('#fxt'); x.scrollIntoView({ block: 'start' }); }); await sleep(200); await p.screenshot({ path: path.join(SHOTS, nom + '-3-clasicos.png') }); }
      if (SHOTS && nom == 'escritorio') {
        await p.evaluate(() => { SHB = null; shareMatch({ a: 'boca', b: 'river', ga: 2, gb: 1, pen: '', k: 0, i: 99, d: { ev: [[23, 1, 'g', 'Delantero (RIV)', ''], [61, 0, 'g', 'Volante (BOC)', ''], [88, 0, 'g', 'Delantero (BOC)', '']] } }); });
        await p.waitForFunction(() => { const i = document.querySelector('#shi img'); return i && i.naturalWidth > 0 && !!SHB; }, null, { timeout: 8000 }).catch(() => {});
        const b64 = await p.evaluate(() => document.querySelector('#shi img').src.split(',')[1]); require('fs').writeFileSync(path.join(SHOTS, 'tarjeta-clasico.png'), Buffer.from(b64, 'base64')); await p.click('#shx');
      }
      ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
