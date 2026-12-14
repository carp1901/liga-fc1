// Sonido en Chromium (WebAudio real, con AudioContext espiado): volúmenes de efectos y música en Ajustes (se guardan y
// migran el «silencio» viejo), música del menú con 8 temas de house reales (archivos en public/musica, loop sin corte,
// volumen parejo, solo en el menú) y qué suena en cada caso del partido: goles, roja, final, ovación, silbidos y cánticos.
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
    const pedidos = []; p.on('request', r => { if (/\/musica\//.test(r.url())) pedidos.push(r.url()); });
    ok(pedidos.length === 0, 'al cargar la página no se baja ningún archivo de música');
    await p.tap('h1.tt').catch(() => p.mouse.click(10, 10)); await p.waitForFunction(() => SND.musica, null, { timeout: 15000 }).catch(() => {});
    ok(await p.evaluate(() => SND.musica && SND.log.includes('musica')), 'con el primer toque arranca la música del menú');
    ok(pedidos.length === 1 && /musica\/house-u\.mp3$/.test(pedidos[0]), 'se baja solo la pista que suena (' + pedidos.map(u => u.split('/').pop()).join(', ') + ')');
    const f1 = await p.evaluate(() => SND._fuente);
    ok(await p.evaluate(() => SND.sonando === 'house-u') && f1 && f1.loop && Math.abs(f1.ini - .5) < 1e-6 && f1.fin > f1.ini + 55 && f1.dur >= f1.fin + .45, 'es una grabación real en loop: arranca con «House U» (loop de ' + (f1 ? (f1.fin - f1.ini).toFixed(2) : '?') + ' s dentro de un archivo de ' + (f1 ? f1.dur.toFixed(2) : '?') + ' s)');
    await p.waitForFunction(() => ['gol', 'silb', 'boo', 'uhh'].every(k => SND.listos.includes(k)), null, { timeout: 20000 }).catch(() => {});
    ok(await p.evaluate(() => ['gol', 'silb', 'boo', 'uhh'].every(k => SND.listos.includes(k))), 'se pre-renderizan el grito de gol, la silbatina, el abucheo y el lamento');
    ok(await p.evaluate(() => SND.silbidos >= 250), 'la lluvia de silbidos tiene ' + await p.evaluate(() => SND.silbidos) + ' silbidos');
    // Ajustes
    await p.click('#bset');
    const filas = await p.evaluate(() => [...document.querySelectorAll('#m40 .r2 b')].map(b => b.textContent));
    ok(filas.includes('Efectos') && filas.includes('Música') && !filas.includes('Estilo de música') && !filas.includes('Sonido'), 'Ajustes tiene «Efectos» y «Música» (sin selector de estilo: es todo house)');
    ok(await p.evaluate(() => ['vfx', 'vmu'].every(k => [...document.querySelectorAll('#m40 [data-pk=' + k + ']')].map(b => b.textContent).join('|') === 'Apagado|Bajo|Normal')), 'cada uno con Apagado / Bajo / Normal');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'sonido-ajustes.png') });
    await p.click('#m40 [data-pk=vmu][data-av="0"]'); await sleep(900);
    ok(await p.evaluate(() => !SND.musica && SND.mu === 0 && localStorage.vmu === '0'), 'Música «Apagado» corta la música y se guarda');
    await p.click('#m40 [data-pk=vmu][data-av="2"]'); await p.waitForFunction(() => SND.musica, null, { timeout: 15000 }).catch(() => {});
    ok(await p.evaluate(() => SND.musica && SND.mu === 2), 'Música «Normal» la vuelve a prender');
    ok(await p.evaluate(() => SND.sonando === 'lost'), 'cada vez que vuelve a sonar pasa al tema siguiente (ahora «' + await p.evaluate(() => SND.sonando) + '»)');
    await p.click('#m40 [data-pk=vfx][data-av="1"]');
    ok(await p.evaluate(() => SND.fx === 1 && localStorage.vfx === '1' && document.querySelector('#m40 [data-pk=vfx][data-av="1"]').classList.contains('on')), 'Efectos «Bajo» queda marcado y guardado');
    await p.reload(); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => SND.fx === 1 && SND.mu === 2), 'al recargar se mantienen los dos volúmenes');
    await p.evaluate(() => { localStorage.removeItem('vfx'); localStorage.removeItem('vmu'); localStorage.mute = '1'; });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => SND.fx === 0 && SND.mu === 0 && SND.muted), 'quien tenía el sonido en silencio sigue sin efectos ni música');
    await p.evaluate(() => { localStorage.vfx = '2'; localStorage.vmu = '1'; });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.tap('h1.tt').catch(() => {}); await p.waitForFunction(() => SND.listos.length >= 4, null, { timeout: 20000 }).catch(() => {});
    // 8 temas de house; cada uno suena, tiene el mismo volumen y pasa del final del loop al principio sin silencio
    const ps = await p.evaluate(() => SND.pistas);
    ok(ps.length === 8 && ps.every(x => x.seg > 55 && x.seg < 70), '8 temas de house con loops de 55 a 70 s (' + ps.map(x => x.nom).join(', ') + ')');
    const nivMed = [], vm = a => Math.min(...a.map((v, k, b) => Math.max(...b.slice(k, k + 4))).slice(0, -3));
    for (const x of ps) {
      await p.evaluate(id => SND._pista(id), x.id); await p.waitForFunction(id => SND.sonando === id, x.id, { timeout: 15000 }).catch(() => {}); await sleep(2000);
      const med = []; for (let k = 0; k < 40; k++) { await sleep(100); med.push(await p.evaluate(() => SND._nivel())); }
      nivMed.push(await p.evaluate(() => SND._fuente.rms)); const refMed = vm(med);   // nivel del loop entero (el archivo ya decodificado)
      await p.evaluate(() => SND._alFinal());
      const niv = []; for (let k = 0; k < 60; k++) { await sleep(100); niv.push(await p.evaluate(() => SND._nivel())); }
      const min = vm(niv.slice(2));   // máximo por ventana de 400 ms: un corte en el loop vaciaría la ventana entera
      ok(await p.evaluate(id => SND.sonando === id, x.id) && refMed > 0.005 && min >= refMed * .3, x.nom + ': suena y pasa del final del loop al principio sin silencio (mínimo por ventana en el cruce ' + min.toFixed(4) + ', en el medio ' + refMed.toFixed(4) + ')');
    }
    const dB = nivMed.map(v => 20 * Math.log10(v)), rango = Math.max(...dB) - Math.min(...dB);
    ok(rango < 3, 'volumen parejo: los 8 temas quedan dentro de ' + rango.toFixed(1) + ' dB entre sí (' + dB.map(v => v.toFixed(1)).join(', ') + ')');
    const e0 = errs.length; await p.evaluate(() => SND._musFalta('no-existe')); await sleep(2500);
    ok(await p.evaluate(() => !SND.musica && SND.log.includes('musica-falta-no-existe')) && errs.length === e0, 'si falta el archivo no suena nada y no hay errores');
    await p.evaluate(() => SND._pista(null));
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
    // cánticos contextuales (sin grabaciones todavía: versión sintetizada) — condiciones exactas, uno a la vez y sin repetir
    const cl = k => p.evaluate(k => SND.log.filter(x => x.startsWith('canto-' + k)).length, k), lib = () => p.evaluate(() => SND._libre());
    await p.evaluate(() => SND.ph('m1', 0, true)); await lib();
    let a0 = await cl('huevo'); await p.evaluate(() => SND.goal(0, [1, 0])); await sleep(4700);
    ok(await cl('huevo') === a0, '1-0: no suena «Ponga huevo»');
    await lib(); a0 = await cl('huevo'); await p.evaluate(() => SND.goal(0, [1, 1])); await sleep(4700);
    ok(await cl('huevo') === a0 + 1, 'gol del empate 1-1: «¡Ponga huevo que ganamos!»');
    await lib(); a0 = await cl('huevo'); await p.evaluate(() => SND.goal(0, [1, 1])); await sleep(4700);
    ok(await cl('huevo') === a0, 'el mismo empate repetido no vuelve a sonar');
    await lib(); a0 = await cl('huevo'); await p.evaluate(() => SND.goal(0, [2, 2])); await sleep(4700);
    ok(await cl('huevo') === a0 + 1, 'otro empate (2-2) sí suena');
    const fin = async (d, home) => { await lib(); await p.evaluate(() => SND.ph('m1', 0, true)); await p.evaluate(([d, h]) => SND.ph('fin', d, h), [d, home]); await sleep(1900); };
    let af = await cl('afano'), co = await cl('concha');
    await fin(3, true); ok(await cl('afano') === af + 1, 'gana por 3 exactos: «¡Es un afano, suspéndanlo!»'); af++;
    await fin(5, false); ok(await cl('afano') === af + 1, 'gana por 5 de visitante: también'); af++;
    await fin(2, true); ok(await cl('afano') === af && await cl('concha') === co, 'gana por 2: ningún cántico de goleada');
    await fin(-3, true); ok(await cl('concha') === co + 1, 'pierde por 3 exactos: «¡Jugadores, la concha de su madre!»'); co++;
    await fin(-4, false); ok(await cl('concha') === co + 1, 'pierde por 4: también'); co++;
    await fin(-2, true); ok(await cl('concha') === co && await cl('afano') === af, 'pierde por 2: ningún cántico de goleada');
    await lib(); ok(await p.evaluate(() => SND.canto('afano', 'prueba-1') === true && SND.canto('concha', 'prueba-2') === false), 'mientras suena un cántico no arranca otro encima');
    await lib(); ok(await p.evaluate(() => SND.canto('afano', 'prueba-1') === false), 'el mismo evento no suena dos veces');
    await p.evaluate(() => SND.ph('menu')); await lib(); let ca = await cl('campeon'); await p.evaluate(() => { SND.champ(); SND.champ(); }); await sleep(3200);
    ok(await cl('campeon') === ca + 1, 'campeón: «¡Dale campeón!» una sola vez aunque la escena se abra dos veces');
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
