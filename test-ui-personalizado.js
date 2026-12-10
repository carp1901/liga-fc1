// TOR-02: recorrido funcional del modo personalizado en Chromium (celular). Personalizado → Torneo suelto → Formato libre,
// con copa mata-mata, liga + playoffs y grupos + playoffs: se arma el torneo desde la pantalla, se elige club y rival,
// el torneo se juega entero (el reloj lo avanza el test) y termina con campeón, cuadro final y sin errores de JavaScript.
// node test-ui-personalizado.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 37000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FORMATOS = [['copa', 'Copa mata-mata'], ['mixto', 'Liga + playoffs'], ['grupos', 'Grupos + playoffs']];
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    for (const [fmt, nombre] of FORMATOS) {
      console.log('== ' + nombre);
      const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
      await p.evaluate(() => goM('m26'));
      await p.click('#bsolo'); await p.click('#bfree');
      ok(await p.evaluate(() => !document.querySelector('#m2').hidden), 'Personalizado → Torneo suelto → Formato libre abre la pantalla de armado');
      await p.selectOption('#ofm', fmt); await p.dispatchEvent('#ofm', 'change');
      const tams = await p.evaluate(() => [...document.querySelectorAll('#onp option')].map(o => +o.value));
      ok(tams.length > 0, `${nombre}: hay tamaños para elegir (${tams.join(', ')})`);
      const n = fmt === 'grupos' ? (tams.find(x => x >= 8) || tams[0]) : tams[0];
      await p.selectOption('#onp', String(n)); await p.dispatchEvent('#onp', 'change');
      await p.selectOption('#osp', '5');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `personalizado-${fmt}-1-armado.png`) });
      await p.click('#bo2');
      await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
      ok(true, `${nombre}: «Empezar torneo» crea el torneo con ${n} equipos y pasa a elegir club`);
      await p.evaluate(() => { const b = document.querySelector('#pk [data-p]'); if (b) b.click(); });
      await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }); await p.click('#pk [data-rvr]');
      await p.waitForFunction(() => S && S.phase !== 'pick', null, { timeout: 15000 });
      const cfg = await p.evaluate(() => { const r = ENG.rooms[room]; return { fmt: r.cfg.fmt, n: r.order.length + Object.keys(r.table || {}).length, eq: Object.keys(r.table || {}).length }; });
      ok(cfg.fmt === fmt, `${nombre}: la sala usa el formato elegido (${cfg.fmt})`);
      // Se juega el torneo entero: el test avanza el reloj y resuelve al instante las pelotas paradas, como la IA.
      const fin = await p.evaluate(async () => {
        const r = ENG.rooms[room]; ENG.CFG.fastWaits = true; const fmts = new Set(), vistos = new Set(); let partidos = 0;
        for (let t = 0; t < 60000 && r.phase !== 'end'; t++) {
          for (const m of r.ms || []) { const q = m.pend; if (q && q.id != null) { if (q.sh == null) q.sh = q.kind ? '-' : 'C'; if (q.dv == null) q.dv = q.kind ? '-' : 'L'; } }
          if (['pre', 'lobby'].includes(r.phase)) r.order.forEach(pid => { if (!r.pl[pid].bot) ENG.act({ a: 'ready', room, pid, v: true }); });
          fmts.add(r.cfg.fmt); for (const m of r.ms || []) if (m.finished && !vistos.has(m)) { vistos.add(m); partidos++; }
          ENG.tickRoom(room);
          if (t % 500 === 0) await new Promise(res => setTimeout(res, 0));
        }
        return { fase: r.phase, campeon: r.champ || null, partidos, fmts: [...fmts] };
      });
      ok(fin.fase === 'end' && !!fin.campeon, `${nombre}: el torneo se juega entero y termina con campeón (${fin.campeon}, ${fin.partidos} partidos, formatos ${fin.fmts.join('→')})`);
      await sleep(1500);
      await p.evaluate(() => { if (!document.querySelector('#chm').hidden && document.querySelector('#chskip')) document.querySelector('#chskip').click(); });
      await sleep(400);
      await p.evaluate(() => { if (!document.querySelector('#chm').hidden && document.querySelector('#chok')) document.querySelector('#chok').click(); });
      await sleep(400);
      const pant = await p.evaluate(() => ({ texto: document.body.innerText, fase: S && S.phase }));
      ok(pant.fase === 'end', `${nombre}: la pantalla queda en el fin de torneo`);
      ok(/campe[oó]n/i.test(pant.texto), `${nombre}: el fin de torneo muestra al campeón`);
      const etiqueta = fmt === 'copa' ? 'Mata-mata' : nombre;
      ok(await p.evaluate(e => [...document.querySelectorAll('.mu')].some(x => x.textContent.includes(e + ' · ')), etiqueta), `${nombre}: el encabezado sigue diciendo «${etiqueta}» al terminar` + (fmt === 'copa' ? '' : ' (antes, tras la fase de liga, decía «Mata-mata»)'));
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `personalizado-${fmt}-2-final.png`) });
      ok(!errs.length, `${nombre}: sin errores de JavaScript` + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
