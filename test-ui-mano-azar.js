// Mano a mano contra un rival al azar, en el navegador (dos Pixel 5): de Unirse al final del partido, pasando por club, estadio, filosofía, pretemporada,
// alargue, revancha y abandono. node test-ui-mano-azar.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 44000 + Math.floor(Math.random() * 900), SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'azar-' + n + '.png') }) : null;
const arranca = (env, port) => new Promise((res, rej) => { const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); srv.stdout.on('data', d => { if (/localhost/.test(d)) res(srv); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
// Dos recorridos independientes a la vez (cada uno con su servidor), porque los plazos de cada etapa son de hora real:
//  1: Unirse → club → estadio → filosofía → pretemporada → partido entero → revancha · 2: irse antes, abandonar, recargar y cancelar
async function recorrido(cual, browser, errs) {
  const URL0 = 'http://127.0.0.1:' + (PORT + cual) + '/', srv = await arranca({ TICK_MS: '40', SERVER_2D: '1' }, PORT + cual);   // marcador rápido; los plazos de club, estadio y filosofía son de hora real
  try {
    const nueva = async (nm, fav) => { const ctx = await browser.newContext({ ...devices['Pixel 5'] }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(nm + ': ' + e)); if (fav) await p.addInitScript(f => { try { localStorage.favc = f; } catch (e) {} }, fav); await p.goto(URL0); await p.evaluate(n => { $('#nm').value = n; }, nm); return p; };
    const fase = (p, f, t = 30000) => p.waitForFunction(q => S && [].concat(q).includes(S.phase), f, { timeout: t });
    const A = await nueva('Ana', 'racing'), B = await nueva('Beto');
    await A.evaluate(() => { goM('m6'); goM('m15'); });
    if (cual == 1) {
    const bt = await A.evaluate(() => { const b = $('#brnd'); return { t: b.textContent.trim(), d: b.disabled, todo: $('#m15').textContent }; });
    ok(/Mano a mano/.test(bt.t) && !bt.d && !/Próximamente|Partida aleatoria/.test(bt.todo), 'en Unirse, el botón Mano a mano reemplaza a la partida aleatoria');
    await foto(A, '0-unirse');
    await A.click('#brnd'); await A.click('#mmgo'); await fase(A, 'mmq'); await A.waitForFunction(() => /0:0[1-9]/.test($('#rnd .mmt')?.textContent));
    ok(await A.evaluate(() => /Buscando rival/.test($('#rnd').textContent)), 'busca rival con contador'); await foto(A, '1-buscando');
    await B.evaluate(() => goM('m15')); await B.click('#brnd'); await B.click('#mmgo'); await Promise.all([fase(A, 'mmc'), fase(B, 'mmc')]);
    ok(await A.evaluate(() => /Beto/.test($('#rnd .mmcab').textContent)), 'aparece el rival y se pasa a elegir club');
    // buscador intacto mientras corre el reloj y aunque el rival elija
    await A.click('#rnd [data-cgq]'); await A.keyboard.type('boc'); const t1 = await A.evaluate(() => +$('#rnd .mmt').textContent);
    await foto(A, '2-club');
    await B.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, '#rnd [data-mmc="uy_nacional"]'); await B.click('#rnd [data-mmc="uy_nacional"]'); await A.waitForFunction(() => S.mm.riv.t == 'uy_nacional'); await A.waitForTimeout(1200);
    const q = await A.evaluate(() => { const i = $('#rnd [data-cgq]'); return { v: i.value, f: document.activeElement === i, n: +$('#rnd .mmt').textContent, vis: [...document.querySelectorAll('#rnd .cbx')].filter(b => !b.hidden && b.offsetParent).length, riv: $('#rnd .mmcab').textContent, tot: document.querySelectorAll('#rnd .cbx').length }; });
    ok(q.v == 'boc' && q.f && q.n < t1 && q.vis >= 1 && q.vis < 6, 'el buscador no pierde el texto ni el foco mientras corre el tiempo (' + t1 + ' → ' + q.n + ' s)');
    ok(q.tot == 199 && /Nacional/.test(q.riv), 'están los 199 clubes y se ve el club del rival');
    ok(await A.evaluate(() => { const b = document.querySelector('#rnd .mmfav'); return !!b && b.dataset.mmc == 'racing'; }), 'el favorito va arriba, a un toque');
    await A.click('#rnd .mmfav'); await Promise.all([fase(A, 'mms'), fase(B, 'mms')]); await A.waitForTimeout(1500); await foto(A, '3-sorteo');
    await A.waitForFunction(() => $('#rnd .mmrul')?.classList.contains('fin'), null, { timeout: 8000 });
    const est = await Promise.all([A, B].map(p => p.evaluate(() => S.mm.vn.n))); ok(est[0] == est[1] && await A.evaluate(() => $('#rnd .mmr1').textContent == S.mm.vn.n), 'la ruleta frena en el estadio sorteado (' + est[0] + ')'); await foto(A, '4-estadio');
    await Promise.all([fase(A, 'mmf'), fase(B, 'mmf')]); await B.click('#rnd [data-mmf="ofensiva"]'); await B.click('#rnd [data-mma="1"]');
    await A.waitForFunction(() => S.mm.otro.e && S.mm.otro.a === 1 && document.querySelector('[data-mma="1"] em')); ok(await A.evaluate(() => !JSON.stringify(S).includes('"ofensiva"') && /ya eligió/.test($('#rnd').textContent) && /Tu rival/.test(document.querySelector('[data-mma="1"]').textContent)), 'del rival se ve el voto del alargue, no la filosofía'); 
    await A.click('#rnd [data-mmf="lirica"]'); await foto(A, '5-filosofia'); await A.click('#rnd [data-mma="1"]');
    await A.waitForFunction(() => S.mm && S.mm.rev && document.querySelector('#rnd .mmrvs')); ok(await A.evaluate(() => /Ofensiva|OFENSIVA/i.test($('#rnd .mmrvs').textContent) && /alargue/i.test($('#rnd .mmres').textContent)), 'al final se revelan las dos filosofías y el alargue'); await foto(A, '6-revelacion');
    await Promise.all([fase(A, 'pre'), fase(B, 'pre')]); await A.waitForTimeout(500);
    const pre = await A.evaluate(() => ({ t: $('#hd').textContent, ph: !!document.querySelector('#hd [data-phg]'), cod: !!document.querySelector('#hd [data-copycode]'), drw: $('#drw').hidden, rq: $('#gm').classList.contains('rq'), r: !!document.querySelector('#hd [data-r]'), pl: $('#pl').hidden }));
    ok(/Mano a mano/.test(await A.textContent('#hd .lt h2')) && !/Sala privada|\bmm[a-z0-9]{6,}/i.test(pre.t), 'el encabezado dice Mano a mano, sin el código interno de la sala');
    ok(pre.t.includes(est[0]) && !pre.ph && !pre.cod && pre.drw && !pre.rq && pre.r && !pre.pl, 'pretemporada: plantel y táctica a mano, con el estadio y sin filosofía, código ni sorteo de copa'); await foto(A, '7-pretemporada');
    const xi = await A.evaluate(async () => { const e = await post({ a: 'tac', p: { st: 2 } }); return e; }); ok(!xi, 'se puede cambiar la táctica en la pretemporada');
    // partido con empate forzado: ninguno de los dos decide nada; el servidor de prueba no permite tocar el marcador, así que se juega tal cual
    await A.evaluate(() => post({ a: 'ready', v: true })); await B.evaluate(() => post({ a: 'ready', v: true })); await Promise.all([fase(A, ['cer', 'm1']), fase(B, ['cer', 'm1'])]);
    await fase(A, 'm1', 60000); await A.waitForFunction(() => S.ms[0].min >= 5, null, { timeout: 60000 }); await A.waitForTimeout(400); await foto(A, '8-partido');
    const sb = await A.evaluate(() => ({ t: $('#sb').textContent, vn: S.ms[0].vn.n })); ok(!/Local|Visita/.test(sb.t) && sb.vn == est[0], 'cancha neutral: el marcador no dice local ni visitante');
    let alg = 0; const vistos = new Set(), fin = async () => { const t0 = Date.now(); while (Date.now() - t0 < 150000) { const ph = await A.evaluate(() => S && S.phase); vistos.add(ph); if (ph == 'end') return true;
      if (ph == 'x1' && !alg) { const m = await A.evaluate(() => ({ ph: S.phase, min: S.ms[0].min, hd: $('#hd').textContent, sb: $('#sb').textContent })); if (m.ph == 'x1' && m.min >= 93) { alg = 1; ok(/[Aa]largue/.test(m.hd) && m.min <= 109, 'en el alargue el reloj sigue desde 90 y el encabezado lo dice (' + m.min + ' min)'); await foto(A, '8b-alargue'); } } await Promise.all([A, B].map(p => p.evaluate(() => { if (S && S.phase == 'psel') post({ a: 'pready' }); if (S && S.phase == 'pso' && S.ps) { const it = S.ps.items[0]; if (it && it.pd && !it.pd.done) post({ a: 'pdec', id: it.pd.id, d: 'C' }); } const m = S && S.ms && S.ms[0]; if (m && m.pend && !m.pend.done) post({ a: 'pdec', id: m.pend.id, d: 'C' }); }))); await A.waitForTimeout(120); } return false; };
    ok(await fin(), 'el partido llega al final (' + [...vistos].join(' ') + ')'); await A.waitForFunction(() => document.querySelector('[data-rm="1"]') && document.querySelector('[data-mmo]'), null, { timeout: 15000 }); await foto(A, '9-final'); ok(true, 'al final se ofrece Revancha y Buscar otro rival');
    // revancha → sorteo de nuevo; salir antes del partido no castiga y el otro vuelve a buscar solo
    await A.evaluate(() => post({ a: 'rematch', v: true })); await B.evaluate(() => post({ a: 'rematch', v: true })); await Promise.all([fase(A, 'mms'), fase(B, 'mms')]); ok(true, 'la revancha vuelve al sorteo del estadio');
    ok(await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nada se sale de la pantalla'); return }
    await A.click('#brnd'); await A.click('#mmgo'); await fase(A, 'mmq'); await B.evaluate(() => goM('m15')); await B.click('#brnd'); await B.click('#mmgo'); await Promise.all([fase(A, 'mmc'), fase(B, 'mmc')]); await A.click('#rnd .mmfav'); await B.evaluate(() => post({ a: 'mmclub', team: 'boca' })); await fase(A, 'mms'); const sala = await A.evaluate(() => room);
    await fase(B, 'mmf'); await B.click('#rnd [data-mmx]');
    const aviso = A.waitForFunction(() => /Tu rival se fue/.test($('#rnd').textContent), null, { timeout: 15000 }); aviso.catch(() => {}); await B.click('[data-uicf="1"]'); await aviso;   // se espera desde antes: el clic de quien sale tarda lo que tarde en recargar su página await foto(A, '10-rival-se-fue');
    await A.waitForFunction(r => S && S.phase == 'mmq' && room != r, sala, { timeout: 15000 }); ok(true, 'si el rival se va antes del partido, vuelve a buscar solo');
    await B.waitForFunction(() => typeof goM == 'function' && !$('#m44').hidden, null, { timeout: 15000 }); ok(true, 'quien sale vuelve a la pantalla Mano a mano');
    // abandono con el partido empezado
    await B.evaluate(() => { $('#nm').value = 'Beto'; }); await B.click('#mmgo'); await Promise.all([fase(A, 'mmc'), fase(B, 'mmc')]); await A.click('#rnd .mmfav'); await B.evaluate(() => post({ a: 'mmclub', team: 'boca' })); await Promise.all([fase(A, 'mmf'), fase(B, 'mmf')]);
    for (const p of [A, B]) await p.evaluate(async () => { await post({ a: 'mmfil', v: 'rustica' }); await post({ a: 'mmalg', v: 0 }); }); await Promise.all([fase(A, 'pre'), fase(B, 'pre')]); for (const p of [A, B]) await p.evaluate(() => post({ a: 'ready', v: true })); await fase(A, 'm1', 60000);
    await B.evaluate(() => exitGm()); ok(await B.evaluate(() => /Lo perdés/.test(document.body.textContent)), 'salir con el partido empezado avisa que lo perdés'); await B.click('[data-uicf="1"]'); await fase(A, 'end');
    await A.waitForFunction(() => /Tu rival abandonó/.test($('#hd').textContent), null, { timeout: 8000 }); ok(await A.evaluate(() => S.champ == 'racing' && !document.querySelector('[data-rm]')), 'ganás por abandono, sin revancha'); await A.waitForTimeout(300); await foto(A, '11-abandono');
    // recarga: se vuelve a la misma sala
    await A.click('[data-mmo]'); await A.waitForFunction(() => typeof S != 'undefined' && S && S.phase == 'mmq', null, { timeout: 15000 }); const r1 = await A.evaluate(() => room); await A.reload(); await A.waitForFunction(() => typeof S != 'undefined' && S && S.phase == 'mmq', null, { timeout: 15000 }); ok(await A.evaluate(() => room) == r1, 'Buscar otro rival busca de nuevo, y recargar la página no pierde la búsqueda');
    await A.click('#rnd [data-mmx]'); await A.waitForFunction(() => typeof goM == 'function' && !$('#m44').hidden && !$('#menu').hidden, null, { timeout: 15000 }); ok(true, 'cancelar la búsqueda vuelve a Unirse');
    // carteles de cierre
    await A.evaluate(() => { $('#menu').hidden = true; $('#gm').hidden = false; MMBAJA = ''; manoCierre({ code: 'x', closed: 'sinrival', mm: {} }); }); ok(await A.evaluate(() => /No encontramos rival/.test($('#rnd').textContent) && !!document.querySelector('#rnd [data-mmo]') && !!document.querySelector('#rnd [data-mmv]')), 'sin rival: cartel con Buscar de nuevo y Volver'); await foto(A, '12-sin-rival');
  } catch (e) { ok(false, 'error: ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 5).join(' | ') + ' ' + errs.slice(0, 3).join(' | ')); }
  finally { srv.kill(); }
}
(async () => {
  delete process.env.DATABASE_URL; const browser = await chromium.launch(), errs = [];
  await Promise.all([recorrido(1, browser, errs), recorrido(2, browser, errs)]);
  ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
