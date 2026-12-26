// Logros del técnico (shared/logros.js): cada uno de los 20 se desbloquea con su carrera de ejemplo y no antes. node test-logros.js
'use strict';
const L = require('./shared/logros'), D = require('./public/data');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const OP = L.opciones(D);
const calc = (rows, fav) => Object.fromEntries(L.calcular(rows, { favorito: fav || null, ...OP }).map(x => [x.id, x]));
const C = o => ({ club: 'boca', modalidad: 'clasico', competicion: 'ar1', formato: 'liga1', participantes: 8, posicion: 3, resultado: '3.º de 8', campeon: false, pj: 7, g: 3, e: 2, p: 2, gf: 9, gc: 8, pts: 11, competitivo: false, ...o });
const camp = o => C({ campeon: true, posicion: 1, resultado: 'Campeón', ...o });

const vacio = calc([]);
ok(Object.keys(vacio).length === 34, '34 logros');
ok(Object.values(vacio).every(x => !x.ok && x.prog === 0 && x.meta > 0 && x.nombre && x.desc && ['bronce', 'plata', 'oro'].includes(x.rango) && x.icono), 'sin carreras: todos bloqueados, con nombre, descripción, rango e ícono');

ok(calc([camp()]).primera.ok, 'Primera vuelta olímpica: un título');
ok(!calc([camp({ formato: 'copa', participantes: 8, pj: null })]).copero.ok && calc([camp({ formato: 'copa', participantes: 16, pj: null })]).copero.ok, 'Copero: mata-mata de 16 o más (8 no alcanza)');
ok(!calc([camp({ formato: 'liga1', participantes: 20 })]).liguero.ok && calc([camp({ formato: 'liga2', participantes: 10 })]).liguero.ok, 'Liguero: liga de 2 ruedas con 10 o más');
const din = calc([1, 2, 3, 4].map(() => camp()));
ok(!din.dinastia.ok && din.dinastia.prog === 4 && calc([1, 2, 3, 4, 5].map(() => camp())).dinastia.ok, 'Dinastía: 5 títulos (progreso 4/5)');
ok(!calc([camp()], 'river').corazon.ok && calc([camp()], 'boca').corazon.ok, 'Corazón: campeón con el club favorito');
const debil = D.DIVS.find(d => d.id === 'ar1').teams.slice().sort((a, b) => a.r - b.r)[0].id;
ok(!calc([camp({ club: 'boca' })]).batacazo.ok && calc([camp({ club: debil })]).batacazo.ok, 'Batacazo: campeón con un club del tercio más débil (' + debil + ')');
ok(!calc([camp({ club: 'boca', modalidad: 'barrial', competicion: 'caba' })]).batacazo.ok, 'Batacazo: una copa barrial usa la división real del club (Boca no cuenta)');
ok(calc([camp({ modalidad: 'barrial', competicion: 'sur', club: 'banfield' })]).barrio.ok && !calc([camp()]).barrio.ok, 'Del barrio: título barrial');
ok(calc([camp({ club: 'rosario', competicion: 'libertadores', formato: 'grupos', participantes: 32 })]).gloria.ok && !calc([camp({ competicion: 'libertadores', participantes: 8 })]).gloria.ok && !calc([C({ competicion: 'libertadores', participantes: 32 })]).gloria.ok, 'Gloria eterna: campeón de la Libertadores de 32 (no con 8 ni sin el título)');
ok(calc([camp({ club: 'racing', competicion: 'sudamericana', formato: 'grupos', participantes: 40 })]).gloriasud.ok && !calc([camp({ competicion: 'sudamericana', participantes: 8 })]).gloriasud.ok && !calc([C({ competicion: 'sudamericana', participantes: 40 })]).gloriasud.ok && !calc([camp({ competicion: 'libertadores', participantes: 32 })]).gloriasud.ok, 'Gloria sudamericana: campeón de la Sudamericana (32 o más), no un 2.º puesto ni la Libertadores');

