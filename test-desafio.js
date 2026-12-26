// Desafío del día (public/desafio.js): config válida, determinista, sin repetir competición en días seguidos, corte AR. node test-desafio.js
'use strict';
const X = require('./public/desafio'), D = require('./public/data'), H = require('./public/historicos');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const MIN = D.MIN_EQUIPOS || 8, club = id => { const c = D.CUPS.find(x => x.id === id) || H.T.find(t => t.id === id); if (c) return (c.clubs || c.clubes).length; const d = D.DIVS.find(x => x.id === id && x.ok); return d ? d.teams.length : 0; };

ok(D.CUPS.every(c => c.clubs.every(id => D.TM[id])), 'todos los clubes de las copas barriales tienen ficha (Cuyo sin Estudiantes de San Luis)');
const muestra = [['2026-12-10', 'ar6', 'liga1', 10], ['2026-12-11', 'ar2', 'liga1', 10], ['2026-12-12', 'cordoba', 'liga1', 8]];
ok(muestra.every(([f, c, fm, n]) => { const d = X.desafioDe(f, D); return d.comp === c && d.fmt === fm && d.n === n; }), 'los desafíos ya anunciados no cambian (10, 11 y 12/12)');
let antes = 0, despues = 0; for (let i = 0; i < 400; i++) { const f0 = X.sumar('2026-01-01', i); if (f0 < '2026-12-13' && X.desafioDe(f0, D).comp === 'cuyo') antes++; if (X.desafioDe(X.sumar('2026-12-13', i), D).comp === 'cuyo') despues++; }
ok(antes === 0 && despues > 0, 'la Copa de Cuyo entra al desafío desde el 13/12 (' + despues + ' días en 400) y no antes');
const L = X.grupo(D);
ok(L.length >= 20 && L.some(x => x.comp === 'cuyo'), 'grupo con ' + L.length + ' variantes (con Cuyo)');
ok(L.some(x => x.comp === 'patagonia' && x.fmt === 'copa' && x.n === 8), 'Patagonia (8 clubes) entra en mata-mata');
const nuevas = f => ['regional', 'interior', 'patagonia'].includes(X.desafioDe(f, D).comp);
ok(!Array.from({ length: 365 }, (_, i) => X.sumar('2026-01-01', i)).some(nuevas) && Array.from({ length: 60 }, (_, i) => X.sumar('2027-01-01', i)).some(nuevas), 'los torneos del interior entran desde el 1/1/2027 y no antes');
ok(L.filter(x => x.copa).every(x => { const c = D.CUPS.find(y => y.id === x.comp); return c.clubs.every(id => D.TM[id]) && (D.CUP_META[c.id].fmts || []).includes(x.fmt); }), 'copas: todos sus clubes con ficha y solo formatos que la copa ofrece');
ok(L.filter(x => !x.copa).every(x => { const d = D.DIVS.find(y => y.id === x.comp); return d.ok && d.teams.every(t => D.TM[t.id]); }), 'divisiones: habilitadas y con todos sus clubes');
{ const dias = Array.from({ length: 120 }, (_, i) => X.desafioDe(X.sumar('2026-12-28', i), D)), h = dias.filter(d => d.hist);
  ok(H.lista().every(t => h.some(d => d.comp === t.id)) && h.every(d => d.n === 10 && d.fmt === 'liga1'), 'los ' + H.lista().length + ' campeonatos históricos rotan desde el 28/12, con 10 clubes a 1 rueda');
  ok(!X.grupo(D).some(x => x.hist) && ['2026-12-26', '2026-12-27'].map(f => X.desafioDe(f, D).comp).join() === 'uy1,ar1', 'el de hoy y el de mañana no cambian');
  const f = Array.from({ length: 400 }, (_, i) => X.sumar('2027-01-01', i)).find(d => X.desafioDe(d, D).comp === 'h09'), now = Date.now; Date.now = () => Date.parse(f + 'T15:00:00Z'); const r = { comp: 'h09', fmt: 'liga1', n: 10, mix: 1, desafio: f }, Z = X.datosPara(r, D), o = [X.datosPara({ ...r, mix: 0 }, D), X.datosPara({ ...r, comp: 'h73' }, D), X.datosPara({ ...r, desafio: '2027-01-01' }, D), X.datosPara(null, D)]; Date.now = now;
  ok(Z !== D && Z.INTL.find(c => c.id === 'h09').clubs.includes('velez') && !D.INTL.some(c => c.id === 'h09') && o.every(x => x === D), 'el servidor acepta el histórico solo como desafío del día'); }
