// §18.31: distancias reglamentarias en los saques, offside bien cobrado, banderín solo en el offside y compañeros que se ofrecen.
const { Sim, X0, FW, W, H } = require('./public/sim2d');
let malo = 0; const ok = (c, t) => { console.log((c ? 'OK  ' : 'FALLA ') + t); if (!c) malo++; };
const at = k => ({ ref: 72, sal: 72, pas: 66 + k % 4 * 3, reg: 66, ctl: 68, rem: 66, pot: 68, mar: 66, ant: 66, des: 60 + k % 5 * 4, cab: 66, fue: 68, cen: 66, agr: 72, vel: 74, ace: 74, res: 76 });
const ds = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), R = {}, add = (k, mal) => { const q = R[k] || (R[k] = [0, 0]); q[0]++; if (mal) q[1]++; };
let sin = 0, con = 0, malOf = 0, nOf = 0, arribaOf = 0, ow = 0, libre0 = 0, quieto = 0, rebote = 0, pasos = 0;
class T extends Sim {
  offCall(p) { const u = x => p.s ? W - x : x, m = this.__m && this.__m.get(p); nOf++; if (!(m > 0)) malOf++; void u; return super.offCall(p); }
  kick(...a) { const S = this, o = S.B.own, sc = S.sc, n = S.passes, fk = S.fkC && S.fkC.o === o, ko = S.koP === o && o, riv = o ? S.P.filter(p => p.s !== o.s && !p.off && p.k > 0) : [];
    const d = riv.length ? Math.min(...riv.map(p => ds(p, S.B))) : 99, mitad = S.P.some(p => p !== o && !p.off && (p.s ? p.x < W / 2 - 6 : p.x > W / 2 + 6));
    if (o && !sc) { const u = x => o.s ? W - x : x, df = S.P.filter(z => z.s !== o.s && !z.off).map(z => u(z.x)).sort((x, y) => y - x), l = Math.max(df[1], u(S.B.x), W / 2); this.__m = new Map(S.P.filter(p => p.s === o.s && p !== o).map(p => [p, u(p.x) - l])); }
    const r = super.kick(...a); if (S.passes > n) { if (fk) add('falta', d < 52); if (ko) add('medio', d < 56 || mitad); } return r; }
}
for (let i = 0; i < 12; i++) {
  const S = new T(); S.setup(i % 8, (i * 3 + 1) % 8, 'saq' + i); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 1e9; S.isOver = () => false; S.onShot2 = () => {};
  S.onFact = (f, e) => { if (f.k === 'foul' && e) { if (f.z !== 'plain') e.x = f.z === 'pen' ? 'o' : 'c'; } };
  [0, 1].forEach(s => S.setSk(s, Array.from({ length: 11 }, (_, k) => at(k)))); S.kickoff(0);
  for (let j = 0; j < 7000; j++) {
    const s0 = S.sc, p0 = s0 && s0.ph, l = S.refs.slice(1).map(w => [w.x, w.vx || 0]); S.step(); pasos++; const c = S.sc;
    if (s0 && c === s0 && c.ph !== p0) {
      const lej = (pt, m) => S.P.some(p => p.s !== c.side && !p.off && p.k > 0 && ds(p, pt) < m);
      if (c.k === 'gk' && c.ph === 'go') { const gx = c.side ? X0 + FW : X0; add('arco', S.P.some(p => p.s !== c.side && !p.off && Math.abs(p.x - gx) < 105 && Math.abs(p.y - H / 2) < 130)); }
      if (c.k === 'fk' && c.ph === 'run') add('directo', lej(c.ba, 52)); if (c.k === 'cor' && c.ph === 'ru') add('corner y centro', lej(S.B, 52)); if (c.k === 'lat' && c.ph === 'lt') add('lateral', lej(S.B, 13));
    }
    const of = S.offs && S.n - S.offs.n < 130; S.refs.slice(1).forEach((w, q) => { if ((w.fl || 0) > .02) { if (of) con++; else sin++; if (of && w.fl > .9 && (S.offs.x < W / 2 ? 0 : 1) === q) arribaOf++; } if (!S.ko && Math.abs((w.vx || 0) - l[q][1]) > .5 && Math.abs(w.x - l[q][0]) < 6) rebote++; if (Math.abs(w.x - l[q][0]) < .02) quieto++; });
    if (!c && S.B.own && S.B.own.k > 0 && !S.koP && j % 5 === 0) { const o = S.B.own, op = S.P.filter(p => p.s !== o.s && !p.off); ow++; if (!S.P.some(q => q.s === o.s && q !== o && q.k > 0 && ds(q, o) > 50 && ds(q, o) < 230 && Math.min(...op.map(z => ds(z, q))) > 32)) libre0++; }
  }
}
// offside armado: el mismo pase, con el delantero adelantado o habilitado
const caso = (i, ade) => { const S = new T(); S.setup(0, 0, 'of' + i); S.frozen = false; S.free = 1; S.auto = 1; S.hosted = 1; S.spm = 1e9; S.isOver = () => false; S.onFact = () => {}; S.onShot2 = () => {}; [0, 1].forEach(s => S.setSk(s, Array.from({ length: 11 }, (_, k) => at(k)))); S.kickoff(0); for (let j = 0; j < 200; j++) S.step();
  const as = i % 2, dir = as ? -1 : 1, u = x => as ? W - x : x; S.sc = null; S.koP = null; S.clr(); S.offs = null; S.offp = null; const o = S.P.find(p => p.s === as && p.k === 8), r = S.P.find(p => p.s === as && p.k === 9); S.P.forEach(p => { if (p.s !== as && p.k > 0) { p.x = u(500 + p.k % 4 * -12); p.y = p.k * 38; } else if (p !== r && p !== o && p.k > 0) { p.x = u(300 + p.k * 5); p.y = p.k * 36; } });
  o.x = u(440); o.y = 210; r.x = u(ade ? 532 : 470); r.y = 262; S.B.x = o.x + dir * 18; S.B.y = o.y; S.B.own = o; S.poss = as; o.hd = Math.atan2(r.y - o.y, r.x - o.x); S.P.forEach(p => { p.vx = p.vy = 0; p.tg = null; if (p !== o && p !== r) p.cool = 90; }); const n0 = S.offN || 0; S.kickAt(r, 5); let arr = 0, mal = 0; for (let j = 0; j < 160; j++) { S.step(); const f = S.refs.slice(1).map(w => w.fl || 0), q = as ? 0 : 1; if (f[q] > .95) arr = 1; if (f[1 - q] > .02) mal = 1; } return [(S.offN || 0) > n0, arr, mal]; };
