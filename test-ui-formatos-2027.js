// Formatos AFA 2027 en pantalla (celular y escritorio): pregunta de zonas, sorteo con bolilleros, tablas de Primera (Apertura, Clausura, anual y
// promedios), otras divisiones, playoffs de los 16 y resumen de la temporada. node test-ui-formatos-2027.js [capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39100 + Math.floor(Math.random() * 400), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const elegir = async (p, club) => { await p.evaluate(() => { LG = 'ar'; goM('m22'); }); await p.click('#breal'); await p.evaluate(id => document.querySelector('#cxpl [data-id="' + id + '"]').click(), club); };
const lista = p => p.waitForFunction(() => S && S.phase == 'pre' && !document.querySelector('#cxload'), null, { timeout: 40000 });
// adelanta la liga hasta la fecha n con resultados al azar, sin jugar los partidos
const saltar = (p, n) => p.evaluate(n => { const r = ENG.rooms[room], sg = r.cfg.seg; while (r.round < n) { r.fx[r.round].forEach(([a, b]) => { const x = Math.floor(Math.random() * 4) + (a == CAR.me.club ? 3 : 0), y = Math.floor(Math.random() * 4) + (b == CAR.me.club ? 3 : 0), A = r.table[a], B = r.table[b]; A.pj++; B.pj++; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.pts += 3; A.g++; B.p++ } else if (y > x) { B.pts += 3; B.g++; A.p++ } else { A.pts++; B.pts++; A.e++; B.e++ } }); r.round++; if (sg && (r.round == sg[0] || r.round == sg[0] + sg[1])) (r.segT = r.segT || []).push(JSON.parse(JSON.stringify(r.table))); } r.phase = n >= r.total ? 'end' : 'lobby'; if (r.phase == 'end') r.champ = Object.entries(r.table).sort((a, b) => b[1].pts - a[1].pts)[0][0]; r.t = 60; return post({ a: 'pause', v: 1 }) }, n).then(() => p.waitForFunction(n => S.round == n, n));
const tabla = p => p.evaluate(() => ({ t: document.querySelector('#tb h2').textContent, n: document.querySelectorAll('#tb table tr').length - 1, pj: [...document.querySelectorAll('#tb table tr')].slice(1).map(r => r.children[2].textContent), z: [...document.querySelectorAll('#tb tr[data-z]')].map(r => r.dataset.z), op: [...document.querySelectorAll('#tb [data-psel] option')].map(o => o.textContent), txt: document.querySelector('#tb').textContent }));
const ver = (p, k, v) => p.evaluate(([k, v]) => { const s = document.querySelector('#tb [data-psel="' + k + '"]'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v]);
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  const correr = async ([nom, opts]) => {
    const di = (c, m) => ok(c, nom + ': ' + m), ctx = await browser.newContext(opts), errs = []; await ctx.addInitScript(() => { try { localStorage.lg = 'ar'; localStorage.guiaVista = '1' } catch (e) {} });
    const abre = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); return p; };
    const foto = async (p, n, sel) => { if (!SHOTS) return; if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start' }), sel); await sleep(350); await p.screenshot({ path: path.join(SHOTS, nom + '-' + n + '.png') }); };
    let p = await abre();
    // 1) Primera C por sorteo
    await elegir(p, 'alem'); await p.waitForSelector('#zonask');
    di(await p.evaluate(() => document.querySelector('.zop[data-z=real]').getAttribute('aria-pressed') == 'true' && document.querySelector('.zop[data-z=azar]').getAttribute('aria-pressed') == 'false' && /Primera C/.test(document.querySelector('#zonask h2').textContent)), 'Primera C pregunta por las zonas, con «Reales 2027» marcada');
    await foto(p, '1-pregunta'); await p.click('#zonask [data-z=no]'); di(await p.evaluate(() => !document.querySelector('#zonask') && !S && !document.querySelector('#m25,#cxpl').hidden), '«Volver» deja en la elección de club');
    await p.evaluate(() => document.querySelector('#cxpl [data-id="alem"]').click()); await p.click('.zop[data-z=azar]'); di(await p.evaluate(() => document.querySelector('.zop[data-z=azar]').getAttribute('aria-pressed') == 'true'), 'se puede elegir «Por sorteo»'); await p.click('#zonask [data-z=si]');
    await lista(p); await p.waitForFunction(() => !document.querySelector('#drw').hidden, null, { timeout: 15000 }).catch(() => {});
    di(await p.evaluate(() => !document.querySelector('#drw').hidden && document.querySelectorAll('#drw .dw-b').length == 28 && [...document.querySelectorAll('#drw h4')].map(h => h.textContent).join() == 'Zona A,Zona B'), 'se abre el sorteo con 28 bolillas y dos zonas');
    await p.click('#dwn'); await sleep(150); di(await p.evaluate(() => /ZONA A/.test(document.querySelector('#dwcur').textContent) && document.querySelectorAll('#drw .dw-r').length == 0), 'primera bolilla: va a la Zona A');
    await p.click('#dwn'); await sleep(150); di(await p.evaluate(() => /ZONA B/.test(document.querySelector('#dwcur').textContent) && [0, 1].every(j => document.querySelectorAll('#drw [data-col="' + j + '"] .dw-r').length == 1)), 'segunda bolilla: su pareja va a la Zona B');
    for (let i = 0; i < 8; i++) { await p.click('#dwn'); await sleep(60); } await foto(p, '2-sorteo');
    di(await p.evaluate(() => document.querySelector('#drw').scrollWidth <= innerWidth + 1), 'el sorteo entra en el ancho de la pantalla');
    await p.click('#dwa'); await sleep(150);
    di(await p.evaluate(() => [0, 1].every(j => { const x = [...document.querySelectorAll('#drw [data-col="' + j + '"] .dw-r b')].map(b => b.textContent).sort().join(), y = S.cfg.zones[j].map(id => TM[id].name).sort().join(); return x == y }) && document.querySelectorAll('#drw .dw-r.me').length == 1), '«Sortear todo»: las dos zonas son las que se juegan y tu club queda marcado'); await foto(p, '3-zonas');
    await p.click('#dwok'); di(await p.evaluate(() => document.querySelector('#drw').hidden && S.total == 32 && !DRW), 'al seguir queda la temporada de 32 fechas');
    di(await p.evaluate(() => { render(); return document.querySelector('#drw').hidden && !!document.querySelector('#tb [data-drw]') }), 'no se repite solo y queda «Ver sorteo» en la tabla');
    di(await p.evaluate(() => { const h = fxRounds(S)[3].pairs, z = S.cfg.zones[0]; return h.length == 14 && h.every(([a, b]) => z.includes(a) != z.includes(b)) }), 'la fecha 4 es interzonal');
    await p.close();
    // 2) Nacional con zonas reales: sin sorteo
    p = await abre(); await elegir(p, 'quilmes'); await p.click('#zonask [data-z=si]'); await lista(p); await sleep(500);
    di(await p.evaluate(() => document.querySelector('#drw').hidden && S.cfg.zones.map(z => z.slice().sort().join()).join('/') == DATA.AR27.zonas.ar2.map(z => z.split(',').sort().join()).join('/') && !document.querySelector('#tb [data-drw]')), 'Nacional con zonas reales: las de AFA y sin sorteo');
    // otra división: Primera en tabla única con promedios
    await p.evaluate(() => { const s = document.querySelector('[data-ovsel]'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForFunction(() => /Primera División/.test(document.querySelector('#tb').textContent) && document.querySelector('#tb [data-psel=ot]'), null, { timeout: 30000 });
    let t = await tabla(p); di(t.n == 30 && t.op.join() == 'Apertura,Clausura,Tabla anual,Promedios' && !/Zona [AB]/.test(t.txt), 'desde otra división, Primera se ve en tabla única'); await ver(p, 'ot', 'p'); t = await tabla(p); di(t.n == 30 && t.z.join() == 'D' && /1,\d{3}/.test(t.txt), 'con su tabla de promedios'); await p.close();
    // 3) Primera
    p = await abre(); await elegir(p, 'tigre'); await lista(p); di(await p.evaluate(() => !document.querySelector('#zonask') && S.total == 30 && !S.cfg.zones), 'Primera no pregunta por zonas: 30 fechas');
    await saltar(p, 9); t = await tabla(p); di(t.t == 'Apertura' && t.n == 30 && t.pj.every(x => x == '9') && t.z.filter(x => x == 'R').length == 16 && !t.z.includes('D') && t.op.join() == 'Apertura,Clausura,Tabla anual,Promedios', 'tabla del Apertura: 30 clubes y 16 a los playoffs'); await foto(p, '4-apertura', '#tb');
    await ver(p, 'tv', 'c'); t = await tabla(p); di(t.t == 'Clausura' && t.pj.every(x => x == '0'), 'el Clausura todavía en cero');
    await ver(p, 'tv', 'y'); t = await tabla(p); di(t.t == 'Tabla anual' && t.z.includes('L') && t.z.includes('S') && t.z.filter(x => x == 'D').length == 1, 'tabla anual con copas y un descenso'); await foto(p, '5-anual', '#tb');
    await ver(p, 'tv', 'p'); t = await tabla(p); di(t.t == 'Promedios' && t.pj.filter(x => x == '9').length == 2 && t.pj.filter(x => x == '73').length == 27 && t.pj.filter(x => x == '41').length == 1 && t.z.join() == 'D' && !/NaN/.test(t.txt) && await p.evaluate(() => { const b = document.querySelector('#tb').getBoundingClientRect(), c = document.querySelector('#tb td.pt').getBoundingClientRect(); return c.right <= b.right + 1 }), 'promedios: dos ascendidos con 9 partidos, Gimnasia (M) con 41 y el resto con 73; el promedio se ve entero'); await foto(p, '6-promedios', '#tb');
    await p.evaluate(() => { TV = 0; cache['#tb'] = ''; }); await saltar(p, 15); await p.waitForSelector('[data-po=go]', { timeout: 8000 }).catch(() => {});
    di(await p.evaluate(() => { const b = document.querySelector('[data-po=go]'); return !!b && /1\.º contra 16\.º/.test(b.parentNode.textContent) && !/zona/.test(b.parentNode.textContent) }), 'al terminar el Apertura: playoffs de los 16 primeros'); await foto(p, '7-playoffs');
    const ap = await p.evaluate(() => Object.entries(S.segT[0]).map(([id, q]) => ({ id, ...q })).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.g - a.g).slice(0, 16).map(q => q.id));
    await p.evaluate(() => document.querySelector('[data-po=go]').click()); await p.waitForFunction(() => S.cfg.fmt == 'copa' && S.br, null, { timeout: 15000 });
    di(await p.evaluate(ap => S.br[0].length == 8 && S.br[0].every(t => ap.indexOf(t.a) + ap.indexOf(t.b) == 15), ap), 'octavos: 1.º-16.º, 2.º-15.º…');
    await p.evaluate(async () => { ENG.copaFast(room); await post({ a: 'pause', v: 0 }); }); await p.waitForFunction(() => S.phase == 'end', null, { timeout: 8000 }).catch(() => {}); for (let i = 0; i < 3; i++) { await p.evaluate(() => { ['#chskip', '#chok'].forEach(q => { const b = document.querySelector(q); if (b) b.click() }) }); await sleep(250); }
    await p.evaluate(() => poBack()); await p.waitForFunction(() => S.cfg.prim == 2 && S.round == 15, null, { timeout: 8000 }); await saltar(p, 16);
    await p.waitForFunction(() => { const c = document.querySelector('#tb h2'), r = document.querySelector('#tb table tr:nth-child(2)'); return c && c.textContent == 'Clausura' && r && r.children[2].textContent == '1' }, null, { timeout: 5000 }).catch(() => {}); t = await tabla(p); di(t.t == 'Clausura' && t.pj.every(x => x == '1') && await p.evaluate(() => CAR.po.done[0] == 1), 'vuelve a la liga y arranca el Clausura');
    di(await p.evaluate(() => { const m = mdTabla(S); return m.length == 5 && m[0].pts <= 3 }), 'la tabla de la previa es la del Clausura');
    // cierre: resumen con los motivos de los descensos
    await p.evaluate(() => { CAR.cp = null; CAR.lib = null; CAR.sud = null; const r = ENG.rooms[room]; while (r.round < 30) { r.fx[r.round].forEach(([a, b]) => { const A = r.table[a], B = r.table[b]; A.pj++; B.pj++; A.gf++; A.pts += 3; A.g++; B.ga++; B.p++ }); r.round++; } r.segT.push(JSON.parse(JSON.stringify(r.table))); const x = ENG.careerClose(CAR, Object.entries(r.table).map(([id, q]) => ({ id, ...q })), r.segT, null); if (x.error) throw new Error(x.error); const q = r.table[CAR.me.club]; x.summary.me.q = { ...q }; x.summary.me.gol = { n: 'I. Russo', g: 14 }; x.summary.copa = { champ: 'river', res: 'Cuartos de final' }; CAR = x.car; CAR.last = x.summary; render(); });
    await p.evaluate(() => { try { pzClose() } catch (e) {} scrollTo(0, 0) }); await foto(p, '9-fin');
    di(await p.evaluate(() => { const r = document.querySelector('#rnd'); return r.querySelectorAll('.fs-q>div').length == 6 && /Goleador del equipo/.test(r.textContent) && r.scrollWidth <= innerWidth && [...r.querySelectorAll('.fs-q>div,.fs-t')].every(d => d.scrollWidth <= d.clientWidth + 1) }), 'fin de temporada: números del año, goleador y todo dentro del ancho');
    await p.click('[data-fsh]'); await p.waitForSelector('#shi img', { timeout: 10000 }).catch(() => {}); di(await p.evaluate(() => { const i = document.querySelector('#shi img'); return !!i && i.naturalWidth == 1080 && i.naturalHeight == 1350 && !document.querySelector('#shd').hidden && /temporada-2027/.test(SHN) }), '«Compartir temporada» arma la carta y se puede descargar');
    if (SHOTS) require('fs').writeFileSync(path.join(SHOTS, nom + '-carta.png'), Buffer.from((await p.evaluate(() => document.querySelector('#shi img').src)).split(',')[1], 'base64')); await p.click('#shx');
    di(await p.evaluate(() => { const h = document.querySelector('#rnd').textContent; return /Descensos/.test(h) && /último de la tabla anual/.test(h) && !/undefined|NaN/.test(h) }), 'resumen: los descensos dicen por qué tabla bajaron');
    await p.evaluate(() => { try { pzClose() } catch (e) {} document.querySelectorAll('#rnd details').forEach(d => d.open = true); const e = [...document.querySelectorAll('#rnd b')].find(b => b.textContent == 'Descensos'); e.scrollIntoView({ block: 'center' }); }); await foto(p, '8-resumen');
    di(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await ctx.close();
  };
  try { await Promise.all([['celular', devices['Pixel 5']], ['escritorio', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }]].map(correr)); }
  finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