let malos = [], repes = 0, comps = new Set();
for (let i = 0; i < 730; i++) {
  const f = X.sumar('2026-11-01', i), d = X.desafioDe(f, D), e = X.desafioDe(X.sumar(f, 1), D);
  comps.add(d.comp);
  const n = club(d.comp);
  if (!(n && d.n >= MIN && d.n <= n && (d.fmt === 'liga1' || [8, 16, 32].includes(d.n)) && ['copa', 'liga1'].includes(d.fmt) && d.nombre && d.fecha === f)) malos.push(f);
  if (d.comp === e.comp) repes++;
}
ok(!malos.length, '730 días con config válida (competición existe, n ≥ ' + MIN + ', n ≤ clubes, mata-mata de 8/16/32)' + (malos.length ? ' — mal: ' + malos.slice(0, 3) : ''));
ok(repes === 0, 'nunca la misma competición dos días seguidos (' + repes + ')');
ok(comps.size >= 12, 'rota entre ' + comps.size + ' competiciones');
ok(JSON.stringify(X.desafioDe('2027-03-05', D)) === JSON.stringify(X.desafioDe('2027-03-05', D)), 'determinista');
ok(X.desafioDe('nada', D) === null && X.desafioDe('2026-13-45', D) === null, 'fecha inválida → null');

// corte de medianoche en Argentina (UTC−3)
ok(X.hoyAR(Date.UTC(2026, 11, 11, 2, 59)) === '2026-12-10' && X.hoyAR(Date.UTC(2026, 11, 11, 3, 0)) === '2026-12-11', 'hoyAR cambia a las 0:00 de Argentina (3:00 UTC)');

// coincide: hoy o ayer, y la misma competición/formato/cantidad
const ahora = Date.UTC(2026, 11, 10, 15), hoy = X.hoyAR(ahora), d = X.desafioDe(hoy, D), rec = { comp: d.comp, fmt: d.fmt, n: d.n, mix: 1 };
const ay = X.desafioDe(X.sumar(hoy, -1), D);
ok(X.coincide(rec, hoy, D, ahora), 'coincide con el desafío de hoy');
ok(X.coincide({ comp: ay.comp, fmt: ay.fmt, n: ay.n, mix: 1 }, X.sumar(hoy, -1), D, ahora), 'el de ayer todavía vale (terminado pasada la medianoche)');
const ant = X.sumar(hoy, -2), da = X.desafioDe(ant, D);
ok(!X.coincide({ comp: da.comp, fmt: da.fmt, n: da.n, mix: 1 }, ant, D, ahora), 'el de anteayer ya no vale');
ok(!X.coincide({ ...rec, mix: 0 }, hoy, D, ahora) && !X.coincide({ comp: d.comp, fmt: d.fmt, n: d.n }, hoy, D, ahora), 'sin planteles parejos (mix) no cuenta como desafío');
ok(!X.coincide({ ...rec, n: rec.n === 8 ? 16 : 8 }, hoy, D, ahora) && !X.coincide({ ...rec, fmt: rec.fmt === 'copa' ? 'liga1' : 'copa' }, hoy, D, ahora) && !X.coincide({ ...rec, comp: 'otra' }, hoy, D, ahora), 'otra cantidad, formato o competición no coincide');
ok(!X.coincide(rec, X.sumar(hoy, 1), D, ahora) && !X.coincide(rec, undefined, D, ahora) && !X.coincide(null, hoy, D, ahora), 'fecha futura, sin fecha o sin carrera no coincide');

