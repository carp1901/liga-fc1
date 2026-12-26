// Mano a mano en el navegador (Pixel 5): dos jugadores en una sala online de 2, revancha al final (los dos la piden y vuelve a empezar),
// tarjeta del perfil con rival, racha y récord por rival, y la pestaña «Mano a mano» del ranking. node test-ui-mano.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 43000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n, el) => SHOTS ? (el ? p.locator(el).screenshot({ path: path.join(SHOTS, 'mano-' + n + '.png') }) : p.screenshot({ path: path.join(SHOTS, 'mano-' + n + '.png') })) : null;
(async () => {
  const env = { ...process.env, PORT: String(PORT), TICK_MS: '20' }; delete env.DATABASE_URL;
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const nueva = async nm => { const ctx = await browser.newContext({ ...devices['Pixel 5'] }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(nm + ': ' + e)); await p.goto(URL0); await p.evaluate(n => { $('#nm').value = n; }, nm); return p; };
    const A = await nueva('Ana'), B = await nueva('Beto'), code = 'mm' + Math.random().toString(36).slice(2, 7);
    const T = await A.evaluate(() => DATA.DIVS.find(d => d.id == 'ar1').teams.map(t => t.id).filter(id => !['boca', 'river'].includes(id)).slice(0, 2));
    ok(!(await A.evaluate(async ([c, t]) => { OFF = false; room = c; let e = await post({ a: 'create', cfg: { div: 'ar1', fmt: 'copa', n: 2, legs: 1 } }); if (!e) e = await post({ a: 'pick', team: t }); if (!e) start(); return e; }, [code, T[0]])), 'Ana crea la sala de 2 con ' + T[0]);
    ok(!(await B.evaluate(async ([c, t]) => { OFF = false; room = c; let e = await post({ a: 'join', cfg: {} }); if (!e) e = await post({ a: 'pick', team: t }); if (!e) start(); return e; }, [code, T[1]])), 'Beto entra con ' + T[1]);
    // jugar rápido hasta el final: los dos dan «listo» en cada pausa y, si hay penales, eligen (sin elegir, cada remate espera 60 s)
    const fin = async () => { for (let i = 0; i < 900; i++) { const ph = await A.evaluate(() => S && S.phase); if (ph == 'end') return true; await Promise.all([A, B].map(p => p.evaluate(() => { if (!document.querySelector('#drw').hidden) drawClose(); if (S && S.phase != 'end') post({ a: 'ready', v: true }); if (S && S.phase == 'psel') post({ a: 'pready' }); const pd = S && S.phase == 'pso' && S.ps && S.ps.items.map(x => x.pd).find(x => x && x.pr && !x.done); if (pd) post({ a: 'pdec', id: pd.id, d: 'LCR'[Math.floor(Math.random() * 3)] }); }))); await A.waitForTimeout(150); } return false; };
    ok(await fin(), 'se juega el mano a mano hasta el final');
    // al terminar, cada técnico ve la tapa del diario de su partido (después de la consagración) y la cierra con «Continuar»
    const tapa = p => p.waitForFunction(() => { if (CHS) champNext(); else if (PZ) pzClose(); return !$('#shm').hidden && TAPON && $('#shi img'); }, null, { timeout: 30000, polling: 300 }).then(() => p.click('#shx'));
    await Promise.all([tapa(A), tapa(B)]); ok(await A.evaluate(() => $('#shm').hidden), 'los dos técnicos ven la tapa del partido y la cierran');
    await A.waitForFunction(() => document.querySelector('[data-rm="1"]'), null, { timeout: 15000 });
    const l1 = await A.evaluate(() => ({ tid: S.ct, home: S.br && S.br[0] && S.br[0][0] && S.br[0][0].a }));
    ok(await A.evaluate(() => /Revancha/.test(document.querySelector('[data-rm="1"]').textContent)), 'al final aparece el botón «Revancha»');
    await A.click('[data-rm="1"]');
    await A.waitForFunction(() => document.querySelector('[data-rm="0"]'), null, { timeout: 10000 });
    ok(true, 'Ana pide revancha y queda «Esperando a tu rival…»');
    await B.waitForFunction(() => { const b = document.querySelector('.rmw.pide [data-rm="1"]'); return b && /pide revancha/.test(b.textContent); }, null, { timeout: 10000 });
    ok(true, 'Beto ve «Tu rival pide revancha» resaltado');
    await B.evaluate(() => { const b = document.querySelector('.rmw.pide'); b.scrollIntoView({ block: 'center' }); });
    await foto(B, '1-revancha');
    await B.click('[data-rm="1"]', { force: true });   // el botón late (animación): no queda «estable» para Playwright
    await A.waitForFunction(t => S && S.phase != 'end' && S.ct != t, l1.tid, { timeout: 15000 });
    const l2 = await A.evaluate(() => ({ ph: S.phase, rmn: S.rmn, home: S.br && S.br[0] && S.br[0][0] && S.br[0][0].a, pj: S.table.every(x => !x.pj) }));
    ok(l2.rmn === 1 && l2.pj, 'la sala vuelve a empezar (revancha n.º 1, tabla en 0) — fase ' + l2.ph);
    ok(l2.home && l2.home != l1.home, 'la localía se invierte');
    ok(await fin(), 'se juega la revancha');
    ok(await A.waitForFunction(() => /Revancha n\.º 1/.test(document.body.textContent), null, { timeout: 8000 }).then(() => true, () => false), 'el cartel final dice «Revancha n.º 1»');

    // tarjeta del perfil con datos armados (rival, racha y récord por rival)
    const card = await A.evaluate(() => { const h = mmCard({ jugados: 7, ganados: 5, perdidos: 2, racha: { t: 'g', n: 3 }, mejor: 4,
      ultimos: [{ club: 'racing', campeon: true, gf: 2, gc: 1, finalizado: '2026-12-15', rival: 'beto', rival_club: 'independiente' }, { club: 'racing', campeon: false, gf: 0, gc: 1, finalizado: '2026-12-14', rival: null, borrada: false, rival_club: 'lanus' }],
      rivales: [{ usuario: 'beto', club: 'independiente', pj: 4, g: 3, p: 1 }, { usuario: null, borrada: false, club: 'lanus', pj: 2, g: 1, p: 1 }, { usuario: null, borrada: true, club: 'tigre', pj: 1, g: 1, p: 0 }] });
      const d = document.createElement('div'); d.id = 'mmprueba'; d.style.cssText = 'padding:12px;background:var(--bd)'; d.innerHTML = h; document.body.prepend(d); window.scrollTo(0, 0); return d.textContent; });
    ok(/vs\s*\S?\s*beto/.test(card) && /Racha: 3 victorias seguidas/.test(card) && /Mejor racha: 4 victorias/.test(card) && /Contra cada rival/.test(card) && /Invitado/.test(card) && /Cuenta borrada/.test(card), 'perfil: rival, racha, mejor racha y récord contra cada rival' + (/vs\s*\S?\s*beto/.test(card) && /Racha: 3/.test(card) && /Cuenta borrada/.test(card) ? '' : ' :: ' + card.slice(0, 500)));
    ok(await A.evaluate(() => !!document.querySelector('#mmprueba [data-pc="beto"]')), 'tocar el rival abre su perfil');
    await foto(A, '2-perfil', '#mmprueba');
    await A.evaluate(() => document.querySelector('#mmprueba').remove());

    // ranking de mano a mano (respuesta armada)
    ok(await A.evaluate(() => /Ganó: /.test(document.querySelector('#hd').textContent) && !/Campeón: /.test(document.querySelector('#hd').textContent)), 'la cabecera dice «Ganó», no «Campeón»');
    const C = await nueva('Caro');
    await C.route('**/api/ranking-mano*', r => r.fulfill({ json: { enabled: true, minimo: 5, rows: [['ana', 'racing', 12, 10], ['beto', 'independiente', 9, 6], ['caro', 'lanus', 8, 5], ['dani', 'tigre', 6, 3], ['eli', 'banfield', 5, 2]].map(([usuario, club, pj, g], i) => ({ usuario, club, pj, g, p: pj - g, pct: Math.round(g / pj * 1000) / 10, elo: 1200 - i * 60, rango: ['Figura', 'Titular', 'Titular', 'Amateur', 'Amateur'][i], pos: i + 1 })) } }));
    await C.evaluate(() => { goM('m10'); rankingMode('mano', false); });
    await C.waitForFunction(() => /Mejor nivel/.test(document.querySelector('#mmlist').textContent), null, { timeout: 10000 });
    const rk = await C.evaluate(() => ({ txt: document.querySelector('#mmlist').textContent, on: document.querySelector('#rankmano').classList.contains('on'), fit: document.querySelector('#rankmano').getBoundingClientRect().right <= innerWidth + 1 }));
    ok(rk.on && rk.fit && /ana/.test(rk.txt) && /ganados/.test(rk.txt) && /eli/.test(rk.txt), 'Rankings › Mano a mano: lista con ganados y porcentaje; la pestaña entra en pantalla' + (rk.on && rk.fit && /ganados/.test(rk.txt) ? '' : ' :: ' + JSON.stringify(rk).slice(0, 300)));
    await foto(C, '3-ranking');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
