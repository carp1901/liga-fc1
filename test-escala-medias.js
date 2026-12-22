// Medias en escala real (pedido del dueño, 22/12/2026: «Arambarri no tiene 90»). Revisa los datos, los precios, el balance entre categorías
// y que las carreras guardadas con el +10 se conviertan al abrirlas, una sola vez. node test-escala-medias.js
'use strict';
let sd = 5; Math.random = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const E = require('./public/engine'), D = require('./public/data'), REG = require('./public/player-regens'), esc = require('./planteles/escala-medias.json');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const med = ids => { const a = ids.flatMap(id => D.squad(id).map(x => x.r)).sort((x, y) => x - y); return a[a.length >> 1]; }, T = d => D.DIVS.find(x => x.id === d).teams.map(t => t.id);
const m = Object.fromEntries(['ar1', 'ar2', 'ar3', 'ar5', 'ar4', 'ar6', 'uy1', 'uy2'].map(d => [d, med(T(d))])), ext = med(Object.keys(D.TM).filter(i => D.TM[i].intl));
ok(m.ar1 >= 65 && m.ar1 <= 71 && m.ar2 >= 56 && m.ar2 <= 62, 'Primera ' + m.ar1 + ' y Primera Nacional ' + m.ar2 + ' (antes 78 y 69)');
ok(m.ar1 > m.ar2 && m.ar2 > m.ar3 && m.ar3 > m.ar5 && m.ar5 > m.ar4 && m.ar4 >= m.ar6 && m.uy1 > m.uy2, 'se conserva el orden de las categorías: ' + JSON.stringify(m));
ok(Math.abs(ext - m.ar1) <= 5, 'los clubes extranjeros de copas (' + ext + ') siguen en el nivel de la Primera');
ok(D.squad('river').find(x => /Arambarri/.test(x.n)).r === 80, 'Arambarri: 80');
{ const L = Object.keys(D.TM).flatMap(id => D.squad(id)), lejos = L.filter(x => Math.abs(D.roleOvr(x, x.p, x.specificRole) - x.r) >= 5).length; ok(lejos / L.length < .01, 'los atributos coinciden con la media (' + lejos + ' de ' + L.length + ' se apartan 5 o más, por atributos cargados a mano)'); }
ok(JSON.stringify([...D.MAS10].sort()) === JSON.stringify(esc.clubes), 'data.js conoce los ' + esc.clubes.length + ' clubes que tenían el aumento');
{ const caro = Math.max(...T('ar1').flatMap(id => D.squad(id).map(x => E.mkPrice(x)))); ok(caro >= 10 && caro <= 16 && E.mkPrice({ r: 45, age: 25 }) < .1, 'los precios no se desploman: el más caro de Primera vale ' + caro + ' M'); }
{ let w = 0, g = 0; const a = T('ar1'), b = T('ar3'), n = 600; for (let i = 0; i < n; i++) { const x = E.simGame(a[i % a.length], b[(i * 7) % b.length], { fmt: 'copa' }); w += x.ga > x.gb; g += x.ga + x.gb; }
  ok(w / n > .45 && w / n < .68 && g / n > 1.5 && g / n < 2.4, 'copa: un equipo de Primera le gana a uno de B Metropolitana el ' + Math.round(100 * w / n) + ' % (' + (g / n).toFixed(2) + ' goles por partido)'); }

