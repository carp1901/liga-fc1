// Tests del servidor Node (TST-06, base mínima): lector de pedidos (SRV-02), IP real (SEG-03), propietario del chat por id
// y jerarquía de sanciones (SEG-01/02), y saturación de salas (SRV-01). Sin base de datos real. node test-servidor.js
'use strict';
process.env.PORT = String(39000 + Math.floor(Math.random() * 900));
process.env.CHAT_OWNER_ID = '1000';
process.env.ROOM_CREATE_MAX = '3';
process.env.TITLE_IP_MAX = '100'; // para probar el tope por cuenta (30) por separado del de IP
delete process.env.TRUST_PROXY;
process.env.SERVER_2D = '1'; // unificación online/offline: el servidor local enciende el 2D con el mismo interruptor que el Worker
const net = require('net'), path = require('path');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- store simulado para el servidor (el real se prueba más abajo con un pool simulado)
const USERS = { owner: { id: 1000, usuario: 'Dueno' }, impostor: { id: 2, usuario: 'Burzaco' }, mod: { id: 3, usuario: 'Mod' } };
const sent = [], careers = [];
const stub = new Proxy({}, { get: (t, k) => ({
  init: () => Promise.resolve(false),
  userByToken: tok => Promise.resolve(USERS[tok] || null),
  chatEsModerador: id => Promise.resolve(id === 3),
  desafios: uid => Promise.resolve(uid === 1000 ? { '2026-12-10': 'boca' } : {}),
  addCareers: recs => { careers.push(...recs); return Promise.resolve(); },
  chatEnviar: (uid, msg) => { sent.push(msg); return Promise.resolve({ ok: 1, mensaje: { id: sent.length, mensaje: msg } }); },
}[k] || (() => Promise.resolve({}))) });
const storePath = require.resolve('./store');
require.cache[storePath] = { id: storePath, filename: storePath, loaded: true, exports: stub };
const server = require('./server');
{ const E = require('./public/engine'); ok(E.CFG.auth2dServer === true && typeof E.CFG.Sim === 'function', 'el servidor local enciende el 2D con SERVER_2D=1, como el Worker (unificación online/offline)'); }

// Cuerpo de una respuesta HTTP/1.1 (con o sin chunked encoding).
function parseBody(out) {
  const i = out.indexOf('\r\n\r\n'), head = out.slice(0, i); let b = out.slice(i + 4);
  if (/transfer-encoding: chunked/i.test(head)) { let r = ''; for (;;) { const j = b.indexOf('\r\n'), n = parseInt(b.slice(0, j), 16); if (!n) break; r += b.slice(j + 2, j + 2 + n); b = b.slice(j + 2 + n + 2); } b = r; }
  try { return JSON.parse(b); } catch { return null; }
}
// Pedido HTTP crudo: permite partir el cuerpo en fragmentos de bytes y contar cuántas respuestas llegan.
function raw(method, url, chunks, headers = {}) {
  return new Promise((resolve, reject) => {
    const bodyLen = chunks.reduce((a, c) => a + c.length, 0);
    const s = net.connect(+process.env.PORT, '127.0.0.1');
    let out = '';
    s.on('data', d => out += d.toString('utf8'));
    s.on('error', reject);
    s.on('close', () => resolve({ out, status: +(/^HTTP\/1\.1 (\d+)/.exec(out) || [])[1], responses: (out.match(/HTTP\/1\.1 \d+/g) || []).length, json: parseBody(out) }));
    s.on('connect', async () => {
      const h = Object.entries({ Host: 'x', 'Content-Type': 'application/json', 'Content-Length': bodyLen, Connection: 'close', ...headers }).map(([k, v]) => k + ': ' + v).join('\r\n');
      s.write(method + ' ' + url + ' HTTP/1.1\r\n' + h + '\r\n\r\n');
      for (const c of chunks) { s.write(c); await sleep(40); }
    });
  });
}
const post = (url, obj, headers) => raw('POST', url, [Buffer.from(JSON.stringify(obj))], headers);

