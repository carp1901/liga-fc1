// mano a mano: dos técnicos en la misma sala local; y rankings con cuentas de prueba
const L = require('./lib.js'); (async () => { const { p: A, b, fin } = await L.abrir(37161); const url = A.url();
 const ctx = await b.newContext({ viewport: { width: 412, height: 732 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), B = await ctx.newPage(); await B.addInitScript(() => { localStorage.intro = '1'; localStorage.lg = 'ar'; }); await B.goto(url); await B.evaluate(() => CSTORE.whenReady);
 for (const [p, n] of [[A, 'Nico'], [B, 'Seba']]) await p.evaluate(n => { $('#nm').value = n; }, n);
 console.log(await A.evaluate(async () => { OFF = false; room = 'mano1'; let e = await post({ a: 'create', cfg: { div: 'ar1', fmt: 'copa', n: 2, legs: 1 } }); if (!e) e = await post({ a: 'pick', team: 'huracan' }); if (!e) start(); return e; }));
 console.log(await B.evaluate(async () => { OFF = false; room = 'mano1'; let e = await post({ a: 'join', cfg: {} }); if (!e) e = await post({ a: 'pick', team: 'sanlorenzo' }); if (!e) start(); return e; }));
 await L.sleep(1500); for (const [p, n] of [[A, 'a'], [B, 'b']]) await p.screenshot({ path: 'cap/mano0' + n + '.png' });
 for (let i = 0; i < 40; i++) { for (const p of [A, B]) await p.evaluate(() => { if (!document.querySelector('#drw').hidden) drawClose(); if (S && ['pre', 'lobby'].includes(S.phase) && S.me && !S.me.ready) post({ a: 'ready', v: true }); }); if (await A.evaluate(() => S.phase == 'm1')) break; await L.sleep(400); }
 console.log(await A.evaluate(() => S.phase)); await L.sleep(16000);
 for (const [p, n] of [[A, 'a'], [B, 'b']]) await p.screenshot({ path: 'cap/mano1' + n + '.png' });
 const C = await ctx.newPage(); await C.addInitScript(() => { localStorage.intro = '1'; });
 await C.route('**/api/ranking-mano', r => r.fulfill({ json: { enabled: true, minimo: 5, rows: [['dt_prueba1', 'huracan', 12, 10], ['dt_prueba2', 'almirantebrown', 9, 6], ['dt_prueba3', 'platense', 8, 5], ['dt_prueba4', 'chacarita', 6, 3], ['dt_prueba5', 'losandes', 5, 2]].map(([usuario, club, pj, g], i) => ({ usuario, club, pj, g, p: pj - g, pct: Math.round(g / pj * 1000) / 10, pos: i + 1 })) } }));
 await C.goto(url); await C.evaluate(() => CSTORE.whenReady); await C.evaluate(() => { goM('m10'); rankingMode('mano', false); }); await L.sleep(1500); await C.screenshot({ path: 'cap/ranking.png' });
 await fin(); })().catch(e => { console.log(String(e).slice(0, 400)); process.exit(1); });
