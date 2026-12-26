// Sala online de 8 con servidor real: botones de arriba tocables, primera fecha compacta, lista de listos, resumen de tarjetas y saque único. node test-ui-sala-online.js
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process');
const PORT = 8600 + process.pid % 300, U = 'http://127.0.0.1:' + PORT + '/', sleep = t => new Promise(r => setTimeout(r, t));
let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };

// 1) motor: ritmo y entretiempo propio (ver más abajo) y saque: la primera vista de cada tiempo ya trae la grabación del 2D (si no, la página saca por su cuenta y el saque se ve dos veces)
{ const E = require('./public/engine'); Object.assign(E.CFG, { offline: false, externalClock: true, auth2dServer: true, Sim: require('./public/sim2d').Sim });
  { const P = E.CFG.Sim.prototype, mu = P.muerta; P.muerta = function () { const x = mu.call(this); this.presu = (this.presu || 0) + (x ? 1 / this.deadV : 1); return x; }; }   // la pelota parada se arma deadV veces más rápido: cada paso cuenta por el tiempo que ocupa
  const pid = ['a1', 'a2'], sin = [], vistos = new Set(); let R;
  E.act({ a: 'create', pid: 'a1', name: 'Uno', room: 'saque', cfg: { div: 'ar2', fmt: 'liga1', n: 4 } }); E.act({ a: 'join', pid: 'a2', name: 'Dos', room: 'saque' }); E.act({ a: 'join', pid: 'a3', name: 'Tres', room: 'saque' }); E.act({ a: 'join', pid: 'a4', name: 'Cuatro', room: 'saque' });
  E.listen('saque', 'a1', v => { if (['m1', 'm2'].includes(v.phase) && !vistos.has(v.phase)) { vistos.add(v.phase); const m = v.ms.find(x => x.a === v.me.team || x.b === v.me.team); if (!m || !m.sj) sin.push(v.phase); } });
  ['quilmes', 'ferro', 'almagro', 'temperley'].forEach((t, i) => E.act({ a: 'pick', pid: 'a' + (i + 1), room: 'saque', team: t })); R = E.rooms.saque; clearInterval(R.timer);
  for (let i = 1; i < 5; i++) E.act({ a: 'ready', room: 'saque', pid: 'a' + i, v: true });
  for (let t = 0; t < 400 && !vistos.has('m2'); t++) { for (const m of R.ms || []) if (m.pend) { m.pend.sh = m.pend.sh || (m.pend.kind ? '-' : 'C'); m.pend.dv = m.pend.dv || (m.pend.kind ? '-' : 'L'); } E.tickRoom('saque'); }
  ok(vistos.size === 2 && !sin.length, 'el 2D del servidor llega con la primera vista de cada tiempo' + (sin.length ? ' (falta en ' + sin + ')' : '')); }

