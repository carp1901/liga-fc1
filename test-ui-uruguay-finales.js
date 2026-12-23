// Uruguay en Chromium: la definición del Campeonato (Primera) y los playoffs del 3.er ascenso (Segunda) se juegan cuando
// el club del jugador participa: caja con botón, sala de copa con los clubes correctos, «Continuar» vuelve a la liga y el
// cierre de temporada usa el resultado jugado. Segunda muestra la nota «sin descensos». node test-ui-uruguay-finales.js [carpeta-capturas]
'use strict';
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');

// La gala de premios (#pzm, PR #167) aparece al terminar un torneo y tapa los botones: se cierra antes de tocar.
const clic = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const m = document.querySelector('#pzm'); if (m && !m.hidden) document.querySelector('#pzsk').click(); }); await p.click(sel); };
const PORT = 39000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function carrera(p, club) {
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(club => { LG = 'uy'; return cxGoReal(club); }, club);
  await p.waitForFunction(() => S && S.cfg && (S.cfg.uy || S.cfg.uy2) && ['pre', 'lobby'].includes(S.phase), null, { timeout: 30000 });
  await p.evaluate(() => { if (CAR.cp) CAR.cp.st = 'done'; });   // la Copa AUF no interviene en esta prueba
}
const caja = p => p.evaluate(() => { const b = document.querySelector('#cxend'); return b && !b.hidden ? b.innerText : ''; });
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    // ---- Primera: definición con semifinal (Apertura vs Clausura) y final contra el 1.º de la Anual
    { const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...(SHOTS ? { deviceScaleFactor: 2 } : {}) }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await carrera(p, 'uy_wanderers');
      const ids = await p.evaluate(() => {
        const r = ENG.rooms[room], me = S.me.team, ids = Object.keys(r.table).sort((a, b) => a == me ? -1 : b == me ? 1 : 0), z = () => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0 }), S0 = {}, S1 = {}, T = {};
        ids.forEach((id, i) => { S0[id] = { ...z(), pj: 7, pts: i == 2 ? 60 : 3 }; S1[id] = { ...S0[id], pj: 22, pts: S0[id].pts + (i == 0 ? 40 : 10 + i % 5) };   // Inicial, Apertura y Clausura
          T[id] = { ...S1[id], pj: 37, pts: S1[id].pts + (i == 1 ? 30 : 2) }; });
        r.table = T; r.segT = [S0, S1]; r.round = r.total; r.phase = 'end'; r.ms = []; r.champ = ENG._uyEnd(r); post({ a: 'pause', v: 1 }); return ids.slice(0, 3);
      });
      await p.waitForFunction(() => /Jugar la definición/.test(document.querySelector('#cxend').innerText), null, { timeout: 8000 }).catch(() => {});
      const t = await caja(p);
      ok(/Definición del Campeonato Uruguayo/.test(t) && /Jugar la definición/.test(t) && /Centenario/.test(t), 'Primera: al terminar con mi club en la definición aparece «Jugar la definición»');
      ok(await p.evaluate(() => S.champ == null && uyPending(S)), 'la sala de la liga no muestra un campeón simulado y el cierre espera');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'uy-1-definicion.png') });
      await clic(p, '[data-uyx=go]');
      await p.waitForFunction(() => S && S.cfg && S.cfg.fmt == 'copa', null, { timeout: 10000 }).catch(() => {});
      const c = await p.evaluate(() => ({ n: S.cfg.n, sede: ENG.rooms[room].cfg.sede, teams: ENG.rooms[room].cfg.teams, lbl: S.cfg.lbl }));
      ok(c.n == 3 && c.sede == 'uy:def' && c.teams.join() == [ids[2], ids[0], ids[1]].join() && /Definición del Campeonato Uruguayo/.test(c.lbl), 'la definición es una copa de 3 (1.º de la Anual con pase libre a la final) en el Centenario');
      await p.evaluate(() => { ENG.copaFast(room); post({ a: 'pause', v: 1 }); });
      await p.waitForSelector('[data-uyx=back]', { timeout: 8000 }).catch(() => {});
      const campeon = await p.evaluate(() => ENG.rooms[room].champ);
      await clic(p, '[data-uyx=back]');
      await p.waitForFunction(() => S && S.cfg && S.cfg.uy && S.phase == 'end', null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(c => CAR.uyd && CAR.uyd.def.champ == c && CAR.uyd.def.rds.length == 2 && !CAR.ux, campeon), '«Continuar» vuelve a la liga y guarda la definición jugada');
      await p.waitForFunction(() => /Cerrar temporada/.test(document.querySelector('#cxend').innerText), null, { timeout: 8000 }).catch(() => {});
      ok(/Cerrar temporada/.test(await caja(p)), 'después aparece el cierre de temporada');
      await clic(p, '[data-cs]');
      await p.waitForFunction(() => CAR && CAR.season == 2028 && CAR.last, null, { timeout: 60000 }).catch(() => {});
      ok(await p.evaluate(c => CAR.last && CAR.last.uy.def.champ == c && CAR.last.uy.played && CAR.cats[0].teams.length == 16 && !CAR.uyd, campeon), 'el cierre usa el campeón de la definición jugada (' + campeon + ')');
      ok(!errs.length, 'Primera: sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close(); }
    // ---- Segunda: playoffs del 3.er ascenso (3.º-6.º y 4.º-5.º)
    { const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...(SHOTS ? { deviceScaleFactor: 2 } : {}) }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await carrera(p, 'uy_danubio');
      const an = await p.evaluate(() => {
        const r = ENG.rooms[room], me = S.me.team, o = Object.keys(r.table).filter(id => id != me), an = [o[0], o[1], me, ...o.slice(2)], z = () => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0 }), S0 = {}, T = {};
        an.forEach((id, i) => { S0[id] = { ...z(), pj: 7, pts: 20 - i }; T[id] = { ...z(), pj: 33, pts: (an.length - i) * 4 }; });
        r.table = T; r.segT = [S0, { cw: an[0] }]; r.round = r.total; r.phase = 'end'; r.ms = []; r.champ = an[0]; post({ a: 'pause', v: 1 }); return an;
      });
      await p.waitForFunction(() => /Jugar los playoffs/.test(document.querySelector('#cxend').innerText), null, { timeout: 8000 }).catch(() => {});
      ok(/3\.er ascenso/.test(await caja(p)) && /Terminaste 3\.º/.test(await caja(p)), 'Segunda: 3.º de la Anual, aparece «Jugar los playoffs»');
      const cartel = () => p.evaluate(() => { const o = document.querySelector('#ov'); return !!o && !o.hidden && /CAMPEÓN/.test(o.innerText); });
      await sleep(500); ok(!(await cartel()), 'con los playoffs pendientes no aparece el cartel «¡CAMPEÓN!» encima de la caja');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'uy-2-playoffs.png') });
      await p.evaluate(() => { UVV = 'y'; cache['#tb'] = ''; render(); });
      ok(await p.evaluate(() => /Sin descensos: el juego no incluye la Divisional C/.test(document.body.innerText)), 'la Tabla anual de Segunda aclara que no hay descensos');
      await clic(p, '[data-uyx=go]');
      await p.waitForFunction(() => S && S.cfg && S.cfg.fmt == 'copa', null, { timeout: 10000 }).catch(() => {});
      const c = await p.evaluate(() => ({ n: S.cfg.n, teams: ENG.rooms[room].cfg.teams, sede: ENG.rooms[room].cfg.sede }));
      ok(c.n == 4 && c.teams.join() == [an[2], an[5], an[3], an[4]].join() && !c.sede, 'playoff de 4: 3.º-6.º y 4.º-5.º, con localía del mejor ubicado');
      await p.evaluate(() => { ENG.copaFast(room); post({ a: 'pause', v: 1 }); });
      await p.waitForSelector('[data-uyx=back]', { timeout: 8000 }).catch(() => {});
      const tercero = await p.evaluate(() => ENG.rooms[room].champ);
      await clic(p, '[data-uyx=back]');
      await p.waitForFunction(() => S && S.cfg && S.cfg.uy2 && S.phase == 'end', null, { timeout: 10000 }).catch(() => {});
      await sleep(800); ok(await cartel(), 'al volver de los playoffs, el cartel del 1.º de la Anual sale como antes');
      ok(await p.evaluate(t => CAR.uy2po && CAR.uy2po.third == t && CAR.uy2po.rds.length == 3, tercero), '«Continuar» vuelve a la liga y guarda el playoff jugado');
      await p.waitForSelector('[data-cs]', { timeout: 8000 }).catch(() => {});
      await clic(p, '[data-cs]');
      await p.waitForFunction(() => CAR && CAR.season == 2028 && CAR.last, null, { timeout: 60000 }).catch(() => {});
      ok(await p.evaluate(([t, an]) => CAR.last && CAR.last.uy2.third == t && CAR.last.uy2.played && [an[0], an[1], t].every(id => CAR.cats[0].teams.includes(id)) && CAR.cats[1].teams.length == 14, [tercero, an]), 'el cierre asciende al ganador del playoff jugado y Segunda sigue con 14');
      ok(!errs.length, 'Segunda: sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close(); }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
