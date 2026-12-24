// Invitar a un amigo a un mano a mano, en el navegador (dos Pixel 5) y con el servidor real; solo las cuentas son simuladas. node test-ui-mano-invitar.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 41000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const CUENTAS = `const st=require('./store'),U={ta:{id:1,usuario:'Martina',c:'racing'},tb:{id:2,usuario:'Nico',c:'independiente'},tc:{id:3,usuario:'Lucho',c:'huracan'}};
Object.assign(st,{userByToken:async t=>U[t]?{id:U[t].id,usuario:U[t].usuario}:null,perfil:async id=>{const u=Object.values(U).find(x=>x.id==id)||{};return{enabled:true,perfilCompleto:true,usuario:u.usuario,clubFavorito:u.c,historial:[]}},
perfilPublico:async n=>({enabled:true,usuario:n,creado:'2026-11-20T12:00:00Z',clubFavorito:'independiente',resumen:{puntos:12,torneos:3,campeonatos:1,podios:2},historial:[],logros:[]}),
amigos:async id=>({enabled:true,recibidas:[],enviadas:[],amigos:id==3?[]:Object.values(U).filter(x=>x.id!=id&&(id==1||x.id==1)).map(x=>({id:x.id,usuario:x.usuario,club:x.c,desde:'2026-12-20T12:00:00Z'}))})});require('./server.js')`;
(async () => {
  const srv = spawn(process.execPath, ['-e', CUENTAS], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '', SERVER_2D: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch(), errs = [];
  try {
    const nueva = async (tok, usuario) => { const p = await (await browser.newContext({ ...devices['Pixel 5'] })).newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => errs.push(usuario + ': ' + e)); await p.addInitScript(a => { try { localStorage.intro = '1'; localStorage.guia = '["*"]'; if (!localStorage.lfcAuth) localStorage.lfcAuth = JSON.stringify(a); } catch (e) {} }, { tok, usuario }); await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady); return p; };
    const foto = (p, n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, 'invitar-' + n + '.png') }) : null, fase = (p, f) => p.waitForFunction(q => S && S.phase === q, f, { timeout: 15000 }), carga = p => p.evaluate(() => amgLoad());
    const B = await nueva('tb', 'Nico'), A = await nueva('ta', 'Martina');
    const invita = async () => { await carga(B); await carga(A); if (await A.evaluate(() => document.querySelector('#m21').hidden)) await A.click('#bamg'); await A.click('[data-inv="invitar:2"]'); await fase(A, 'mmq'); await carga(B); };
    await A.click('#bamg'); await carga(B); await carga(A); await A.waitForSelector('[data-inv="invitar:2"]');
    ok(await A.evaluate(() => !document.querySelector('[data-inv="invitar:3"]')), 'el botón Mano a mano sale solo en los amigos en línea'); ok(await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'la lista entra a lo ancho'); await foto(A, '1-amigos');
    await A.click('.amp[data-pc="Nico"]'); await A.waitForSelector('#pcard [data-inv="invitar:2"]'); ok(true, 'la carta de perfil también ofrece invitar'); await foto(A, '2-perfil'); await A.click('#pcard [data-pcx]');
    await invita(); ok(/Esperando a Nico/.test(await A.textContent('#rnd')) && /^2:5\d|3:00$/.test(await A.textContent('#rnd .mmt')), 'quien invita ve a quién espera y la cuenta regresiva'); await foto(A, '3-espera');
    ok(await B.evaluate(() => !document.querySelector('#minv').hidden && /Martina te invita a un mano a mano/.test(document.querySelector('#minv').textContent) && document.querySelector('#bamg .nb').textContent === '1'), 'al amigo le aparece el cartel en el inicio y el aviso en Amigos'); await foto(B, '4-cartel');
    await B.click('#bamg'); await B.waitForSelector('#amb .pide [data-inv^="aceptar"]'); ok(await B.evaluate(() => document.querySelector('#minv').hidden), 'dentro de Amigos la invitación va en la lista, sin repetir el cartel'); await foto(B, '5-lista');
    const cod = await A.evaluate(() => room), otro = await A.evaluate(async c => (await (await fetch('/api/mano/aceptar', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tc' }, body: JSON.stringify({ pid: 'intruso', name: 'Lucho', code: c }) })).json()), cod); ok(/venció/.test(otro.error || ''), 'otra cuenta con el código no entra');
    const noam = await A.evaluate(async () => (await (await fetch('/api/mano/invitar', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tb' }, body: JSON.stringify({ pid: 'zz', name: 'N', id: 3 }) })).json())); ok(/tus amigos/.test(noam.error || ''), 'no se puede invitar a quien no es amigo');
    // rechaza
    await B.click('#amb [data-inv^="rechazar"]'); await A.waitForFunction(() => /Nico no puede jugar ahora/.test(document.querySelector('#rnd').textContent), null, { timeout: 8000 }); ok(await A.evaluate(() => !document.querySelector('#rnd [data-mmo]')), 'si rechaza, se avisa y no se busca un rival al azar'); await foto(A, '6-rechazo');
    await A.click('#rnd [data-mmv]'); await A.waitForFunction(() => typeof CSTORE !== 'undefined' && !document.querySelector('#m21').hidden, null, { timeout: 15000 }); ok(true, 'Volver lleva a Amigos');
    // cancela
    await A.waitForSelector('[data-inv="invitar:2"]'); await invita(); await A.click('#rnd [data-mmx]'); await A.waitForFunction(() => typeof CSTORE !== 'undefined' && !document.querySelector('#m21').hidden, null, { timeout: 15000 }); await carga(B); ok(await B.evaluate(() => !document.querySelector('[data-inv^="aceptar"]')), 'si quien invitó cancela, la invitación desaparece');
    // cruzada: los dos se invitan
    await invita(); await B.click('[data-inv="invitar:1"]'); await Promise.all([fase(A, 'mmc'), fase(B, 'mmc')]); ok(await A.evaluate(() => room) === await B.evaluate(() => room), 'si los dos se invitan, se juntan en la misma sala'); await foto(A, '7-clubes');
    await B.evaluate(() => { post({ a: 'quit' }); }); await A.waitForFunction(() => /Nico se fue/.test(document.querySelector('#rnd').textContent), null, { timeout: 8000 }); await A.waitForTimeout(3500); ok(await A.evaluate(() => /Nico se fue/.test(document.querySelector('#rnd').textContent)), 'si el amigo se va antes de jugar, no se busca otro rival solo');
    // acepta desde el cartel y llega al partido
    await A.goto(URL0); await B.goto(URL0); await A.evaluate(() => CSTORE.whenReady); await B.evaluate(() => CSTORE.whenReady); await invita(); await B.click('#minv [data-inv^="aceptar"]'); await Promise.all([fase(A, 'mmc'), fase(B, 'mmc')]); ok(await B.evaluate(() => document.querySelector('#minv').hidden), 'aceptar desde el cartel entra directo a elegir club');
    await A.evaluate(() => post({ a: 'mmclub', team: 'racing' })); await B.evaluate(() => post({ a: 'mmclub', team: 'independiente' })); await fase(A, 'mmf'); for (const p of [A, B]) await p.evaluate(async () => { await post({ a: 'mmfil', v: 'ofensiva' }); await post({ a: 'mmalg', v: 0 }); });
    await Promise.all([fase(A, 'pre'), fase(B, 'pre')]); for (const p of [A, B]) await p.evaluate(() => post({ a: 'ready', v: true })); await Promise.all([fase(A, 'm1'), fase(B, 'm1')]); ok(true, 'el partido entre amigos empieza'); await foto(A, '8-partido');
  } catch (e) { ok(false, 'error: ' + String(e.message).slice(0, 300)); }
  ok(!errs.length, 'sin errores de JavaScript ' + errs.slice(0, 2)); await browser.close(); srv.kill(); console.log(fails ? '\n' + fails + ' FALLA(S)' : '\nTodo OK'); process.exit(fails ? 1 : 0);
})();
