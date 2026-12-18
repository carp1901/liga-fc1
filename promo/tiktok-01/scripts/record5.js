// Graba gameplay real: Copa «Capo del Sur» (10 clubes) con San Martín de Burzaco.
// Solo se queda con partidos contra Brown (A) o Claypole que San Martín GANA sin ir nunca abajo.
// Anota cada gol: minuto, marcador, xG del remate (delta de xG) y si vino de pelota parada (cartel del 2D).
// node record4.js PUERTO carpeta [minutos]
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
const REPO = '/home/user/liga-fc1', PORT = +process.argv[2], OUT = __dirname + '/' + process.argv[3] + '/', MIN = +process.argv[4] || 40;
const U = 'http://127.0.0.1:' + PORT + '/', sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
let srv, T0; const log = [], mark = n => { const t = ((Date.now() - T0) / 1000).toFixed(2); log.push([+t, n]); console.log(t, n); };
const RIVALES = ['Claypole', 'Brown (A)', 'Temperley', 'Los Andes', 'Banfield', 'Lanús', 'Defensa y J.', 'Arsenal', 'Talleres (RE)'];
async function intento(b, k) {
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: OUT, size: { width: 1080, height: 1920 } } });
  const p = await ctx.newPage(); T0 = Date.now(); log.length = 0; p.on('pageerror', e => console.log('ERR', String(e).slice(0, 200)));
  let keep = false;
  try {
    await p.goto(U); await p.evaluate(() => CSTORE.whenReady); await sleep(1500); mark('home');
    await p.evaluate(async () => { SPD = 1; OFF = true; room = 'cup' + Math.random().toString(36).slice(2, 7); await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'cup:sur', fmt: 'liga1', n: 10 } }); start(); });
    await p.waitForSelector('#pk [data-p]'); mark('pick'); await sleep(1200);
    const y = await p.evaluate(() => { const e = document.querySelector('#pk [data-p=sanmartinburzaco]'); return e.getBoundingClientRect().top + scrollY - 420; });
    for (let i = 1; i <= 40; i++) { await p.evaluate(v => scrollTo(0, v), y * (1 - Math.cos(Math.PI * i / 40)) / 2); await sleep(30); }
    await sleep(700); mark('smb-visible');
    await p.locator('#pk [data-p=sanmartinburzaco]').tap(); mark('smb-tap'); await sleep(1200);
    await p.evaluate(() => scrollTo(0, 0)); await sleep(400);
    for (const n of RIVALES) { await p.locator('button.cbx:has-text("' + n + '")').tap(); await sleep(220); }
    await sleep(500); mark('rivales'); await p.locator('button:has-text("Confirmar rivales")').tap(); mark('confirm');
    await p.waitForFunction(() => S && S.phase == 'pre'); await sleep(2500);
    const riv = await p.evaluate(() => document.querySelector('#hd').textContent);
    const rival = /Brown/.test(riv) ? 'Brown (A)' : /Claypole/.test(riv) ? 'Claypole' : null;
    console.log('intento', k, 'rival:', (riv.match(/Próximo rival(.*?)(Local|Visitante)/) || [])[1]);
    if (!rival) return false;
    mark('pre-formacion ' + rival); await p.screenshot({ path: OUT + 'pre.png' });
    // menú nuevo de plantel: cancha con el XI y táctica con botones
    await p.locator('button[role=tab][data-pg="0"]:visible').first().tap(); await sleep(900); mark('plantel');
    await p.screenshot({ path: OUT + 'plantel-1.png' });
    const yp = await p.evaluate(() => { const e = document.querySelector('#tp .pp'); return e ? e.getBoundingClientRect().top + scrollY - 140 : 0; });
    const y0 = await p.evaluate(() => scrollY);
    for (let i = 1; i <= 30; i++) { await p.evaluate(v => scrollTo(0, v), y0 + (yp - y0) * (1 - Math.cos(Math.PI * i / 30)) / 2); await sleep(30); }
    await sleep(1800); mark('plantel-cancha'); await p.screenshot({ path: OUT + 'plantel-cancha.png' });
    const yt = await p.evaluate(() => { const e = document.querySelector('#tc'); return e ? e.getBoundingClientRect().top + scrollY - 140 : 0; });
    const y1 = await p.evaluate(() => scrollY);
    for (let i = 1; i <= 30; i++) { await p.evaluate(v => scrollTo(0, v), y1 + (yt - y1) * (1 - Math.cos(Math.PI * i / 30)) / 2); await sleep(30); }
    await sleep(1100); mark('plantel-tactica');
    const FORMS = [1, 2, 5, 7, 6, 3], fv = FORMS[(k + (+process.argv[5] || 0)) % FORMS.length];
    const fb = p.locator('#tc .fmb[data-v="' + fv + '"]'); await fb.scrollIntoViewIfNeeded(); await sleep(300); await fb.tap(); await sleep(900);
    const fname = await p.evaluate(() => { const e = document.querySelector('#tc .fmb.on'); return e ? (e.getAttribute('aria-label') || e.title || e.textContent).trim() : ''; });
    mark('formacion ' + fv + ' ' + fname); await p.screenshot({ path: OUT + 'plantel-tactica.png' });
    const y2 = await p.evaluate(() => scrollY), yp2 = await p.evaluate(() => { const e = document.querySelector('#tp .pp'); return e ? e.getBoundingClientRect().top + scrollY - 140 : 0; });
    for (let i = 1; i <= 30; i++) { await p.evaluate(v => scrollTo(0, v), y2 + (yp2 - y2) * (1 - Math.cos(Math.PI * i / 30)) / 2); await sleep(30); }
    await sleep(1700); mark('plantel-nueva-formacion'); await p.screenshot({ path: OUT + 'plantel-nueva.png' });
    await p.locator('button[role=tab][data-pg="1"]:visible').first().tap(); await sleep(1000); await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await p.locator('button:has-text("Estoy listo")').tap(); mark('listo');
    let last = '', lastXg = [0, 0], fuera = false, vimosPartido = false; const pp = []; const goles = [];
    const end = Date.now() + 480000;
    while (Date.now() < end) {
      await sleep(250);
      const s = await p.evaluate(() => {
        const sbe = document.querySelector('.sbs'); if (!sbe) return { ph: S && S.phase };
        const m = sbe.querySelector('span').textContent.match(/(\d+)\s*-\s*(\d+)/), mi = sbe.querySelector('small'), home = /^\s*San Mart/.test(sbe.parentElement.textContent);
        const st = document.body.innerText.match(/\n([\d,]+)\s*\n\s*xG\s*\n\s*([\d,]+)/);
        let lab = ''; document.querySelectorAll('canvas ~ *, .p2d *, #pitch *').forEach(e => { if (!lab && e.children.length == 0 && /TIRO LIBRE|PENAL|C[ÓO]RNER|DIRECTO|CENTRO/.test(e.textContent)) lab = e.textContent.trim(); });
        return { ph: S && S.phase, sc: m ? m[1] + '-' + m[2] : '', mi: mi ? mi.textContent : '', smb: m ? +(home ? m[1] : m[2]) : 0, riv: m ? +(home ? m[2] : m[1]) : 0, home,
          xg: st ? (home ? [st[1], st[2]] : [st[2], st[1]]).map(x => +x.replace(',', '.')) : null, lab };
      });
      if (/^m[12]$/.test(s.ph)) vimosPartido = true;
      if (s.lab) pp.push([Date.now(), s.lab]);
      if (s.sc && s.sc !== last) {
        mark('score ' + s.sc + ' min ' + s.mi + ' smb ' + s.smb + ' riv ' + s.riv);
        if (last) { const quien = s.smb > (goles.filter(g => g.smb).length) ? 'smb' : 'riv';
          const t = (Date.now() - T0) / 1000, recent = pp.filter(x => Date.now() - x[0] < 9000).map(x => x[1]);
          goles.push({ t, min: s.mi, sc: s.sc, smb: quien == 'smb', xgAntes: lastXg, pelotaParada: [...new Set(recent)] });
          await p.screenshot({ path: OUT + 'gol-' + goles.length + '.png' }); }
        last = s.sc;
      }
      if (s.xg) { if (goles.length && goles[goles.length - 1].xgDespues === undefined && Date.now() - T0 > goles[goles.length - 1].t * 1000 + 2500) goles[goles.length - 1].xgDespues = s.xg; lastXg = s.xg; }
      if (s.riv > s.smb) { mark('San Martín abajo: descarto'); fuera = true; break; }
      if (vimosPartido && s.ph && !/^(m1|m2|cer|ht|et|half|pen)/.test(s.ph) && s.ph !== 'pre') { mark('fin fase ' + s.ph); break; }
      if (vimosPartido && s.ph === 'pre') { mark('terminó (siguiente fecha)'); break; }
    }
    const fin = goles.length ? goles[goles.length - 1].sc : '0-0';
    const smb = goles.filter(g => g.smb).length, rv = goles.length - smb;
    mark('final ' + fin + ' smb ' + smb + ' riv ' + rv);
    keep = !fuera && smb > rv;
    if (keep) { await sleep(1500); fs.writeFileSync(OUT + 'log.json', JSON.stringify({ rival, log, goles }, null, 1)); }
    return keep;
  } finally {
    const vp = await p.video().path(); await ctx.close();
    if (!keep) { try { fs.unlinkSync(vp); } catch (e) {} } else fs.renameSync(vp, OUT + 'partido.webm');
  }
}
(async () => {
  srv = spawn(process.execPath, ['server.js'], { cwd: REPO, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' } });
  await new Promise(r => srv.stdout.on('data', d => /localhost/.test(d) && r()));
  const b = await chromium.launch(), dl = Date.now() + MIN * 60000;
  for (let k = 1; Date.now() < dl; k++) { try { if (await intento(b, k)) { console.log('LISTO'); break; } } catch (e) { console.log('error intento', k, String(e).slice(0, 200)); } }
  await b.close();
})().finally(() => { try { srv.kill(); } catch (e) {} });
