// Modo historia en Chromium (celular y escritorio): entrar, elegir club, jugar, fecha libre, cerrar y reanudar, terminar,
// planteles que se bajan solo al abrir el torneo, sin conexión con aviso y reintento, y nada sumado a rankings ni al perfil. node test-ui-historicos.js
'use strict';
const F09 = (() => { const X = require('./public/desafio'), D = require('./public/data'); return Array.from({ length: 400 }, (_, i) => X.sumar('2027-01-01', i)).find(d => X.desafioDe(d, D).comp === 'h09'); })();   // un día en que el desafío es el Clausura 2009
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 45000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const hastaDe = p => c => p.evaluate(async c => { const f = eval(c), r = ENG.rooms[room]; ENG.CFG.fastWaits = true; clearInterval(r.timer); for (let t = 0; t < 400000 && !f(r); t++) { for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L' } } if (['pre', 'lobby'].includes(r.phase)) r.order.forEach(pid => { if (!r.pl[pid].bot) ENG.act({ a: 'ready', room, pid, v: true }) }); ENG.tickRoom(room); if (t % 100 === 0) await new Promise(res => setTimeout(res, 0)) } return f(r); }, c);
async function recorrido(browser, nom, op, id, club, real) {
  const ctx = await browser.newContext(op), p = await ctx.newPage(), errs = [], pedidos = [], posts = []; let corte = false;
  p.on('pageerror', e => errs.push(String(e))); p.on('request', q => { if (/\/historicos\//.test(q.url())) pedidos.push(q.url()); if (q.method() === 'POST' && /titulo|carrera|ranking/.test(q.url())) posts.push(q.url()); });
  await ctx.route('**/historicos/*.json*', r => corte ? r.abort() : r.continue());
  await p.addInitScript(() => { localStorage.intro = '1'; });
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
  ok(!pedidos.length, nom + ': al abrir el juego no se baja ningún plantel histórico');
  const L = await p.evaluate(() => { buildIntl(); buildCups(); return { intl: $('#cli').querySelectorAll('[data-cup]').length, hist: !!$('#cli').querySelector('[data-cup^=h]') || !!$('#cl').querySelector('[data-cup^=h7]') } });
  ok(L.intl === 2 && !L.hist, nom + ': no aparecen entre las copas internacionales ni las barriales');
  await p.click('#bof'); await p.click('[data-sn="0"]'); await p.evaluate(() => goM('m27')); await p.click('#bhist'); await p.waitForSelector('#m42:not([hidden])');
  corte = true; await p.click(`[data-hs="${id}"]`); await p.waitForSelector('#hser .hsre');
  ok(await p.evaluate(() => /No se pudieron cargar/.test($('#hser').textContent) && !$('#m42').hidden), nom + ': sin conexión avisa y ofrece reintentar');
  corte = false; await p.click('#hser .hsre'); await p.waitForSelector('#m43:not([hidden])');
  const g = await p.evaluate(() => ({ n: document.querySelectorAll('#hsg [data-hc]').length, t: document.querySelector('#hsg [data-hc]').textContent, an: document.documentElement.scrollWidth <= innerWidth }));
  ok(g.n === await p.evaluate(i => HST.de(i).ids.length, id) && /Campeón/.test(g.t) && g.an, nom + ': están todos los clubes, con su puesto real y sin desbordar');
  await p.click(`[data-hc="${id}_${club}"]`); await p.waitForFunction(() => S && S.phase === 'pre', null, { timeout: 15000 });
  ok(await p.evaluate(([i, c]) => S.me.team === i + '_' + c && S.me.sq.length >= 16 && !S.cfg.mix && CRS[S.me.team] === 'ok' && CIM[S.me.team].src.endsWith('/crests/' + c + '.png'), [id, club]), nom + ': arranca con su plantel y el escudo del club');
  await p.evaluate(() => openCard(1)); ok(await p.evaluate(() => { const t = $('#pcard').textContent; $('#pcard').remove(); return !/sin confirmar|Sin asignar|Potencial/i.test(t) }), nom + ': la ficha no muestra datos que no constan'); 
  const hasta = hastaDe(p); await hasta("r=>r.phase=='lobby'&&r.round==2"); await p.waitForFunction(() => { const c = careerGet()[0]; return c && /^2\//.test(c.txt) && SAVEDAT >= c.at }, null, { timeout: 15000 });   // guardado de verdad, sin depender de la velocidad de la máquina
  const tabla = await p.evaluate(() => JSON.stringify(ENG.rooms[room].table));
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.waitForTimeout(400);
  corte = true; await p.click('#bcont'); await p.waitForFunction(() => /No se pudieron cargar/.test($('#slm').textContent) && !$('#m8').hidden, null, { timeout: 10000 });
  ok(await p.evaluate(() => !S && /Modo historia/.test($('#slots').textContent)), nom + ': sin conexión no se reanuda con otro plantel: avisa');
  corte = false; await p.click('[data-sc="0"]'); await p.waitForFunction(() => S && S.phase, null, { timeout: 10000 });
  ok(await p.evaluate(([t, i]) => S.phase === 'lobby' && S.round === 2 && JSON.stringify(ENG.rooms[room].table) === t && DATA.squad(S.me.team).every(x => S.me.sq.some(y => y.n === x.n)), [tabla, id]), nom + ': se reanuda en la misma fecha, con la misma tabla y el mismo plantel');
  const libre = await p.evaluate(() => ENG.rooms[room].fx.filter(x => x.some(q => q.includes(null))).length);
  ok(libre === await p.evaluate(() => S.total), nom + ': una fecha libre por jornada (cantidad impar de clubes)');
  await hasta("r=>r.phase=='end'"); await p.waitForFunction(() => S && S.phase === 'end', null, { timeout: 15000 }); await p.waitForTimeout(700);
  const f = await p.evaluate(() => ({ t: titLine(S), pj: S.table.map(q => (q.w || 0) + (q.d || 0) + (q.l || 0)), txt: document.body.innerText, ch: (() => { const v = { ...S, champ: S.me.team }; const i = champInfo(v); return [i.title, i.season, !!i.dsf] })(), pend: [localStorage.pendTit || '', localStorage.pendCar || ''].join('') }));
  ok(/Terminaste [1-9]\d*\.º/.test(f.t) && f.t.includes(real) && f.txt.includes(real), nom + ': al final muestra tu puesto al lado del real');
  ok(/^Campeón del Torneo Metropolitano 19\d\d$/.test(f.ch[0]) && f.ch[1] === +('19' + id.slice(1)) && !f.ch[2], nom + ': el festejo y la carta llevan el torneo y el año');
  ok(!posts.length && !/h\d\d_/.test(f.pend), nom + ': nada se envía ni queda pendiente para rankings o perfil');
  ok(!errs.length, nom + ': sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}
// los demás torneos: abren, arrancan con su plantel y arman 19 fechas sin libre
async function otros(browser) {
  const p = await (await browser.newContext(devices['Pixel 5'])).newPage(), errs = []; p.on('pageerror', e => errs.push(String(e))); await p.addInitScript(() => { localStorage.intro = '1'; });
  for (const [id, club, fig] of [['h97', 'river', 'Enzo Francescoli'], ['h06', 'estudiantes', 'Juan Sebastián Verón'], ['h09', 'velez', 'Maximiliano Moralez']]) {
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => { goHome(); goM('m27') }); await p.click('#bhist'); await p.click(`[data-hs="${id}"]`); await p.waitForSelector('#m43:not([hidden])'); await p.click(`[data-hc="${id}_${club}"]`); await p.waitForFunction(() => S && S.phase === 'pre', null, { timeout: 15000 });
    ok(await p.evaluate(f => S.me.sq.some(x => x.n === f) && S.total === 19 && ENG.rooms[room].order.length === 20 && !ENG.rooms[room].fx.flat(2).includes(null), fig), id + ': arranca con ' + fig + ', 20 clubes y 19 fechas');
    ok(await p.evaluate(() => $('#hd h2').textContent.includes(HST.de(S.cfg.div).nombre)), id + ': el encabezado nombra el torneo con su año');
    ok(await p.evaluate(async i => { for (const c of HST.de(i).ids) { const im = await loadCrestImg(c); if (!im || !im.src.includes('/crests/' + HST.base(c) + '.')) return false; } return true; }, id), id + ': el diario y las tarjetas para compartir encuentran el escudo de todos los clubes');
  }
  ok(!errs.length, 'los otros tres torneos, sin errores de JavaScript' + (errs.length ? ': ' + errs[0] : ''));
}
// desafío del día con un campeonato histórico (3/1/2027: Clausura 2009): baja los planteles, 10 clubes, y se informa con el club de siempre
async function desafio(browser) {
  const c = await browser.newContext(devices['Pixel 5']); await c.addInitScript(f09 => { localStorage.intro = '1'; const N = Date, d = N.parse(f09 + 'T15:00:00Z') - N.now(); window.Date = class extends N { constructor(...a) { a.length ? super(...a) : super(N.now() + d); } static now() { return N.now() + d; } }; }, F09);
  const p = await c.newPage(), errs = [], env = []; p.on('pageerror', e => errs.push(String(e)));
  await p.route('**/api/auth/carrera', r => { env.push(JSON.parse(r.request().postData())); r.fulfill({ contentType: 'application/json', body: '{"ok":1}' }); });
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
  ok(/Clausura 2009.*10 clubes/.test(await p.textContent('#dsf')), 'desafío: la tarjeta ofrece el Clausura 2009 con 10 clubes');
  await p.route('**/historicos/h09.json*', r => r.abort()); await p.click('#dsfgo'); await p.waitForFunction(() => /No se pudieron cargar los planteles/.test(document.body.innerText)); await p.unroute('**/historicos/h09.json*');
  await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => goHome());
  await p.click('#dsfgo'); await p.waitForSelector('#pk [data-p="h09_velez"]', { timeout: 15000 });
  ok(await p.evaluate(() => document.querySelectorAll('#pk [data-p]').length === 20 && /Clausura 2009/.test($('#hd').textContent)), 'desafío: se elige entre los 20 clubes del torneo');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/historicos-desafio.png' });
  await p.click('#pk [data-p="h09_velez"]'); await p.waitForFunction(() => S && S.phase === 'pre', null, { timeout: 15000 });
  ok(await p.evaluate(() => { const r = ENG.rooms[room]; return r.order.length === 10 && S.total === 9 && S.cfg.mix === 1 && r.order.every(q => /^h09_/.test(r.pl[q].team)) && S.me.sq.some(x => x.n === 'Maximiliano Moralez'); }), 'desafío: 10 clubes, 9 fechas, planteles de 2009 parejos');
  await p.evaluate(() => { AUTH = { tok: 'x', usuario: 'Prueba' }; const r = ENG.rooms[room]; ENG.CFG.onCareer([{ uid: null, tid: 'pruebahist1', club: 'h09_velez', clubNombre: 'Vélez', comp: 'h09', fmt: 'liga1', n: 10, mix: 1, pos: 1, resultado: 'Campeón', campeon: true, pj: 9 }, { tid: 'pruebahist2', club: 'h09_velez', comp: 'h09', fmt: 'liga1', n: 20, mix: 0 }]); return r.tid; });
  await p.waitForTimeout(500);
  ok(env.length === 1 && env[0].club === 'velez' && env[0].desafio === F09, 'desafío: se informa una sola carrera, con el club de siempre; el modo historia no se informa');
  ok(!errs.length, 'desafío histórico sin errores de JavaScript' + (errs.length ? ': ' + errs[0] : ''));
}
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try { await Promise.all([recorrido(browser, 'celular', devices['Pixel 5'], 'h73', 'huracan', 'En 1973 Huracán salió campeón.'), recorrido(browser, 'escritorio', { viewport: { width: 1280, height: 800 } }, 'h80', 'argentinos', 'En 1980 Argentinos Jrs. salió 2.º.'), otros(browser), desafio(browser)]); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