// ---- carrera guardada con la escala vieja ----
E.CFG.offline = true; E.CFG.fastWaits = true;
const car = E.realNew({ me: { club: 'boca' } }), nueva = JSON.parse(JSON.stringify(car));
ok(car.esc === 2 && E.careerNew({ k: 2, n: 4, ud: 1, fmt: 'liga1', me: { club: 'boca', cat: 0 }, picks: [[], []] }).esc === 2, 'las carreras nuevas nacen marcadas con la escala real');
const KS = ['pas', 'ctl', 'reg', 'rem', 'des', 'mar', 'ant', 'vel', 'ace', 'res', 'fue', 'cab', 'cen', 'pot', 'agr', 'pie'];
const vieja = JSON.parse(JSON.stringify(car)); delete vieja.esc; delete vieja.last;
// se reconstruye lo que guardaba la versión anterior: +10 para los de clubes aumentados, un pase entre categorías, un regenerado y una evolución
Object.entries(vieja.rosters).forEach(([t, sq]) => { if (D.MAS10.has(t)) sq.forEach(p => { p.r += 10; KS.forEach(k => { if (p.at[k] > 15) p.at[k] += 10; }); if (p.p === 'POR') ['ref', 'par', 'man', 'sal'].forEach(k => { p.at[k] += 10; }); }); });
const cr = vieja.cats.find(c => c.div === 'ar3').teams.find(t => !D.MAS10.has(t)), x = vieja.rosters.boca.splice(5, 1)[0]; vieja.rosters[cr].push(x);
vieja.rosters.boca.push({ p: 'DEF', n: 'Mateo Pérez', r: 48, age: 17, at: {}, uid: 'boca-regen-123', regen: true });
const p0 = vieja.rosters.boca[0]; vieja.dev = { boca: { [p0.uid]: { profile: { ca: p0.r + 1, pot: p0.r + 6 }, r: p0.r + 1, at: { ...p0.at } } } };
const bm = JSON.stringify(vieja.rosters[cr].slice(0, 5)), r0 = p0.r, xr = x.r;
E.careerEscala(vieja);
const igual = nueva.rosters.boca.filter(p => p.uid !== x.uid).every(p => { const q = vieja.rosters.boca.find(y => y.uid === p.uid); return q.r === p.r && KS.every(k => Math.abs(q.at[k] - p.at[k]) <= 1 || p.at[k] <= 16); });
ok(igual, 'el plantel guardado de Boca queda igual al de una carrera nueva');
ok(JSON.stringify(vieja.rosters[cr].slice(0, 5)) === bm && vieja.rosters[cr].find(y => y.uid === x.uid).r === xr - 10, 'B Metropolitana no cambia, salvo el jugador que llegó de Boca (' + xr + ' → ' + (xr - 10) + ')');
ok(vieja.rosters.boca.find(y => y.regen).r === 48, 'los juveniles regenerados no bajan: ya nacían en la escala real');
{ const d = vieja.dev.boca[p0.uid]; ok(d.r === r0 - 9 && d.profile.ca === r0 - 9 && d.profile.pot === r0 - 4, 'la evolución del jugador (media, actual y potencial) también baja 10'); }
{ const una = JSON.stringify(vieja); E.careerEscala(vieja); ok(JSON.stringify(vieja) === una, 'abrir la carrera de nuevo no la vuelve a bajar'); }
{ // Las dos versiones que estuvieron publicadas con el +10: antes y después del ajuste por cambio de categoría (planteles/ajustes-2027.csv)
  const { AJUSTE } = require('./tools/ajustes-nivel'), C = D.CRUZA10, ids = Object.keys(C), arma = con => { const c = JSON.parse(JSON.stringify(nueva)); delete c.esc; delete c.last;
    Object.entries(c.rosters).forEach(([t, sq]) => sq.forEach(p => { p.r += C[t] ? (con ? (C[t] > 0 ? 10 : 0) : (D.MAS10.has(t) ? 10 : 0) - C[t]) : D.MAS10.has(t) ? 10 : 0; })); return E.careerEscala(c); };
  ok(ids.every(i => AJUSTE[i] === C[i]) && ids.length === 8, 'data.js y el CSV de ajustes coinciden en los 8 clubes que cruzaron de escala');
  const con = arma(true), sin = arma(false), r = (c, t) => c.rosters[t].map(p => p.r).join();
  ok(Object.keys(nueva.rosters).every(t => r(con, t) === r(nueva, t)), 'una carrera creada con el ajuste ya aplicado queda igual a una nueva (Arsenal baja 10, Acassuso no)');
  ok(ids.every(t => sin.rosters[t].every((p, i) => p.r === nueva.rosters[t][i].r - C[t])) && r(sin, 'boca') === r(nueva, 'boca'), 'una anterior conserva el nivel que tenían esos clubes (Acassuso baja 10, Arsenal no)'); }
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
