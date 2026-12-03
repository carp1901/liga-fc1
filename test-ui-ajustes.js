// Rediseño de menús (etapa 1) en Chromium: paleta por defecto y elegida en Ajustes (persiste y cambia el acento del juego),
// ajustes de vibración / velocidad inicial / repetición / movimiento, barra superior de las pantallas internas e inicio con
// «Continuar carrera». node test-ui-ajustes.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    const st = () => p.evaluate(() => ({ pal: document.documentElement.dataset.pal, so: getComputedStyle(document.documentElement).getPropertyValue('--so').trim(), p1: getComputedStyle(document.documentElement).getPropertyValue('--p1').trim() }));
    let s = await st();
    ok(s.pal == 'tiza' && s.p1 == '#efe7d2', 'por defecto la paleta es «Tiza y madera»');
    ok(await p.evaluate(() => !document.querySelector('#menu .bd').classList.contains('inner') && getComputedStyle(document.querySelector('#htop')).display != 'none' && !!document.querySelector('.tt .ball')), 'inicio: engranaje, cuenta y logo con la pelota dibujada');
    ok(await p.evaluate(() => /CLASH FUTBOL - 2D ONLINE/.test(document.querySelector('h1.tt').textContent)), 'el h1 sigue diciendo «CLASH FUTBOL - 2D ONLINE» (para buscadores)');
    ok(await p.evaluate(() => !PREF.vib && PREF.spd == 1 && PREF.rp == 'completa' && PREF.mov == 'a'), 'ajustes por defecto: sin vibración, x1, repetición completa, animado');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-1-inicio.png') });
    await p.click('#bset');
    ok(await p.evaluate(() => !document.querySelector('#m40').hidden && document.querySelector('#menu .bd').classList.contains('inner') && getComputedStyle(document.querySelector('h1.tt')).display == 'none'), 'el engranaje abre Ajustes y en pantallas internas no se repite el título del juego');
    ok(await p.evaluate(() => document.querySelectorAll('#m40 [data-pal]').length == 5 && document.querySelectorAll('#m40 [data-pk=spd]').length == 7), 'Ajustes ofrece 5 paletas y todas las velocidades del juego');
    await p.click('#m40 [data-pal=bordo]'); s = await st();
    ok(s.pal == 'bordo' && s.p1 == '#c8384f', 'elegir «Bordó» cambia la paleta al instante');
    await p.click('#m40 [data-pk=vib]'); await p.click('#m40 [data-pk=spd][data-pv="3"]'); await p.click('#m40 [data-pk=rp][data-pv=no]'); await p.click('#m40 [data-pk=mov][data-pv=r]');
    ok(await p.evaluate(() => PREF.vib && PREF.spd == 3 && $('#osp').value == '3' && $('#csp').value == '3' && SIM.noRp == 1 && document.documentElement.classList.contains('rm')), 'vibración, velocidad inicial (selectores offline en x3), sin repetición (SIM.noRp) y movimiento reducido se aplican');
    await p.click('#m40 [data-pk=rp][data-pv=corta]');
    ok(await p.evaluate(() => SIM.noRp == 0 && SIM.rpLen == 150), 'repetición corta: ventana más chica');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-2-pantalla.png') });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); s = await st();
    ok(s.pal == 'bordo' && await p.evaluate(() => PREF.spd == 3 && PREF.vib && PREF.rp == 'corta' && document.documentElement.classList.contains('rm')), 'todo queda guardado al recargar');
    // barra superior en las pantallas internas
    const tb = await p.evaluate(() => [...document.querySelectorAll('#menu .sc')].filter(sc => sc.id != 'm0').map(sc => { const t = sc.querySelector(':scope>.tb'); return t && t.querySelector('.hm') && t.querySelector('h2') ? '' : sc.id; }).filter(Boolean));
    ok(!tb.length, 'cada pantalla interna tiene barra con volver, título e inicio' + (tb.length ? ' (faltan: ' + tb.join(',') + ')' : ''));
    await p.click('#bon'); await p.click('#m6 .tb .bk');
    ok(await p.evaluate(() => !document.querySelector('#m0').hidden), '‹ volver de la barra vuelve al inicio');
    await p.click('#bon'); await p.click('#bcr').catch(() => {}); await p.click('.sc:not([hidden]) .tb .hm');
    ok(await p.evaluate(() => !document.querySelector('#m0').hidden), 'el botón de inicio de la barra vuelve directo al menú principal');
    // continuar carrera
    await p.evaluate(async () => { await CSTORE.put(1, { club: 'river', clubName: 'River Plate', comp: 'Liga Profesional', txt: '2.º · Fecha 12', season: 2026, pct: 40, at: Date.now(), state: { roto: 1 } }); goM('m6'); goHome(); });
    ok(await p.evaluate(() => { const b = $('#bof'); return b.classList.contains('cont') && !b.querySelector('.tag').hidden && /River Plate · 2\.º · Fecha 12/.test(b.textContent) && b.dataset.slot == '1' && !$('#bofl').hidden; }), 'con una carrera guardada, la tarjeta Offline dice «Continuar carrera» con el club');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-3-continuar.png') });
    ok(await p.evaluate(() => { const g = [...document.querySelectorAll('#sl3g .s3')]; return !$('#sl3').hidden && g.length == 3 && g[1].dataset.s3 == '1' && g[0].classList.contains('e') && g[2].classList.contains('e'); }), 'debajo están las 3 ranuras: la guardada y dos libres');
    await p.click('#sl3g [data-s3n="2"]');
    ok(await p.evaluate(() => !document.querySelector('#m18').hidden && /Ranura 3/.test($('#nsl').textContent)), 'tocar una ranura libre arranca una carrera nueva en esa ranura');
    await p.evaluate(() => goHome());
    await p.click('#bof');
    ok(await p.evaluate(() => !document.querySelector('#m8').hidden && /No se pudo cargar|inválida/.test($('#slm').textContent)), 'si la carrera no se puede abrir, lleva a la lista de carreras con el aviso');
    await p.evaluate(() => goHome()); await p.click('#bofl');
    ok(await p.evaluate(() => !document.querySelector('#m8').hidden), '«Administrar» abre la lista de carreras');
    // crear sala privada: chips sincronizados con los selectores y código al azar
    await p.evaluate(() => { goHome(); goM('m1'); });
    await p.click('#m1 .segc button[data-sv="16"]'); await p.click('#m1 .segc button[data-sv=copa]'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => $('#np').value == '16' && $('#fm').value == 'copa' && !document.querySelector('#m1 .koopts').hidden && /Puede sumar/.test($('#rk1').textContent) && $('#rk1').classList.contains('ok')), 'crear sala: los chips de jugadores y formato cambian los selectores (y aparecen las opciones de mata-mata)');
    await p.click('#cdr');
    ok(await p.evaluate(() => /^[a-z]+\d{2}$/.test($('#cdc').value) && $('#cdc').value.length <= 12), 'el dado propone un código válido');
    // acento del juego: el engranaje de la partida también cambia la paleta
    await p.evaluate(() => goHome()); await p.evaluate(async () => { await offline(); });
    await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
    await p.evaluate(() => document.querySelector('#gear').click());
    ok(await p.evaluate(() => document.querySelectorAll('#gearm [data-gpal]').length == 5), 'el engranaje de la partida tiene la fila «Color»');
    await p.click('#gearm [data-gpal=celeste]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.documentElement.dataset.pal == 'celeste' && getComputedStyle(document.querySelector('#gtop .pgb button.on')).backgroundColor == 'rgb(79, 179, 232)'), 'desde la partida se cambia la paleta y la pestaña activa toma el color');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await ctx.close();
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
