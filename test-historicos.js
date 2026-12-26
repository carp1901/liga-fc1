// Modo historia: datos, alta de clubes, formatos y torneo simulado. node test-historicos.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const D = require('./public/data'), CL = require('./public/clasicos'), H = require('./public/historicos'), E = require('./public/engine'), X = require('./tools/historico');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
const L = H.lista(), antes = { tm: Object.keys(D.TM).length, cups: JSON.stringify(D.CUPS), river: JSON.stringify(D.rawSquad ? D.rawSquad('river') : D.squad('river')), riv: JSON.stringify(CL.RIV.river) };
let al = 1; try { execFileSync(process.execPath, ['tools/historico.js', '--check'], { cwd: __dirname, stdio: 'pipe' }); } catch (e) { al = 0; }
ok(al, 'los archivos generados están al día con los CSV');
ok(L.length >= 2 && L.some(t => t.id === 'h73') && L.some(t => t.id === 'h80'), 'torneos disponibles: ' + L.map(t => t.nombre).join(', '));
H.alta(D, CL); H.alta(D, CL);
ok(D.INTL.filter(c => c.hist).length === L.length && JSON.stringify(D.CUPS) === antes.cups, 'alta una sola vez y sin tocar las copas regionales');
const CANT = { h73: [17, 34], h80: [19, 38], h97: [20, 19], h06: [20, 19], h09: [20, 19] };
for (const t of L) {
  const F = X.filas(fs.readFileSync(path.join(X.CSV, X.ARCHIVO[t.id][0] + '.csv'), 'utf8')), d = JSON.parse(fs.readFileSync(path.join(__dirname, 'public/historicos', t.id + '.json'), 'utf8')), malos = [];
  for (const c of t.clubes) {
    const s = d[c] || [], n = z => s.filter(p => H.GRUPO[p[1]] === z).length;
    if (!(s.length >= 16 && s.length <= 30 && n('POR') >= 2 && n('DEF') >= 4 && n('MED') >= 4 && n('DEL') >= 2)) malos.push(c + ' (' + s.length + ')');
    if (new Set(s.map(p => p[0])).size !== s.length) malos.push(c + ': repetidos');
    if (!s.every(p => p[2] >= 52 && p[2] <= 90 && (!p[3] || (p[3] >= 15 && p[3] <= 45)))) malos.push(c + ': media o edad');
  }
  ok(!malos.length && t.clubes.length === CANT[t.id][0] && new Set(t.clubes).size === t.clubes.length, t.nombre + ': ' + t.clubes.length + ' clubes con plantel completo' + (malos.length ? ' — ' + malos.join(', ') : ''));
  ok(F.every(f => /^https:\/\//.test(f.fuente)) && F.every(f => t.clubes.includes(f.club_id)), t.nombre + ': cada jugador con su fuente');
  ok(t.ids.every(i => D.TM[i] && D.TM[i].hid && D.TM[H.base(i)] && fs.existsSync(path.join(__dirname, 'public/crests', H.base(i) + '.png'))), t.nombre + ': clubes ocultos para el resto del juego y con escudo');
  H.cargar(D, t.id, d);
  const room = 'z' + t.id; let e = E.act({ a: 'create', pid: 'p', name: 'Yo', room, uid: 'u', off: 1, cfg: { div: 'cup:' + t.id, fmt: t.fmt, n: t.ids.length, mix: 0 } }) || E.act({ a: 'pick', room, pid: 'p', team: t.ids[0] });
  const r = E.rooms[room], N = t.ids.length;
  ok(!e && r.fx.length === CANT[t.id][1] && r.order.length === N && !r.cfg.mix && E.compName(r.cfg) === 'Torneo ' + t.nombre, t.nombre + ': ' + (r && r.fx.length) + ' fechas' + (e ? ' ' + e : ''));
  ok(t.ids.every(i => D.squad(i).every(p => d[H.base(i)].some(q => q[0] === p.n))), t.nombre + ': se juega con los planteles de la época');
  clearInterval(r.timer);
}
ok(D.squad('h73_huracan').some(p => p.n === 'René Houseman') && D.squad('h80_argentinos').some(p => p.n === 'Diego Maradona' && p.r === 90), 'casos fijos: Houseman en Huracán 1973 y Maradona en Argentinos 1980');
ok(H.puesto('h73_huracan') === 1 && H.puesto('h80_argentinos') === 2 && H.puesto('river') === 0, 'puesto real de cada club');
ok(CL.nivel('h73_huracan', 'h73_sanlorenzo') === CL.nivel('huracan', 'sanlorenzo') && JSON.stringify(CL.RIV.river) === antes.riv, 'los clásicos son los de siempre');
ok(JSON.stringify(D.rawSquad ? D.rawSquad('river') : D.squad('river')) === antes.river, 'el plantel actual no cambia');
// Rueda simulada: el que peleó arriba pelea arriba, y no gana siempre el mismo (la cantidad de repeticiones es baja: márgenes amplios)
for (const t of L.filter(x => ['h73', 'h80'].includes(x.id))) {
  const pos = {}, camp = {}, V = 8; t.ids.forEach(i => pos[i] = 0);
  for (let k = 0; k < V; k++) {
    const Q = {}; t.ids.forEach(i => Q[i] = [0, 0]);
    t.ids.forEach((a, i) => t.ids.forEach((b, j) => { if (i === j) return; const m = E.simGame(a, b, { mix: false }), g = m.ga - m.gb; Q[a][1] += g; Q[b][1] -= g; Q[a][0] += g > 0 ? 3 : g ? 0 : 1; Q[b][0] += g < 0 ? 3 : g ? 0 : 1; }));
    const o = [...t.ids].sort((a, b) => Q[b][0] - Q[a][0] || Q[b][1] - Q[a][1]); camp[o[0]] = 1; o.forEach((i, j) => pos[i] += (j + 1) / V);
  }
  const prom = a => a.reduce((x, i) => x + pos[i], 0) / a.length, arr = prom(t.ids.slice(0, 5)), ab = prom(t.ids.slice(-5));
  ok(arr + 4 < ab && Object.keys(camp).length > 1, t.nombre + ': los cinco de arriba promedian el puesto ' + arr.toFixed(1) + ' y los cinco de abajo el ' + ab.toFixed(1) + '; ' + Object.keys(camp).length + ' campeones en ' + V);
}
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