const cl = calc([C({ clasicos_ganados: 2 }), C({ clasicos_ganados: 2 })]), cl5 = calc([C({ clasicos_ganados: 3 }), camp({ clasicos_ganados: 2, formato: 'copa', pj: null })]);
ok(!cl.clasicos.ok && cl.clasicos.prog === 4 && cl5.clasicos.ok && cl5.clasicos.icono === 'clasico', 'Ganador de clásicos: suma entre carreras y se cumple con 5 (progreso 4/5)');
ok(!calc([C({ modalidad: 'clasico', participantes: 2, clasicos_ganados: 9 })]).clasicos.ok, 'Ganador de clásicos: el mano a mano no cuenta');
ok(L.clasicosValidos({ clw: 7, pj: 3 }) === 3 && L.clasicosValidos({ clw: 500 }) === 6 && L.clasicosValidos({ clw: -2 }) === 0 && L.clasicosValidos({}) === 0, 'clásicos ganados: entero de 0 a 6 (un torneo no tiene más clásicos) y no más que los partidos');
const liga = o => C({ formato: 'liga2', pj: 10, ...o });
ok(calc([liga({ p: 0 })]).invicto.ok && !calc([liga({ p: 0, pj: 9 })]).invicto.ok && !calc([liga({ p: 0, formato: 'copa' })]).invicto.ok, 'Invicto: liga de 10 partidos o más sin perder (9 no alcanza; copa no cuenta)');
ok(calc([liga({ gc: 5 })]).muralla.ok && !calc([liga({ gc: 6 })]).muralla.ok, 'Muralla: menos de 0,6 goles en contra por partido');
ok(calc([liga({ gf: 25 })]).aplanadora.ok && !calc([liga({ gf: 24 })]).aplanadora.ok, 'Aplanadora: 2,5 goles a favor por partido');
ok(calc([liga({ gf: 30, gc: 5 })]).paliza.ok && !calc([liga({ gf: 29, gc: 5 })]).paliza.ok, 'Paliza: +25 de diferencia');

ok(calc([camp({ competitivo: true })]).verificado.ok && !calc([camp({ competitivo: true, modalidad: 'offline' })]).verificado.ok && !calc([camp()]).verificado.ok, 'Campeón verificado: título online competitivo');
const pod = n => Array.from({ length: n }, () => C({ competitivo: true, posicion: 2 }));
ok(!calc(pod(4)).podio.ok && calc(pod(5)).podio.ok && !calc(Array.from({ length: 5 }, () => C({ posicion: 2 }))).podio.ok, 'Habitué del podio: 5 podios online competitivos');
ok(calc(Array.from({ length: 10 }, () => C()), 'boca').fiel.ok && !calc(Array.from({ length: 10 }, () => C()), 'river').fiel.ok, 'Hincha fiel: 10 carreras con el favorito');

