// Copa Sudamericana 2026 en Copas internacionales (Chromium, Pixel 5): la tarjeta, los grupos reales, el aviso del formato y,
// al elegir un club, la fase de grupos y la llave con el playoff contra los terceros de la Libertadores.
// node test-ui-sudamericana.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 40000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'sudamericana-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    await p.evaluate(() => { buildCups(); goM('m3') }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#bci').click()); await p.waitForTimeout(300);
    const cards = await p.evaluate(() => [...document.querySelectorAll('#m41:not([hidden]) #cli .cupc')].map(b => ({ id: b.dataset.cup, txt: b.textContent })));
    ok(cards.length === 2 && cards[0].id === 'libertadores' && cards[1].id === 'sudamericana' && /Copa Sudamericana 2026/.test(cards[1].txt) && /32 clubes/.test(cards[1].txt) && /terceros de la Libertadores/.test(cards[1].txt), 'Copas internacionales: la Libertadores y la Sudamericana, con su formato en la tarjeta');
    await foto(p, '1-seccion');
    await p.click('#cli [data-cup="sudamericana"]'); await p.waitForTimeout(300);
    const m4 = await p.evaluate(() => ({ tit: $('#ct4').textContent, fmt: $('#cfm').closest('label').hidden, cnp: $('#cnp').closest('label').hidden, info: !$('#cfi').hidden && $('#cfi').textContent,
      grupos: [...document.querySelectorAll('#cg [data-tm]')].length, h: document.querySelector('#cg').textContent, back: $('#m4 .bk').dataset.back }));
    ok(/Copa Sudamericana 2026/.test(m4.tit) && m4.fmt && m4.cnp && /playoff contra los terceros/.test(m4.info || '') && /final a partido único/.test(m4.info || ''), 'formato fijo con el aviso del playoff contra los terceros de la Libertadores');
    ok(m4.grupos === 32 && /Grupo A/.test(m4.h) && /Grupo H/.test(m4.h) && m4.back === '41', 'los 32 clubes del Grupo A al H; «volver» lleva a Copas internacionales');
    await foto(p, '2-grupos');
    // otra vez a la Libertadores: el aviso vuelve a ser el suyo
    await p.evaluate(() => openCup('libertadores')); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /Pasan los dos primeros/.test($('#cfi').textContent)), 'la Libertadores conserva su aviso');
    await p.evaluate(() => openCup('sudamericana')); await p.waitForTimeout(200);
    await p.evaluate(s => { const c = document.querySelector(s).closest('.cgr'); if (c && c.hidden) c.parentElement.querySelector('.cgh').click(); }, '#cg [data-tm="tigre"]'); await p.click('#cg [data-tm="tigre"]');
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cfg && S.cfg.div === 'cup:sudamericana' && ['pre', 'lobby', 'play', 'live'].includes(S.phase), null, { timeout: 15000 });
    const v = await p.evaluate(() => ({ fmt: S.cfg.fmt, legs: S.cfg.legs, fu: S.cfg.fu, n: S.cfg.n, l3: S.cfg.l3, me: S.me && S.me.team }));
    ok(v.fmt === 'grupos' && v.legs === 2 && v.fu === 1 && v.n === 32 && Array.isArray(v.l3) && v.l3.length === 8 && v.me === 'tigre', 'arranca con Tigre: grupos de 32, ida y vuelta, final única y 8 terceros de la Libertadores');
    await p.evaluate(() => { post({ a: 'pause', v: 1 }); goPg(2, true) }); await p.waitForTimeout(500);
    ok(/Copa Sudamericana 2026/.test(await p.evaluate(() => document.querySelector('#pgs').textContent)), 'la página de competición nombra la copa');
    await foto(p, '3-competicion');
    await p.evaluate(() => { ENG.CFG.fastWaits = true; post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0];
      for (let t = 0; t < 3e6 && R.cfg.fmt !== 'copa'; t++) { if (['pre', 'lobby'].includes(R.phase)) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const q = m.pend; if (q && q.id != null) { q.sh = q.sh || 'C'; q.dv = q.dv || 'L' } } ENG.tickRoom(room) } });
    await p.waitForFunction(() => S && S.cfg.fmt === 'copa' && Array.isArray(S.br), null, { timeout: 20000, polling: 200 }).catch(() => {});
    const br = await p.evaluate(() => S && Array.isArray(S.br) && { rondas: S.br.map(r => r.length), byes: S.br[0].filter(t => t.bye).length, txt: (post({ a: 'pause', v: 1 }), render(), goPg(2, true), document.querySelector('#pgs').textContent) });
    ok(br && JSON.stringify(br.rondas) === '[16,8,4,2,1]' && br.byes === 8, 'después de los grupos: playoff (8 cruces y 8 que esperan), octavos, cuartos, semis y final');
    ok(br && /Playoffs/.test(br.txt) && /partido único/.test(br.txt), 'la llave muestra la ronda «Playoffs» y la final a partido único');
    // el pase a la llave muestra el sorteo animado (igual que la Libertadores): se lo deja terminar solo («Sortear todo») y se cierra
    await p.waitForTimeout(600); const dr = await p.evaluate(() => { const t = document.body.innerText; return /SORTEO|Sorteo/.test(t) && /Equipos/.test(t) });
    if (dr) { await foto(p, '4-sorteo'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Sortear todo/.test(x.textContent)); if (b) b.click() }); await p.waitForTimeout(800); await foto(p, '5-sorteo-fin'); await p.evaluate(() => { if (typeof drawClose === 'function') drawClose() }) }
    await p.waitForTimeout(400); await p.evaluate(() => { const k = document.querySelector('.kolg'); if (k) k.scrollIntoView({ block: 'center' }) }); await foto(p, '6-llave');
    // ---- la Sudamericana dentro de la carrera realista (Racing, temporada 2026) ----
    const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e)));
    await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady);
    const avanza = (cond) => q.evaluate(async (cond) => { post({ a: 'pause', v: 0 }); const R = ENG.rooms[room], me = R.order[0], f = new Function('R', 'thr', 'return ' + cond), thr = libThr({ total: R.total || 0 });
      for (let t = 0; t < 3e6 && !f(R, thr); t++) { if (R.phase == 'pre' || (R.phase == 'lobby' && !f(R, thr))) ENG.act({ a: 'ready', room, pid: me, v: true }); for (const m of R.ms || []) { const x = m.pend; if (x && x.id != null) { x.sh = x.sh || 'C'; x.dv = x.dv || 'L' } } ENG.tickRoom(room) }
      post({ a: 'pause', v: 1 }); await new Promise(r => setTimeout(r, 600)); render(); return { round: R.round, phase: R.phase, thr } }, cond);
    const ini = await q.evaluate(async () => { ENG.CFG.fastWaits = true; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'racing' } }); await cxSeason(); post({ a: 'pause', v: 1 }); render();
      return { st: CAR.sud && CAR.sud.st, lib: CAR.lib && CAR.lib.st, n: CAR.sud && CAR.sud.grupos.flat().length, k: IK(), aviso: !!document.querySelector('[data-lib=go]') } });
    ok(ini.st === 'live' && ini.lib === 'done' && ini.n === 32 && ini.k === 'sud' && !ini.aviso, 'la carrera con Racing arranca con la Sudamericana 2027 en juego (y la Libertadores simulada), sin aviso antes de su turno');
    const t1 = await avanza("R.phase == 'lobby' && R.round >= thr");
    await q.waitForSelector('[data-lib=go]', { timeout: 10000 }).catch(() => {});
    const aviso = await q.evaluate(() => { const b = document.querySelector('[data-lib=go]'); return b && b.closest('#cxend') && b.closest('#cxend').textContent });
    ok(/Sudamericana/.test(aviso || '') && /Fase de grupos · fecha 1 de 6/.test(aviso || ''), 'en la fecha ' + t1.round + ' aparece el aviso para jugar la Sudamericana (Fase de grupos · fecha 1 de 6)' + (aviso ? '' : ': sin aviso'));
    const fases = await q.evaluate(() => [[15, 5], [15, 6], [15, 7], [15, 8], [15, 13], [15, 14], [13, 6], [13, 11], [13, 12]].map(([R, rd]) => copaFase({ R }, rd)));
    ok(JSON.stringify(fases) === JSON.stringify(['Fase de grupos · fecha 6 de 6', 'Playoffs · ida', 'Playoffs · vuelta', 'Octavos de final · ida', 'Semifinales · vuelta', 'Final', 'Octavos de final · ida', 'Semifinales · vuelta', 'Final']), 'el aviso nombra la fase en juego: ' + fases.join(' | '));
    await q.evaluate(() => { const b = document.querySelector('[data-lib=go]'); if (b) b.scrollIntoView({ block: 'center' }) }); await foto(q, '7-carrera-aviso');
    const lock = await q.evaluate(() => { const b = [...document.querySelectorAll('#hd button')].find(x => /Estoy listo|Primero jugá/.test(x.textContent)); if (b) b.click(); return { dis: !!(b && b.disabled), txt: b && b.textContent.trim(), r: S.me.ready } });
    ok(lock.dis && /Primero jugá el partido de copa/.test(lock.txt || '') && !lock.r, 'con la Sudamericana pendiente, «Estoy listo» de la liga está bloqueado');
    const liga0 = await q.evaluate(() => JSON.stringify({ r: S.round, t: S.table, c: S.cfg.div }));
    await q.click('[data-lib=go]');
    await q.waitForFunction(() => S && S.cfg && S.cfg.div === 'cup:sudamericana', null, { timeout: 15000 }).catch(() => {});
    const sala = await q.evaluate(() => S && S.cfg && { div: S.cfg.div, cup: S.cfg.cup, me: S.me && S.me.team, l3: Array.isArray(S.cfg.l3) && S.cfg.l3.length, grp: JSON.stringify(S.cfg.grp) === JSON.stringify(CAR.sud.grupos) });
    ok(sala && sala.cup === 'Copa Sudamericana 2027' && sala.me === 'racing' && sala.l3 === 8 && sala.grp, 'la sala se llama «Copa Sudamericana 2027», con Racing, los grupos de la carrera y los 8 terceros de la Libertadores');
    await avanza("R.phase == 'lobby' && (R.hist || []).length >= 1");
    await q.waitForSelector('[data-lib=back]', { timeout: 10000 }).catch(() => {});
    const vuelta = await q.evaluate(() => { const b = document.querySelector('[data-lib=back]'); return b && b.closest('#cxend').textContent });
    ok(/Terminó: Fase de grupos · fecha 1 de 6/.test(vuelta || ''), 'al terminar la fecha 1 aparece «Volver a la liga»');
    await q.click('[data-lib=back]');
    await q.waitForFunction(() => S && S.cfg && S.cfg.div !== 'cup:sudamericana', null, { timeout: 15000 }).catch(() => {});
    const liga1 = await q.evaluate(() => ({ s: JSON.stringify({ r: S.round, t: S.table, c: S.cfg.div }), rd: CAR.sud.rd, snap: !!CAR.sud.snap, in: CAR.sud.in }));
    ok(liga1.s === liga0 && liga1.rd === 1 && liga1.snap && !liga1.in, 'de vuelta en la liga: tabla y fecha intactas, la copa guarda la fecha 1');
    // calendario: las fechas de la Sudamericana van los jueves
    const cal = await q.evaluate(() => { post({ a: 'pause', v: 1 }); render(); goPg(3, true); const su = CLROWS.filter(x => /^Sudamericana/.test(x.cup || ''));
      for (let i = 0; i < 12 && !document.querySelector('#club [data-cld][aria-label^="Sudamericana"]'); i++) document.querySelector('#club [data-clm="1"]').click();
      const d = document.querySelector('#club [data-cld][aria-label^="Sudamericana"]'); if (d) d.click();
      const dia = document.querySelector('#club .caldet small') && document.querySelector('#club .caldet small').textContent, em = [...document.querySelectorAll('#club [data-cld] em')].map(e => e.textContent);
      return { em, n: su.length, p: su[0] && su[0].cup, dia } });
    ok(cal.n === 14 && /^Sudamericana · Grupo [A-H] · fecha 2$/.test(cal.p || '') && /^Jueves/.test(cal.dia || ''), 'el calendario de Club muestra las 14 fechas que quedan de la Sudamericana, los jueves (' + cal.n + ', ' + cal.p + ', ' + cal.dia + ')');
    ok(cal.em.includes('Sudam.') && cal.em.includes('C. Arg.') && !cal.em.includes('Copa'), 'cada día de copa dice cuál es: «Sudam.» o «C. Arg.»');
    await q.evaluate(() => { const c = document.querySelector('#club .calh'); if (c) c.scrollIntoView({ block: 'start' }) }); await foto(q, '8-carrera-calendario');
    // tabla anual de Primera con las clasificaciones
    const an = await q.evaluate(() => { TV = 'y'; cache['#tb'] = ''; render(); goPg(2, true); const t = document.querySelector('#tb'), z = [...t.querySelectorAll('tr[data-z]')].map(x => x.dataset.z).join('');
      const leg = t.querySelector('.cqn'); if (leg) leg.scrollIntoView({ block: 'center' }); return { z, L: (z.match(/L/g) || []).length, S: (z.match(/S/g) || []).length, leg: [...t.querySelectorAll('.zleg span')].map(x => x.textContent.trim()), nota: leg && leg.textContent,
        col: [...t.querySelectorAll('tr[data-z=L],tr[data-z=S]')].map(x => getComputedStyle(x).getPropertyValue('--zc').trim()) } });
    ok(an.L === 6 && an.S === 6 && an.leg.includes('Copa Libertadores') && an.leg.includes('Copa Sudamericana') && /Provisorio/.test(an.nota || ''), 'tabla anual de Primera: 6 a la Libertadores y 6 a la Sudamericana, con su leyenda y la aclaración de que es provisorio (' + an.z + ')');
    ok(an.col.every(c => !/#f2b705|#4aa3ff|yellow|gold/i.test(c)), 'las franjas de copa no son amarillas ni celestes');
    await q.waitForTimeout(300); await foto(q, '9-carrera-tabla-anual');
    // el campeón de la Libertadores está último: desciende, así que su lugar pasa al siguiente y se siguen viendo 6 y 6
    const ult = await q.evaluate(() => { const lib = CAR.lib, sud = CAR.sud, ver = () => { cache['#tb'] = ''; render(); return [...document.querySelectorAll('#tb tr[data-z]')].map(x => ({ id: x.dataset.k, z: x.dataset.z })) };
      const f = ver(), id = f[f.length - 1].id; CAR.lib = { ...lib, champ: id }; CAR.sud = { ...sud, champ: null }; const g = ver(); CAR.lib = lib; CAR.sud = sud; ver(); return { z: g.map(x => x.z).join(''), fila: (g.find(x => x.id === id) || {}).z } });
    ok(ult.z === 'LLLLLLSSSSSSD' && ult.fila === 'D', 'un campeón de copa en descenso no ocupa lugar: siguen siendo 6 y 6 (' + ult.z + ')');
    // carrera uruguaya: la Tabla Anual con 2 a la Libertadores y 3 a la Sudamericana
    const uy = await q.evaluate(async () => { CAR = ENG.realNew({ lg: 'uy', me: { club: 'uy_boston' } }); await cxSeason(); post({ a: 'pause', v: 1 }); UVV = 'y'; cache['#tb'] = ''; render(); goPg(2, true);
      const t = document.querySelector('#tb'), z = [...t.querySelectorAll('tr[data-z]')].map(x => x.dataset.z).join(''); t.querySelector('table').scrollIntoView({ block: 'start' }); return { z, nota: (t.querySelector('.cqn') || {}).textContent } });
    ok((uy.z.match(/L/g) || []).length === 3 && (uy.z.match(/S/g) || []).length === 3 && /vicecampeón uruguayos/.test(uy.nota || '') && /el mejor de la Anual/.test(uy.nota || ''), 'Tabla Anual uruguaya: 3 a la Libertadores y 3 a la Sudamericana, con la aclaración (' + uy.z + ')');
    await q.waitForTimeout(300); await foto(q, '10-carrera-anual-uy');
    // el líder de la Anual desciende por promedio: queda sin marca de copa y siguen siendo 3 y 3
    const uyd = await q.evaluate(() => { const h = CAR.uyh, ver = () => { cache['#tb'] = ''; render(); return [...document.querySelectorAll('#tb tr[data-k]')].map(x => ({ id: x.dataset.k, z: x.dataset.z || '' })) };
      const id = ver()[0].id; CAR.uyh = Object.fromEntries(CAR.cats[0].teams.map(x => [x, [x === id ? 0 : 40, 37]])); const g = ver(), y = g.map(x => x.z).join(''); UVV = 'p'; const baja = ver().slice(-3).some(x => x.id === id); CAR.uyh = h; UVV = 'y'; ver(); return { z: y, fila: g.find(x => x.id === id).z, baja } });
    ok(uyd.baja && !/[LS]/.test(uyd.fila) && (uyd.z.match(/L/g) || []).length === 3 && (uyd.z.match(/S/g) || []).length === 3, 'Uruguay: el que desciende por promedio no ocupa lugar en las copas (' + uyd.z + ')');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  await browser.close(); srv.kill();
  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
