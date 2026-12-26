// Sala privada con dos personas: se recupera sola si la conexión queda muda, y ENTRETIEMPO y FINAL salen recién con los equipos en el vestuario. node test-ui-final-online.js
'use strict';
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http');
const PORT = 8300 + process.pid % 250, PX = PORT + 260, sl = t => new Promise(r => setTimeout(r, t)); let f = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) f++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '', SERVER_2D: '1' }, stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise((res, rej) => { srv.stdout.on('data', d => /localhost/.test(d) && res()); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  let mudo = false; const px = http.createServer((q, s) => { const r = http.request({ port: PORT, path: q.url, method: q.method, headers: q.headers }, a => { let m = 0; s.writeHead(a.statusCode, a.headers); a.on('data', d => { if (mudo && q.url.startsWith('/ev')) m = 1; if (!m) s.write(d); }); a.on('end', () => s.end()); }); r.on('error', () => s.end()); s.on('close', () => r.destroy()); q.pipe(r); }).listen(PX);
  const b = await chromium.launch(), er = [], mk = async (n, port) => { const p = await (await b.newContext({ viewport: { width: 1100, height: 760 } })).newPage(); p.on('pageerror', e => er.push(e.message)); await p.goto('http://127.0.0.1:' + port + '/'); await p.waitForFunction(() => typeof enter === 'function' && window.SIM2D); await p.evaluate(n => { $('#nm').value = n; }, n); return p; };
  try {
    const [A, B] = await Promise.all([mk('Ana', PX), mk('Beto', PORT)]);
    await A.evaluate(() => { $('#cdc').value = 'finonline'; $('#np').innerHTML += '<option value=2>'; $('#np').value = 2; return enter('create'); }); await A.waitForFunction(() => S && S.n === 1); await sl(2500);
    mudo = true; await sl(2200); mudo = false; await B.evaluate(() => { $('#cd').value = 'finonline'; return enter('join'); }); await B.waitForFunction(() => S && S.n === 2);
    ok(await A.evaluate(() => S.n) === 1, 'con la conexión muda la pantalla queda vieja (se reproduce el congelamiento)');
    ok(await A.waitForFunction(() => S && S.n === 2, null, { timeout: 12000 }).then(() => true, () => false), 'la sala se reconecta sola, sin refrescar');
    for (const p of [A, B]) await p.evaluate(() => { window.LGT = []; let k = ''; const t = () => { requestAnimationFrame(t); if (!S) return; const o = $('#ov'), x = o.hidden ? '' : o.innerText, c = /ENTRETIEMPO/.test(x) ? 'HT' : /EQUIPO DE/.test(x) ? 'AWD' : /FINAL/i.test(x) ? 'FIN' : /GOOOL/.test(x) ? 'GOL' : '', E = SIM.endScene, q = S.phase + '|' + c + '|' + (E ? E.done ? 'vest' : 'camina' : 'juega') + '|' + (rpBusy() ? 1 : 0); if (q !== k) { k = q; LGT.push([performance.now(), S.phase, c, E ? E.done ? 'vest' : 'camina' : 'juega', rpBusy()]); } }; t(); });
    await A.evaluate(() => post({ a: 'pick', team: 'ferro' })); await B.evaluate(() => post({ a: 'pick', team: 'quilmes' })); await A.waitForFunction(() => S.phase === 'pre'); await A.evaluate(() => post({ a: 'speed', v: 5 })); await Promise.all([A, B].map(p => p.evaluate(() => post({ a: 'ready', v: true }))));
    await A.waitForFunction(() => S.phase === 'end' || S.phase === 'lobby' || LGT.some(x => x[2] === 'AWD') || S.phase === 'psel', null, { timeout: 150000 });
    for (const [n, p] of [['Ana', A], ['Beto', B]]) { const L = await p.evaluate(() => LGT), mal = L.filter(x => (x[2] === 'HT' || x[2] === 'FIN') && (x[3] !== 'vest' || x[4])).filter(x => x[1] !== 'm2' || x[2] !== 'HT'); ok(L.some(x => x[2] === 'HT') && L.some(x => x[2] === 'FIN') && !mal.length, n + ': ENTRETIEMPO y FINAL salen con los equipos en el vestuario ' + JSON.stringify(mal.slice(0, 3)));
      const i = L.findIndex(x => x[2] === 'HT'), j = L.findIndex((x, k) => k > i && x[2] !== 'HT'), d = (L[j][0] - L[i][0]) / 1000; ok(d > 5.5 && d < 10, n + ': el cartel del entretiempo dura ' + d.toFixed(1) + ' s'); }
    ok(!er.length, 'sin errores en la página ' + er.slice(0, 2));
  } finally { await b.close(); px.close(); srv.kill(); }
  console.log(f ? 'FALLAS: ' + f : 'Todo OK'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('FALLA ' + e.message); process.exit(1); });