(async () => {
  await sleep(300);
  console.log('== SRV-02: lector de pedidos');
  const msg = 'Año señor — ñandú';
  const bytes = Buffer.from(JSON.stringify({ mensaje: msg }));
  const cut = bytes.indexOf(Buffer.from('ñ')) + 1; // parte la «ñ» (0xC3 0xB1) entre dos fragmentos
  const r1 = await raw('POST', '/api/chat', [bytes.subarray(0, cut), bytes.subarray(cut)], { Authorization: 'Bearer owner' });
  ok(r1.status === 200 && sent[sent.length - 1] === msg, 'una «ñ» partida entre fragmentos llega intacta (' + JSON.stringify(sent[sent.length - 1]) + ')');
  const r2 = await raw('POST', '/act', [Buffer.from('{"a":"create",')]);
  ok(r2.status === 400 && r2.responses === 1, 'JSON inválido: una sola respuesta 400 (respuestas: ' + r2.responses + ')');
  const big = Buffer.from(JSON.stringify({ a: 'join', pad: 'x'.repeat(9000) }));
  const r3 = await raw('POST', '/act', [big.subarray(0, 5000), big.subarray(5000)]);
  ok(r3.status === 400 && r3.responses === 1, 'pedido de más de 8 KB: una sola respuesta 400');

  console.log('\n== SEO: el dominio viejo de Render manda al actual y las páginas inexistentes dan 404');
  const viejo = { Host: 'clash-futbol-2d-online.onrender.com' };
  const v1 = await raw('GET', '/?sala=abc12', [], viejo);
  ok(v1.status === 301 && /\r\nLocation: https:\/\/clash-futbol\.pages\.dev\/\?sala=abc12\r\n/i.test(v1.out), 'Render: 301 al dominio actual y conserva ?sala=');
  const v2 = await raw('GET', '//otro.com/x', [], viejo);
  ok(v2.status !== 301 || /\r\nLocation: https:\/\/clash-futbol\.pages\.dev\//i.test(v2.out), 'Render: el 301 nunca sale del dominio del juego');
  ok((await raw('GET', '/health', [], viejo)).status === 200, 'Render: /health sigue respondiendo');
  ok((await raw('GET', '/robots.txt', [])).status === 200 && (await raw('GET', '/no-existe', [])).status === 404, 'en otro dominio no se redirige; lo inexistente da 404');
  const pub = f => require('fs').readFileSync(path.join(__dirname, 'public', f), 'utf8');
  ok(/name="robots" content="noindex"/.test(pub('404.html')), 'existe public/404.html (sin él, Cloudflare Pages responde 200 con el juego en cualquier dirección)');
  ok(!/onrender\.com/.test(pub('index.html') + pub('robots.txt') + pub('sitemap.xml')), 'index, robots y sitemap no mencionan Render');

  console.log('\n== SEG-01/02: propietario del chat por id');
  const perms = async tok => (await raw('GET', '/api/chat/permisos', [], { Authorization: 'Bearer ' + tok })).json;
  ok(JSON.stringify(await perms('owner')) === '{"owner":true,"moderador":true}', 'el id 1000 (CHAT_OWNER_ID) es propietario');
  ok((await perms('impostor')).owner === false, 'una cuenta llamada «Burzaco» no es propietaria');
  const pm = await perms('mod');
  ok(pm.owner === false && pm.moderador === true, 'un moderador no es propietario');
  const susp = await post('/api/chat/moderar', { usuario: 'Alguien', accion: 'suspender' }, { Authorization: 'Bearer mod' });
  ok(susp.status === 403, 'suspender está reservado al propietario');

  console.log('\n== SEG-03 + SRV-01: IP real y tope de salas');
  const create = (i, xff) => post('/act', { a: 'create', pid: 'h' + i, name: 'H', room: 'srv' + i + Date.now().toString(36).slice(-4), cfg: { div: 'ar1', fmt: 'liga1', n: 4 } }, xff ? { 'X-Forwarded-For': xff } : {});
  const st = [];
  for (let i = 0; i < 3; i++) st.push((await create(i, '10.0.0.' + i)).status);
  ok(st.every(s => s === 200), 'las primeras 3 salas se crean (' + st.join(',') + ')');
  const r4 = await create(3, '203.0.113.9');
  ok(r4.status === 429, 'la 4.ª se rechaza aunque cambie X-Forwarded-For: sin TRUST_PROXY se usa la IP del socket');

  console.log('\n== SRV-01: una sala en elección de clubes sin nadie conectado vence a los 5 min');
  const E = require('./public/engine');
  const codes = Object.keys(E.rooms).filter(k => k.startsWith('srv'));
  ok(codes.length === 3 && codes.every(k => E.rooms[k].phase === 'pick'), 'hay 3 salas en «pick»');
  server.sweep(Date.now() + 4 * 60e3);
  ok(Object.keys(E.rooms).filter(k => k.startsWith('srv')).length === 3, 'a los 4 min siguen');
  server.sweep(Date.now() + 6 * 60e3);
  ok(Object.keys(E.rooms).filter(k => k.startsWith('srv')).length === 0, 'a los 6 min se liberan');

  console.log('\n== SRV-04: tope de conexiones SSE del chat por IP');
  const http = require('http'), abiertos = [];
  const abrir = () => new Promise(res => { const rq = http.get({ host: '127.0.0.1', port: +process.env.PORT, path: '/api/chat/stream' }, r => { abiertos.push(rq); res(r.statusCode); if (r.statusCode !== 200) r.resume(); }); rq.on('error', () => res(0)); });
  const st5 = []; for (let i = 0; i < 5; i++) st5.push(await abrir());
  ok(st5.every(s => s === 200), 'las primeras 5 conexiones al chat se aceptan (' + st5.join(',') + ')');
  ok((await abrir()) === 429, 'la 6.ª desde la misma IP recibe 429');
  abiertos[0].destroy(); await sleep(150);
  ok((await abrir()) === 200, 'al cerrar una, vuelve a haber lugar');
  abiertos.forEach(r => r.destroy());

  console.log('\n== SEG-05: títulos offline con cuenta');
  const D = require('./public/data'), club = D.DIVS.find(d => d.id == 'ar1').teams[0].id, tit = i => ({ tid: 'titulo' + i + Date.now().toString(36), comp: 'ar1', club, fmt: 'liga1', n: 8, pid: 'tp' + i });
  ok((await post('/api/titulo-offline', tit(0))).status === 401, 'sin sesión: 401');
  const tst = []; for (let i = 1; i <= 30; i++) tst.push((await post('/api/titulo-offline', tit(i), { Authorization: 'Bearer owner' })).status);
  ok(tst.every(s => s === 200), 'con sesión: se registran (30 de 30)');
  ok((await post('/api/titulo-offline', tit(31), { Authorization: 'Bearer owner' })).status === 429, 'el 31.º de la misma cuenta en una hora: 429');
  ok((await post('/api/titulo-offline', tit(32), { Authorization: 'Bearer mod' })).status === 200, 'otra cuenta no queda afectada');

  console.log('\n== Desafío del día: la carrera se guarda como desafío solo si coincide con el de hoy (o ayer)');
  const X = require('./public/desafio'), hoy = X.hoyAR(), dd = X.desafioDe(hoy, D), cl = (D.CUPS.find(c => c.id === dd.comp) || {}).clubs || (require('./public/historicos').T.find(t => t.id === dd.comp) || {}).clubes || D.DIVS.find(d => d.id === dd.comp).teams.map(t => t.id);
  const car = o => post('/api/auth/carrera', { tid: 'desafio' + Math.random().toString(36).slice(2, 10), comp: dd.comp, club: cl[0], fmt: dd.fmt, n: dd.n, mix: 1, pos: 1, resultado: 'Campeón', campeon: true, ...o }, { Authorization: 'Bearer owner' });
  ok((await car({ desafio: hoy })).status === 200 && careers.at(-1).origen === 'desafio:' + hoy, 'el desafío de hoy se guarda con origen desafio:' + hoy);
  await car({ desafio: X.sumar(hoy, -3) });
  ok(careers.at(-1).origen === 'offline', 'una fecha vieja se guarda como offline común');
  await car({ desafio: hoy, n: dd.n === 8 ? 16 : 8 });
  ok(careers.at(-1).origen === 'offline', 'otra cantidad de equipos se guarda como offline común');
  await car({ desafio: hoy, mix: 0 });
  ok(careers.at(-1).origen === 'offline', 'sin planteles parejos se guarda como offline común');
  if (!dd.hist) await car({});   // un campeonato histórico solo se registra como desafío
  ok(dd.hist || careers.at(-1).origen === 'offline', 'sin desafío: offline común');
  { const F09 = (() => { const X = require('./public/desafio'), D = require('./public/data'); return Array.from({ length: 400 }, (_, i) => X.sumar('2027-01-01', i)).find(d => X.desafioDe(d, D).comp === 'h09'); })(), real = Date.now, n0 = careers.length, h = o => car({ comp: 'h09', club: 'velez', fmt: 'liga1', n: 10, desafio: F09, ...o }); Date.now = () => Date.parse(F09 + 'T15:00:00Z');
    try { const a = await h({}), b = await h({ mix: 0 }), c = await h({ comp: 'h73', club: 'huracan' }), x = careers.at(-1);
      ok(a.status === 200 && b.status === 400 && c.status === 400 && careers.length === n0 + 1 && x.club === 'velez' && x.origen === 'desafio:' + F09, 'campeonato histórico: se registra solo si es el desafío de ese día, con el club de siempre'); }
    finally { Date.now = real; } }

  { const g = (h) => new Promise(res => require('http').get({ host: '127.0.0.1', port: +process.env.PORT, path: '/api/auth/desafios', headers: h }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ s: r.statusCode, b })); }));
    ok((await g({})).s === 401, '/api/auth/desafios sin sesión: 401');
    const r = await g({ Authorization: 'Bearer owner' });
    ok(r.s === 200 && JSON.parse(r.b).desafios['2026-12-10'] === 'boca', '/api/auth/desafios con sesión: los desafíos cumplidos de la cuenta'); }

  console.log('\n== SRV-07: archivos estáticos');
  ok((await raw('GET', '/%E0%A4%A', [])).status === 400, 'URI mal formada: 400 (antes 500)');
  ok((await raw('GET', '/..%2Fpublic-otro%2Fx.js', [])).status === 404, 'un directorio hermano de public no se sirve');
  { const r = await raw('GET', '/squads-meta.json', []); ok(r.status === 200 && /content-type: application\/json/i.test(r.out), '.json con su tipo MIME'); }

  console.log('\n== SRV-03, SRV-05 y SRV-06');
  const E2 = require('./public/engine'), code = 'fan' + Date.now().toString(36).slice(-4);
  E2.act({ a: 'create', pid: 'f0', name: 'F', room: code, cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  const RR = E2.rooms[code]; RR.pub = 1; RR.spec = RR.spec || {};
  for (let i = 0; i < 60; i++) RR.spec['fantasma' + i] = { name: 'x', cb: null, lost: 0, made: Date.now() - 31000 };
  const w = E2.pubApi({ op: 'watch', pid: 'nuevo', name: 'N', room: code });
  ok(w.room === code && !RR.spec.fantasma0 && !!RR.spec.nuevo, 'SRV-03: espectadores que no conectaron en 30 s se descartan y hay lugar para uno nuevo');
  RR.phase = 'end'; RR.touched = Date.now();
  server.sweep(Date.now() + 9 * 60e3); ok(!!E2.rooms[code], 'SRV-05: una sala terminada sigue a los 9 min');
  server.sweep(Date.now() + 11 * 60e3); ok(!E2.rooms[code], 'SRV-05: a los 10 min sin nadie conectado se libera');
  const c2 = 'err' + Date.now().toString(36).slice(-4);
  E2.act({ a: 'create', pid: 'g0', name: 'G', room: c2, cfg: { div: 'ar1', fmt: 'liga1', n: 4 } });
  const RE = E2.rooms[c2], err0 = console.error; let logs = 0; console.error = () => { logs++; };
  RE.phase = 'pre'; RE.order = null; /* en pretemporada el reloj recorre order: falla en cada tick */ await sleep(3 * (+E2.CFG.tick || 1000) + 400); console.error = err0;
  ok(RE.broken && !RE.timer && logs >= 3, 'SRV-06: una sala cuyo reloj falla 3 veces se detiene sola, con el error registrado (' + logs + ' registros)');
  ok(Object.keys(E2.rooms).every(k => k === c2 || !E2.rooms[k].broken), 'las demás salas siguen sin error');
  delete E2.rooms[c2];

  console.log('\n== store.js real (pool simulado): jerarquía de sanciones por por_id');
  delete require.cache[storePath];
  const store = require('./store');
  const sanciones = new Map(), log = [];
  store.init({ pool: { on() {}, query: async (sql, p = []) => {
    sql = String(sql); log.push(sql);
    if (/^SELECT por_id FROM chat_sanciones/.test(sql)) { const s = sanciones.get(p[0]); return { rows: s ? [{ por_id: s.por_id }] : [], rowCount: s ? 1 : 0 }; }
    if (/^INSERT INTO chat_sanciones/.test(sql)) { const porId = /'mute'/.test(sql) ? p[3] : p[2]; sanciones.set(p[0], { tipo: /'mute'/.test(sql) ? 'mute' : 'suspension', por_id: porId }); return { rows: [], rowCount: 1 }; }
    if (/^DELETE FROM chat_sanciones/.test(sql)) { const had = sanciones.delete(p[0]); return { rows: [], rowCount: had ? 1 : 0 }; }
    if (/^SELECT usuario_id FROM chat_mensajes/.test(sql)) return { rows: [{ usuario_id: 1000 }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  } } });
  ok(!(await store.chatModeracion(1000, 50, 'suspender', 0, 'grave')).error && sanciones.get(50).por_id === 1000, 'el propietario suspende: por_id = 1000');
  ok(/propietario/.test((await store.chatModeracion(3, 50, 'silenciar', 5, '')).error || ''), 'un moderador no puede pisar la suspensión del propietario');
  ok(/propietario/.test((await store.chatModeracion(3, 50, 'reactivar', 0, '')).error || '') && sanciones.get(50).tipo === 'suspension', 'ni levantarla');
  ok(!(await store.chatModeracion(3, 60, 'silenciar', 5, '')).error && sanciones.get(60).por_id === 3, 'el moderador sanciona a otro: por_id = 3');
  ok(!(await store.chatModeracion(3, 60, 'reactivar', 0, '')).error, 'y levanta su propia sanción');
  ok(/propietario/.test((await store.chatModeracion(3, 1000, 'silenciar', 5, '')).error || ''), 'nadie sanciona al propietario (por id)');
  ok(!(await store.chatModeracion(1000, 50, 'reactivar', 0, '')).error && !sanciones.has(50), 'el propietario levanta su sanción');
  const del = await store.chatEliminar(3, 7, false, true);
  ok(/propietario/.test(del.error || ''), 'un moderador no borra mensajes del propietario (autor por id)');
  ok(!log.some(s => /lower\(usuario\)|Burzaco/.test(s)), 'ninguna consulta compara nombres de usuario');

  console.log(fails ? '\nFALLAS: ' + fails : '\nTodo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERROR', e.stack); process.exit(1); });
