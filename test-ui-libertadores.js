// Copa Libertadores 2026 en Torneos (Chromium, Pixel 5): la tarjeta aparece primera, los grupos reales con escudos, el formato
// fijo y, al elegir un club, el torneo arranca con su grupo, la fase de grupos y después la llave. node test-ui-libertadores.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'libertadores-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(() => { buildCups(); goM('m3') }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('#cl [data-cup="libertadores"]') && /Copas internacionales/.test(document.querySelector('#bci').textContent)), 'la Libertadores no está en Torneos barriales y tiene su propio botón');
    await p.evaluate(() => { goBack() }); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#bci').click()); await p.waitForTimeout(300);
    const card = await p.evaluate(() => { const b = document.querySelector('#m41:not([hidden]) #cli .cupc'); return b && { id: b.dataset.cup, txt: b.textContent, h: document.querySelector('#m41 .mt').textContent } });
    ok(card && card.id === 'libertadores' && /Copa Libertadores 2026/.test(card.txt) && /32 clubes/.test(card.txt) && card.h === 'Copas internacionales', 'sección propia «Copas internacionales» con la tarjeta de la Libertadores');
    await foto(p, '1-seccion');
    await p.click('#cli [data-cup="libertadores"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => $('#m4 .bk').dataset.back === '41'), '«volver» desde la copa lleva a Copas internacionales');
    const m4 = await p.evaluate(() => ({ tit: $('#ct4').textContent, fmt: $('#cfm').closest('label').hidden, cnp: $('#cnp').closest('label').hidden, info: !$('#cfi').hidden && $('#cfi').textContent,
      grupos: [...document.querySelectorAll('#cg [data-tm]')].length, h: document.querySelector('#cg').textContent }));
    ok(/Copa Libertadores 2026/.test(m4.tit) && m4.fmt && m4.cnp && /final a partido único/.test(m4.info || ''), 'formato fijo: sin selector de formato ni cantidad, con el aviso del formato');
    ok(m4.grupos === 32 && /Grupo A/.test(m4.h) && /Grupo H/.test(m4.h), 'los 32 clubes agrupados del Grupo A al H');
    await foto(p, '2-grupos');
    await p.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, '#cg [data-tm="br_flamengo"]'); await p.evaluate(() => { const b = document.querySelector('#cg [data-tm="br_flamengo"]'); b.scrollIntoView({ block: 'center' }) }); await foto(p, '3-grupo-a');
    await p.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, '#cg [data-tm="rosario"]'); await p.click('#cg [data-tm="rosario"]');
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cfg && S.cfg.div === 'cup:libertadores' && ['pre', 'lobby', 'play', 'live'].includes(S.phase), null, { timeout: 15000 });
    const v = await p.evaluate(() => ({ fmt: S.cfg.fmt, legs: S.cfg.legs, fu: S.cfg.fu, n: S.cfg.n, me: S.me && S.me.team }));
    ok(v.fmt === 'grupos' && v.legs === 2 && v.fu === 1 && v.n === 32 && v.me === 'rosario', 'arranca con Rosario Central, grupos de 32, ida y vuelta y final única');
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); goPg(2, true) }); await p.waitForTimeout(500);
    const comp = await p.evaluate(() => document.querySelector('#pgs').textContent);
    ok(/Copa Libertadores 2026/.test(comp), 'la página de competición nombra la copa');
    await foto(p, '4-competicion');
    // terminar la fase de grupos en el motor y ver la llave con final única
    // (a velocidad real son 6 fechas: se adelantan en el motor, como en los tests rápidos)
    await p.evaluate(() => { ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0];
      for (let t = 0; t < 3e6 && R.cfg.fmt !== 'copa'; t++) { if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L' } } ENG.tickRoom(room) } });
    await p.waitForFunction(() => S && S.cfg.fmt === 'copa' && Array.isArray(S.br), null, { timeout: 20000, polling: 200 }).catch(() => {});
    const br = await p.evaluate(() => S && Array.isArray(S.br) && { rondas: S.br.map(r => r.length), txt: (post({ a: 'pause', v: 1 }), render(), goPg(2, true), document.querySelector('#pgs').textContent) });
    ok(br && JSON.stringify(br.rondas) === '[8,4,2,1]' && /partido único/.test(br.txt), 'después de los grupos, la llave de octavos con la final a partido único');
    await p.waitForTimeout(400); await p.evaluate(() => { const k = document.querySelector('.kolg'); if (k) k.scrollIntoView({ block: 'center' }) }); await foto(p, '5-llave');
    await p.evaluate(() => { if (typeof drawClose === 'function') drawClose() }); await p.waitForTimeout(300);
    // al pasar a la llave: el encabezado nombra la ronda (no «Fecha 0») y «listos» cuenta solo a los que siguen
    const kh = await p.evaluate(() => { render(); return { hd: document.querySelector('#hd').textContent.replace(/\s+/g, ' '), rq: S.rdy }; });
    ok(/Octavos de final · ida · listos/.test(kh.hd) && !/Terminó la fase|Se viene/.test(kh.hd) && !/Fecha 0/.test(kh.hd) && kh.rq && kh.rq[1] === 16 && /listos \d+\/16/.test(kh.hd), 'encabezado en la llave: ' + (kh.hd.match(/Octavos de final · ida[^·]*·[^·]*/) || [kh.hd.slice(0, 120)])[0]);
    await p.evaluate(() => { goPg(1, true); scrollTo(0, 0) }); await p.waitForTimeout(500); await foto(p, '5a-encabezado');
    // la fase de grupos se puede volver a mirar desde la llave
    const gv = await p.evaluate(async () => { goPg(2, true); const sel = () => document.querySelector('#tb [data-psel="kv"]'); const s0 = sel(); if (!s0) return null; s0.value = 'g'; s0.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 200)); const g = { t: document.querySelectorAll('#tb table.tbl').length, f: [...document.querySelectorAll('#tb table.tbl')].map(t => t.querySelectorAll('tr[data-k]').length), h: /Fase de grupos/.test(document.querySelector('#tb').textContent) }; const s1 = sel(); s1.value = 'k'; s1.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 200)); g.vuelve = !!document.querySelector('#tb .kolg') && !document.querySelector('#tb table.tbl'); return g; });
    ok(gv && gv.t === 8 && gv.f.every(n => n === 4) && gv.h && gv.vuelve, 'en la llave, «Ver: Fase de grupos» muestra los 8 grupos y se vuelve a la llave' + (gv ? ' (' + gv.t + ' tablas)' : ' (no hay selector)'));
    await p.evaluate(() => { const s0 = document.querySelector('#tb [data-psel="kv"]'); s0.value = 'g'; s0.dispatchEvent(new Event('change', { bubbles: true })); scrollTo(0, 0) }); await p.waitForTimeout(300); await foto(p, '5b-grupos-desde-la-llave');
    await p.evaluate(() => { const s0 = document.querySelector('#tb [data-psel="kv"]'); s0.value = 'k'; s0.dispatchEvent(new Event('change', { bubbles: true })) });
    // con los octavos en juego, la página Partido muestra los otros cruces en vivo
    const lv = await p.evaluate(async () => { post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0]; for (let t = 0; t < 3e5 && !(R.phase == 'm1' && (R.ms || []).length && R.min > 5); t++) { if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true }); ENG.tickRoom(room) } post({ a: 'pause', v: 1 }); await new Promise(r => setTimeout(r, 500)); render(); goPg(1, true); const box = document.querySelector('[data-bx=inf]'); return { ms: R.ms.length, vis: !!box && getComputedStyle(box).display != 'none', filas: document.querySelectorAll('#inf .m1').length, ojos: document.querySelectorAll('#inf [data-spec]').length, h: (document.querySelector('#inf h2') || {}).textContent }; });
    await p.evaluate(() => { if (typeof drawClose === 'function') drawClose() });
    ok(lv.ms === 8 && lv.vis && lv.filas === 8 && lv.ojos === 8 && lv.h === 'Partidos de la ronda', 'en octavos, Partido muestra los 8 cruces en vivo con el botón para espectar (' + JSON.stringify(lv) + ')');
    await p.evaluate(() => { const b = document.querySelector('[data-bx=inf]'); if (b) b.scrollIntoView({ block: 'center' }) }); await p.waitForTimeout(300); await foto(p, '5c-partidos-de-la-ronda');
    // ---- la Libertadores dentro de la carrera realista (Rosario Central, temporada 2026) ----
    const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e)));
    await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady);
    const ini = await q.evaluate(async () => {
      ENG.CFG.fastWaits = true; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'rosario' } }); await cxSeason();
      await new Promise((r, j) => { const t0 = Date.now(), iv = setInterval(() => { if (S && S.phase == 'pre') { clearInterval(iv); r(); } else if (Date.now() - t0 > 20000) { clearInterval(iv); j(new Error('no llegó a pretemporada')); } }, 20); });
      post({ a: 'pause', v: 1 }); render(); return { st: CAR.lib && CAR.lib.st, y: CAR.lib && CAR.lib.y, n: CAR.lib && CAR.lib.grupos.flat().length, aviso: !!document.querySelector('[data-lib=go]') };
    });
    ok(ini.st === 'live' && ini.y === 2027 && ini.n === 32 && !ini.aviso, 'la carrera con Rosario arranca con la Libertadores 2027 en juego, sin aviso antes de su turno');
    // adelantar la liga en el motor hasta el turno de la primera fecha de la copa
    const turno = await q.evaluate(async () => { post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0], thr = libThr({ total: R.total || (S && S.total) || 0 });
      for (let t = 0; t < 3e6 && !(R.phase == 'lobby' && R.round >= thr); t++) { if (R.phase == 'pre' || R.phase == 'lobby') ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const x = m.pend; if (x && x.id != null) { x.sh = x.sh || 'C'; x.dv = x.dv || 'L' } } ENG.tickRoom(room) }
      post({ a: 'pause', v: 1 }); await new Promise(r => setTimeout(r, 600)); render(); return { thr, round: R.round, phase: R.phase };
    });
    await q.waitForSelector('[data-lib=go]', { timeout: 10000 }).catch(() => {});
    const aviso = await q.evaluate(() => { const b = document.querySelector('[data-lib=go]'); return b && b.closest('#cxend') && b.closest('#cxend').textContent });
    ok(turno.phase === 'lobby' && turno.round >= turno.thr && /Copa Libertadores 2027 · Fase de grupos · fecha 1 de 6/.test(aviso || '') && /Jugar la Libertadores/.test(aviso || ''), 'en la fecha ' + turno.round + ' de la liga aparece «Jugar la Libertadores · fecha 1 de 13»');
    await q.evaluate(() => { const b = document.querySelector('[data-lib=go]'); if (b) b.scrollIntoView({ block: 'center' }) }); await foto(q, '6-carrera-aviso');
    const lock = await q.evaluate(() => { const b = [...document.querySelectorAll('#hd button')].find(x => /Estoy listo|Primero jugá/.test(x.textContent)); const r0 = S.me.ready; if (b) b.click();
      return { dis: !!(b && b.disabled), txt: b && b.textContent.trim(), dr: !!document.querySelector('#hd [data-r="1"]'), ready: r0 };
    });
    await q.waitForTimeout(300);
    ok(lock.dis && /Primero jugá el partido de copa/.test(lock.txt || '') && !lock.dr && !(await q.evaluate(() => S.me.ready)), 'con la copa pendiente, «Estoy listo» de la liga está deshabilitado («' + lock.txt + '») y no se puede marcar');
    await q.evaluate(() => { const b = [...document.querySelectorAll('#hd button')].find(x => /Primero jugá/.test(x.textContent)); if (b) b.scrollIntoView({ block: 'center' }) }); await foto(q, '6b-carrera-listo-bloqueado');
    await q.evaluate(() => ENG.ftSet(room, pid, {}));
    const liga0 = await q.evaluate(() => JSON.stringify({ r: S.round, t: S.table, c: S.cfg.div }));
    await q.click('[data-lib=go]');
    await q.waitForFunction(() => S && S.cfg && S.cfg.div === 'cup:libertadores', null, { timeout: 15000 }).catch(() => {});
    const sala = await q.evaluate(() => S && S.cfg && { div: S.cfg.div, cup: S.cfg.cup, me: S.me && S.me.team, grp: JSON.stringify(S.cfg.grp) === JSON.stringify(CAR.lib.grupos), lin: CAR.lib.in });
    ok(sala && sala.div === 'cup:libertadores' && sala.cup === 'Copa Libertadores 2027' && sala.me === 'rosario' && sala.grp && sala.lin === 1, 'la sala de la copa se llama «Copa Libertadores 2027», con Rosario y los grupos de la carrera');
    const tb = await q.evaluate(() => { render(); goPg(2, true); const t = document.querySelector('#tb'); return { h: [...t.querySelectorAll('h3')].map(x => x.textContent), ov: !!t.querySelector('[data-ovsel]'), filas: t.querySelectorAll('tr[data-k]').length } });
    ok(tb.h.length === 8 && /^Grupo [A-H] · tu grupo$/.test(tb.h[0]) && tb.filas === 32 && !tb.ov, 'la tabla de la copa va por grupo (el de Rosario primero) y sin el selector de divisiones de la liga');
    await q.waitForTimeout(400); await foto(q, '7-carrera-grupo');
    // jugar la primera fecha de la copa
    await q.evaluate(async () => { post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0];
      for (let t = 0; t < 3e6 && !(R.phase == 'lobby' && (R.hist || []).length >= 1); t++) { if (R.phase == 'pre' || (R.phase == 'lobby' && !(R.hist || []).length)) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const x = m.pend; if (x && x.id != null) { x.sh = x.sh || 'C'; x.dv = x.dv || 'L' } } ENG.tickRoom(room) }
      await new Promise(r => setTimeout(r, 600)); render(); });
    await q.waitForSelector('[data-lib=back]', { timeout: 10000 }).catch(() => {});
    const vuelta = await q.evaluate(() => { const b = document.querySelector('[data-lib=back]'); return b && b.closest('#cxend').textContent });
    ok(/Terminó: Fase de grupos · fecha 1 de 6/.test(vuelta || ''), 'al terminar la fecha 1 aparece «Volver a la liga»');
    await q.evaluate(() => { goPg(1, true); const b = document.querySelector('[data-lib=back]'); if (b) b.scrollIntoView({ block: 'center' }) }); await q.waitForTimeout(300); await foto(q, '8-carrera-vuelta');
    const enCopa = await q.evaluate(() => { const b = [...document.querySelectorAll('#hd button')].find(x => /Estoy listo|Volvé a la liga/.test(x.textContent)); return { xi: S.me.tac.xi.slice(), cf: ENG.ftGasto(room, pid), dis: !!(b && b.disabled), txt: b && b.textContent.trim() } });
    ok(enCopa.dis && /Volvé a la liga/.test(enCopa.txt || ''), 'en la sala de la copa, terminada la fecha, «Estoy listo» queda deshabilitado hasta volver a la liga');
    await q.click('[data-lib=back]');
    await q.waitForFunction(() => S && S.cfg && S.cfg.div !== 'cup:libertadores', null, { timeout: 15000 }).catch(() => {});
    const ftL = await q.evaluate(() => ENG.ftGet(room, pid)), sq = await q.evaluate(() => S.me.sq.length);
    const jug = [...Array(sq).keys()].filter(i => (enCopa.cf[i] || 0) > 0), nojug = [...Array(sq).keys()].filter(i => !jug.includes(i));
    ok(jug.length >= 11 && jug.every(i => ftL[i] === Math.round(enCopa.cf[i] * .3)) && jug.filter(i => ftL[i] >= 6).length >= 5 && nojug.every(i => !ftL[i]), 'cansancio entre semana: los ' + jug.length + ' que jugaron la copa vuelven a la liga con el 30 % de lo que gastaron y los demás sin cambios' + (jug.every(i => ftL[i] === Math.round(enCopa.cf[i] * .3)) ? '' : ': ' + JSON.stringify({ xi: jug, cf: enCopa.cf, l: ftL })));
    const liga1 = await q.evaluate(() => ({ s: JSON.stringify({ r: S.round, t: S.table, c: S.cfg.div }), rd: CAR.lib.rd, snap: !!CAR.lib.snap, lin: CAR.lib.in, aviso: !!document.querySelector('[data-lib=go]') }));
    ok(liga1.s === liga0 && liga1.rd === 1 && liga1.snap && liga1.lin === 0, 'de vuelta en la liga: la tabla y la fecha quedan intactas y la copa guarda la fecha 1 jugada');
    ok(!liga1.aviso, 'la fecha 2 de la copa no se pide enseguida');
    // calendario de Club con las fechas de la copa
    const cal = await q.evaluate(() => { post({ a: 'pause', v: 1 }); render(); goPg(3, true); const lib = CLROWS.filter(x => /^Libertadores/.test(x.cup || ''));
      for (let i = 0; i < 12 && !document.querySelector('#club [data-cld][aria-label^="Libertadores"]'); i++) { document.querySelector('#club [data-clm="1"]').click() }
      const d = document.querySelector('#club [data-cld][aria-label^="Libertadores"]'); if (d) d.click();
      const dias = {}; CLROWS.filter(x => x.cup).forEach(x => { const w = Math.floor((Date.parse(ENG.calDia(CAR.season, x.r, 1)) - Date.parse('2026-01-05')) / 6048e5); dias[w] = (dias[w] || 0) + 1 }); return { dos: Object.values(dias).filter(n => n > 1).length, n: lib.length, p: lib[0] && lib[0].cup, det: document.querySelector('#club .caldet') && document.querySelector('#club .caldet').textContent, dia: document.querySelector('#club .caldet small') && document.querySelector('#club .caldet small').textContent } });
    ok(cal.dos === 0 && cal.n === 12 && /^Libertadores · Grupo [A-H] · fecha 2$/.test(cal.p) && /Libertadores · Grupo/.test(cal.det || '') && /^Martes/.test(cal.dia || ''), 'el calendario de Club muestra las 12 fechas que quedan de la Libertadores, con el detalle del día, los martes, sin semanas con dos copas');
    await q.waitForTimeout(300); await q.evaluate(() => { const c = document.querySelector('#club .calh'); if (c) c.scrollIntoView({ block: 'start' }) }); await foto(q, '9-carrera-calendario');
    // cierre de la temporada: el resumen muestra el campeón, tu resultado y la clasificación a la edición siguiente
    const fin = await q.evaluate(() => { Object.assign(CAR.lib, { st: 'done', rd: 13, res: 'Cuartos de final', champ: 'br_palmeiras', snap: null }); if (CAR.cp) CAR.cp.st = 'done';
      const t = ENG.careerCfg(CAR).teams.filter(x => x != 'rosario'); t.unshift('rosario');
      const tbl = t.map((id, i) => ({ id, pj: 29, gf: 60 - i, ga: 10 + i, pts: 80 - i * 2, g: 25 - i, e: 3, p: i }));
      const sg = [Object.fromEntries(t.map((id, i) => [id, { pj: 16, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 4 }]))], r = ENG.careerClose(CAR, tbl, sg, null); if (r.error) return { err: r.error }; CAR = r.car; CAR.last = r.summary; render(); const b = document.querySelector('#libsea');
      if (b) b.scrollIntoView({ block: 'center' }); return { txt: b && b.textContent, y: CAR.lib && CAR.lib.y, in: !!(CAR.lib && CAR.lib.grupos.flat().includes('rosario')), h: CAR.hist[CAR.hist.length - 1].lib } });
    ok(/Palmeiras/.test(fin.txt || '') && /Cuartos de final/.test(fin.txt || '') && /Clasificaste/.test(fin.txt || '') && fin.y === 2028 && fin.in && fin.h && fin.h.res === 'Cuartos de final', 'el resumen de temporada muestra la Libertadores y la clasificación a la 2028' + (fin.err ? ': ' + fin.err : fin.txt ? '' : ' (sin caja)'));
    await q.waitForTimeout(300); await foto(q, '10-carrera-resumen');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
