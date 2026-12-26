// Carrera con el Argentino del Interior y el Regional Amateur en Chromium: selector por región, tabla y fixture por grupos, otras
// regiones, fase final jugada y resumen con las 8 llaves. node test-ui-carrera-interior.js [carpeta-capturas]
'use strict';
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const clic = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const m = document.querySelector('#pzm'); if (m && !m.hidden) document.querySelector('#pzsk').click(); }); await p.click(sel); };
const espera = (p, f, a, t = 10000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false);
async function carrera(b, club, fin) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, ...(SHOTS ? { deviceScaleFactor: 2 } : {}) }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  const foto = n => SHOTS ? p.screenshot({ path: path.join(SHOTS, n + '.png') }) : null;
  await p.addInitScript(() => { localStorage.intro = '1'; }); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
  await p.evaluate(club => cxGoReal(club, 'real'), club); await espera(p, () => S && S.cfg && S.cfg.zone && ['pre', 'lobby'].includes(S.phase), null, 30000); await p.evaluate(() => post({ a: 'pause', v: 1 }));
  await fin(p, foto); ok(!errs.length, club + ': sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : '')); await ctx.close();
}
// termina la fase de grupos con mi club primero y el resto al azar
const termina = p => p.evaluate(() => { const r = ENG.rooms[room], me = S.me.team, Z = r.cfg.zones || [Object.keys(r.table)]; Z.forEach(z => z.forEach((id, i) => { r.table[id] = { pj: 2 * (z.length - 1), g: 0, e: 0, p: 0, gf: id == me ? 30 : 5, ga: 5, pts: id == me ? 99 : 12 - i }; })); r.round = r.total; r.phase = 'end'; r.ms = []; r.champ = me; post({ a: 'pause', v: 1 }); });
const caja = p => p.evaluate(() => { const b = document.querySelector('#cxend'); return b && !b.hidden ? b.innerText : ''; });
const juega = async (p, foto, n) => { await clic(p, '[data-uyx=go]'); await espera(p, () => S && S.cfg && S.cfg.fmt == 'copa'); };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const b = await chromium.launch();
  try {
    await Promise.all([
      carrera(b, 'ra_surubi', async (p, foto) => {
        const sel = await p.evaluate(() => { const S0 = PC; PC = { ...PC, real: 1, me: { club: null, cat: 0 } }; cxPick('me'); const h = [...document.querySelectorAll('#cxpl .cgh')].map(x => x.querySelector('b').innerText + ' ' + x.querySelector('small').innerText); PC = S0; return h; });
        ok(sel.length === 15 && /Argentino del Interior 64/.test(sel[6]) && sel.slice(7).every(t => /^Regional · .+ \d+$/.test(t)) && sel.slice(7).reduce((a, t) => a + +t.match(/\d+$/)[0], 0) === 182, 'el selector suma el Interior y el Regional partido en ocho regiones');
        const t = await p.evaluate(() => ({ zn: S.cfg.zn, n: S.cfg.zones.length, tb: document.querySelector('#tb').innerText, lbl: S.cfg.lbl })); await foto('int-1-tabla');
        ok(t.n >= 3 && t.zn[0] === 'Grupo 1' && /Grupo \d/.test(t.tb) && !/undefined/.test(t.tb) && /Región Litoral Norte/.test(t.lbl), 'la tabla es la de mi grupo, con el nombre del grupo');
        const fx = await p.evaluate(() => fxtHTML(S, S.me).replace(/<[^>]+>/g, ' ')); ok(/Grupo 1/.test(fx) && /Grupo 2/.test(fx) && !/undefined/.test(fx), 'el fixture separa los partidos por grupo');
        await p.evaluate(() => { const s = document.querySelector('[data-ovsel]'), o = [...s.options]; s.value = o.find(x => /Regional Amateur · otras regiones/.test(x.text)).value; s.dispatchEvent(new Event('change', { bubbles: true })); }); await espera(p, () => ZV == 'o' && !!CAR.pre && /Norte · Grupo 1/.test(document.querySelector('#tb').innerText));
        const o = await p.evaluate(() => ({ t: document.querySelector('#tb').innerText, z: ovSel(S).ids.length, mias: ENG.misZonas(CAR).some(j => j == OZ) })); await foto('int-2-otras');
        ok(/Norte · Grupo 1/.test(o.t) && o.z >= 4 && !o.mias && !/undefined/.test(o.t), 'se pueden ver los grupos de las otras regiones');
        await p.evaluate(() => { ZV = 'm'; }); await termina(p); await espera(p, () => /Jugar la fase final/.test(document.querySelector('#cxend').innerText));
        ok(/Regional Amateur · Región Litoral Norte/.test(await caja(p)) && /1\.º de (8|16)/.test(await caja(p)) && /ida y vuelta/.test(await caja(p)), 'al terminar los grupos se ofrece jugar la llave regional'); await foto('int-3-fase');
        await juega(p); const c = await p.evaluate(() => { const r = ENG.rooms[room], q = r.cfg.teams; return { legs: r.cfg.legs, n: r.cfg.n, reg: q.every(id => DATA.REGDE[id] == 1), vuelta: r.br ? (r.br[0].find(t => t.b == S.me.team) ? 1 : 0) : -1, i: q.indexOf(S.me.team) }; });
        ok(c.legs === 2 && [8, 16].includes(c.n) && c.reg && c.i === 1 && c.vuelta !== 0, 'la llave es a ida y vuelta, de clubes de la región, y el mejor ubicado cierra de local'); await p.evaluate(() => { post({ a: 'pause', v: 1 }); }); await foto('int-4-llave');
        await p.evaluate(() => { ENG.copaFast(room); post({ a: 'pause', v: 1 }); }); await clic(p, '[data-uyx=back]'); await espera(p, () => S && S.cfg && S.cfg.zone && S.phase == 'end');
        ok(await p.evaluate(() => CAR.kd && CAR.kd.y == 2027 && !CAR.ux && CAR.kd.r.rds.length >= 3), '«Continuar» vuelve a la liga y guarda la llave jugada'); const camp = await p.evaluate(() => CAR.kd.r.champ);
        await espera(p, () => /Cerrar temporada/.test(document.querySelector('#cxend').innerText)); await clic(p, '[data-cs]'); await espera(p, () => CAR && CAR.season == 2028 && CAR.last, null, 60000);
        const r = await p.evaluate(() => { document.querySelectorAll('#rnd details').forEach(d => d.open = true); const c = CAR.last.cats[7]; return { ch: c.champs[1], up: c.up.length, n: document.querySelectorAll('#rnd .ff-rg').length, t: document.querySelector('#rnd').innerText, cats: CAR.cats.length }; });
        ok(r.ch === camp && r.up === 16 && r.n === 8 && r.cats === 8 && /8 campeones regionales/.test(r.t) && /Litoral Norte · Grupo/.test(r.t) && !/undefined|Zona Litoral/.test(r.t), 'el resumen usa la llave jugada y muestra las ocho regiones'); await p.evaluate(() => { document.querySelectorAll('#rnd details').forEach(d => d.open = false); const d = document.querySelector('#rnd .ff'); d.open = true; d.scrollIntoView(); }); await foto('int-5-resumen');
      }),
      carrera(b, 'ra_boxingclub', async (p, foto) => {
        ok(await p.evaluate(() => S.cfg.n == 8 && !S.cfg.zones && S.total == 14 && /Argentino del Interior · Región Patagónica/.test(S.cfg.lbl)), 'Interior: 14 fechas contra los otros siete de la región'); await foto('int-6-interior');
        await termina(p); await espera(p, () => /Jugar la fase final/.test(document.querySelector('#cxend').innerText)); ok(/partido único/.test(await caja(p)) && /de 16/.test(await caja(p)), 'Interior: se ofrece jugar los octavos');
        await juega(p); ok(await p.evaluate(() => { const r = ENG.rooms[room]; return r.cfg.n == 16 && r.cfg.legs == 1 && r.cfg.teams[0] == S.me.team; }), 'Interior: llave de 16 a partido único');
        // gano octavos y cuartos y pierdo la semifinal: ya está el ascenso
        await p.evaluate(() => { const r = ENG.rooms[room], me = S.me.team; for (let i = 0; i < 40 && ENG.rooms[room].champ == null; i++) ENG.copaFast(room); const f = r.br, q = f[1].find(t => t.a == me || t.b == me); if (!q || q.w != me) { const x = f[0].findIndex(t => t.a == me || t.b == me); f[0][x].w = me; const c = f[1][x >> 1]; if (c.a != me && c.b != me) c[x % 2 ? 'b' : 'a'] = me; c.w = me; const s = f[2][x >> 2]; if (s.a != me && s.b != me) s[(x >> 1) % 2 ? 'b' : 'a'] = me; } post({ a: 'pause', v: 1 }); });
        await espera(p, () => { const x = document.querySelector('[data-uyx=back]'); return !!x; }); ok(/(Ascendiste|Ascendés) al Federal A/.test(await caja(p)), 'Interior: llegar a semifinales ya es el ascenso'); await clic(p, '[data-uyx=back]');
        await espera(p, () => /Cerrar temporada/.test(document.querySelector('#cxend').innerText)); await clic(p, '[data-cs]'); await espera(p, () => CAR && CAR.season == 2028 && CAR.last, null, 60000);
        ok(await p.evaluate(() => CAR.last.me.res == 'sube' && CAR.cats[CAR.me.cat].div == 'ar5'), 'Interior: la temporada siguiente se juega en el Federal A'); await foto('int-7-ascenso');
      })]);
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