// 2) motor: el 2D del servidor avanza al ritmo del offline (66 pasos por segundo × velocidad), espera la repetición del gol y cada uno pasa a su entretiempo sin esperar a los demás
{ const E = require('./public/engine'), now0 = Date.now; let now = 1.7e12; Date.now = () => now; const mal = [], T = ['quilmes', 'ferro', 'almagro', 'temperley']; let propio = 0, colgado = 0, addDist = 0, goles = 0, pausas = 0;
  for (const spd of [.5, 1, 1.5, 2, 3, 5]) for (let v = 0; v < 1; v++) { const c = 'rit' + v + String(spd).replace('.', 'x'), vs = {};
    T.forEach((t, i) => { E.act({ a: i ? 'join' : 'create', room: c, pid: 'r' + i, name: 'R' + i, cfg: { div: 'ar2', fmt: 'liga1', n: 4 } }); E.listen(c, 'r' + i, x => { vs[i] = x; }); }); T.forEach((t, i) => E.act({ a: 'pick', room: c, pid: 'r' + i, team: t }));
    const r = E.rooms[c]; clearInterval(r.timer); r.spd = r.spdW = spd; T.forEach((t, i) => E.act({ a: 'ready', room: c, pid: 'r' + i, v: true })); let pasos = 0, ms = 0;
    for (let g = 0; g < 3000 && r.phase !== 'fin'; g++) { const dt = Math.max(250, 1000 / spd) + 60; now += dt; r.tk = dt * spd / 1000;
      const a = (r.ms || []).map(m => [m.sim, m.sim && m.sim.n, m.rh > 0, m]); E.tickRoom(c); for (const [s, n, h, m] of a) { const pres = s ? s.presu || 0 : 0; if (s) s.presu = 0; if (s && !h && s.n > n) { pasos += pres; ms += dt; } else if (s && s.n !== n) mal.push('no esperó la repetición'); if (!h && m.rh > 0) pausas++; }
      if (r.phase === 'm1') for (const m of r.ms) if (m.halfDone) { const i = +m.a.slice(1); if (vs[i].phase === 'ht') propio++; else colgado++; }
      if (r.ms && r.ms.every(m => m.limit) && r.phase === 'm1' && new Set(r.ms.map(m => m.limit)).size > 1) addDist++; }
    if (r.phase !== 'fin') mal.push('x' + spd + ' no terminó'); if (Math.abs(pasos / ms * 1000 / (66 * spd) - 1) > .05) mal.push('x' + spd + ': ' + (pasos / ms * 1000).toFixed(0) + ' pasos/s'); goles += r.ms.reduce((s, m) => s + m.ga + m.gb, 0); E.removeRoom(c); }
  Date.now = now0;
  ok(!mal.length, 'el 2D del servidor va al ritmo del offline en las seis velocidades ' + mal.slice(0, 3)); ok(propio > 0 && !colgado && !addDist, 'quien termina el primer tiempo pasa a su entretiempo y el descuento es común (' + propio + ' vistas)'); ok(pausas > 0 && pausas <= goles, 'el partido espera la repetición de los goles (' + pausas + ' de ' + goles + ')'); }

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT, DATABASE_URL: '', SERVER_2D: '1' }, stdio: 'ignore' }), b = await chromium.launch();
  try {
    for (let i = 0; i < 40; i++) { if (await fetch(U).then(r => r.ok, () => false)) break; await sleep(150); }
    const p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.nm = 'Lucía'; localStorage.intro = '1'; }); await p.goto(U);
    const toca = () => p.evaluate(() => ['#gear', '#fsb'].every(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && e.contains(h); }));
    await p.evaluate(async () => {
      const c = 'cb' + Math.random().toString(36).slice(2, 7), N = ['Fede', 'Caro', 'Nahuel', 'Romina', 'Tincho', 'Agus', 'Maximiliano']; document.querySelector('#nm').value = 'Lucía';
      await post({ a: 'create', room: c, cfg: { div: 'ar2', fmt: 'liga1', n: 8 } }); room = c; start();
      window.J = N.map((name, i) => b => fetch('/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: c, pid: 'otro-' + c + i, name, ...b }) }).then(r => r.json()));
      for (const j of J) await j({ a: 'join' });
    });
    await p.waitForFunction(() => S && S.phase === 'pick' && S.pls.length === 8); await sleep(300);
    ok(await toca(), 'sala de espera: Ajustes y Pantalla completa reciben el toque');
    // el foro va arriba en el lobby (debajo del encabezado y antes de la sala de espera), sin perder lo escrito cuando se actualiza la sala
    await p.fill('#ci', 'hola a to'); await p.evaluate(async () => { await J[0]({ a: 'chat', text: 'buenas' }); }); await sleep(500);
    const fo = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(); return { enc: y('#hd .lt').bottom <= y('#fr').top, sala: y('#fr').bottom <= y('#hd .lb-w').top, alto: y('#fr').height < 240, v: $('#ci').value, f: document.activeElement === $('#ci') }; });
    ok(fo.enc && fo.sala && fo.alto && fo.v === 'hola a to' && fo.f, 'el foro va arriba en el lobby y no pierde lo que se está escribiendo ' + JSON.stringify(fo)); await p.fill('#ci', '');
    await p.click('#gear'); ok(await p.evaluate(() => !document.querySelector('#gearm').hidden && document.querySelector('#gearm').offsetHeight > 0), 'el engranaje abre los ajustes'); await p.click('#gear');
    await p.evaluate(async () => { const T = ['quilmes', 'colegiales', 'maipu', 'ferro', 'temperley', 'midland', DATA.DIVS.find(d => d.id === 'ar2').teams.map(t => t.id).find(t => !['quilmes', 'colegiales', 'maipu', 'ferro', 'temperley', 'midland', 'almagro'].includes(t))]; for (let i = 0; i < 7; i++) await J[i]({ a: 'pick', team: T[i] }); await post({ a: 'pick', team: 'almagro' }); });
    await p.waitForFunction(() => S.phase === 'pre'); await sleep(200); ok(await p.evaluate(() => document.querySelector('#fr').closest('.stkfr') && document.querySelector('#fr').getBoundingClientRect().top >= document.querySelector('#pl').getBoundingClientRect().bottom), 'al empezar el torneo el foro vuelve debajo de la cancha'); for (const i of [0, 2, 3, 6]) await p.evaluate(i => J[i]({ a: 'ready', v: true }), i); await p.waitForFunction(() => S.ready.filter(Boolean).length === 4); await sleep(400);
    const l = await p.evaluate(() => ({ lb: !!document.querySelector('#hd .lb-w'), n: document.querySelectorAll('.rdl .rdc').length, ok: document.querySelectorAll('.rdl .rdc.ok .rdk').length, t: document.querySelector('.rdh').textContent, alto: document.querySelector('.rdw').offsetHeight, kick: document.querySelectorAll('.rdl [data-kick]').length, ph: document.querySelectorAll('#hd [data-phg]').length, ancho: document.documentElement.scrollWidth <= innerWidth }));
    ok(!l.lb && l.n === 8 && l.ok === 4 && l.t === '4 de 8 listos', 'primera fecha: lista compacta con 4 de 8 listos ' + JSON.stringify(l));
    ok(l.alto < 190 && l.ancho && l.kick === 0 && l.ph === 0, 'ocupa poco, entra a lo ancho y sin filosofía (se elige solo en la sala de espera)');
    if (process.env.CAP) await p.screenshot({ path: process.env.CAP });
    await p.click('.rdkb'); await p.waitForFunction(() => document.querySelectorAll('.rdl [data-kick]').length === 7); await p.click('.rdl [data-kick="2"]'); ok(/Caro/.test(await p.textContent('.lb-sh')), 'el anfitrión puede expulsar, con confirmación'); await p.click('.lb-sh [data-kc]'); await p.click('.rdkb');
    ok(await toca(), 'primera fecha: los botones de arriba reciben el toque');
    const r = await p.evaluate(() => { const a = MXC; MXC = { k: '', l: [], ids: new Set() }; const d = document.createElement('div'); d.innerHTML = rsmHTML({ gev: [{ id: 1, k: 'fk', m: 21, t: 1, n: 'Pateador', fn: 'Amonestado', cd: 'y', cs: 0 }, { id: 2, k: 'fk', x: 'g', m: 30, t: 1, n: 'Pateador', fn: 'Otro', cd: 'y', cs: 0 }, { id: 3, k: 'pen', m: 40, t: 0, n: 'Penalero', fn: 'Rival', cd: 'r', cs: 1 }] }); MXC = a; return [...d.querySelectorAll('.rsm div')].map(x => [...x.children].map(c => c.textContent.trim()).join('|')); });
    ok(JSON.stringify(r) === JSON.stringify(["21' Amonestado|", "|Pateador 30'", "30' Otro|", "|Rival 40'"]), 'el resumen muestra al amonestado en su equipo, no a quien patea ' + JSON.stringify(r));
    ok(!errs.length, 'sin errores en la página ' + errs.slice(0, 2));
  } finally { await b.close(); srv.kill(); }
  console.log(f ? f + ' FALLAS' : 'Todo OK'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('FALLA ' + e.message); process.exit(1); });