let bien = 0, hab = 0, band = 0, otra = 0; for (let i = 0; i < 12; i++) { const a = caso(i, 1), b = caso(i, 0); if (a[0]) bien++; if (a[1]) band++; if (a[2]) otra++; if (b[0]) hab++; }
ok(bien >= 11, 'adelantado: se cobra (' + bien + '/12)'); ok(hab === 0, 'habilitado: sigue (' + hab + ' cobrados)'); ok(band === bien && !otra, 'levanta la bandera el línea de ese lado y el otro no (' + band + ')');
for (const k of Object.keys(R)) ok(R[k][1] <= Math.max(1, R[k][0] * .1), 'distancia en ' + k + ': ' + R[k][1] + ' mal de ' + R[k][0]);
ok(['falta', 'medio', 'arco', 'lateral'].every(k => R[k] && R[k][0] >= 3), 'se vieron todos los saques comunes');
ok(malOf === 0, 'offside: ' + nOf + ' cobrados, ' + malOf + ' mal cobrados');
ok(sin === 0, 'el banderín se levanta solo en el offside (' + con + ' pasos arriba, ' + sin + ' sin motivo)');
ok(rebote === 0 && quieto > pasos * .15, 'los líneas aceleran de a poco y también se quedan parados (' + (100 * quieto / pasos / 2).toFixed(0) + '% del tiempo quietos)');
ok(libre0 < ow * .12, 'casi siempre hay un compañero libre cerca (' + (100 * libre0 / ow).toFixed(1) + '% sin ninguno)');
console.log(malo ? 'FALLAS: ' + malo : 'Todo OK'); process.exit(malo ? 1 : 0);