ok(calc([camp({ uy: 0 }), camp({ club: 'uy_penarol', competicion: 'uy1' })]).rioplatense.ok && !calc([camp(), camp()]).rioplatense.ok, 'Rioplatense: títulos en Argentina y en Uruguay');
ok(calc([camp({ formato: 'copa', participantes: 2, pj: null })]).manoamano.ok && !calc([camp({ formato: 'copa', participantes: 2, modalidad: 'offline' })]).manoamano.ok, 'Mano a mano: ganar un mano a mano online');
{ const mm = (w, d, rv = 5, h = 12) => C({ formato: 'copa', participantes: 2, pj: 1, campeon: w, rival_id: rv, finalizado: '2026-12-' + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + ':00:00Z' });
  const nueve = calc([1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => mm(true, d)).concat([mm(false, 10)]));
  ok(!nueve.mano10.ok && nueve.mano10.prog === 9 && calc([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => mm(true, d))).mano10.ok, 'Rey del mano a mano: 10 ganados (progreso 9/10)');
  const corta = calc([mm(true, 1), mm(true, 2), mm(false, 3), mm(true, 4)]), tres = calc([mm(true, 5), mm(false, 1), mm(true, 3), mm(true, 4)]);
  ok(!corta.manoracha.ok && corta.manoracha.prog === 2 && tres.manoracha.ok, 'Imparable: 3 seguidos por fecha; una derrota corta la racha');
  ok(!calc([camp(), camp(), camp()]).manoracha.ok && !calc([1, 2, 3].map(d => ({ ...mm(true, d), modalidad: 'offline' }))).manoracha.ok, 'Imparable: los torneos y los offline no cuentan');
  // Regla del dueño (15/12): solo contra otra cuenta y hasta 3 victorias por día contra el mismo rival
  ok(!calc([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => mm(true, d, null))).mano10.ok && !calc([1, 2, 3].map(d => mm(true, d, null))).manoracha.ok, 'contra invitados (sin cuenta rival) no suman para Rey del mano a mano ni Imparable');
  const mismoDia = calc([13, 14, 15, 16, 17].map(h => mm(true, 20, 5, h)));
  ok(mismoDia.mano10.prog === 3 && mismoDia.manoracha.prog === 3, 'contra el mismo rival el mismo día cuentan 3 victorias, no 5 (' + mismoDia.mano10.prog + ')');
  ok(calc([13, 14, 15, 16].map(h => mm(true, 20, 5, h)).concat([mm(true, 20, 6, 18), mm(true, 21, 5, 12)])).mano10.prog === 5, 'otro rival u otro día vuelven a contar');
  ok(calc([mm(true, 20, 5, 13), mm(true, 20, 5, 14), mm(true, 20, 5, 15), mm(true, 20, 5, 16), mm(true, 20, 6, 17)]).manoracha.prog === 3, 'la victoria de más se ignora: no corta ni alarga la racha');
  ok(L.manoComputables([mm(true, 20, 5, 2), mm(true, 20, 5, 4), mm(true, 20, 5, 13), mm(true, 20, 5, 14)]).length === 4, 'el día se cuenta en hora argentina (02 y 04 UTC son del día anterior)');
  const rs = L.resumenMano([{ campeon: true, rival_id: 5, rival: 'ana', rival_club: 'racing' }, { campeon: true, rival_id: 5, rival: 'ana', rival_club: 'racing' }, { campeon: false, rival_id: null, rival_club: 'lanus' }, { campeon: true, rival_id: 7, rival: null, rival_club: 'tigre' }, { campeon: true, rival_id: 5, rival: 'ana', rival_club: 'racing' }]);
  ok(rs.racha.t === 'g' && rs.racha.n === 2 && rs.mejor === 2 && rs.rivales[0].usuario === 'ana' && rs.rivales[0].pj === 3 && rs.rivales[0].g === 3 && rs.rivales.some(x => x.usuario === null && !x.borrada && x.p === 1) && rs.rivales.some(x => x.borrada), 'resumen: racha actual, mejor racha y récord por rival (invitado y cuenta borrada aparte)');
  ok(L.rivalValido({ rivalUid: 5, uid: 3, n: 2, mod: 'clasico' }) === 5 && L.rivalValido({ rivalUid: 3, uid: 3, n: 2, mod: 'clasico' }) === null && L.rivalValido({ rivalUid: 5, uid: 3, n: 8, mod: 'clasico' }) === null && L.rivalClubValido({ rivalClub: 'racing', n: 2, mod: 'clasico' }) === 'racing' && L.rivalClubValido({ rivalClub: 'x;drop', n: 2, mod: 'clasico' }) === null, 'el rival se valida: solo mano a mano, cuenta distinta y club con formato válido');
}
for (const f of ['rustica', 'lirica', 'ofensiva']) ok(calc([camp({ filosofia: f })])[f].ok && !calc([camp({ filosofia: f, modalidad: 'offline' })])[f].ok && !calc([C({ filosofia: f })])[f].ok, 'Filosofía ' + f + ': campeón online con esa filosofía');
ok(!calc([camp()]).rustica.ok, 'Carreras viejas sin filosofía guardada no desbloquean');
ok(L.filosofiaValida({ mod: 'clasico', fil: 'lirica' }) === 'lirica' && L.filosofiaValida({ mod: 'offline', fil: 'lirica' }) === null && L.filosofiaValida({ mod: 'clasico', fil: 'equilibrada' }) === null && L.filosofiaValida({ mod: 'clasico', fil: "x'; DROP" }) === null, 'Solo se guarda una filosofía válida y online');
// Desafío del día (origen 'desafio:AAAA-MM-DD', lo pone el servidor solo si coincide con el desafío de esa fecha)
const des = (f, o) => camp({ modalidad: 'offline', origen: 'desafio:' + f, formato: 'copa', participantes: 16, ...o });
const dia = i => new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10);
ok(calc([des(dia(0))]).desafio.ok && !calc([des(dia(0), { campeon: false })]).desafio.ok && !calc([camp({ modalidad: 'offline', origen: 'offline' })]).desafio.ok, 'Desafío cumplido: campeón de un desafío del día (perderlo o un offline común no cuenta)');
ok(calc([0, 1, 2, 3, 4, 5, 6].map(i => des(dia(i)))).semana.ok, 'Semana perfecta: 7 desafíos en días seguidos');
const cortada = calc([0, 1, 2, 4, 5, 6, 7].map(i => des(dia(i))));
ok(!cortada.semana.ok && cortada.semana.prog === 4, 'Semana perfecta: un día salteado corta la racha');
ok(!calc([0, 1, 2, 3, 4, 5].map(i => des(dia(i))).concat([des(dia(5))])).semana.ok, 'Semana perfecta: el mismo día dos veces cuenta una sola vez');
const col = calc(Array.from({ length: 30 }, (_, i) => des(dia(i * 2))));
ok(col.coleccionista.ok && !calc(Array.from({ length: 29 }, (_, i) => des(dia(i * 2)))).coleccionista.ok, 'Coleccionista: 30 desafíos cumplidos');
ok(L.COLUMNAS.split(',').includes('origen'), 'COLUMNAS trae origen para los logros del desafío');
{ const m = L.desafiosDe([{ origen: 'desafio:2026-12-10', club: 'boca', campeon: true }, { origen: 'desafio:2026-12-10', club: 'river', campeon: true }, { origen: 'desafio:2026-12-09', club: 'x', campeon: false }, { origen: 'desafio:2026-99-01', club: 'y', campeon: true }, { origen: 'offline', club: 'z', campeon: true }]);
  ok(JSON.stringify(m) === JSON.stringify({ '2026-12-10': 'boca' }), 'desafiosDe: solo campeón, fecha válida y una vez por día (' + JSON.stringify(m) + ')'); }