// racha
const dias = k => Array.from({ length: k }, (_, i) => X.sumar(hoy, -i));
ok(X.racha(dias(3), ahora) === 3, 'racha de 3 que termina hoy');
ok(X.racha(dias(4).slice(1), ahora) === 3, 'si hoy no jugó, la racha que termina ayer sigue viva');
ok(X.racha([X.sumar(hoy, -2), X.sumar(hoy, -3)], ahora) === 0, 'un día sin jugar corta la racha');
ok(X.racha([hoy, hoy, 'basura'], ahora) === 1, 'fechas repetidas o inválidas no suman');
ok(X.rachaMax(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05', '2026-01-06']) === 3, 'racha más larga histórica');

// motor: el desafío se juega con planteles parejos (mix = 1, como el online) también en divisiones reales
const E = require('./public/engine'); E.CFG.offline = true; E.CFG.externalClock = true; E.CFG.fastWaits = true;
for (const [div, mix, esp] of [['ar1', 1, 1], ['ar1', 0, 0], ['ar6', 1, 1]]) {
  const room = 'dsf' + div + mix, e = E.act({ a: 'create', pid: 'p0', name: 'DT', room, off: 1, cfg: { div, fmt: 'liga1', n: 10, mix } });
  ok(!e && E.rooms[room].cfg.mix === esp, 'sala offline de ' + div + ' con mix ' + mix + ' → cfg.mix = ' + (e || E.rooms[room].cfg.mix));
}
for (const div of ['ar1', 'ar6']) {
  const ids = D.DIVS.find(d => d.id === div).teams.map(t => t.id), q = ids.map(id => D.xiQuality(D.squadMode(id, true)));
  ok(q.every(x => Math.abs(x - D.BAL_T) < 3), div + ': con planteles parejos todos los onces quedan cerca de ' + D.BAL_T + ' (' + Math.min(...q).toFixed(1) + '–' + Math.max(...q).toFixed(1) + ')');
}
// tabla del día (shared/ranking.js): resultado, después pts, diferencia de gol y goles; con todo igual comparten puesto (primero quien terminó antes)
{ const RK = require('./shared/ranking'), fila = (usuario, formato, pos, resultado, campeon, m, x = {}) => ({ usuario, club: 'boca', club_nombre: 'Boca', formato, participantes: 10, posicion: pos, resultado, campeon, finalizado: new Date(Date.UTC(2026, 11, 15, m)), id: m, ...x });
  const L = RK.tablaDesafio([fila('Caro', 'liga1', 5, '5.º de 10', false, 0, { pts: 12 }), fila('Beto', 'liga1', 1, 'Campeón', true, 3, { pts: 21, gf: 14, gc: 4 }), fila('Ana', 'liga1', 1, 'Campeón', true, 2, { pts: 22, gf: 18, gc: 5 }), fila('Dani', 'liga1', 1, 'Campeón', true, 1, { pts: 21, gf: 14, gc: 4 })], 'caro');
  ok(L.rows.map(x => x.usuario + x.pos).join(' ') === 'Ana1 Dani2 Beto2 Caro4' && L.rows[1].empate && !L.rows[0].empate, 'liga: campeones primero por pts; empate total comparte puesto y va primero quien terminó antes (' + L.rows.map(x => x.usuario + x.pos).join(' ') + ')');
  ok(L.jugaron === 4 && L.campeones === 3 && L.yo && L.yo.usuario === 'Caro' && L.yo.pos === 4, 'cuenta del día y fila de «yo» (sin distinguir mayúsculas)');
  const C = RK.tablaDesafio([fila('a', 'copa', null, 'Eliminado en cuartos de final', false, 0), fila('b', 'copa', null, 'Finalista', false, 1), fila('c', 'copa', null, 'Campeón', true, 2)]);
  ok(C.rows.map(x => x.usuario).join('') === 'cba' && !C.yo, 'copa: ordena por ronda alcanzada');
  ok(RK.tablaDesafio(Array.from({ length: 60 }, (_, i) => fila('u' + i, 'liga1', 1 + (i % 10), 'x', false, i)), 'u59').rows.length === RK.DESAFIO_TOP, 'la tabla devuelve como mucho ' + RK.DESAFIO_TOP + ' filas');
  ok(/DISTINCT ON \(c\.usuario_id\)/.test(RK.DESAFIO_SQL) && /ORDER BY c\.usuario_id, c\.finalizado ASC/.test(RK.DESAFIO_SQL), 'la consulta toma solo el primer intento de cada cuenta'); }
console.log(fails ? 'FALLAS: ' + fails : 'Todo OK');
process.exit(fails ? 1 : 0);
