// Auditoría de los carteles de pelota parada (16/12/2026): node test-carteles-2d.js
// Pruebas del dueño: «¿los carteles son decoración? ¿los jugadores se paran según lo que pedís?».
// 1) Tiro libre directo solo con ángulo de remate: desde el banderín es un tiro libre para el centro (antes ponía la barrera sobre la línea de fondo).
// 2) La elección del que defiende se ve en la cancha antes del saque: «Cerrar el área» mete gente en el área, «Presionar» sale a tapar;
//    en el córner, dos van al palo elegido o a presionar el corto. Y el saque espera a que lleguen.
'use strict';
const { Sim, X0, Y0, FW, FH } = require('./public/sim2d');
let fail = 0; const ck = (c, m) => { if (!c) { fail++; console.log('FALLA:', m) } else console.log('OK ', m) };
const H = 440, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nuevo = seed => { const S = new Sim(); S.mseed = seed; S.setup(0, 1, 'k'); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 120; S.noRp = 1; S.onShot2 = () => {}; S.onSpShot = () => {}; S.kickoff(0); for (let i = 0; i < 300; i++) S.step(); return S; };
// 1) zona de la falta
{
  const zona = (seed, dx, y) => { const S = nuevo(seed); let z = null; S.onFact = f => { if (f.k == 'foul') z = f.z; };
    const o = S.P.find(p => p.s == 0 && p.k == 9), d = S.P.find(p => p.s == 1 && p.k == 4), { gx, dir } = S.geo(0);
    o.x = gx - dir * dx; o.y = y; d.x = o.x - dir * 10; d.y = o.y; S.B.x = o.x; S.B.y = o.y; S.B.own = o; S.duelFoul(d, o); return z; };
  const ban = [zona(3, 18, Y0 + 14), zona(4, 26, Y0 + FH - 14), zona(5, 40, Y0 + 30)], fr = [zona(6, 150, H / 2), zona(7, 170, H / 2 + 50)];
  ck(ban.every(z => z != 'fkd'), 'desde el banderín no hay tiro libre directo (' + ban.join(',') + ')');
  ck(fr.every(z => z == 'fkd'), 'de frente a 23-27 m sí es tiro libre directo (' + fr.join(',') + ')');
}
// 2) la elección del que defiende se ve en la cancha
function caso(kind, dc, it) {
  const S = nuevo(11 + it); S.onFact = () => {};
  const as = it % 2, { gx, dir } = S.geo(as); let e;
  if (kind == 'fkl') { const spot = { x: gx - dir * (260 + (it * 17) % 60), y: Y0 + 60 + ((it * 53) % 280) }; S.B.x = spot.x; S.B.y = spot.y; S.B.own = null; e = { k: 'fk', ft: 'l', dm: 40, id: 100 + it, ask: 1, n: 'T', t: as, ch: [], spot }; }
  else e = { k: 'cor', id: 100 + it, ask: 1, n: 'T', t: as, ch: [] };
  S.event({ ...e }, as); let f = 0; while (!(S.sc && S.sc.k == 'cor' && S.sc.ph == 'wait') && f < 4000) { S.step(); f++; }
  const sc = S.sc; if (!sc || sc.k != 'cor' || !sc.tpos) return null;
  const ds = 1 - as, wl = sc.wall || [];
  S.event({ ...e, id: 200 + it, ak: e.id, ask: 0, x: 'c', cc: kind == 'fkl' ? 'C' : '1', dc, sd: 'C', dd: dc }, as);
  let w = 0; while (S.sc === sc && ['wait', 'set'].includes(sc.ph) && w < 800) { S.step(); w++; } const mv = sc.mv || [];
  const df = S.P.filter(p => p.s == ds && !p.off && p.k > 0 && !wl.includes(p));
  const sg = sc.tpos.y < H / 2 ? -1 : 1, near = { x: gx - dir * 30, y: H / 2 + sg * 34 }, far = { x: gx - dir * 36, y: H / 2 - sg * 40 };
  return { area: df.filter(p => Math.abs(p.x - gx) < 108 && Math.abs(p.y - H / 2) < 135).length, cor: df.filter(p => dist(p, sc.tpos) < 100).length,
    palo: mv.length ? mv.filter(p => dist(p, dc == '2' ? far : near) < 40).length / mv.length : null, llegan: mv.length ? mv.filter(p => p.tg && dist(p, p.tg) < 20).length / mv.length : 1 };
}
const prom = (k, dc, f) => { const R = []; for (let it = 0; it < 10; it++) { const r = caso(k, dc, it); if (r) R.push(r); } return { n: R.length, v: R.reduce((s, x) => s + x[f], 0) / Math.max(1, R.length), lleg: R.reduce((s, x) => s + x.llegan, 0) / Math.max(1, R.length) }; };
const Z = prom('fkl', 'Z', 'area'), P = prom('fkl', 'P', 'area');
ck(Z.n >= 8 && P.n >= 8, 'se armaron los tiros libres lejanos (' + Z.n + '/' + P.n + ')');
ck(Z.v >= P.v + 2, '«Cerrar el área» mete más defensores en el área que «Presionar» (' + Z.v.toFixed(1) + ' contra ' + P.v.toFixed(1) + ')');
const cP = prom('cor', 'P', 'cor'), c1 = prom('cor', '1', 'cor');
const palo = dc => { const R = []; for (let it = 0; it < 10; it++) { const r = caso('cor', dc, it); if (r && r.palo != null) R.push(r.palo); } return { n: R.length, v: R.reduce((s, x) => s + x, 0) / Math.max(1, R.length), lleg: 1 }; };
const n1 = palo('1'), f2 = palo('2');
ck(cP.v >= c1.v + 1, 'córner, «Presionar»: salen a tapar al que patea (' + cP.v.toFixed(1) + ' contra ' + c1.v.toFixed(1) + ')');
ck(n1.n >= 6 && f2.n >= 6 && n1.v >= .9 && f2.v >= .9, 'córner: los que mueve la elección quedan en el palo elegido (1.º ' + Math.round(n1.v * 100) + '% de ' + n1.n + ', 2.º ' + Math.round(f2.v * 100) + '% de ' + f2.n + ')');
ck([Z, P, cP].every(x => x.lleg >= .8), 'los que se mueven por la elección llegan antes del saque (' + [Z, P, cP].map(x => Math.round(x.lleg * 100) + '%').join(' ') + ')');
// 3) lateral a favor en campo de ataque (pruebas del dueño): el rival no se amontona contra la línea de fondo ni se queda quieto
{
  let junto = 0, fondo = 0, quietos = 0, n = 0;
  for (let it = 0; it < 8; it++) {
    const S = nuevo(40 + it), as = it % 2, { gx, dir } = S.geo(as), top = it % 4 < 2;
    S.B.x = gx - dir * (60 + (it * 23) % 90); S.B.y = top ? Y0 + 2 : Y0 + FH - 2; S.B.own = null; S.B.vx = S.B.vy = 0; S.prev = S.P.find(p => p.s != as && p.k == 5);
    S.latSc({ k: 'lat' }, as); let f = 0; while (S.sc && S.sc.k == 'lat' && S.sc.ph == 'set' && f < 600) { S.step(); f++; }
    const df = S.P.filter(p => p.s != as && !p.off && p.k > 0);
    fondo += df.filter(p => Math.abs(p.x - gx) < 45).length;
    junto = Math.max(junto, ...df.map(p => df.filter(q => dist(p, q) < 34).length));
    quietos += df.filter(p => !p.tg).length; n++;
  }
  ck(fondo / n <= 2, 'lateral en ataque: pocos rivales pegados a la línea de fondo (' + (fondo / n).toFixed(1) + ' por lateral)');
  ck(junto <= 4, 'lateral en ataque: el rival no se amontona (máximo ' + junto + ' en un mismo lugar)');
  ck(quietos == 0, 'lateral en ataque: todos los rivales tienen dónde pararse (' + quietos + ' sin destino)');
}
console.log(fail ? 'Hay fallas' : 'Todo OK'); process.exit(fail ? 1 : 0);
