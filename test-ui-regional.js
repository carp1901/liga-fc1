// Regional Amateur con su formato real, en el navegador: selector, zonas, llave de la región, final por el ascenso y guardado. node test-ui-regional.js   (CAP=carpeta guarda capturas)
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), PORT = 46900 + Math.floor(Math.random() * 90), URL0 = 'http://localhost:' + PORT + '/', CAP = process.env.CAP || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
async function recorrido(browser, nom, op, club, reg, clubes, zonas) {
  const ctx = await browser.newContext(op); ctx.setDefaultTimeout(15000); const p = await ctx.newPage(), errs = [];
  const foto = async (x, sel) => { if (!CAP) return; if (sel) await p.evaluate(q => { const e = document.querySelector(q); if (e) e.scrollIntoView({ block: 'start' }); }, sel); await p.waitForTimeout(500); await p.screenshot({ path: `${CAP}/${nom}-${x}.png` }); };
  const ancho = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { localStorage.intro = '1'; });
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
  await p.click('#bof'); await p.click('[data-sn="0"]'); await p.evaluate(() => goM('m18')); await p.click('#bin'); await p.click('#clt [data-cup="regional"]'); await p.waitForSelector('#m4:not([hidden])');
  const vis = () => p.evaluate(() => ({ on: $('#crf .on').textContent, cfm: !!$('#cfm').closest('label').offsetParent, cnp: !!$('#cnp').closest('label').offsetParent || !!KO('cfm').w.offsetParent && REGR, t: $('#cfi').offsetParent ? $('#cfi').textContent : '' }));
  let q = await vis(); ok(q.on === 'Formato real' && !q.cfm && !q.cnp && /final por el ascenso/.test(q.t) && await ancho(), nom + ': abre en formato real, sin formato ni cantidad'); await foto('1-elegir');
  await p.click('#crf [data-crf="0"]'); q = await vis(); ok(q.on === 'Torneo corto' && q.cfm && q.cnp && !q.t, nom + ': el torneo corto deja elegir formato y cantidad'); await p.click('#crf [data-crf="1"]');
  await p.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, `#cg [data-tm="${club}"]`); await foto('1b-region');
  await p.click(`#cg [data-tm="${club}"]`); await p.waitForFunction(() => S && S.phase === 'pre');
  // avanza rápido: tu club gana siempre
  const hasta = async c => { await p.evaluate(([c, club]) => { const f = eval(c), r = ENG.rooms[room]; ENG.CFG.fastWaits = true; clearInterval(r.timer); for (let i = 0; i < 200000 && !f(r); i++) { if (['pre', 'lobby'].includes(r.phase)) ENG.act({ a: 'ready', room, pid, v: true }); for (const m of r.ms || []) { if (m.pend) { m.pend.sh = m.pend.sh || 'C'; m.pend.dv = m.pend.dv || 'L'; } if (r.phase === 'm2' && r.min >= 88) { const A = r.pl[m.a].team === club, B = r.pl[m.b].team === club; if (A) { m.ga = 5; m.gb = 0; } if (B) { m.ga = 0; m.gb = 5; } } } ENG.tickRoom(room); } }, [c, club]); await p.waitForTimeout(900); };
  const comp = async () => { await p.evaluate(() => { const b = document.querySelector('.ov .x,[data-ovx]'); if (b) b.click(); document.querySelector('#gtop [data-pg="2"]').click(); }); await p.waitForTimeout(400); }, tb = () => p.evaluate(() => $('#tb').innerText);
  let t = await p.evaluate(() => $('#hd').innerText); ok(/Fecha|fechas/.test(t) && await ancho(), nom + ': arranca en la fase de zonas'); await foto('2-previa');
  ok(await p.evaluate(() => !document.querySelectorAll('#tb tr[data-z]').length), nom + ': sin partidos jugados no se marca a nadie'); await hasta("r=>r.phase=='lobby'&&r.round==3"); await comp(); t = await tb();
  const z = await p.evaluate(() => ({ n: document.querySelectorAll('#tb table').length, q: document.querySelectorAll('#tb tr[data-z]').length, h: $('#tb h3').textContent, f: $('#fxt').innerText, l: $('#tb .zleg') && $('#tb .zleg').innerText }));
  ok(/Fase de zonas/i.test(t) && z.n === zonas && /tu zona/i.test(z.h) && z.q === clubes && !/Grupo/i.test(t) && await ancho(), nom + ': ' + zonas + ' zonas, la tuya primero, y ' + clubes + ' clubes marcados (' + z.l + ')'); ok(/Zona 1\b/i.test(z.f), nom + ': el fixture separa por zona'); await foto('3-zonas', '#tb');
  // guardar y seguir
  await p.waitForFunction(() => { const c = careerGet()[0]; return c && SAVEDAT >= c.at }); await p.waitForTimeout(700); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400); await p.click('#bcont'); await p.waitForFunction(() => S && S.phase);
  ok(await p.evaluate(c => S.me.team === c && S.cfg.reg && ENG.rooms[room].round === 3, club), nom + ': se guarda y se reanuda en la zona');
  await hasta("r=>r.cfg.fmt=='copa'&&r.phase=='lobby'"); t = await p.evaluate(() => $('#hd').innerText); ok(/Pasaste la zona/.test(t) && /ronda/.test(t), nom + ': aviso al pasar a la llave'); await foto('4-llave-previa');
  await comp(); t = await tb(); ok(/Llave de la región/i.test(t) && new RegExp('Región ' + reg).test(t) && /Va a la final/i.test(t) && await ancho(), nom + ': llave de la región con sus rondas'); await foto('5-llave', '#tb');
  await p.evaluate(() => { const s = document.querySelector('#tb [data-ps="kv"],#tb select'); KV = 'g'; render(); }); t = await tb(); ok(/Fase de zonas/i.test(t) && await p.evaluate(() => document.querySelectorAll('#tb tr[data-z]').length) === clubes, nom + ': se pueden volver a mirar las zonas'); await p.evaluate(() => { KV = 'k'; render(); });
  await hasta("r=>r.cfg.prv&&r.cfg.prv.reg==2&&r.phase=='lobby'"); t = await p.evaluate(() => $('#hd').innerText); ok(/Ganaste tu región/.test(t) && /Final por el ascenso/i.test(t) && /Cancha neutral/.test(t), nom + ': aviso de la final por el ascenso'); await p.evaluate(() => scrollTo(0, 0)); await foto('6-final-previa');
  await comp(); t = await tb(); ok(/Final por el ascenso/i.test(t) && await p.evaluate(() => document.querySelectorAll('#tb .kot').length) === 4, nom + ': los cuatro cruces de la final'); await p.evaluate(() => { KV = 'p'; render(); }); t = await tb(); ok(/Llave de la región/i.test(t), nom + ': se puede volver a mirar la llave'); await p.evaluate(() => { KV = 'k'; render(); }); await foto('7-final', '#tb');
  await p.waitForFunction(() => { const c = careerGet()[0]; return c && SAVEDAT >= c.at }); await p.waitForTimeout(700); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400); await p.click('#bcont'); await p.waitForFunction(() => S && S.phase);
  ok(await p.evaluate(() => S.reg && S.reg.br && S.cfg.prv.reg === 2), nom + ': se reanuda en la final');
  await hasta("r=>r.phase=='end'"); await p.waitForFunction(() => S && S.phase === 'end'); await p.waitForTimeout(700); if (CAP) { await p.waitForTimeout(9000); await foto('8-ascenso'); } for (let i = 0; i < 4; i++) { const b = await p.$('text=/^Saltar/'); if (!b || !await b.isVisible()) break; await b.click(); await p.waitForTimeout(700); } await foto('8b-cartel');
  const f = await p.evaluate(() => ({ h: $('#hd').innerText, i: champInfo(S), n: document.querySelectorAll('.regas i').length, b: document.body.innerText })); ok(/Ascendieron al Federal A/.test(f.h) && f.n === 4 && f.i && f.i.title === 'Ascenso al Federal A' && f.i.comp === 'Torneo Regional Amateur 2026' && await ancho(), nom + ': ascenso, con los cuatro ascendidos');
  await foto('9-ascendidos', '.regas');
  ok(!errs.length, nom + ': sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : '')); await ctx.close();
}
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL0)).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 200)); }
  const browser = await chromium.launch(), R = async (...a) => { try { await recorrido(browser, ...a); } catch (e) { ok(false, a[0] + ': sin excepciones: ' + e.message.slice(0, 300)); } };
  await Promise.all([R('Celular', { ...devices['Pixel 5'] }, 'ra_estudiantessl', 'Cuyo', 12, 6), R('Escritorio', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: CAP ? 2 : 1 }, 'ra_boxingclub', 'Patagónica', 22, 12)]);
  await browser.close(); srv.kill(); console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
