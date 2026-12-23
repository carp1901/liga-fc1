// Desafío del día y bienvenida (Chromium, celular): bienvenida de 3 tarjetas la primera vez → «Jugar el de hoy» arranca el
// torneo del día → campeón: cartel «Desafío del día cumplido», racha y tarjeta → el inicio muestra «Cumplido hoy».
// Ajustes → «Ver de nuevo» reabre la bienvenida. node test-ui-desafio.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'desafio-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    // con navegador automatizado la bienvenida no aparece sola (para no tapar los otros tests): acá se fuerza
    await ctx.addInitScript(() => { try { localStorage.forzarGuia = '1'; } catch (e) {} });
    let p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.waitForSelector('#bnv:not([hidden])', { timeout: 5000 }).catch(() => {});
    const hoy = await p.evaluate(() => DESAFIO.desafioDe(DESAFIO.hoyAR(), DATA)), DESAFIO_AYER = await p.evaluate(() => DESAFIO.sumar(DESAFIO.hoyAR(), -1));
    ok(await p.evaluate(() => !document.querySelector('#bnv').hidden), 'primer ingreso: aparece la bienvenida');
    const tarjetas = [];
    for (let i = 0; i < 3; i++) { tarjetas.push(await p.evaluate(() => document.querySelector('#bnc h2').textContent)); await foto(p, 'bienvenida-' + (i + 1)); if (i < 2) await p.click('#bnok'); }
    ok(tarjetas.join('|') === 'Sos el DT|Cómo se juega|Desafío del día', '3 tarjetas: ' + tarjetas.join(' · '));
    ok((await p.textContent('#bnc p')).includes(hoy.nombre) && (await p.textContent('#bnok')).includes('Jugar el de hoy'), 'la última nombra el desafío de hoy (' + hoy.nombre + ') y ofrece jugarlo');
    ok(await p.evaluate(() => !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(document.querySelector('#bnv').textContent)), 'sin emojis');
    await p.click('#bnok');
    await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
    const cfg = await p.evaluate(() => ({ div: S.cfg.div, fmt: S.cfg.fmt, n: S.cfg.n }));
    ok(cfg.div === (hoy.copa ? 'cup:' : '') + hoy.comp && cfg.fmt === hoy.fmt && Number(cfg.n) === hoy.n, '«Jugar el de hoy» arranca ' + hoy.nombre + ' (' + hoy.fmt + ', ' + hoy.n + ') con la elección de club');
    ok(await p.evaluate(() => localStorage.intro === '1'), 'la bienvenida queda vista');
    await p.waitForSelector('#pk [data-p]', { timeout: 10000 }); await sleep(300);
    const hd = await p.evaluate(() => ({ t: document.querySelector('#hd').textContent, h2: document.querySelector('#hd h2').textContent, mix: S.cfg.mix }));
    ok(!/esperando jugador|La pretemporada empieza sola/.test(hd.t) && hd.h2.includes(hoy.nombre) && !/Paso/.test(hd.t) && /planteles parejos: gana la táctica/.test(hd.t), 'encabezado offline: «' + hd.h2 + '» y chip del desafío, sin la lista del lobby');
    ok(hd.mix === 1, 'el desafío se juega con planteles parejos (mix = 1)');
    await foto(p, 'eleccion');
    await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
    await p.waitForFunction(() => S && S.phase !== 'pick', null, { timeout: 15000 });
    ok(true, 'después de elegir el club arranca solo: los rivales salen al azar');
    await p.waitForSelector('.guia', { timeout: 6000 }).catch(() => {});
    const g = await p.evaluate(() => { const x = document.querySelector('.guia'); return x ? x.textContent : ''; });
    ok(!!g, 'en el partido aparece una marca guía: «' + g.replace('Entendido', '').trim() + '»');
    await foto(p, 'guia');
    if (g) { await p.click('.guia button'); await sleep(200); }
    ok(await p.evaluate(g => { const x = document.querySelector('.guia'); return !x || x.textContent !== g; }, g), '«Entendido» la cierra');   // enseguida puede salir la guía siguiente
    ok(await p.evaluate(() => { const d = DESAFIO.desafioDe(DESAFIO.hoyAR(), DATA); return dsfDe({ comp: d.comp, fmt: d.fmt, n: d.n, mix: 1 }) === d.fecha && !dsfDe({ comp: d.comp, fmt: d.fmt, n: d.n + 1, mix: 1 }) && !dsfDe({ comp: d.comp, fmt: d.fmt, n: d.n }); }), 'la carrera informada lleva la fecha del desafío solo si coincide');
    // termina el torneo con mi club campeón (el motor está probado aparte)
    await p.evaluate(() => { drawClose(); const r = ENG.rooms[room]; r.phase = 'end'; r.ms = []; r.champ = S.me.team; r.tid = 'prueba-desafio'; return post({ a: 'pause', v: 1 }); });
    await p.waitForFunction(() => !document.querySelector('#chm').hidden, null, { timeout: 6000 }).catch(() => {});
    await p.click('#chskip').catch(() => {}); await sleep(400);
    const cd = await p.evaluate(() => { const d = document.querySelector('#chdsf'); return d && !d.hidden ? d.textContent.trim() : ''; });
    ok(/Desafío del día cumplido · Racha: 1 día/.test(cd), 'cartel de campeón: «' + cd + '»');
    ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.desafios || '{}')).includes(DESAFIO.hoyAR())), 'queda guardado en el dispositivo (racha de invitado)');
    await foto(p, 'campeon');
    // «Compartir desafío»: texto sin spoilers (sin navigator.share en la prueba → se copia al portapapeles)
    ok(await p.evaluate(() => !document.querySelector('#chdsh').hidden), 'campeón del desafío: aparece «Compartir desafío»');
    const txt = await p.evaluate(async () => { let t = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { t = x; } }, configurable: true }); document.querySelector('#chdsh').click(); await new Promise(r => setTimeout(r, 200)); return { t, b: document.querySelector('#chdsh').textContent }; });
    const nDia = Math.round((Date.parse(hoy.fecha + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 864e5);
    ok(txt.t.split('\n')[0] === 'Desafío #' + nDia + ' · ' + hoy.nombre + ' 🏆 Campeón' && /^\d+G \d+E \d+P · Racha 1 🔥$/.test(txt.t.split('\n')[1]) && txt.t.split('\n')[2] === 'clash-futbol.pages.dev' && txt.b === 'Copiado', 'texto del desafío copiado («' + txt.t.replace(/\n/g, ' / ') + '») y aviso «' + txt.b + '»');
    await p.click('#chsh');
    await p.waitForFunction(() => { const i = document.querySelector('#shi img'); return i && i.naturalWidth > 0; }, null, { timeout: 8000 }).catch(() => {});
    ok(await p.evaluate(() => { const i = document.querySelector('#shi img'); return !!i && i.naturalWidth === 1080; }), 'la tarjeta para compartir se genera');
    if (SHOTS) { const b = await p.evaluate(() => document.querySelector('#shi img').src); require('fs').writeFileSync(path.join(SHOTS, 'desafio-tarjeta.png'), Buffer.from(b.split(',')[1], 'base64')); }
    await p.click('#shx'); await p.click('#chok').catch(() => {});
    // un torneo suelto común: encabezado con los 2 pasos, sin la lista del lobby
    { const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e))); await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady);
      await q.evaluate(async () => { OFF = true; room = 'cpu' + Math.random().toString(36).slice(2, 7); await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'ar1', fmt: 'liga1', n: 10 } }); start(); });
      await q.waitForSelector('#pk [data-p]', { timeout: 10000 }); await sleep(300);
      const t = await q.evaluate(() => document.querySelector('#hd').textContent);
      ok(/Paso 1 de 2 · Elegí tu club/.test(t) && !/esperando jugador|Desafío del día/.test(t) && /Primera División/.test(t), 'torneo suelto: «Paso 1 de 2 · Elegí tu club», sin lista del lobby ni chip del desafío');
      if (SHOTS) await q.screenshot({ path: path.join(SHOTS, 'desafio-eleccion-comun.png') }); await q.close(); }
    // tabla del día (respuesta del servidor simulada): «Ver tabla del día» abre Rankings › Desafío con hoy y ayer
    { const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e)));
      await q.route('**/api/desafio/tabla*', r => { const f = new URL(r.request().url()).searchParams.get('fecha'); r.fulfill({ contentType: 'application/json', body: JSON.stringify(f === hoy.fecha ? { enabled: true, fecha: f, jugaron: 2, campeones: 1, rows: [{ usuario: 'Ana', club: 'boca', clubNombre: 'Boca Juniors', formato: hoy.fmt, resultado: 'Campeón', campeon: true, posicion: 1, g: 7, e: 1, p: 1, pts: 22, pos: 1, empate: false }, { usuario: 'Beto', club: 'river', clubNombre: 'River Plate', formato: hoy.fmt, resultado: hoy.fmt == 'copa' ? 'Finalista' : '2.º de ' + hoy.n, campeon: false, posicion: 2, pos: 2, empate: false }], yo: null } : { enabled: true, fecha: f, jugaron: 0, campeones: 0, rows: [], yo: null }) }); });
      await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady); await q.waitForSelector('#dsftab', { state: 'visible', timeout: 6000 }); await q.click('#dsftab');
      await q.waitForFunction(() => /Ana/.test(document.querySelector('#dsflist').textContent), null, { timeout: 6000 }).catch(() => {});
      const t = await q.evaluate(() => document.querySelector('#dsflist').textContent);
      ok(!(await q.evaluate(() => document.querySelector('#m10').hidden)) && t.includes('Desafío #') && t.includes(hoy.nombre) && /2 jugaron · 50 % campeones/.test(t) && /Ana.*Boca Juniors.*Campeón/.test(t) && /Beto.*River Plate/.test(t) && /Iniciá sesión para aparecer/.test(t), 'tabla del día: encabezado, cuenta, usuario con su club y aviso para invitados');
      await q.click('#dsfdia [data-dd=ayer]'); await q.waitForFunction(() => /Nadie terminó el desafío de ayer/.test(document.querySelector('#dsflist').textContent), null, { timeout: 5000 }).catch(() => {});
      ok(/Nadie terminó el desafío de ayer/.test(await q.evaluate(() => document.querySelector('#dsflist').textContent)), 'pestaña «Ayer»');
      if (SHOTS) await q.screenshot({ path: path.join(SHOTS, 'desafio-tabla.png') }); await q.close(); }
    // vuelta al inicio (otra pestaña del mismo dispositivo)
    await p.close(); p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); await sleep(600);
    ok(await p.evaluate(() => document.querySelector('#bnv').hidden), 'la bienvenida no vuelve a aparecer sola');
    const card = await p.evaluate(() => document.querySelector('#dsf').textContent), sinBoton = await p.evaluate(() => !document.querySelector('#dsfgo'));
    ok(card.includes(hoy.nombre) && card.includes('Cumplido hoy') && card.includes('Racha: 1 día') && sinBoton, 'inicio: «' + card + '»');
    await foto(p, 'inicio-cumplido');
    await p.evaluate(() => { localStorage.desafios = '{}'; dsfDraw(); }); await foto(p, 'inicio');
    ok(await p.evaluate(() => !!document.querySelector('#dsfgo')), 'sin cumplir: botón «Jugar»');
    await p.click('#bset'); await p.click('[data-pk="intro"]'); await sleep(200);
    ok(await p.evaluate(() => !document.querySelector('#bnv').hidden && document.querySelector('#bnc h2').textContent === 'Sos el DT' && !localStorage.guia), 'Ajustes → «Ver de nuevo» reabre la bienvenida y reactiva las marcas');
    await p.click('#bnsk');
    ok(await p.evaluate(() => document.querySelector('#bnv').hidden), '«Saltar» la cierra');
    // todas las variantes del ciclo arrancan y muestran la grilla de clubes sin errores
    const malas = [];
    for (const d of await p.evaluate(() => DESAFIO.grupo(DATA))) {
      const r = await p.evaluate(async d => { OFF = true; room = 'dsf' + Math.random().toString(36).slice(2, 7); const e = await post({ a: 'create', off: 1, speed: 1, cfg: { div: d.copa ? 'cup:' + d.comp : d.comp, fmt: d.fmt, n: d.n, ...(d.fmt == 'copa' ? { legs: 1 } : {}) } }); if (e) return e; const R = ENG.rooms[room]; return R && R.cfg.n == d.n ? '' : 'sala distinta'; }, d).catch(e => String(e));
      if (r) malas.push(d.comp + ':' + r);
    }
    ok(!malas.length, 'las ' + (await p.evaluate(() => DESAFIO.grupo(DATA).length)) + ' variantes del ciclo se crean en el motor' + (malas.length ? ': ' + malas.slice(0, 3).join(' | ') : ''));
    // con cuenta: la racha suma lo cumplido en otros dispositivos (GET /api/auth/desafios), sin mezclarse con la del invitado
    { const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e)));
      await q.route('**/api/auth/desafios', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ desafios: { [hoy.fecha]: 'boca', [DESAFIO_AYER]: 'river' } }) }));
      await q.route('**/api/amigos**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ amigos: [], recibidas: [], enviadas: [] }) }));
      await q.route('**/api/auth/yo', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ usuario: 'Racha' }) }));
      await q.route('**/api/auth/perfil', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true, perfilCompleto: true, logros: [] }) }));
      await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady);
      await q.evaluate(() => { localStorage.desafios = JSON.stringify({ '2020-01-01': 'x' }); localStorage.lfcAuth = JSON.stringify({ tok: 'tok-prueba', usuario: 'Racha' }); localStorage.intro = '1'; });
      await q.reload(); await q.evaluate(() => CSTORE.whenReady);
      await q.waitForFunction(() => /Racha: 2 días/.test(document.querySelector('#dsf').textContent), null, { timeout: 6000 }).catch(() => {});
      const c = await q.evaluate(() => document.querySelector('#dsf').textContent);
      ok(/Cumplido hoy/.test(c) && /Racha: 2 días/.test(c), 'con cuenta, en un celular sin nada local: «Cumplido hoy» y «Racha: 2 días» traídos del servidor');
      ok(await q.evaluate(() => Object.keys(JSON.parse(localStorage['desafios:Racha'] || '{}')).length === 2 && JSON.parse(localStorage.desafios)['2020-01-01'] === 'x'), 'se guarda aparte por cuenta (no pisa la del invitado)');
      await q.evaluate(() => setAuth(null)); await q.waitForTimeout(200);
      const g = await q.evaluate(() => document.querySelector('#dsf').textContent);
      ok(!/Cumplido hoy|Racha/.test(g), 'al cerrar sesión se ve la del invitado');
      await q.close(); }
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await ctx.close();
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
