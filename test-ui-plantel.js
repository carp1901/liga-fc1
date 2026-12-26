// Plantel (Pixel 5 y escritorio): cancha con el XI, cambios tocando dos jugadores, banco por puesto, aviso de fuera de puesto,
// táctica con botones y la carta con Capitán y Pelota parada. node test-ui-plantel.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 42000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'plantel-' + n + '.png') }) : null;
const abrir = async p => {
  await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(async () => { ENG.CFG.fastWaits = true; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'lanus' } }); await cxSeason(); post({ a: 'pause', v: 1 }); render(); goPg(0); });
  await p.waitForTimeout(800);
};
const prueba = async (browser, nombre, opts) => {
  const ctx = await browser.newContext(opts), errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await abrir(p);
  const v0 = await p.evaluate(() => { const pp = document.querySelector('#tp .pp').getBoundingClientRect(), f = [...document.querySelectorAll('#tp .pp .pf')].map(b => b.getBoundingClientRect());
    return { n: f.length, dentro: f.every(r => r.left >= pp.left - 2 && r.right <= pp.right + 2 && r.top >= pp.top - 2 && r.bottom <= pp.bottom + 2), banco: document.querySelectorAll('#tp .bnk .bc').length, sq: S.me.sq.length,
      grupos: [...document.querySelectorAll('#tp .bnt')].map(x => x.textContent).join('|'), media: /Media/.test(document.querySelector('#tp .tpsm').textContent), arriba: document.querySelector('#tp').getBoundingClientRect().top < document.querySelector('#tc').getBoundingClientRect().top,
      sel: document.querySelectorAll('#tc select').length, seg: document.querySelectorAll('#tc .sgb').length, fm: document.querySelectorAll('#tc .fmb').length, ancho: document.documentElement.scrollWidth <= innerWidth };
  });
  ok(v0.n === 11 && v0.dentro && v0.banco === v0.sq - 11 && v0.grupos.startsWith('Arqueros') && v0.media && v0.arriba, nombre + ': cancha con 11 fichas adentro, ' + v0.banco + ' suplentes agrupados (' + v0.grupos + '), resumen y titulares arriba de la táctica');
  ok(v0.sel === 0 && v0.seg === 5 && v0.fm === 14 && v0.ancho, nombre + ': táctica sin menús desplegables (5 grupos de botones y 14 formaciones) y sin desborde horizontal');
  await foto(p, nombre + '-1');
  // cambiar tocando dos jugadores: titular y suplente
  const xi = await p.evaluate(() => S.me.tac.xi.slice()), sup = await p.evaluate(() => S.me.sq.map((x, i) => i).find(i => !S.me.tac.xi.includes(i) && S.me.sq[i].p == S.me.sq[S.me.tac.xi[3]].p));
  await p.click('#tp .pf[data-s="' + xi[3] + '"]'); await p.waitForTimeout(250);
  const marcado = await p.evaluate(i => !!document.querySelector('#tp .pf.on[data-s="' + i + '"]') && !!document.querySelector('#tp .tpsm.sel'), xi[3]);
  await p.click('#tp .bc[data-s="' + sup + '"]'); await p.waitForTimeout(500);
  const t1 = await p.evaluate(() => S.me.tac.xi.slice());
  ok(marcado && t1[3] === sup && !t1.includes(xi[3]), nombre + ': tocar un titular lo marca y tocar un suplente los cambia');
  // dos titulares
  await p.click('#tp .pf[data-s="' + t1[1] + '"]'); await p.waitForTimeout(200); await p.click('#tp .pf[data-s="' + t1[4] + '"]'); await p.waitForTimeout(500);
  const t2 = await p.evaluate(() => S.me.tac.xi.slice());
  ok(t2[1] === t1[4] && t2[4] === t1[1], nombre + ': tocar dos titulares los intercambia de puesto');
  // fuera de puesto: un delantero del banco por un defensor
  const dl = await p.evaluate(() => S.me.sq.map((x, i) => i).find(i => !S.me.tac.xi.includes(i) && S.me.sq[i].p == 'DEL'));
  await p.click('#tp .pf[data-s="' + t2[2] + '"]'); await p.waitForTimeout(200); await p.click('#tp .bc[data-s="' + dl + '"]'); await p.waitForTimeout(500);
  const fo = await p.evaluate(i => { const f = document.querySelector('#tp .pf.fo[data-s="' + i + '"]'); return { f: !!f, em: f && /−/.test(f.querySelector('.pfl em').textContent), txt: document.querySelector('#tp .tpsm .tfo') && document.querySelector('#tp .tpsm .tfo').textContent }; }, dl);
  ok(fo.f && fo.em && /1 fuera de puesto/.test(fo.txt || ''), nombre + ': el delantero de defensor queda marcado con la media que pierde (' + fo.txt + ')');
  await (await p.$('#tp .pp')).scrollIntoViewIfNeeded(); await foto(p, nombre + '-2');
  // tocar dos veces el mismo abre la carta: capitán y pelota parada
  const j = await p.evaluate(() => S.me.tac.xi.find(i => i != S.me.tac.cap && i != S.me.tac.pk));
  await p.click('#tp .pf[data-s="' + j + '"]'); await p.waitForTimeout(200); await p.click('#tp .pf[data-s="' + j + '"]'); await p.waitForTimeout(300);
  const card = await p.evaluate(() => ({ ok: !!document.getElementById('jcard'), t3: document.querySelectorAll('#jcard .pct3 span').length, b: document.querySelectorAll('#jcard .pccb button').length }));
  await foto(p, nombre + '-3');
  await p.click('#jcard .pccb [data-k="cap"]'); await p.waitForTimeout(200); await p.click('#jcard .pccb [data-k="pk"]'); await p.waitForTimeout(400);
  const t3 = await p.evaluate(() => ({ cap: S.me.tac.cap, pk: S.me.tac.pk, on: document.querySelectorAll('#jcard .pccb button.on').length }));
  ok(card.ok && card.t3 === 3 && card.b === 2 && t3.cap === j && t3.pk === j && t3.on === 2, nombre + ': tocar dos veces abre la carta con sus 3 mejores atributos; Capitán y Pelota parada se eligen ahí');
  // atributos por categoría: cada uno una sola vez, en el orden del puesto, sin desbordes
  const cat = await p.evaluate(() => { const out = {}, ver = q => { openCard(S.me.sq.findIndex(x => x.p == q)); const c = document.querySelector('#jcard .jc'), r = c.getBoundingClientRect(), s = c.querySelector('.jcs'), a = [...c.querySelectorAll('.jca span')];
      out[q] = { h: [...c.querySelectorAll('.jcc h4')].map(e => e.firstChild.textContent).join(), n: a.length, u: new Set(a.map(e => e.textContent)).size, cab: a.every(e => e.scrollWidth <= e.clientWidth), des: s.scrollWidth > s.clientWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 }; };
    ['POR', 'DEF', 'MED', 'DEL'].forEach(ver); const solo = document.querySelectorAll('#jcard').length; return { out, solo }; });
  const co = cat.out; ok(co.POR.h === 'Arquero,Juego,Físico,Defensa,Ataque' && co.DEF.h === 'Defensa,Físico,Juego,Ataque' && co.MED.h.startsWith('Juego') && co.DEL.h.startsWith('Ataque') && co.POR.n === 20 && [co.DEF, co.MED, co.DEL].every(x => x.n === 15) && Object.values(co).every(x => x.n === x.u && x.cab && !x.des) && cat.solo === 1, nombre + ': la carta separa los atributos por categoría según el puesto ' + JSON.stringify(co));
  await foto(p, nombre + '-carta-del'); await p.evaluate(() => openCard(S.me.sq.findIndex(x => x.p == 'POR'))); await foto(p, nombre + '-carta-por'); await p.evaluate(() => openCard(S.me.sq.findIndex(x => x.p == 'DEF'))); await foto(p, nombre + '-carta-def');
  await p.keyboard.press('Escape'); ok(!await p.$('#jcard'), nombre + ': Escape cierra la carta'); await p.evaluate(j => openCard(j), j);
  await p.click('#pcx'); await p.waitForTimeout(200);
  // táctica con botones
  await p.click('#tc [data-k="st"][data-v="2"]'); await p.waitForTimeout(300); await p.click('#tc [data-k="mk"][data-v="1"]'); await p.waitForTimeout(300);
  await p.click('#tc .fmb[data-v="1"]'); await p.waitForTimeout(500);
  const t4 = await p.evaluate(() => ({ st: S.me.tac.st, mk: S.me.tac.mk, f: S.me.tac.f, on: document.querySelector('#tc .fmb.on').dataset.v, sgo: document.querySelector('#tc [data-k="st"].on').dataset.v, n: document.querySelectorAll('#tp .pp .pf').length, top: Math.min(...[...document.querySelectorAll('#tp .pp .pf')].map(b => parseFloat(b.style.top))) }));
  ok(t4.st === 2 && t4.mk === 1 && t4.f === 1 && t4.on === '1' && t4.sgo === '2' && t4.n === 11, nombre + ': Estilo, Marcaje y la formación (4-3-3) cambian con un toque y la cancha se reacomoda');
  ok(await p.evaluate(() => { const f = [...document.querySelectorAll('#tp .pf .pfc')], a = f.filter(x => x.classList.contains('arq')), o = f.filter(x => !x.classList.contains('arq')), C = kitCols('lanus', dispKit('lanus'), KIT_STYLES.lanus || {});
    return a.length === 1 && o.length === 10 && o.every(x => { const b = decodeURIComponent(getComputedStyle(x).backgroundImage); return /^url/.test(b) && b.includes(C[0]) && b.includes(kitFigSvg((KIT_STYLES.lanus || {}).s, C, 50, 50)) }); }), nombre + ': las fichas de la cancha llevan la camiseta del club (la misma del partido) y el arquero, su buzo');
  // línea defensiva desde la cancha
  const y0 = await p.evaluate(() => parseFloat(document.querySelector('#tp .ppln').style.top));
  await p.click('#tp .ppld [data-k="ld"][data-v="2"]'); await p.waitForTimeout(400);
  const l2 = await p.evaluate(() => ({ ld: S.me.tac.ld, y: parseFloat(document.querySelector('#tp .ppln').style.top), on: document.querySelector('#tp .ppld .on').textContent }));
  await (await p.$('#tp .pp')).scrollIntoViewIfNeeded(); await foto(p, nombre + '-4');
  await p.click('#tp .ppld [data-k="ld"][data-v="0"]'); await p.waitForTimeout(400);
  const l0 = await p.evaluate(() => ({ ld: S.me.tac.ld, y: parseFloat(document.querySelector('#tp .ppln').style.top) }));
  ok(l2.ld === 2 && l2.y < y0 && l2.on === 'Alta' && l0.ld === 0 && l0.y > y0, nombre + ': la línea defensiva se sube y se baja desde la cancha (la raya se mueve: ' + y0 + '% → ' + l2.y + '% → ' + l0.y + '%)');
  ok(await p.evaluate(() => [...document.querySelectorAll('#tp .pfc')].every(c => { const r = c.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(c.firstChild); const t = g.getBoundingClientRect(); return Math.abs((t.left + t.right - r.left - r.right) / 2) < 1.5 && Math.abs((t.top + t.bottom - r.top - r.bottom) / 2) < 1.5; })), nombre + ': los números quedan centrados en las camisetas');
  await p.click('#tp [data-info]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => /Tocá dos jugadores/.test(document.querySelector('#tp .info').textContent)), nombre + ': la ayuda queda detrás del botón «?»');
  // potencial, energía y expulsado
  const pt = await p.evaluate(async () => {
    const sq = S.me.sq, ks = sq.map((x, i) => i).filter(i => sq[i].age != null).sort((a, b) => sq[a].age - sq[b].age), ver = i => { const v = document.getElementById('jcard'); if (v) v.remove(); openCard(i); const t = document.querySelector('#jcard .pot').textContent, r = document.querySelector('#jcard').textContent; document.getElementById('jcard').remove(); return [t, r]; };
    const pibe = ver(ks[0])[0], grande = ver(ks[ks.length - 1])[0], real = DATA.squadMode(S.me.team, false)[ks[0]].r, card = ver(ks[0])[1];
    const P = ENG.rooms[room].pl[pid]; P.ft = { [P.tac.xi[5]]: 40 }; post({ a: 'tac', p: { auto: 1 } }); await new Promise(r => setTimeout(r, 300)); render();
    const en = document.querySelector('#tp .pf[data-s="' + P.tac.xi[5] + '"] .pfe').title, auto = document.querySelector('#tp [data-k=auto]').checked;
    return { pibe, grande, igual: card.startsWith(String(real)), en, auto }; });
  ok(/Potencial\d+-\d+/.test(pt.pibe) && /punto máximo/.test(pt.grande) && pt.igual, nombre + ': la carta muestra la media real, el potencial del pibe (' + pt.pibe.slice(0, 14) + ') y avisa el punto máximo del veterano');
  ok(/60%/.test(pt.en) && pt.auto, nombre + ': la energía sale del motor (' + pt.en + ') y Cambios automáticos queda marcado');
  ok(!errs.length, nombre + ': sin errores de página' + (errs.length ? ' (' + errs[0] + ')' : ''));
  await ctx.close();
};
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    await prueba(browser, 'celular', { ...devices['Pixel 5'] });
    await prueba(browser, 'escritorio', { viewport: { width: 1440, height: 900 } });
  } catch (e) { ok(false, 'excepción: ' + e.message); } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
