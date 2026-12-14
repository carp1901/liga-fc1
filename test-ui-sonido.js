// Sonido en Chromium (WebAudio real, con AudioContext espiado): volúmenes de efectos y música en Ajustes (se guardan y
// migran el «silencio» viejo), música del menú generada por código (solo en el menú, se corta en el partido) y qué
// suena en cada caso del partido: gol a favor y en contra, roja, perdiendo de local al final, ovación y silbidos.
// node test-ui-sonido.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), errs = [];
    // espía: cuenta los osciladores por tipo para saber qué se sintetizó de verdad
    await ctx.addInitScript(() => {
      window.__osc = {}; const A = window.AudioContext, f = A.prototype.createOscillator;
      A.prototype.createOscillator = function () { const o = f.call(this), st = Object.getOwnPropertyDescriptor(OscillatorNode.prototype, 'type'); let t = 'sine'; Object.defineProperty(o, 'type', { get: () => t, set: v => { t = v; st.set.call(o, v); window.__osc[v] = (window.__osc[v] || 0) + 1; } }); return o; };
      try { localStorage.intro = '1'; } catch (e) {}
    });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => SND.fx === 2 && SND.mu === 1 && !SND.musica), 'por defecto: efectos en «Normal», música en «Bajo» y nada suena antes del primer toque');
    await p.tap('h1.tt').catch(() => p.mouse.click(10, 10)); await sleep(1200);
    ok(await p.evaluate(() => SND.musica && SND.log.includes('musica')), 'con el primer toque arranca la música del menú');
    const o1 = await p.evaluate(() => ({ ...window.__osc }));
    ok((o1.sawtooth || 0) >= 10, 'la música se genera con osciladores (sierras: ' + (o1.sawtooth || 0) + ')');
    ok(await p.evaluate(() => SND.estilo === 'v' && SND.sonando === 'house'), 'por defecto el estilo es «Variado» y arranca con house');
    await p.waitForFunction(() => ['gol', 'silb', 'boo', 'uhh'].every(k => SND.listos.includes(k)), null, { timeout: 20000 }).catch(() => {});
    ok(await p.evaluate(() => ['gol', 'silb', 'boo', 'uhh'].every(k => SND.listos.includes(k))), 'se pre-renderizan el grito de gol, la silbatina, el abucheo y el lamento');
    ok(await p.evaluate(() => SND.silbidos >= 250), 'la lluvia de silbidos tiene ' + await p.evaluate(() => SND.silbidos) + ' silbidos');
    // Ajustes
    await p.click('#bset');
    const filas = await p.evaluate(() => [...document.querySelectorAll('#m40 .r2 b')].map(b => b.textContent));
    ok(filas.includes('Efectos') && filas.includes('Música') && filas.includes('Estilo de música') && !filas.includes('Sonido'), 'Ajustes tiene «Efectos», «Música» y «Estilo de música»');
    ok(await p.evaluate(() => [...document.querySelectorAll('#m40 [data-pk=vest]')].map(b => b.textContent).join('|') === 'Variado|House|Cumbia|Tango'), 'estilos: Variado / House / Cumbia / Tango');
    for (const e of ['cumbia', 'tango', 'house']) { await p.click('#m40 [data-pk=vest][data-av=' + e + ']'); await sleep(1500); const r = await p.evaluate(() => ({ e: SND.estilo, s: SND.sonando, ls: localStorage.vest })); ok(r.e === e && r.s === e && r.ls === e, 'elegir «' + e + '» lo hace sonar y se guarda'); }
    await p.click('#m40 [data-pk=vest][data-av=v]'); await sleep(1500); const v1 = await p.evaluate(() => SND.sonando); await p.evaluate(() => SND.setEstilo('v')); await sleep(1500); const v2 = await p.evaluate(() => SND.sonando);
    ok(v1 && v2 && v1 !== v2, 'Variado cambia de estilo cada vez que vuelve a sonar (' + v1 + ' → ' + v2 + ')');
    ok(await p.evaluate(() => ['vfx', 'vmu'].every(k => [...document.querySelectorAll('#m40 [data-pk=' + k + ']')].map(b => b.textContent).join('|') === 'Apagado|Bajo|Normal')), 'cada uno con Apagado / Bajo / Normal');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sonido-ajustes.png') });
    await p.click('#m40 [data-pk=vmu][data-av="0"]'); await sleep(900);
    ok(await p.evaluate(() => !SND.musica && SND.mu === 0 && localStorage.vmu === '0'), 'Música «Apagado» corta la música y se guarda');
    await p.click('#m40 [data-pk=vmu][data-av="2"]'); await sleep(900);
    ok(await p.evaluate(() => SND.musica && SND.mu === 2), 'Música «Normal» la vuelve a prender');
    await p.click('#m40 [data-pk=vfx][data-av="1"]');
    ok(await p.evaluate(() => SND.fx === 1 && localStorage.vfx === '1' && document.querySelector('#m40 [data-pk=vfx][data-av="1"]').classList.contains('on')), 'Efectos «Bajo» queda marcado y guardado');
    await p.reload(); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => SND.fx === 1 && SND.mu === 2), 'al recargar se mantienen los dos volúmenes');
    await p.evaluate(() => { localStorage.removeItem('vfx'); localStorage.removeItem('vmu'); localStorage.mute = '1'; });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => SND.fx === 0 && SND.mu === 0 && SND.muted), 'quien tenía el sonido en silencio sigue sin efectos ni música');
    await p.evaluate(() => { localStorage.vfx = '2'; localStorage.vmu = '1'; });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.tap('h1.tt').catch(() => {}); await p.waitForFunction(() => SND.listos.length >= 4, null, { timeout: 20000 }).catch(() => {});
    // casos del partido (llamando al módulo como lo hace el partido)
    const caso = async (fn, k) => p.evaluate(([f, k]) => { const n = SND.log.length; (0, eval)(f); const L = SND.log; return L.slice(Math.max(0, n - 1)).includes(k) || L[L.length - 1] === k; }, [fn, k]);
    await p.evaluate(() => SND.ph('m1', 0, true)); await sleep(300);
    ok(await p.evaluate(() => !SND.musica), 'al empezar el partido se corta la música');
    ok(await caso('SND.goal(0)', 'gol-pre'), 'gol a favor: el grito de gol de toda la tribuna (pre-renderizado)');
    ok(await caso('SND.goal(1)', 'silbatina-pre') && await p.evaluate(() => SND.log.includes('gol-en-contra')), 'gol en contra: lamento y lluvia de silbidos');
    ok(await caso("SND.on('red',0)", 'abucheo-roja'), 'roja para tu equipo: abucheo');
    ok(await caso("SND.on('red',1)", 'festejo-roja'), 'roja para el rival: festejo corto');
    ok(await caso('SND.st(60,-1,true)', 'x') === false && await caso('SND.st(75,-1,false)', 'x') === false, 'perdiendo antes del 70 o de visitante: la tribuna no cambia');
    ok(await caso('SND.st(75,-1,true)', 'murmullo'), 'perdiendo de local después del 70: murmullo nervioso');
    ok(await caso('SND.ph("fin",-1,true)', 'silbidos-final'), 'final perdiendo de local: silbidos');
    await p.evaluate(() => SND.ph('m2', 0, false));
    ok(await caso('SND.ph("fin",2,false)', 'ovacion'), 'final ganando: ovación');
    await p.evaluate(() => SND.ph('m2', 0, false));
    ok(await p.evaluate(() => { const n = SND.log.length; SND.ph('fin', 0, true); return SND.log.length === n; }), 'empate: solo el silbato');
    // partido de verdad: en la pantalla de juego la música no suena
    await p.evaluate(() => { SND.ph('menu'); dsfPlay(); });
    await p.waitForSelector('#pk [data-p]', { timeout: 15000 }); await p.evaluate(() => document.querySelector('#pk [data-p]').click());
    await p.waitForFunction(() => S && S.phase !== 'pick', null, { timeout: 20000 }); await sleep(1500);
    ok(await p.evaluate(() => !$('#gm').hidden && !SND.musica), 'en la pantalla del torneo (' + await p.evaluate(() => S.phase) + ') la música del menú no suena');
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => exitGm())]); await p.evaluate(() => CSTORE.whenReady); await p.tap('h1.tt').catch(() => {}); await sleep(1200);
    ok(await p.evaluate(() => $('#gm').hidden && SND.musica), 'al salir al menú (se recarga) la música vuelve con el primer toque');
    ok(!errs.length, 'sin errores de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
