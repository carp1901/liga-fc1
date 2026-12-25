// Previa del próximo partido (Chromium): puestos y últimos cinco iguales a los de la tabla, copa, primera fecha, historial y «Estoy listo» a la vista.
// node test-ui-previa.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  // torneo suelto con k fechas jugadas (resultados sorteados que suman en la tabla del motor), detenido entre fechas
  const armar = async (p, cfg, club, k) => {
    await p.evaluate(async cfg => { if (room && ENG.rooms[room]) { clearInterval(ENG.rooms[room].timer); delete ENG.rooms[room]; } S = null; CAR = null; CUR = null; OFF = true; room = 'cpu' + Math.random().toString(36).slice(2, 7); await post({ a: 'create', off: 1, speed: 1, cfg }); start(); }, cfg);
    await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 8000 });
    await p.evaluate(async club => { await post({ a: 'pick', team: club }); await post({ a: 'rivals', random: 1 }); }, club);
    await p.waitForFunction(() => S && ['pre', 'lobby'].includes(S.phase) && S.next && S.me.team, null, { timeout: 8000 });
    await p.evaluate(k => { const r = ENG.rooms[room]; r.hist = r.hist || []; while (r.round < k) { r.hist[r.round] = r.fx[r.round].map(([a, b]) => { const x = Math.floor(Math.random() * 4), y = Math.floor(Math.random() * 4);
      const A = r.table[a], B = r.table[b]; A.pj++; B.pj++; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.g++; A.pts += 3; B.p++; } else if (x < y) { B.g++; B.pts += 3; A.p++; } else { A.e++; B.e++; A.pts++; B.pts++; } return { a, b, ga: x, gb: y, pen: '', d: { st: [[], []], xg: [0, 0], of: [0, 0], ev: [] } }; }); r.round++; }
      if (k) { r.phase = 'lobby'; r.ms = []; } r.t = 999; post({ a: 'pause', v: 1 }); }, k);
    await p.waitForFunction(k => S.round === k, k, { timeout: 5000 }); await sleep(300);
    await p.evaluate(() => { ['#drw', '#chm'].forEach(q => { const d = document.querySelector(q); if (d) d.hidden = true; }); render(); }); };
  const leer = p => p.evaluate(() => { const e = document.querySelector('.nxc.prv'); if (!e) return null; const b = [...document.querySelectorAll('#hd button')].find(x => /Estoy listo/.test(x.textContent)), r = b && b.getBoundingClientRect(), nav = document.querySelector('#nav,.nav,#tabs'), T = {};
    document.querySelectorAll('#tb .tbl tr[data-k]').forEach(x => T[x.dataset.k] = [x.children[0].textContent.match(/^\d*/)[0], x.querySelector('.u5') ? x.querySelector('.u5').innerHTML : '']);
    const L = S.next.h ? [S.me.team, S.next.o] : [S.next.o, S.me.team];
    return { t: e.innerText.replace(/\s+/g, ' '), lados: [...e.querySelectorAll('.prvc')].map((c, i) => { const s = c.querySelector('small'); return { n: c.querySelector('b').textContent === TM[L[i]].name, p: s && s.querySelector('span') ? s.querySelector('span').textContent : '', u: s && s.querySelector('.u5') ? s.querySelector('.u5').innerHTML : '', tb: T[L[i]] }; }), local: /Local/.test(e.textContent) === S.next.h, abajo: r ? r.bottom : null, alto: innerHeight, ancho: e.scrollWidth <= e.clientWidth + 1, h: Math.round(e.getBoundingClientRect().height) }; });
  const igual = l => l.every(x => x.n && x.tb && x.p === x.tb[0] + '.º' && x.u === x.tb[1]);
  try {
    for (const [nom, o] of [['chico', { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['escritorio', { viewport: { width: 1280, height: 800 } }]]) {
      const c = await browser.newContext(o); await c.addInitScript(() => { localStorage.guiaVista = '1'; localStorage.nm = 'Prueba'; }); const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      const foto = async n => { if (SHOTS) { await p.evaluate(() => goPg(1, true)).catch(() => {}); await sleep(450); await p.screenshot({ path: path.join(SHOTS, 'previa-' + nom + '-' + n + '.png') }); } };
      await armar(p, { div: 'ar2', fmt: 'liga1', n: 10 }, 'quilmes', 0); let d = await leer(p);
      ok(d && d.lados.every(x => x.n && !x.p && !x.u) && d.local, nom + ' · primera fecha: sin puestos ni últimos cinco («' + (d && d.t) + '»)'); await foto('primera');
      ok(d && d.abajo && d.abajo <= d.alto - (nom == 'chico' ? 56 : 0) && d.ancho, nom + ' · «Estoy listo» se ve sin deslizar (termina en ' + (d && Math.round(d.abajo)) + ' de ' + (d && d.alto) + ', tarjeta de ' + (d && d.h) + ' px)');
      await armar(p, { div: 'ar2', fmt: 'liga1', n: 10 }, 'quilmes', 3); d = await leer(p);
      ok(d && igual(d.lados) && d.local && !/Historial/.test(d.t), nom + ' · liga: puestos y últimos cinco como en la tabla («' + (d && d.t) + '»)'); await foto('liga');
      ok(d && d.abajo && d.abajo <= d.alto - (nom == 'chico' ? 56 : 0), nom + ' · entre fechas también se ve «Estoy listo» (' + (d && Math.round(d.abajo)) + ')');
      await armar(p, { div: 'ar2', fmt: 'copa', n: 8, legs: 1 }, 'quilmes', 0); d = await leer(p);
      ok(d && /cuartos de final/i.test(d.t) && d.lados.every(x => x.n && !x.p && !x.u), nom + ' · copa: la ronda en lugar del puesto («' + (d && d.t) + '»)'); await foto('copa');
      // carrera con historial, clásico y el menú de tablas en otra vista
      const cr = await p.evaluate(async () => { OFF = true; CUR = { slot: 1 }; CAR = ENG.realNew({ lg: 'ar', me: { club: 'platense' } }); await cxSeason(); post({ a: 'pause', v: 1 }); await new Promise(r => setTimeout(r, 600)); ['#drw'].forEach(q => { const d = document.querySelector(q); if (d) d.hidden = true; });
        const o = S.next.o, yo = S.me.team; CAR.hh = { [[yo, o].sort().join('|')]: yo < o ? [6, 3, 1, 2, 9, 7, ''] : [6, 2, 1, 3, 7, 9, ''] }; TV = 'y'; render(); const t = document.querySelector('.nxc.prv').innerText.replace(/\s+/g, ' '), conserva = TV === 'y'; TV = 0; return { t, conserva }; });
      ok(/Historial: 3 G · 1 E · 2 P/.test(cr.t) && cr.conserva, nom + ' · carrera: historial desde tu lado («' + cr.t + '») y no cambia la tabla elegida'); await foto('carrera');
      const lib = await p.evaluate(() => { const n = S.next; S.next = { o: null }; const t = prvHTML(S, S.me); S.next = n; return t; });
      ok(/Descansás/.test(lib) && !/undefined/.test(lib), nom + ' · fecha libre: avisa que descansás');
      // puestos con filtro de rendimiento puesto: la previa sigue mostrando la tabla general
      const f = await p.evaluate(() => { const a = document.querySelector('.nxc.prv').innerHTML; LC = 'l'; render(); const b = document.querySelector('.nxc.prv').innerHTML; LC = 'g'; return a === b; });
      ok(f, nom + ' · el filtro Local/Visitante de la tabla no cambia la previa');
      // carreras: cada torneo (Apertura y Clausura, y los de Uruguay) usa su propia tabla
      for (const [lg, club, R] of nom == 'chico' ? [['ar', 'platense', [7, 15, 17]], ['uy', 'uy_danubio', [5, 12]], ['uy', 'uy_penarol', [5, 12, 18, 26]]] : [['ar', 'quilmes', [2, 6, 9, 13]]]) {
        await p.evaluate(async ([lg, club]) => { if (ENG.rooms[room]) { clearInterval(ENG.rooms[room].timer); delete ENG.rooms[room]; } S = null; OFF = true; CUR = { slot: 1 }; CAR = ENG.realNew({ lg, me: { club } }); await cxSeason(); await new Promise(r => setTimeout(r, 500)); post({ a: 'pause', v: 1 }); }, [lg, club]);
        for (const n of R) {
          await p.evaluate(n => { const r = ENG.rooms[room], uy = r.cfg.uy, cortes = uy == 2 ? [8, 23] : uy ? [15, 23] : r.cfg.uy2 ? [8] : r.cfg.seg ? [r.cfg.seg[0]] : []; r.hist = r.hist || []; ['cp', 'lib', 'sud', 'po'].forEach(k => { CAR[k] = null; });
            while (r.round < n) { const fin = uy && r.round == (uy == 2 ? 7 : 22); r.hist[r.round] = (r.fx[r.round] || []).filter(x => x[0] && x[1]).map(([a, b]) => { const x = Math.floor(Math.random() * 4), y = Math.floor(Math.random() * 4), A = r.table[a], B = r.table[b]; if (!fin) { A.pj++; B.pj++; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.g++; A.pts += 3; B.p++; } else if (x < y) { B.g++; B.pts += 3; A.p++; } else { A.e++; B.e++; A.pts++; B.pts++; } } return { a, b, ga: x, gb: y, pen: '', d: { st: [[], []], xg: [0, 0], of: [0, 0], ev: [] } }; }); r.round++; if (cortes.includes(r.round)) (r.segT = r.segT || []).push(JSON.parse(JSON.stringify(r.table))); }
            r.phase = 'lobby'; r.ms = []; r.t = 999; post({ a: 'pause', v: 1 }); }, n);
          await p.waitForFunction(n => S.round === n, n, { timeout: 5000 }); await sleep(200);
          const e = await p.evaluate(() => { ['#drw', '#chm', '#barc'].forEach(q => { const d = document.querySelector(q); if (d) d.hidden = true; }); barraTick = mkTick = () => {}; BARRA = null; /* los eventos al azar de la carrera (barra, ofertas) ocupan la pantalla: acá no se prueban */ if (CAR.dir) CAR.dir.ofertas = []; TV = 0; UVV = null; ZV = 'm'; delete cache['#tb']; render(); return { tit: (document.querySelector('#tb h2') || {}).textContent, sig: S.next && S.next.o }; });
          if (!e.sig) { ok(await p.evaluate(() => /Descansás|^$/.test((document.querySelector('.nxc') || {}).textContent || '')), nom + ' · ' + club + ' fecha ' + n + ': sin rival en esa fecha'); continue; }
          const d = await leer(p);
          if (d && lg == 'ar' && club == 'quilmes') { const z = await p.evaluate(() => { const T = {}; ['m', 'z0', 'z1'].forEach(x => { ZV = x; delete cache['#tb']; render(); const l = document.querySelector('#tb h2').textContent.match(/Zona ([AB])/)[1]; document.querySelectorAll('#tb .tbl tr[data-k]').forEach(q => T[TM[q.dataset.k].name] = [q.children[0].textContent.match(/^\d*/)[0], q.querySelector('.u5').innerHTML, l]); }); ZV = 'm'; return [...document.querySelectorAll('.prvc')].map(c => T[c.querySelector('b').textContent]); });
            const cruz = z[0][2] !== z[1][2]; ok(d.lados.every((x, i) => x.p === z[i][0] + '.º' + (cruz ? ' Zona ' + z[i][2] : '') && x.u === z[i][1]), nom + ' · Primera Nacional por zonas (fecha ' + n + '): cada uno con el puesto de su zona («' + d.t + '»)'); continue; }
          ok(d && d.lados.every(x => x.n && (x.tb ? (x.p ? x.p === x.tb[0] + '.º' && x.u === x.tb[1] : !/class="[gep]/.test(x.tb[1])) : !x.p)), nom + ' · ' + club + ', ' + e.tit + ' (fecha ' + n + '): igual que la tabla («' + (d && d.t) + '»)' + (d ? '' : ' sin previa'));
        }
        await foto(lg);
      }
      await c.close();
    }
    ok(!errs.length, 'sin errores de página' + (errs.length ? ': ' + errs[0] : ''));
  } catch (e) { ok(false, 'excepción: ' + e.stack); } finally { await browser.close(); srv.kill(); }
  console.log(fails ? 'FALLARON ' + fails : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
