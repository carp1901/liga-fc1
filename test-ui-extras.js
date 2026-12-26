// Menú de abajo con Club a la izquierda y Extras a la derecha; Extras: tabla histórica y sala de trofeos general (Pixel 5).
// node test-ui-extras.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 40000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'extras-' + n + '.png') }) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    // pantalla completa también en el menú principal, al lado de Ajustes
    const fs0 = await p.evaluate(() => ({ en: !!document.fullscreenEnabled, b: !!document.querySelector('#htop .hset #bset + #fsb0 svg') }));
    ok(fs0.en && fs0.b, 'botón de pantalla completa en el menú principal, al lado de Ajustes');
    if (SHOTS) await p.locator('#htop').screenshot({ path: path.join(SHOTS, 'extras-0-menu-principal.png') });
    // carrera con dos temporadas ya cerradas (Racing)
    await p.evaluate(async () => {
      ENG.CFG.fastWaits = true; CUR = { slot: 1 }; let car = ENG.realNew({ me: { club: 'racing' } }); car.dtn = 'Profe Test';
      const sg1 = ids => Object.fromEntries(ids.map((id, i) => [id, { pj: 15, gf: 20, ga: 10, pts: 30 - (i % 10), g: 9, e: 3, p: 3 }]));
      for (let k = 0; k < 2; k++) { const t = ENG.careerCfg(car).teams.slice().sort(() => Math.random() - .5); const r = ENG.careerClose(car, t.map((id, i) => ({ id, pj: 29, gf: 60 - i, ga: 10 + i, pts: 80 - i * 2, g: 25 - i, e: 5, p: i })), [sg1(t), sg1(t)]); car = r.car; }
      CAR = car; await cxSeason(); post({ a: 'pause', v: 1 }); render();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => { if (DRW) drawClose(); });   // según el puesto que salió al azar, Racing puede jugar una copa y se abre el sorteo: se cierra, como haría el DT
    const nav = await p.evaluate(() => ({ t: [...document.querySelectorAll('#gtop .pgb [data-pg]')].map(b => b.textContent.trim()), cur: PGN.cur, x: [...document.querySelectorAll('#pgs>.pg')].map(s => s.dataset.p) }));
    ok(nav.t.join('|') === 'Club|Plantel|Partido|Competición|Extras' && nav.x.join('') === '30124' && nav.cur === 1, 'menú: ' + nav.t.join(' · ') + ', y arranca en Partido');
    await foto(p, '0-menu');
    // optimización: mientras Extras no se ve, no se arma su HTML en cada redibujo
    const nx = await p.evaluate(() => { let n = 0; const o = extrasHTML; window.extrasHTML = extrasHTML = (...a) => (n++, o(...a)); for (let i = 0; i < 20; i++) render(); const fuera = n; goPg(4); const llegar = n - fuera; for (let i = 0; i < 20; i++) render(); const quieto = n - fuera - llegar; extrasHTML = window.extrasHTML = o; goPg(1); return { fuera, llegar, quieto }; });
    ok(nx.fuera === 0 && nx.llegar >= 1 && nx.quieto === 0, 'Extras se arma solo al estar a la vista y no se rearma si nada cambió (' + JSON.stringify(nx) + ')');
    await p.waitForTimeout(900);
    // flechas y deslizar siguen el orden nuevo
    const vis = () => p.evaluate(() => { const w = document.querySelector('#pgs'); return PGORD[Math.round(w.scrollLeft / w.clientWidth)]; });
    await p.click('#gtop [data-pg="4"]'); await p.waitForTimeout(900);
    ok(await vis() === 4 && await p.evaluate(() => PGN.cur) === 4, 'el botón «Extras» lleva a Extras, a la derecha de todo');
    const home = await p.evaluate(() => [...document.querySelectorAll('#extras .exc')].map(b => ({ k: b.dataset.ex, d: b.disabled, t: b.textContent })));
    ok(home.length === 6 && home.map(x => x.k).join() === 'mer,can,tro,dt,h2h,ht' && home.filter(x => !x.d).map(x => x.k).join() === 'mer,can,tro,dt,h2h,ht', 'Extras con 6 tarjetas, todas habilitadas');
    await foto(p, '1-extras');
    await p.evaluate(() => { const b = document.querySelector('#gtop .pga[data-pgo="-1"]'); if (b) b.click() }); await p.waitForTimeout(900);
    ok(await p.evaluate(() => PGN.cur) === 2, 'la flecha ‹ desde Extras va a Competición');
    await p.click('#gtop [data-pg="3"]'); await p.waitForTimeout(1000);
    ok(await vis() === 3 && await p.evaluate(() => document.querySelector('#gtop .pga[data-pgo="-1"]').disabled), 'Club está a la izquierda de todo (no hay página antes)');
    // tabla histórica
    await p.click('#gtop [data-pg="4"]'); await p.waitForTimeout(900);
    await p.click('#extras [data-ex="ht"]'); await p.waitForTimeout(300);
    const ht = await p.evaluate(() => { const t = document.querySelector('#extras .exht'); return { f: t ? t.querySelectorAll('tr').length - 1 : 0, me: !!document.querySelector('#extras .exht tr.me'), rec: document.querySelectorAll('#extras .exrec>div').length, sel: [...document.querySelectorAll('#extras [data-exf=div] option')].map(o => o.textContent), t1: t && t.querySelector('tr:nth-child(2) td:nth-child(3)').textContent } });
    ok(ht.f >= 30 && ht.me && ht.rec === 3 && ht.sel.length === 8 && ht.t1 === '2', 'tabla histórica de Primera: 30 o más clubes (suma ascendidos), el líder con 2 temporadas, tu club marcado, 3 récords y 8 divisiones para elegir');
    await foto(p, '2-historica');
    await p.selectOption('#extras [data-exf=div]', { index: 1 }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelectorAll('#extras .exht tr').length - 1) > 30, 'al elegir Primera Nacional cambia la tabla');
    // sala de trofeos general
    await p.click('#extras [data-ex=""]'); await p.waitForTimeout(200);
    await p.click('#extras [data-ex="tro"]'); await p.waitForTimeout(300);
    const tro = await p.evaluate(() => ({ n: document.querySelectorAll('#extras .extro details').length, tot: [...document.querySelectorAll('#extras .ext')].reduce((a, x) => a + parseInt(x.textContent), 0), all: CAR.tit.length }));
    ok(tro.n > 5 && tro.tot === tro.all, 'sala de trofeos: ' + tro.n + ' clubes campeones y la suma de títulos (' + tro.tot + ') coincide con la carrera');
    await p.evaluate(() => { const d = document.querySelector('#extras .extro details'); d.open = true }); await foto(p, '3-trofeos');
    await p.selectOption('#extras [data-exf=comp]', 'Copa Libertadores'); await p.waitForTimeout(300);
    const lib = await p.evaluate(() => ({ n: [...document.querySelectorAll('#extras .ext')].reduce((a, x) => a + parseInt(x.textContent), 0), want: CAR.tit.filter(x => x[1] === 'Copa Libertadores').length }));
    ok(lib.n === lib.want && lib.n > 0, 'filtro Libertadores: ' + lib.n + ' títulos');
    await p.selectOption('#extras [data-exf=comp]', ''); await p.selectOption('#extras [data-exf=pais]', 'uy'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#extras .extro summary b')].every(b => /\(UY\)|Peñarol|Defensor|Danubio|Wanderers|Cerro|Liverpool|Boston|Torque|Albion|Juventud|Progreso|Maldonado|Racing \(UY\)|Español|Nacional/.test(b.textContent))), 'filtro Uruguay: solo clubes uruguayos');
    await p.selectOption('#extras [data-exf=pais]', '');
    // historial entre clubes: se cuenta cada partido una sola vez, aunque se vaya y vuelva entre salas
    const hh = await p.evaluate(() => {
      const r0 = room, me = CAR.me.club, vw = fh => ({ cfg: { n: 30, div: 'ar1' }, fh });
      CAR.hh = {}; CAR.hhn = {};
      const f1 = [[me, 'river', 2, 1], ['independiente', 'sanlorenzo', 0, 0]], f2 = [['river', me, 1, 1, 'river'], ['velez', 'huracan', 3, 2]];
      room = 'liga1'; hhTick(vw([f1])); hhTick(vw([f1]));             // la misma fecha dos veces: cuenta una
      const cp0 = CAR.cp; CAR.cp = { ...(cp0 || {}), in: 1 }; room = 'copa1'; hhTick(vw([[['estudiantes', me, 0, 3]]])); CAR.cp = cp0;      // una copa en otra sala
      room = 'liga1'; hhTick(vw([f1, f2]));                           // vuelve a la liga: solo suma la fecha nueva
      room = r0; CAR.hh = { ...CAR.hh }; const k = [me, 'river'].sort().join('|');
      return { r: CAR.hh[k], k, n: Object.keys(CAR.hh).length };
    });
    const rv = hh.r, meFirst = hh.k.startsWith('racing');
    ok(rv && rv[0] === 2 && rv[2] === 0 && rv[1] + rv[3] === 2 && rv[4] + rv[5] === 5 && rv[6].split(',').length === 2 && /pb|pa/.test(rv[6]) && hh.n === 4, 'historial: cada partido se cuenta una vez, los penales definen y queda el detalle de los últimos (' + JSON.stringify(rv) + ')');
    await p.click('#extras [data-ex=""]').catch(() => {}); await p.evaluate(() => { EXV = 'h2h'; EXF.ca = CAR.me.club; EXF.cb = ''; goPg(4, true); extrasUI(S, 1) }); await p.waitForTimeout(300);
    const qv = k => p.evaluate(k => document.querySelector('#extras [data-exq="' + k + '"]').value, k);
    const abrir = async k => { await p.tap('#extras [data-exq="' + k + '"]'); await p.waitForTimeout(300); return p.evaluate(k => { const d = document.querySelector('#extras .exqw[data-k="' + k + '"] .exqd'); return { vis: !!d && !d.hidden, n: d ? d.querySelectorAll('[data-exo]').length : 0, t: d ? [...d.querySelectorAll('[data-exo] .exqn')].map(x => x.textContent) : [] } }, k); };
    const tocar = async (k, id) => { await p.tap('#extras .exqw[data-k="' + k + '"] [data-exo="' + id + '"]'); await p.waitForTimeout(400); };
    const hv = await p.evaluate(() => ({ n: [...document.querySelectorAll('#extras .exhn b')].map(x => +x.textContent), u: document.querySelectorAll('#extras .exhl li').length, t: document.querySelector('#extras .exhh').textContent, dl: document.querySelectorAll('#extras datalist').length }));
    ok(await qv('ca') === 'Racing Club' && await qv('cb') === 'River Plate' && hv.n.join() === '1,0,1' && hv.u === 2 && /penales: River/.test(hv.t) && hv.dl === 0, 'Historial Racing contra River: 1 ganado, 0 empates, 1 perdido (por penales), con los últimos partidos');
    // desplegable con buscador, con toques como en el celular
    const ab = await abrir('ca');
    ok(ab.vis && ab.n === 7, 'tocar «Club» abre la lista con todos los clubes (' + ab.n + ')');
    if (SHOTS) await foto(p, '4a-desplegable');
    await p.tap('#extras h2.sec'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelector('#extras .exqw[data-k="ca"] .exqd').hidden) && await qv('ca') === 'Racing Club', 'tocar afuera cierra la lista y deja el club como estaba');
    await abrir('cb'); await p.keyboard.type('estu'); await p.waitForTimeout(300);
    const fl = await p.evaluate(() => [...document.querySelectorAll('#extras .exqw[data-k="cb"] [data-exo]')].map(b => b.dataset.exo));
    ok(fl.join() === 'estudiantes', 'escribir «estu» en «Contra» deja solo a Estudiantes (' + fl.join() + ')');
    await tocar('cb', 'estudiantes');
    ok(await qv('cb') === 'Estudiantes (LP)' && await p.evaluate(() => /Copa Argentina/.test(document.querySelector('#extras .exhl').textContent) && [...document.querySelectorAll('#extras .exhn b')].map(x => +x.textContent).join() === '1,0,0'), 'tocar Estudiantes cambia el cruce y muestra el partido de copa');
    await abrir('ca'); await p.keyboard.type('velez'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#extras .exqw[data-k="ca"] [data-exo]')].map(b => b.dataset.exo).join()) === 'velez', 'escribir «velez» sin acento encuentra a Vélez');
    await tocar('ca', 'velez');
    ok(await qv('ca') === 'Vélez' && await qv('cb') === 'Huracán' && (await abrir('cb')).n === 1, 'al elegir Vélez, «Contra» pasa a Huracán y solo lista sus rivales');
    await p.tap('#extras h2.sec'); await p.waitForTimeout(300);
    // datos curiosos: paternidad y racha
    await p.evaluate(() => { CAR.hh['independiente|racing'] = [3, 0, 0, 3, 1, 7, '28L0-2,28L1-3,28L0-2']; HHV++; EXF.ca = 'racing'; EXF.cb = 'independiente'; extrasUI(S, 1) }); await p.waitForTimeout(300);
    const dt = await p.evaluate(() => [...document.querySelectorAll('#extras .exhd li')].map(x => x.textContent));
    ok(dt.includes('¡Racing Club tiene de hijo a Independiente!') && dt.some(t => /Racing Club lleva 3 partidos sin perder contra Independiente/.test(t)), 'datos del cruce: ' + dt.join(' | '));
    await p.evaluate(() => scrollTo(0, 0)); await foto(p, '4-historial');
    // tarjeta para compartir
    await p.click('#extras [data-hhsh]'); await p.waitForTimeout(1500);
    const sh = await p.evaluate(() => ({ b: !!SHB, n: SHN }));
    ok(sh.b && sh.n === 'clash-futbol-historial-racing-independiente.png', 'el botón Compartir arma la tarjeta del historial (' + sh.n + ')');
    if (SHOTS) { const png = await p.evaluate(async () => { const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const [a, b] = await Promise.all([loadCrestImg('racing'), loadCrestImg('independiente')]); drawHHCard(cv.getContext('2d'), 'racing', 'independiente', CAR.hh['independiente|racing'], false, a, b); return cv.toDataURL('image/png') }); require('fs').writeFileSync(path.join(SHOTS, 'extras-5-tarjeta.png'), Buffer.from(png.split(',')[1], 'base64')); }
    await p.keyboard.press('Escape'); await p.evaluate(() => { const c = document.querySelector('#shx,[data-shx]'); if (c) c.click() });
    // enlace desde Club
    await p.click('#gtop [data-pg="3"]'); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('#club [data-exgo=tro]').click()); await p.waitForTimeout(900);
    ok(await p.evaluate(() => PGN.cur === 4 && !!document.querySelector('#extras .extro')), 'desde la sala de trofeos de Club se abre la general');
    // ranking de técnicos
    await p.evaluate(() => { EXV = 'dt'; EXF.dtp = ''; EXA = 0; extrasUI(S, 1); scrollTo(0, 0) }); await p.waitForTimeout(300);
    const rk = await p.evaluate(() => { const f = [...document.querySelectorAll('#extras .exdt tr')].slice(1); const me = document.querySelector('#extras .exdt tr.me'); return { n: f.length, me: me && me.textContent, mov: document.querySelectorAll('#extras .exmv li').length, sel: !!document.querySelector('#extras [data-exf="dtp"]') }; });
    ok((rk.n === 60 || rk.n === 61) && /Profe Test/.test(rk.me || '') && /Racing/.test(rk.me || '') && rk.mov > 0 && rk.sel, 'ranking de técnicos: ' + rk.n + ' filas, tu fila marcada (' + (rk.me || '').replace(/\s+/g, ' ').trim() + ') y ' + rk.mov + ' movimientos');
    await foto(p, '6-tecnicos');
    // si estás más abajo del puesto 60, tu fila aparece igual, al final y con tu puesto real
    const bajo = await p.evaluate(() => { const c = CAR, k = 'yo:Profe Test', r = c.dtr[k].slice(); r[2] = 0; CAR = { ...c, dtr: { ...c.dtr, [k]: r } }; cache['#extras'] = ''; EXV = ''; extrasUI(S, 1); EXV = 'dt'; extrasUI(S, 1); const f = [...document.querySelectorAll('#extras .exdt tr')].slice(1), u = f[f.length - 1], o = { n: f.length, me: u.className.includes('me'), pos: +u.querySelector('.tps').textContent, tot: Object.keys(c.dtr).length }; window.__car = c; return o; });
    ok(bajo.n === 61 && bajo.me && bajo.pos === bajo.tot, 'abajo del 60 tu fila se ve al final con tu puesto (' + bajo.pos + '.º de ' + bajo.tot + ')');
    if (SHOTS) { await p.evaluate(() => { const u = document.querySelector('#extras .exdt tr.me'); u.scrollIntoView({ block: 'center' }) }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, 'extras-6b-tecnicos-abajo.png') }); }
    await p.evaluate(() => { CAR = window.__car; EXV = ''; extrasUI(S, 1); EXV = 'dt'; extrasUI(S, 1); scrollTo(0, 0) });
    await p.selectOption('#extras [data-exf="dtp"]', 'u'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => /Temporada 2028/.test(document.querySelector('#extras [data-exf="dtp"]').selectedOptions[0].textContent) && document.querySelectorAll('#extras .exdt tr').length > 1), 'el filtro muestra la última temporada (2028)');
    // antes del primer cierre: los DT de tu división
    await p.evaluate(() => { const c = CAR; CAR = { ...c, dt: undefined, dtr: undefined, dtm: undefined }; EXF.dtp = ''; extrasUI(S, 1); window.__dt0 = document.querySelector('#extras').textContent; CAR = c; EXK = ''; extrasUI(S, 1) });
    ok(await p.evaluate(() => /arranca al terminar la temporada/.test(window.__dt0) && /Sin DT|[A-Z][a-z]+ [A-Z]/.test(window.__dt0)), 'antes del primer cierre muestra los DT de tu división');
    // fuera de la carrera
    await p.evaluate(() => { CAR = null; EXV = ''; extrasUI(S) });
    ok(await p.evaluate(() => /Disponible en el modo carrera/.test(document.querySelector('#extras').textContent) && [...document.querySelectorAll('#extras .exc')].every(b => b.disabled)), 'fuera de la carrera: aviso y tarjetas deshabilitadas');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
