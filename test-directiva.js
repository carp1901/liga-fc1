// Objetivos de la directiva en la carrera (public/engine.js): objetivo según la fuerza, confianza, advertencia, despido con 3 ofertas
// y cambio de club. node test-directiva.js
'use strict';
const E = require('./public/engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const tbl = ids => ids.map((id, i) => ({ id, pj: 10, gf: 20 - i, ga: i, pts: 100 - i * 10, g: 10 - i, e: 0, p: i }));
const adj = {}, fuerza = id => E.preNum(id, adj);
// tabla final con `club` en el puesto `pos` (el resto en cualquier orden)
const conPos = (teams, club, pos) => { const t = teams.filter(x => x != club); t.splice(pos - 1, 0, club); return tbl(t); };

// 1) Objetivo según la fuerza dentro de la categoría
const base = E.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: 'boca', cat: 0 } });
const orden = base.cats[0].teams.slice().sort((a, b) => fuerza(b) - fuerza(a));
// misma carrera, con el DT en otro club de la categoría
const objDe = (club, cat) => { const c = JSON.parse(JSON.stringify(base)); c.me = { club, cat: cat || 0 }; delete c.dir; return { c, d: E.dirEnsure(c) }; };
const fuerte = objDe(orden[0]), medio = objDe(orden[2]), debil = objDe(orden[5]);
ok(fuerte.d.obj.k === 'tit' && fuerte.d.obj.txt === 'Pelear el campeonato', 'el más fuerte de Primera: pelear el campeonato');
ok(medio.d.obj.k === 'mit', 'uno del medio: terminar en la mitad de arriba (' + medio.d.obj.k + ')');
ok(debil.d.obj.k === 'sal', 'el más débil: salvarse del descenso');
ok(fuerte.d.conf === 50 && fuerte.d.strikes === 0, 'la confianza arranca en 50 y sin advertencias');
const sub = base.cats[1].teams.slice().sort((a, b) => fuerza(b) - fuerza(a))[0];
ok(objDe(sub, 1).d.obj.k === 'asc', 'el más fuerte de una categoría de abajo: pelear el ascenso');
const uno = E.careerNew({ k: 1, n: 6, ud: 0, fmt: 'liga1', me: { club: orden[5], cat: 0 } });
ok(['ult', 'mit', 'tit'].includes(E.dirEnsure(uno).obj.k) && E.dirEnsure(uno).obj.k !== 'sal', 'sin descensos nunca pide «salvarse» (' + E.dirEnsure(uno).obj.k + ')');

// 2) Cumplir y no cumplir
ok(E.dirOk('tit', { pos: 3 }, 6) && !E.dirOk('tit', { pos: 4 }, 6) && E.dirOk('tit', { pos: 5, champ: true }, 6), 'campeonato: top 3 o campeón');
ok(E.dirOk('mit', { pos: 3 }, 6) && !E.dirOk('mit', { pos: 4 }, 6), 'mitad de arriba: 3.º de 6 sí, 4.º no');
ok(E.dirOk('sal', { pos: 6, res: 'sigue' }, 6) && !E.dirOk('sal', { pos: 6, res: 'baja' }, 6), 'salvarse: no descender');
ok(E.dirOk('asc', { pos: 6, res: 'sube' }, 6) && !E.dirOk('asc', { pos: 5, res: 'sigue' }, 6), 'ascenso: subir o top 3');

// 3) Temporadas: cumplida, advertencia, despido
{ const { c } = fuerte, club = c.me.club;
  let r = E.careerClose(c, conPos(c.cats[0].teams, club, 1)), x = r.summary.me.dir;
  ok(!r.error && x && x.ok && x.conf === 75 && !x.despido, 'campeón con objetivo de campeonato: cumplido y +25 de confianza (' + (x && x.conf) + ')');
  ok(r.car.dir.obj && r.car.dir.obj.season === 2028 && r.car.dir.conf === 75, 'la temporada siguiente ya tiene objetivo');
  let c2 = r.car, me = c2.me; r = E.careerClose(c2, conPos(c2.cats[me.cat].teams, me.club, c2.cats[me.cat].teams.length - 1)); x = r.summary.me.dir;
  ok(x && !x.ok && x.strikes === 1 && !x.despido && x.conf === 50, 'no cumplir una vez: advertencia y −25');
  ok(r.car.dir.strikes === 1 && !r.car.dir.ofertas, 'la advertencia queda guardada');
  let c3 = r.car; me = c3.me; const antes = me.club, fAntes = fuerza(antes);
  r = E.careerClose(c3, conPos(c3.cats[me.cat].teams, me.club, c3.cats[me.cat].teams.length - 1)); x = r.summary.me.dir;
  const of = r.car.dir.ofertas || [], cat = r.car.me.cat;
  ok(x && x.despido && of.length === 3 && new Set(of).size === 3 && !of.includes(antes), 'dos seguidas sin cumplir: despido y 3 ofertas distintas');
  ok(of.every(id => r.car.cats.some((c, j) => c.teams.includes(id) && (j === cat || j === cat + 1))), 'las ofertas son de su categoría o de una abajo');
  ok(of.filter(id => fuerza(id) < fAntes).length >= Math.min(3, r.car.cats.filter((c, j) => j === cat || j === cat + 1).flatMap(c => c.teams).filter(id => id != antes && fuerza(id) < fAntes).length), 'las ofertas son de clubes más chicos cuando los hay');
  ok(!r.car.dir.obj && r.car.dir.conf === 50 && r.car.dir.strikes === 0, 'despedido: sin objetivo hasta elegir club; confianza y advertencias de cero');
  ok(E.careerMove(r.car, antes).error && E.careerMove(r.car, 'noexiste').error, 'no se puede elegir un club que no está en las ofertas');
  const nc = r.car, elegido = of[0], m = E.careerMove(nc, elegido);
  ok(!m.error && nc.me.club === elegido && nc.cats[nc.me.cat].teams.includes(elegido) && !nc.dir.ofertas && nc.dir.obj && nc.dir.obj.club === elegido, 'al elegir: cambia el club, la categoría y hay objetivo nuevo');
  ok(nc.hist[nc.hist.length - 1].desp === elegido, 'el historial anota el cambio de club');
  ok(JSON.parse(JSON.stringify(nc)).dir.obj.k === nc.dir.obj.k, 'la directiva se guarda con la carrera (JSON)');
  const r2 = E.careerClose(nc, conPos(nc.cats[nc.me.cat].teams, elegido, 1));
  ok(!r2.error && r2.summary.me.dir && r2.summary.me.dir.obj.club === elegido, 'la temporada con el club nuevo se juzga con su objetivo');
}

// 4) Carreras viejas y temporada suelta
{ const c = E.careerNew({ k: 4, n: 6, ud: 1, fmt: 'liga1', me: { club: 'boca', cat: 0 } }); delete c.dir;
  const r = E.careerClose(c, conPos(c.cats[0].teams, 'boca', 6));
  ok(!r.error && !r.summary.me.dir && r.car.dir && r.car.dir.obj && r.car.dir.strikes === 0, 'carrera vieja sin directiva: esa temporada no se juzga y la siguiente ya tiene objetivo'); }
ok(E.dirEnsure({ single: 1, cats: [{ teams: ['boca'] }], me: { club: 'boca', cat: 0 } }) === null, 'la temporada suelta no tiene directiva');

console.log(fails ? `\n${fails} FALLA(S)` : '\nTodo OK'); process.exit(fails ? 1 : 0);