ok(/campeon/.test(L.DESAFIOS_SQL) && /desafio:%/.test(L.DESAFIOS_SQL) && /usuario_id=\$1/.test(L.DESAFIOS_SQL), 'la consulta de desafíos filtra por cuenta, campeón y origen');
// ---- logros del 26/12/2026 (nota de partido, nivel de DT y torneos nuevos)
const off = o => camp({ modalidad: 'offline', origen: 'offline', ...o }), RA = D.CUPS.find(c => c.id === 'regional'), IN = D.CUPS.find(c => c.id === 'interior'), gen = (RA.clubs || []).find(t => D.genericos(t));
ok(RA && IN && gen, 'el juego tiene Regional Amateur, Argentino del Interior y clubes de plantel genérico');
ok(calc([off({ competicion: 'regional', formato: 'copa', participantes: 16, pj: null })]).regional.ok && !calc([off({ competicion: 'regional', formato: 'copa', participantes: 8, pj: null })]).regional.ok && !calc([off({ competicion: 'regional', participantes: 16, campeon: false, resultado: 'Finalista' })]).regional.ok, 'Rey del interior: Regional Amateur de 16 o más, y campeón');
ok(calc([off({ competicion: 'interior', participantes: 16 })]).interior.ok && !calc([off()]).interior.ok, 'Tierra adentro: Argentino del Interior');
ok(calc([off({ club: gen, competicion: 'regional' })]).ignoto.ok && !calc([off({ club: 'river' })]).ignoto.ok, 'De la nada: campeón con un club de plantel genérico (' + gen + ')');
const regs = D.CUPS.filter(c => OP.copa(c.id)).map(c => c.id);
ok(regs.length >= 5 && !OP.copa('regional') && !OP.copa('libertadores') && calc(regs.slice(0, 5).map(competicion => off({ competicion }))).vueltapais.ok && calc(regs.slice(0, 4).concat(regs[0]).map(competicion => off({ competicion }))).vueltapais.prog === 4, 'La vuelta al país: 5 copas regionales distintas (repetir una no suma)');
ok(calc([off({ competicion: regs[0] })]).barrio.ok, 'Del barrio: una copa regional ganada offline también cuenta');
const top5 = o => C({ club: debil, participantes: 20, posicion: 5, ...o });
ok(calc([top5()]).sorpresa.ok && !calc([top5({ posicion: 6 })]).sorpresa.ok && !calc([top5({ participantes: 10 })]).sorpresa.ok && !calc([top5({ club: 'river' })]).sorpresa.ok, 'Contra todo pronóstico: top 5 en liga de 16 o más con un club del tercio más débil');
ok(calc([C({ nota_max: 10 })]).diez.ok && !calc([C({ nota_max: 9.9 }), C()]).diez.ok, 'Partido perfecto: una nota de 10');
const sube = n => Array.from({ length: n }, (_, i) => camp({ competitivo: true, participantes: 20, esperado: .3, finalizado: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }));
ok(!calc(sube(1)).seleccion.ok && calc(sube(1)).seleccion.prog > 1000 && calc(sube(30)).seleccion.ok, 'De selección: llegar a 1400 de nivel (con un título: ' + calc(sube(1)).seleccion.prog + ')');
for (const id of ['maraton', 'todoterreno', 'trotamundos', 'bicampeon', 'charrua', 'puntaje']) if (vacio[id]) ok(false, 'el logro ' + id + ' ya no está');
console.log(fails ? 'FALLAS: ' + fails : 'Todo OK'); process.exit(fails ? 1 : 0);
