// Mercado de pases (Extras): clubes, compra, buscador, venta con ofertas y la táctica rearmada (Pixel 5 y escritorio).
// node test-ui-mercado.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'mercado-' + n + '.png') }) : null;
const abrir = async p => {
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { ENG.CFG.fastWaits = true; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'racing' } }); await cxSeason(); post({ a: 'pause', v: 1 }); render(); });
  await p.waitForTimeout(300); await p.evaluate(() => goPg(4)); await p.waitForTimeout(700);
  await p.click('#extras [data-ex="mer"]'); await p.waitForTimeout(300);
};
const confirmar = async p => { await p.waitForSelector('[data-uicf="1"]'); await p.click('[data-uicf="1"]'); await p.waitForTimeout(300); };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    // ---- celular
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await abrir(p);
    const v0 = await p.evaluate(() => ({ caja: document.querySelector('.mkhd b').textContent, st: document.querySelector('.mkst').textContent, filas: document.querySelectorAll('#extras .mkr').length, bar: [...document.querySelectorAll('.mkbar button')].map(b => b.textContent).join('|'), q: !!document.querySelector('#extras [data-exq=mk]'), w: document.documentElement.scrollWidth <= innerWidth + 1 }));
    ok(/US\$/.test(v0.caja) && /Abierto/.test(v0.st) && v0.filas >= 20 && v0.bar === 'Clubes|Buscar|Pases|Mi plantel' && v0.q && v0.w, 'mercado en celular: caja ' + v0.caja + ', abierto en la pretemporada, ' + v0.filas + ' jugadores, barra de 3 botones y sin scroll horizontal');
    await foto(p, '1-celular');
    // elegir club con el buscador
    await p.click('#extras [data-exq=mk]'); await p.fill('#extras [data-exq=mk]', 'lan'); await p.waitForTimeout(200);
    await p.click('#extras .exqd [data-exo="lanus"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => /Lanús/.test(document.querySelector('.mkch b').textContent)), 'el buscador lleva a Lanús');
    // compra
    const antes = await p.evaluate(() => ({ n: CAR.rosters.racing.length, c: CAR.mk.caja.racing }));
    const fila = await p.evaluate(() => [...document.querySelectorAll('#extras [data-mko]')].map(b => b.dataset.mko).reverse().find(u => { const i = ENG.mkInteres(CAR, 'lanus', u); return i.nv === 'alta' && Math.abs(i.s - .95) < .01; }) || [...document.querySelectorAll('#extras [data-mko]')].pop().dataset.mko);
    await p.click('#extras [data-mko="' + fila + '"]'); await p.waitForTimeout(200);
    const rep = await p.evaluate(() => { const r = document.querySelector('#extras .mkr.on .mkrep'); return r ? r.className + ' ' + r.textContent : ''; });
    ok(/representante/.test(rep) && /Chances/.test(rep), 'diálogo del representante: ' + rep.replace(/^mkrep /, ''));
    const pos = await p.evaluate(() => [...document.querySelectorAll('#extras .mkps')].map(x => x.className.split(' ')[1] + '=' + getComputedStyle(x).backgroundColor).filter((v, i, a) => a.indexOf(v) === i));
    ok(pos.length === 4 && new Set(pos.map(x => x.split('=')[1])).size === 4, 'cada puesto con su color: ' + pos.join(' '));
    await p.evaluate(() => document.querySelector('#extras .mkr.on').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
    if (SHOTS) await p.locator('#extras .mkr.on').screenshot({ path: path.join(SHOTS, 'mercado-2-ficha.png') });
    const est = await p.evaluate(() => { const L = CAR.rosters.lanus.slice().sort((a, b) => b.r - a.r); return L[0].uid; });
    await p.click('#extras [data-mko="' + est + '"]'); await p.waitForTimeout(200);
    if (SHOTS) await p.locator('#extras .mkr.on').screenshot({ path: path.join(SHOTS, 'mercado-2b-figura.png') });
    await p.click('#extras [data-mko="' + fila + '"]'); await p.waitForTimeout(200);
    await p.click('#extras [data-mkb="' + fila + '"]'); await confirmar(p); await confirmar(p);
    const dsp = await p.evaluate(u => { const r = ENG.rooms[room], me = r && r.pl[pid]; return { n: CAR.rosters.racing.length, c: CAR.mk.caja.racing, en: CAR.rosters.racing.some(x => x.uid === u), xi: me && me.tac.xi.every(i => i >= 0 && i < DATA.squad('racing').length), sq: S.me && S.me.devSq ? S.me.devSq.length : -1, log: CAR.mk.log.filter(x => x[4] === 'racing').length }; }, fila);
    ok(dsp.n === antes.n + 1 && dsp.c < antes.c && dsp.en && dsp.log === 1, 'compra: el jugador llega a Racing y baja la caja (' + antes.c + ' → ' + dsp.c + ')');
    ok(dsp.xi && (dsp.sq === -1 || dsp.sq === dsp.n), 'la táctica se rearma con el plantel nuevo (' + dsp.sq + ' jugadores en la vista)');
    // buscador
    await p.click('.mkbar [data-mkt="bu"]'); await p.waitForTimeout(300);
    await p.selectOption('#extras [data-mkf=p]', 'DEL'); await p.waitForTimeout(250);
    await p.selectOption('#extras [data-mkf=r]', '70'); await p.waitForTimeout(250);
    await p.selectOption('#extras [data-mkf=e]', '23'); await p.waitForTimeout(250);
    const bu = await p.evaluate(() => [...document.querySelectorAll('#extras .mkr')].map(r => ({ p: r.querySelector('.mkl2').textContent.slice(0, 3), a: +r.querySelector('.mkl2').textContent.match(/(\d+) años/)[1], r: +r.querySelector('.mkov').textContent })));
    ok(bu.length > 3 && bu.length <= 50 && bu.every(x => x.p === 'DEL' && x.r >= 70 && x.a <= 23), 'buscar delanteros de 70 o más y hasta 23 años: ' + bu.length + ' resultados');
    await foto(p, '3-buscar');
    // pases del resto de los clubes
    await p.click('.mkbar [data-mkt="mv"]'); await p.waitForTimeout(300);
    const mv = await p.evaluate(() => ({ n: document.querySelectorAll('#extras .mkmv li:not(.mkmh)').length, me: document.querySelectorAll('#extras .mkmv li.me').length, ia: CAR.mk.ia, w: document.documentElement.scrollWidth <= innerWidth + 1 }));
    ok(mv.n >= 20 && mv.me === 1 && /pre/.test(mv.ia) && mv.w, 'pestaña Pases: ' + mv.n + ' movimientos de la pretemporada, el tuyo resaltado');
    await p.selectOption('#extras [data-mkf=div]', 'ar2'); await p.waitForTimeout(250);
    await foto(p, '3b-pases');
    await p.selectOption('#extras [data-mkf=div]', 'ar1'); await p.waitForTimeout(250);
    const m1 = await p.evaluate(() => document.querySelectorAll('#extras .mkmv li:not(.mkmh)').length);
    ok(m1 >= 1 && m1 < mv.n + 1, 'filtro por división: ' + m1 + ' pases que tocan a Primera');
    await p.selectOption('#extras [data-mkf=div]', ''); await p.waitForTimeout(200);
    // vender
    await p.click('.mkbar [data-mkt="yo"]'); await p.waitForTimeout(300);
    const yo = await p.evaluate(() => { const b = [...document.querySelectorAll('#extras [data-mko]')].find(x => /DEF/.test(x.textContent)); return b.dataset.mko; });
    await p.click('#extras [data-mko="' + yo + '"]'); await p.waitForTimeout(200);
    await p.click('#extras [data-mkv="' + yo + '"]'); await p.waitForTimeout(300);
    const of = await p.evaluate(() => document.querySelectorAll('#extras .mkof [data-mks]').length);
    ok(of >= 1 && of <= 3 && await p.evaluate(u => CAR.mk.venta.includes(u) && !!document.querySelector('#extras .mkr.on .mkl1 svg'), yo), 'en venta (con la bolsa) y ' + of + ' ofertas');
    await foto(p, '4-ofertas');
    const c1 = await p.evaluate(() => CAR.mk.caja.racing);
    await p.click('#extras .mkof [data-mks]'); await confirmar(p);
    ok(await p.evaluate(([u, c]) => !CAR.rosters.racing.some(x => x.uid === u) && CAR.mk.caja.racing > c && !CAR.mk.venta.includes(u), [yo, c1]), 'aceptar la oferta: se va el jugador y entra la plata');
    // mercado cerrado a mitad de torneo
    await p.evaluate(() => { S.round = 5; MKK++; EXK = ''; extrasUI(S, 1); });
    const cerr = await p.evaluate(() => ({ st: document.querySelector('.mkst').textContent }));
    ok(/Cerrado/.test(cerr.st) && /receso/.test(cerr.st), 'a mitad del torneo: ' + cerr.st);
    // aviso en Club y un partido jugado con el plantel nuevo
    await p.evaluate(() => { S.round = 0; goPg(3); render(); }); await p.waitForTimeout(700);
    const av = await p.evaluate(() => { const b = document.querySelector('#club .clmk'); return b ? b.textContent : ''; });
    ok(/Mercado abierto/.test(av), 'aviso en Club: ' + av);
    await p.click('#club .clmk'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => PGN.cur === 4 && !!document.querySelector('#extras .mkhd')), 'el aviso lleva al mercado');
    await p.evaluate(() => { ENG.CFG.fastWaits = true; const r = ENG.rooms[room]; if (r) r.speed = 100; post({ a: 'pause', v: 0 }); post({ a: 'ready', v: true }); });
    let jugo = false; for (let i = 0; i < 60 && !jugo; i++) { await p.waitForTimeout(500); jugo = await p.evaluate(() => (S.round || 0) >= 1 || !['pre', 'lobby'].includes(S.phase)); if (jugo) await p.waitForTimeout(3000); }
    ok(jugo, 'después de los pases el partido arranca sin errores (fase ' + await p.evaluate(() => S.phase + ', fecha ' + S.round) + ')');
    ok(!errs.length, 'sin errores en la página' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();
    // ---- escritorio
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } }), e2 = [], q = await ctx2.newPage(); q.on('pageerror', e => e2.push(String(e)));
    await abrir(q);
    const d = await q.evaluate(() => ({ cols: getComputedStyle(document.querySelector('.mkcols')).display, cl: document.querySelectorAll('.mkcl button').length, dt: document.querySelector('.mkch small').textContent }));
    ok(d.cols === 'grid' && d.cl >= 25, 'escritorio: dos columnas con ' + d.cl + ' clubes a la izquierda; cabecera: ' + d.dt);
    await q.click('.mkcl [data-mkcl="independiente"]'); await q.waitForTimeout(300);
    ok(await q.evaluate(() => /Independiente/.test(document.querySelector('.mkch b').textContent)), 'tocar un club a la izquierda lo abre a la derecha');
    await q.click('#extras [data-mko]'); await q.waitForTimeout(200);
    await q.evaluate(() => { const l = document.querySelector('.mkcl'); l.scrollTop = l.scrollHeight; });
    await foto(q, '5-escritorio');
    ok(!e2.length, 'escritorio sin errores' + (e2.length ? ': ' + e2.join(' | ') : ''));
    await ctx2.close();
  } catch (e) { console.error(e); fails++; } finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\n' + fails + ' FALLAS' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
