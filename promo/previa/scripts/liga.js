// La liga ideal: arma la sala a dedo en Torneo suelto y juega esa liga. node liga.js puerto semilla modo(fotos|sala|jugar) [carpeta]
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
const YO = 'ferro', RIV = 'argentinos banfield boca chacarita colon estudiantes gimnasia huracan independiente lanus newells platense quilmes racing river rosario sanlorenzo talleres velez'.split(' ');
exports.YO = YO; exports.RIV = RIV;
exports.abrir = async (port, seed) => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/../juego', env: { ...process.env, PORT: port, DATABASE_URL: '' } }); await new Promise(r => srv.stdout.on('data', d => /localhost/.test(d) && r()));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', String(e).slice(0, 150)));
  await p.clock.install({ time: new Date('2026-12-20T15:00:00') });
  await p.addInitScript(s => { let a = s >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; localStorage.intro = '1'; localStorage.lg = 'ar'; localStorage.guia = '["*"]'; localStorage.nm = 'Vos'; }, +seed);
  await p.goto('http://127.0.0.1:' + port + '/'); await p.evaluate(() => CSTORE.whenReady); await p.clock.pauseAt(new Date('2026-12-20T15:01:00'));
  return { p, ctx, fin: async () => { await b.close(); srv.kill(); } };
};
if (require.main === module) (async () => {
  const [, , port, seed, modo, dir = 'liga'] = process.argv, { p, ctx, fin } = await exports.abrir(port, seed), foto = n => p.screenshot({ path: dir + '/' + n + '.png' }), run = ms => p.clock.runFor(ms);
  await run(500); await p.evaluate(() => { const d = document.querySelector('#bnv'); if (d) d.hidden = true; goM('m26'); }); await run(500); await foto('1-pers');
  await p.click('#bsolo'); await run(500); await p.click('#bfree'); await run(500); await p.selectOption('#ofm', 'liga1'); await p.selectOption('#onp', '20'); await run(300); await foto('2-suelto');
  await p.click('#bo2'); await run(800); await foto('3-club');
  await p.evaluate(y => document.querySelector(`#pk [data-p="${y}"]`).click(), YO); await run(800); await foto('4-riv');
  console.log(await p.evaluate(ids => JSON.stringify(ids.map(i => { const e = document.querySelector(`#pk [data-rv="${i}"]`), r = e && e.getBoundingClientRect(); return r ? [i, Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)] : [i, null]; })), RIV));
  for (const i of RIV) { await p.evaluate(i => document.querySelector(`#pk [data-rv="${i}"]`).click(), i); await run(60); }
  await p.evaluate(() => scrollTo(0, 0)); await run(300); await foto('5-riv19'); console.log(await p.evaluate(() => document.querySelector('#pk').innerText.slice(0, 300)));
  await p.click('#pk [data-rvc]'); await run(1500); await foto('6-lobby'); console.log(await p.evaluate(() => S.phase + ' ' + Object.keys(ENG.rooms[room].table || {}).length + ' ' + JSON.stringify(ENG.rooms[room].cfg)));
  await fin();
})().catch(e => { console.log(String(e).slice(0, 500)); process.exit(1); });
