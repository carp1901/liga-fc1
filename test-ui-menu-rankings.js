// Menú y rankings (Chromium, respuestas simuladas): enlaces de 44 px, resultado del desafío, vacíos con botón, podio de 1 a 3, tu puesto fijo y última pestaña.
// node test-ui-menu-rankings.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 42000 + Math.floor(Math.random() * 1000), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const CL = ['quilmes', 'lanus', 'colon', 'velez', 'platense', 'tigre', 'huracan', 'union', 'banfield', 'aldosivi', 'gimnasia', 'racing', 'temperley', 'moron', 'almagro', 'chacarita', 'atlanta', 'ferro', 'nuevachicago', 'allboys'];
const filas = (n, emp) => Array.from({ length: n }, (_, i) => ({ pos: emp && i == 1 ? 1 : i + 1, empate: !!emp && i < 2, club: CL[i % CL.length], clubFavorito: CL[i % CL.length], clubNombre: CL[i % CL.length], nombre: 'Club ' + (i + 1), titulos: 60 - i, ultimo: '2026-12-20', hinchas: 70 - i, usuario: 'Tec' + (i + 1), puntos: 300 - i * 7, campeonatos: 3, podios: 5, torneos: 9, g: 60 - i, pj: 70, p: 9, pct: 75, elo: 1400 - i * 12, rango: 'Figura', nivel: 1300 - i * 9, nombreNivel: 'Primera', formato: 'copa', campeon: i < 2, resultado: 'Eliminado en semifinales' }));
const PEST = [['clubes', '#rankclubs', '#rkb'], ['tecnicos', '#ranktech', '#trlist'], ['hinchas', '#rankfans', '#fanlist'], ['mano', '#rankmano', '#mmlist'], ['desafio', '#rankdsf', '#dsflist']];
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    for (const [nom, o] of [['celular', devices['Pixel 5']], ['chico', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }], ['escritorio', { viewport: { width: 1280, height: 800 } }]]) {
      const c = await browser.newContext({ ...o }); await c.addInitScript(() => { localStorage.guiaVista = '1'; localStorage.nm = 'Prueba'; });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); let R = [], corte = false;
      const resp = extra => r => corte ? r.abort() : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true, rows: R, total: 99, totalCuentas: 400, temporada: 2026, ...extra }) });
      await p.route('**/api/ranking*', resp({})); await p.route('**/api/desafio/tabla*', r => resp({ jugaron: R.length, campeones: Math.min(2, R.length) })(r));
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.waitForSelector('#dsftab', { state: 'visible', timeout: 8000 });
      // menú
      const m = await p.evaluate(() => ({ h: [...document.querySelectorAll('#dsftab,#m0 .legal a')].map(x => Math.round(x.getBoundingClientRect().height)), t: document.querySelector('#m0 .legal').textContent, ancho: document.querySelector('#m0').scrollWidth <= document.querySelector('#m0').clientWidth }));
      ok(m.h.length === 3 && m.h.every(h => h >= 44) && m.ancho, nom + ' · los tres enlaces del menú miden 44 px o más (' + m.h.join(', ') + ')');
      ok(/gratuito/.test(m.t) && /no oficial/.test(m.t) && /sin afiliación con clubes, ligas ni asociaciones/.test(m.t) && /pertenecen a sus dueños/.test(m.t), nom + ' · el aviso legal conserva todo su contenido');
      // desafío: sin jugar, perdido (primer resultado del día), otra cuenta y campeón
      const d = await p.evaluate(() => { const f = dsfHoy().fecha, q = s => document.querySelector('#dsf ' + s), t = () => (q('.dre') ? q('.dre>span:last-child').textContent : '') + '|' + !!q('#dsfgo') + '|' + (q('.dok') ? 1 : 0), o = []; dsfDraw(); o.push(t());
        dsfResPon(f, { club: 'quilmes', resultado: 'Eliminado en semifinales', fmt: 'copa', n: 16 }); o.push(t()); dsfResPon(f, { club: 'lanus', resultado: '3.º de 12', pos: 3, fmt: 'liga1', n: 12 }); o.push(t());
        const A = AUTH; AUTH = { usuario: 'otra', tok: 'x' }; dsfDraw(); o.push(t()); dsfResPon(f, { club: 'lanus', pos: 3, fmt: 'liga1', n: 12 }); o.push(t()); AUTH = A; dsfDraw(); o.push(t());
        const r0 = dsfRacha(); dsfMark(f, 'quilmes'); o.push(t()); return { o, r0, r1: dsfRacha() }; });
      ok(JSON.stringify(d.o) === JSON.stringify(['|true|0', 'Hoy: Semifinal|true|0', 'Hoy: Semifinal|true|0', '|true|0', 'Hoy: 3.º de 12|true|0', 'Hoy: Semifinal|true|0', 'Hoy: Campeón|false|1']) && d.r0 === 0 && d.r1 === 1, nom + ' · desafío: guarda el primer resultado, separado por cuenta, y perder no suma racha (' + d.o.join(' / ') + ')');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'menu-' + nom + '.png') });
      // rankings vacíos: frase y botón
      await p.click('#brk'); await p.waitForSelector('#rkb .rkvac', { timeout: 5000 });
      ok(await p.evaluate(() => RANK_MODE) === 'clubes', nom + ' · la primera vez abre en Clubes');
      const bot = {}; for (const [k, b, l] of PEST) { await p.click(b); await p.waitForSelector(l + ' .rkvac', { timeout: 5000 }); bot[k] = await p.evaluate(l => (document.querySelector(l + ' .rkvac button') || {}).textContent, l); }
      ok(JSON.stringify(Object.values(bot)) === JSON.stringify(['Crear sala', 'Crear sala', 'Elegir club favorito', 'Buscar mano a mano', 'Jugar el desafío']), nom + ' · cada ranking vacío invita a jugar: ' + Object.values(bot).join(' · '));
      // última pestaña, sin que «Ver tabla del día» la cambie
      await p.click('#rankmano'); await p.evaluate(() => goHome()); await p.click('#dsftab'); const m1 = await p.evaluate(() => RANK_MODE); await p.evaluate(() => goHome()); await p.click('#brk');
      ok(m1 === 'desafio' && await p.evaluate(() => RANK_MODE) === 'mano', nom + ' · «Ver tabla del día» abre el desafío y Rankings vuelve a la última pestaña');
      // con datos: 1, 2, 3 y 30 puestos (el 25 soy yo)
      for (const n of [1, 2, 3, 30]) { R = filas(n, n == 30); const mal = [];
        for (const [k, b, l] of PEST.slice(0, 4)) { await p.evaluate(() => { AUTH = { usuario: 'Tec25', tok: 'x' }; FAVC = 'quilmes'; }); await p.click(b); await p.waitForSelector(l + ' .rkpod2', { timeout: 5000 }); await p.waitForTimeout(650);
          const x = await p.evaluate(([l, n]) => { const o = document.querySelector(l), P = [...o.querySelectorAll('.rkpd')], w = o.clientWidth; return { pod: P.length, fil: o.querySelectorAll('.rkrows .rkr').length, num: P.map(e => +e.querySelector('[data-n]').textContent), desb: o.scrollWidth > w + 1, ord: P.map(e => e.className.match(/p\d/)[0]).join('') }; }, [l, n]);
          if (x.pod !== Math.min(3, n) || x.fil !== Math.max(0, n - 3) || x.desb || x.num.some(v => !(v > 20)) || x.ord !== { 1: 'p1', 2: 'p2p1' }[n] && x.ord !== 'p2p1p3') mal.push(k + ' ' + JSON.stringify(x)); }
        ok(!mal.length, nom + ' · con ' + n + ' puesto(s): podio y lista parejos en los cuatro rankings' + (mal.length ? ': ' + mal[0] : '')); }
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'rankings-' + nom + '.png') });
      const f = async () => p.evaluate(() => { const m = document.querySelector('#mmlist .rkmine'), r = m.getBoundingClientRect(); return [m.classList.contains('no'), r.top < innerHeight && r.bottom > 0, m.textContent.includes('Tec25')]; });
      const f1 = await f(); await p.evaluate(() => document.querySelector('#mmlist .rkrows .me').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); const f2 = await f();
      ok(!f1[0] && f1[1] && f1[2] && f2[0], nom + ' · tu puesto queda fijo abajo y se va cuando se ve tu fila');
      await p.fill('#mmsearch', 'zzz'); ok(await p.evaluate(() => /No hay técnicos que coincidan/.test(document.querySelector('#mmlist').textContent) && !document.querySelector('#mmlist button')), nom + ' · una búsqueda sin resultados no muestra el botón'); await p.fill('#mmsearch', '');
      // reglas cerradas, textos cortos, Offline
      const g = await p.evaluate(() => ({ n: document.querySelectorAll('#m10 .rkcal').length, ab: document.querySelectorAll('#m10 .rkcal[open]').length, t: [...document.querySelectorAll('#m10 .rkseg button')].map(b => b.textContent).join('|') }));
      ok(g.n === 5 && !g.ab && !/verificado|informado/.test(g.t), nom + ' · «Cómo se calcula» cerrado en los cinco y botones sin aclaraciones');
      R = []; await p.click('#ranktech'); await p.click('#trtipo [data-trt=offline]'); await p.waitForSelector('#trlist [data-rkgo=carrera]', { timeout: 5000 }); await p.click('#ranktechpanel .rkcal summary');
      ok(await p.evaluate(() => /no se pueden verificar/.test(document.querySelector('#trinfo').textContent) && document.querySelector('#trinfo').offsetHeight > 0), nom + ' · Offline: «Jugar una carrera» y las reglas aclaran que no se verifican');
      await p.click('#rankclubs'); await p.waitForSelector('#rkb .rkvac'); await p.evaluate(() => { $('#rkf').value = 'liga'; rkLoad(); }); await p.waitForSelector('#rkb [data-rkx=todo]', { timeout: 5000 }); await p.click('#rkb [data-rkx=todo]'); await p.waitForSelector('#rkb [data-rkgo]', { timeout: 5000 });
      ok(await p.evaluate(() => $('#rkf').value === ''), nom + ' · con filtros y sin resultados, el botón los limpia');
      corte = true; await p.click('#rankmano'); await p.waitForFunction(() => /No hay conexión/.test(document.querySelector('#mmlist').textContent), null, { timeout: 5000 }); ok(true, nom + ' · sin conexión lo avisa'); corte = false;
      // a dónde lleva cada botón
      await p.evaluate(() => { AUTH = null; }); const va = async (tab, sel, esp) => { await p.evaluate(() => { goM('m0'); goM('m10'); }); await p.click(tab); await p.click(sel); await p.waitForTimeout(250); return p.evaluate(e => !document.querySelector('#menu').hidden && !document.querySelector('#' + e).hidden, esp); };
      ok(await va('#rankclubs', '#rkb [data-rkgo=sala]', 'm14') && await va('#rankfans', '#fanlist [data-rkgo=fav]', 'm19'), nom + ' · «Crear sala» y «Elegir club favorito» llevan a donde dicen');
      ok(await p.evaluate(() => { let n = 0; const o = window.manoBuscar; window.manoBuscar = () => { n++; }; RKGO.mano[1](); window.manoBuscar = o; return n === 1; }), nom + ' · «Buscar mano a mano» busca rival');
      await p.evaluate(() => { goM('m0'); goM('m10'); }); await p.click('#rankdsf'); await p.click('#dsflist [data-rkgo=dsf]'); await p.waitForFunction(() => S && S.phase === 'pick' && OFF, null, { timeout: 10000 }); ok(true, nom + ' · «Jugar el desafío» lo arranca');
      await c.close();
    }
    ok(!errs.length, 'sin errores de página' + (errs.length ? ': ' + errs[0] : ''));
  } catch (e) { ok(false, 'excepción: ' + e.stack); } finally { await browser.close(); srv.kill(); }
  console.log(fails ? 'FALLARON ' + fails : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
