// Sección «Club» (Chromium, celular): pestaña Club, Opciones y pantalla completa en la caja del torneo, directiva, hinchada
// (baja con una derrota en el clásico, la barra aprieta, despido en 0 con ofertas), camiseta propia, calendario por mes,
// trofeos, historial e ídolos. node test-ui-club.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n, el) => SHOTS ? (el ? p.locator(el).screenshot({ path: path.join(SHOTS, 'club-' + n + '.png') }) : p.screenshot({ path: path.join(SHOTS, 'club-' + n + '.png') })) : null;
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Pixel 5'] }), errs = [];
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('framenavigated', f => { if (f === p.mainFrame()) console.log('  (navegó: ' + f.url() + ')'); });
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    // carrera de 4 categorías: el DT en Racing (Primera), con Independiente en la misma categoría (clásico)
    await p.evaluate(async () => {
      ENG.CFG.fastWaits = true; CUR = { slot: 1 };
      CAR = ENG.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: 'racing', cat: 0 }, picks: [['independiente'], [], []] });
      await cxSeason();
      await new Promise((r, j) => { const t0 = Date.now(), iv = setInterval(() => { if (S && S.phase == 'pre') { clearInterval(iv); r(); } else if (Date.now() - t0 > 20000) { clearInterval(iv); j(new Error('no llegó a pretemporada')); } }, 20); });
      post({ a: 'pause', v: 1 }); render();
    });
    // menú y caja del torneo
    const nav = await p.evaluate(() => ({ tabs: [...document.querySelectorAll('#gtop .pgb [data-pg]')].map(b => b.textContent.trim()), gear: !!document.querySelector('#hdw #gear'), gtopGear: !!document.querySelector('#gtop #gear'), fs: !!document.querySelector('#hdw #fsb') }));
    ok(nav.tabs.join('|') === 'Club|Plantel|Partido|Competición|Extras', 'menú de páginas: ' + nav.tabs.join(' · '));
    ok(nav.gear && !nav.gtopGear, 'Opciones está en la caja del torneo y ya no en el menú');
    ok(nav.fs, 'botón de pantalla completa junto a Opciones');
    await p.click('#hdw #gear');
    ok(await p.evaluate(() => !document.querySelector('#gearm').hidden && document.querySelector('#gearm').children.length > 0), 'el engranaje abre el mismo menú de opciones');
    await p.click('#hdw #gear');
    ok(await p.evaluate(() => !document.querySelector('#cxdir') || document.querySelector('#cxdir').hidden), 'la caja de la directiva ya no está en la página del partido');
    await foto(p, '0-caja', '#hdw');
    const ls = await p.evaluate(async () => { const q = () => document.querySelector('#hd .lsto'), r = q().getBoundingClientRect(), h = document.querySelector('#hd').getBoundingClientRect(), o = { centro: Math.abs((r.left + r.right) - (h.left + h.right)) < 3, alto: r.height >= 54, t: q().textContent }; return o; });
    ok(ls.centro && ls.alto && /Estoy listo.*Fecha 1/.test(ls.t), '«Estoy listo» centrado, grande y con la fecha que viene ' + JSON.stringify(ls));
    // encabezado fino: competición, fecha y avance; el minuto solo en el marcador
    const hb = await p.evaluate(() => { const S0 = S, q = s => document.querySelector(s), o = { t: q('#hd h2').textContent, f: q('#hd .hbt small').textContent, av: q('#hd .hbp').getAttribute('aria-valuemax') == S.total, alto: q('#hd .hbar').offsetHeight, esc: ['m1', 'fin', 'lobby'].every(f => { const d = document.createElement('div'); d.innerHTML = hdBar({ ...S0, phase: f }, f, 6); return d.querySelector('.hbe').children.length === 1; }) };
      S = { ...S0, cfg: { ...S0.cfg, fmt: 'copa' }, br: [[1, 2, 3, 4, 5, 6, 7, 8].map(() => ({}))], rd: 0 }; const c = document.createElement('div'); c.innerHTML = hdBar(S, 'm1', 16); S = S0; o.copa = c.querySelectorAll('.hbp i').length + '/' + c.querySelectorAll('.hbp i.on').length + ' ' + c.querySelector('small b').textContent; o.tb = q('#tb').textContent.includes(fmtTxt(S, S.cfg.n)); return o; });
    ok(!/Temporada/.test(hb.t) && /^(Fecha [1-9]\d* de \d+|\d+ fechas) · 20\d\d$/.test(hb.f) && hb.av && hb.esc && hb.alto <= 48 && hb.copa === '4/1 Octavos de final' && hb.tb, 'encabezado del partido en una barra fina, con el avance; ruedas y clubes en Competición ' + JSON.stringify(hb));
    const mk = await p.evaluate(() => { const g = document.createElement('div'); const v = document.querySelector('#sb').innerHTML, pl = document.querySelector('#pl').hidden; document.querySelector('#pl').hidden = false; document.querySelector('#sb').innerHTML = '<div class=sbar><div class=sbt><span class=sbn><b>Boca</b></span></div><div class=sbs><span>0 - 0</span></div><div class=sbt><span class=sbn><b>San Martín (B)</b></span></div></div>'; fitSb(); const r = [...document.querySelectorAll('#sb .sbt b')].map(b => [b.style.fontSize, b.offsetHeight]); document.querySelector('#sb').innerHTML = v; document.querySelector('#pl').hidden = pl; return r; });
    ok(mk[0][0] === mk[1][0] && mk[0][1] === mk[1][1] && mk[0][1] < 30, 'marcador: los dos nombres en un renglón y del mismo tamaño ' + JSON.stringify(mk));
    await p.click('#gtop .pgb [data-pg="3"]'); await p.waitForTimeout(600);
    const cl = await p.evaluate(() => { const c = document.querySelector('#club'); return { txt: c.textContent, cur: PGN.cur, dias: c.querySelectorAll('.cald.pj').length, sun: [...c.querySelectorAll('.cald.pj')].every(b => new Date(b.dataset.cld + 'T12:00:00Z').getUTCDay() === 0 || /Copa/.test(b.getAttribute('aria-label'))) }; });
    ok(cl.cur === 3 && /La directiva/.test(cl.txt) && /Objetivo/.test(cl.txt) && /La hinchada/.test(cl.txt) && /60 %/.test(cl.txt), 'Club: directiva con objetivo y hinchada al 60 %');
    ok(cl.dias > 0 && cl.sun, 'calendario por mes: ' + cl.dias + ' partidos este mes, todos en domingo');
    const cab = await p.evaluate(() => { const q = s => document.querySelector('#club ' + s), nx = CLROWS.find(x => x.r > S.round && x.o); return { st: [...document.querySelectorAll('#club .clst b')].map(b => b.textContent), nx: q('.clnx') && q('.clnx').textContent.includes(TM[nx.o].name), fm: !!q('.clfm'), fuera: [...document.querySelectorAll('#club *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }; });
    ok(cab.st.length === 3 && cab.st[0] === '—' && cab.nx && !cab.fm && !cab.fuera, 'cabecera: puesto sin definir antes de jugar, próximo partido y nada fuera de la pantalla');
    const cf = await p.evaluate(() => { const mira = c => { CAR.hin.conf = c; cache['#club'] = ''; render(); const b = document.querySelector('#clhin .dirb'); return b.className.replace('dirb', '').trim(); }, r = [mira(80), mira(50), mira(10)]; mira(60); return r; });
    // con la confianza en 10 puede aparecer «la barra», como en el juego: se la atiende para seguir
    await p.waitForTimeout(500); if (await p.evaluate(() => { const o = document.getElementById('barc'); return !!o && !o.hidden; })) await p.click('#barc [data-barra]');
    ok(cf.join('|') === 'alta||baja', 'la barra de confianza cambia de color según el nivel');
    const pos = await p.evaluate(() => { const t = S.table.map((q, i) => ({ ...q, pj: 2, g: 1, e: 0, p: 1, gf: 5 - i, ga: 2, pts: 20 - i })), id = S.me.team; t.find(q => q.id === id).pts = 15.5; const a = clPos({ ...S, table: t }, id), ot = t.map(q => q.id).filter(x => x !== id), z = [[id, ot[4]], ot.filter((_, i) => i !== 4)], b = clPos({ ...S, cfg: { ...S.cfg, zones: z }, table: t }, id); return [a.pos, b.pos, b.z, clPos({ ...S, cfg: { ...S.cfg, fmt: 'copa' } }, id)]; });
    ok(pos[1] === 1 && pos[0] > 1 && pos[2] === 'Zona A' && pos[3] === null, 'el puesto sale de su zona y en una copa no se muestra (' + pos.slice(0, 3).join(', ') + ')');
    await foto(p, '1-arriba');
    // tocar un día muestra el detalle
    const d0 = await p.evaluate(() => document.querySelector('#club .cald.pj').dataset.cld);
    await p.click('#club .cald.pj');
    ok(await p.evaluate(d => document.querySelector('#club .cald.sel') && document.querySelector('#club .cald.sel').dataset.cld === d && /Fecha \d/.test(document.querySelector('#club .caldet').textContent), d0), 'tocar un día marca el partido y muestra el detalle');
    await p.click('#club [data-clm="1"]');
    ok(await p.evaluate(() => /marzo|febrero|abril/i.test(document.querySelector('#club .calh b').textContent)), 'se puede pasar de mes (' + await p.evaluate(() => document.querySelector('#club .calh b').textContent) + ')');
    await p.locator('#club .calg').scrollIntoViewIfNeeded(); await foto(p, '2-calendario', '#club .box:nth-child(4)');

    const fijo = await p.evaluate(async () => { const n = document.querySelector('#clkit'); for (let i = 0; i < 5; i++) { render(); await new Promise(r => setTimeout(r, 60)); } return n.isConnected; });
    ok(fijo, 'la pestaña no se rearma si no cambió nada (no corta el selector de color ni el desplazamiento)');
    // camiseta propia
    await p.click('#club [data-kits="stripes"]');
    await p.evaluate(() => { const i = document.querySelector('#club [data-kitc="c1"]'); i.value = '#123456'; i.dispatchEvent(new Event('change', { bubbles: true })); });
    const kit = await p.evaluate(() => ({ k: KIT_STYLES.racing, ls: JSON.parse(localStorage.kitmio || '{}').racing }));
    // la ficha de la cancha y la vista previa salen de la misma geometría, y la cabecera lleva la misma camiseta
    const dis = await p.evaluate(() => { const id = 'racing', o = { ...KIT_STYLES[id] }, malos = []; for (const [k] of KITD) { KIT_STYLES[id] = kitCon(id, k); const n = (kitSvg(id, 40).match(/<(polygon|circle)[^>]*fill="[^"]+"\/>/g) || []).length, f = KITG[k]; if (!f || n < f.length || !/gradient|data:image\/svg/.test(kitBg(id)) || /undefined|NaN/.test(kitSvg(id, 40) + kitBg(id))) malos.push(k); } KIT_STYLES[id] = o; KIT_STYLES[id] = kitCon(id, 'v'); const bg = kitBg(id), v = (bg.match(/%3Cpolygon/g) || []).length * (/no-repeat/.test(bg) ? 1 : 9); KIT_STYLES[id] = o; return { malos, v, n: KITD.length, cab: document.querySelector('#club .exhe').style.backgroundImage }; });
    ok(!dis.malos.length && dis.n >= 25 && dis.v === 1, dis.n + ' diseños, todos con ficha, vista previa y banner; la V aparece una sola vez' + (dis.malos.length ? ' (mal: ' + dis.malos + ')' : ''));
    ok(/repeating-linear-gradient/.test(dis.cab) && /18, 52, 86/.test(dis.cab), 'la cabecera usa la camiseta elegida: bastones con el color nuevo');
    const todos = await p.evaluate(() => { const c = () => document.querySelectorAll('#club [data-kits]').length, a = c(); document.querySelector('#club [data-kitm]').click(); return new Promise(r => setTimeout(() => r([a, c(), KITD.length]), 200)); });
    ok(todos[0] < 12 && todos[1] === todos[2], '«Ver los diseños» muestra todos (' + todos.join(' → ') + ')');
    await p.click('#club [data-kits="tricolor"]'); const tri = await p.evaluate(() => ({ c3: !!document.querySelector('#club [data-kitc="c3"]'), k: KIT_STYLES.racing }));
    ok(tri.c3 && tri.k.s === 'tricolor' && tri.k.c3 && tri.k.c3 !== tri.k.c2, 'un diseño de tres colores suma el selector del tercero'); await foto(p, '3b-tricolor');
    await p.click('#club [data-kitx]'); ok(await p.evaluate(c => KIT_STYLES.racing.c1 === c.c2 && KIT_STYLES.racing.c2 === c.c1, tri.k), '«Invertir colores» los cambia de lugar'); await p.click('#club [data-kitx]'); await p.click('#club [data-kits="stripes"]');
    ok(kit.k.s === 'stripes' && kit.k.c1 === '#123456' && kit.ls && kit.ls.c1 === '#123456', 'la camiseta cambia el diseño y el color y se guarda');
    await p.locator('#club .kitf').scrollIntoViewIfNeeded(); await foto(p, '3-camiseta', '#club .box:nth-child(5)');

    // hinchada: perder el clásico la baja; por debajo del 25 % la barra aprieta; en 0, despido con ofertas
    const baja = await p.evaluate(() => { CAR.hin.conf = 60; const fh = [[['racing', 'independiente', 0, 3, '', 'l']]]; hinTick({ ...S, fh, phase: 'lobby' }); return CAR.hin.conf; });
    ok(baja === 60 - 15 - 2, 'perder el clásico de local baja la hinchada 17 puntos (' + baja + ')');
    await p.evaluate(() => { CAR.hin.conf = 20; CAR.hin.bk = ''; BARRA = null; const v = { ...S, next: { o: 'independiente', h: 1 } }; barraTick(v); if (BARRA) barraUI(); });
    const br = await p.evaluate(() => { const c = document.querySelector('#barc'), r = c && c.getBoundingClientRect(); return { vis: !!c && !c.hidden && getComputedStyle(c).position === 'fixed' && r.width >= innerWidth - 1, fuera: !document.querySelector('#rnd #barc') && !document.querySelector('#rnd .bfr'), txt: c ? c.textContent : '', duro: !!document.querySelector('#barc.duro'), escudo: !!document.querySelector('#barc .bct svg, #barc .bct img'), conf: document.querySelector('#barc .bcm i') && document.querySelector('#barc .bcm i').style.width, kit: !!document.querySelector('#club .clkv svg.kitj clipPath circle') }; });
    ok(br.vis && br.fuera && /La barra te apretó/i.test(br.txt) && br.duro && br.escudo && br.conf === '20%' && br.kit && /clásico/.test(br.txt) && /te vas/.test(br.txt), 'con el clásico cerca y la hinchada baja, la barra aprieta: carta flotante con escudo y confianza (' + br.conf + ')');
    await p.waitForTimeout(450); await foto(p, '4-barra');
    await p.click('#barc [data-barra]');
    ok(await p.evaluate(() => !BARRA && document.querySelector('#barc').hidden), '«Entendido» cierra la carta');
    await p.evaluate(() => { CAR.hin.conf = 0; BARRA = null; post({ a: 'pause', v: 1 }); render(); });
    await p.waitForFunction(() => /La hinchada te echó/.test(document.querySelector('#rnd').textContent), null, { timeout: 5000 }).catch(() => {});
    const of = await p.evaluate(() => [...document.querySelectorAll('#rnd [data-hof]')].map(b => b.dataset.hof)), cat0 = await p.evaluate(() => CAR.cats[0].teams);
    ok(of.length === 3 && !of.includes('racing') && of.every(id => cat0.includes(id)), 'hinchada en 0: despido con 3 ofertas de la misma categoría');
    await foto(p, '5-despido');
    await p.click('#rnd [data-hof="' + of[0] + '"]');
    await p.waitForFunction(id => S && S.me && S.me.team === id, of[0], { timeout: 10000 }).catch(() => {});
    const nw = await p.evaluate(() => ({ club: CAR.me.club, team: S.me.team, hin: CAR.hin.conf, dir: CAR.dir.conf, obj: CAR.dir.obj && CAR.dir.obj.club, bot: Object.values(ENG.rooms[room].pl).find(x => x.bot && x.team === 'racing') }));
    ok(nw.club === of[0] && nw.team === of[0] && nw.hin === 60 && nw.dir === 50 && nw.obj === of[0] && !!nw.bot, 'al elegir: dirigís el club nuevo en la misma liga; Racing pasa a la IA; hinchada 60 y directiva 50');

    // trofeos, historial e ídolos con datos armados
    await p.evaluate(() => { const id = CAR.me.club; CAR.hist = [{ y: 2025, cat: 'Primera', pos: 1, champ: true, club: id, cpc: 1, pz: [{ k: 'gol', t: id, n: 'Goleador Prueba', v: 12 }] }]; CAR.h2h = { [id]: { racing: [3, 2, 1, 0, 5, 2], independiente: [1, 0, 0, 1, 0, 1] } }; CAR.idol = { [id]: { 'Ídolo Uno': { pj: 30, g: 15, a: 4 }, 'Ídolo Dos': { pj: 40, g: 2, a: 9 } } }; cache['#club'] = ''; render(); });
    const ex = await p.evaluate(() => document.querySelector('#club').textContent);
    ok(/Sala de trofeos/.test(ex) && /1Liga/.test(ex.replace(/\s+/g, '')) && /1Copa/.test(ex.replace(/\s+/g, '')) && /Goleador Prueba/.test(ex), 'sala de trofeos: liga, copa y premio individual');
    ok(/Historial contra rivales/.test(ex) && /Racing Club/.test(ex) && /Ídolo Uno/.test(ex) && /15 goles/.test(ex) && /40 PJ/.test(ex), 'historial contra rivales e ídolos');
    await p.locator('#club .h2h').scrollIntoViewIfNeeded(); await foto(p, '6-abajo');

    // secciones desplegables: se pliegan tocando el título, siguen plegadas al redibujar y se vuelven a abrir
    await p.evaluate(() => goPg(3, true)); await p.waitForTimeout(200);
    const secs = await p.evaluate(() => [...document.querySelectorAll('#club .box.cl')].map(b => b.id));
    ok(['cldir', 'clhin', 'clcal', 'clkit'].every(id => secs.includes(id)), 'las secciones de Club son desplegables (' + secs.join(', ') + ')');
    await p.click('#clkit > h2');
    const pl = await p.evaluate(async () => { const a = document.querySelector('#clkit').classList.contains('col') && getComputedStyle(document.querySelector('#clkit .kitf')).display === 'none'; cache['#club'] = ''; render(); await new Promise(r => setTimeout(r, 300)); return { a, b: document.querySelector('#clkit').classList.contains('col') } });
    ok(pl.a && pl.b, 'tocar el título pliega «Camiseta» y sigue plegada al redibujar');
    await p.locator('#clkit').scrollIntoViewIfNeeded(); await foto(p, '9-plegado');
    await p.click('#clkit > h2');
    ok(await p.evaluate(() => !document.querySelector('#clkit').classList.contains('col') && getComputedStyle(document.querySelector('#clkit .kitf')).display !== 'none'), 'tocarlo de nuevo la despliega');
    // fixture de Primera con zonas: cada partido una sola vez y el interzonal aclarado
    const fz = await p.evaluate(() => {
      const [a, b, c, d, e, f] = Object.keys(TM), Z = [[a, b, e], [c, d, f]], cuenta = (h, n) => (h.match(new RegExp(TM[n].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      const mk = rd => { FXS = null; FXK = null; const h = fxtHTML({ cfg: { fmt: 'liga', zones: Z }, fxl: [rd], round: 0, phase: 'pre', fh: [] }, { team: '' }); return { z: [...h.matchAll(/<div class=fxz>([^<]*)<\/div>/g)].map(x => x[1]), n: [a, b, c, d, e, f].map(t => cuenta(h, t)) }; };
      return [mk([[a, c], [b, d]]), mk([[a, b], [c, d], [e, f]])];
    });
    ok(JSON.stringify(fz[0].z) === '["Fecha de clásicos (interzonal)"]' && fz[0].n.slice(0, 4).every(x => x === 1), 'fecha de clásicos interzonal: un solo bloque y sin partidos repetidos (' + JSON.stringify(fz[0]) + ')');
    ok(JSON.stringify(fz[1].z) === '["Zona A","Zona B","Interzonal"]' && fz[1].n.every(x => x === 1), 'fecha mixta: zonas y el cruce aparte como «Interzonal» (' + JSON.stringify(fz[1]) + ')');

    // la camiseta se mantiene al recargar
    await p.reload(); await p.evaluate(() => CSTORE.whenReady);
    ok(await p.evaluate(() => KIT_STYLES.racing && KIT_STYLES.racing.c1 === '#123456'), 'la camiseta propia sigue al recargar');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'error: ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); }
  await browser.close(); srv.kill();
  console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
