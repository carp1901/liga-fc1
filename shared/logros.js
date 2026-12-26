// Logros del técnico: UNA sola definición para el servidor Node (store.js) y el Worker (src/social.mjs).
// Se calculan desde TODAS las filas de `carreras` de la cuenta (no hace falta guardar nada nuevo).
// calcular(rows, { favorito, tier }) → 34 logros { id, nombre, desc, rango, icono, ok, prog, meta }.
//   tier(club, competicion): 0 = tercio más fuerte de su división, 2 = tercio más débil (Data.teamTier). copa(id): es una copa regional. generico(club): juega con plantel genérico.
'use strict';
const Ranking = require('./ranking.js');
const Desafio = require('../public/desafio.js');
const DTP = require('../public/dt.js');

const num = v => Number(v) || 0;
const esLiga = c => c.formato === 'liga1' || c.formato === 'liga2';
const esOffline = c => c.modalidad === 'offline';
// Campaña = competición de liga con 10 partidos o más (para que no cuente una liga de 4 fechas).
const campanas = rows => rows.filter(c => esLiga(c) && num(c.pj) >= 10);
const uy = c => String(c.club || '').startsWith('uy_') || /^uy/.test(String(c.competicion || ''));
const verificada = c => !esOffline(c) && c.competitivo === true;
// Mano a mano: partido online de 2 jugadores. Va aparte: no cuenta como torneo (ni títulos, ni carreras, ni logros de campeón).
const esManoAMano = c => !!c && c.modalidad !== 'offline' && c.mod !== 'offline' && num(c.participantes != null ? c.participantes : c.n) === 2;
const MANO_SQL = (a = '') => `NOT (${a}modalidad<>'offline' AND ${a}participantes=2)`;
// La filosofía solo se guarda en carreras online (las arma el servidor); las offline no la traen.
const FILOS = ['rustica', 'lirica', 'ofensiva'];
const filosofiaValida = c => (c && c.mod !== 'offline' && FILOS.includes(c.fil) ? c.fil : null);
// Clásicos ganados en un torneo (lo cuenta el motor; offline lo manda el cliente): entero de 0 a 6, acotado a los partidos jugados si se conocen.
// Tope 6: un club tiene a lo sumo un clásico (rivales principales mutuos) y lo cruza como mucho en las dos ruedas, la fecha interzonal y los playoffs.
// Rival de un mano a mano: cuenta (id > 0 y distinta de la propia) y club (id corto del juego). Sin dato, null.
const rivalValido = c => { const r = Number(c && c.rivalUid); return c && esManoAMano({ participantes: c.n, modalidad: c.mod }) && Number.isSafeInteger(r) && r > 0 && r !== Number(c.uid) ? r : null; };
const rivalClubValido = c => c && esManoAMano({ participantes: c.n, modalidad: c.mod }) && typeof c.rivalClub === 'string' && /^[a-z0-9_]{1,40}$/.test(c.rivalClub) ? c.rivalClub : null;
const clasicosValidos = c => { const n = Math.max(0, Math.min(6, Math.floor(Number(c && c.clw) || 0))); return c && c.pj != null && Number(c.pj) >= 0 ? Math.min(n, Math.floor(Number(c.pj))) : n; };
const conFilo = (tit, f) => tit.some(c => !esOffline(c) && c.filosofia === f);

// Mejor racha de victorias seguidas en los mano a mano, en orden de fecha (finalizado).
// Mano a mano que cuentan para los logros de cantidad y racha (y el ranking, ver shared/ranking.js): solo contra otra cuenta
// (rival_id) y como mucho MANO_TOPE_DIA victorias por día (hora argentina) contra el mismo rival. Las victorias de más se ignoran:
// no suman ni cortan la racha. Así no rinde jugar contra uno mismo en dos pestañas ni repetir revanchas con la misma cuenta.
const MANO_TOPE_DIA = 3;
const diaAR = f => { const t = new Date(f || 0).getTime(); return new Date((Number.isFinite(t) ? t : 0) - 3 * 3600e3).toISOString().slice(0, 10); };
function manoComputables(MM) {
  const cnt = new Map();
  return (MM || []).filter(c => c.rival_id != null).sort((a, b) => new Date(a.finalizado || 0) - new Date(b.finalizado || 0)).filter(c => {
    if (c.campeon !== true) return true;
    const k = c.rival_id + '|' + diaAR(c.finalizado), n = cnt.get(k) || 0;
    if (n >= MANO_TOPE_DIA) return false;
    cnt.set(k, n + 1); return true;
  });
}
const rachaMax = MM => { let m = 0, c = 0; MM.slice().sort((a, b) => new Date(a.finalizado || 0) - new Date(b.finalizado || 0)).forEach(x => { c = x.campeon === true ? c + 1 : 0; m = Math.max(m, c); }); return m; };
function calcular(rows, opts) {
  const todas = Array.isArray(rows) ? rows : [], o = opts || {}, fav = o.favorito || null;
  const R = todas.filter(c => !esManoAMano(c)), MM = todas.filter(esManoAMano), MMc = manoComputables(MM);   // R: torneos · MM: mano a mano · MMc: los que cuentan para cantidad y racha
  const tier = typeof o.tier === 'function' ? o.tier : () => 0;
  const tit = R.filter(c => c.campeon === true), camp = campanas(R);
  const podios = R.filter(c => verificada(c) && Ranking.esPodio(c)).length;
  const conFav = fav ? R.filter(c => c.club === fav).length : 0;
  const copaReg = typeof o.copa === 'function' ? o.copa : () => false, generico = typeof o.generico === 'function' ? o.generico : () => false;
  const barrial = c => c.modalidad === 'barrial' || (esOffline(c) && copaReg(c.competicion));
  const regionales = new Set(tit.filter(c => copaReg(c.competicion)).map(c => c.competicion)).size;
  const debil = c => { try { return tier(c.club, c.competicion) === 2; } catch (e) { return false; } };
  // Nivel de DT más alto al que llegó, en el ranking online o en el offline (public/dt.js)
  const nivelMax = Math.max(0, ...Ranking.TIPOS.map(t => { const F = R.filter(c => Ranking.elegible(c, t, o.min || 8)); return F.length ? DTP.nivel(F).max : 0; }));
  const batacazo = tit.some(c => { try { return tier(c.club, c.competicion) === 2; } catch (e) { return false; } });
  const clasicos = R.reduce((a, c) => a + num(c.clasicos_ganados), 0);
  const si = b => (b ? 1 : 0);
  // Desafío del día: carreras guardadas con origen 'desafio:AAAA-MM-DD' (el servidor valida que coincidan con el desafío de esa fecha)
  const desafios = [...new Set(tit.map(c => /^desafio:(\d{4}-\d{2}-\d{2})$/.exec(String(c.origen || ''))).filter(Boolean).map(m => m[1]))];
  const L = [
    // Títulos
    ['primera', 'Primera vuelta olímpica', 'Ganá tu primer título.', 'bronce', 'trofeo', Math.min(tit.length, 1), 1],
    ['copero', 'Copero', 'Ganá un mata-mata de 16 equipos o más.', 'plata', 'copa', si(tit.some(c => c.formato === 'copa' && num(c.participantes) >= 16)), 1],
    ['gloria', 'Gloria eterna', 'Ganá la Copa Libertadores.', 'oro', 'copa', si(tit.some(c => c.competicion === 'libertadores' && num(c.participantes) === 32)), 1],
    ['gloriasud', 'Gloria sudamericana', 'Ganá la Copa Sudamericana.', 'oro', 'copa', si(tit.some(c => c.competicion === 'sudamericana' && num(c.participantes) >= 32)), 1],
    ['liguero', 'Liguero', 'Ganá una liga de 2 ruedas con 10 equipos o más.', 'plata', 'tabla', si(tit.some(c => c.formato === 'liga2' && num(c.participantes) >= 10)), 1],
    ['regional', 'Rey del interior', 'Ganá el Regional Amateur con 16 equipos o más.', 'oro', 'ruta', si(tit.some(c => c.competicion === 'regional' && num(c.participantes) >= 16)), 1],
    ['interior', 'Tierra adentro', 'Ganá el Argentino del Interior.', 'plata', 'sol', si(tit.some(c => c.competicion === 'interior' && num(c.participantes) >= 8)), 1],
    ['ignoto', 'De la nada', 'Salí campeón con un club de plantel genérico.', 'oro', 'camiseta', si(tit.some(c => generico(c.club))), 1],
    ['vueltapais', 'La vuelta al país', 'Ganá 5 copas regionales distintas.', 'oro', 'valija', Math.min(regionales, 5), 5],
    ['dinastia', 'Dinastía', 'Ganá 5 títulos.', 'oro', 'corona', Math.min(tit.length, 5), 5],
    ['sorpresa', 'Contra todo pronóstico', 'Terminá entre los 5 primeros de una liga de 16 o más con uno de los clubes más modestos.', 'plata', 'escalera', si(R.some(c => esLiga(c) && num(c.participantes) >= 16 && num(c.posicion) >= 1 && num(c.posicion) <= 5 && debil(c))), 1],
    ['corazon', 'Corazón', 'Salí campeón con tu club favorito.', 'plata', 'corazon', si(fav && tit.some(c => c.club === fav)), 1],
    ['batacazo', 'Batacazo', 'Salí campeón con uno de los clubes más modestos de su categoría.', 'oro', 'rayo', si(batacazo), 1],
    ['barrio', 'Del barrio', 'Ganá un torneo barrial o regional.', 'bronce', 'casa', si(tit.some(barrial)), 1],
    ['rioplatense', 'Rioplatense', 'Salí campeón en Argentina y en Uruguay.', 'oro', 'mate', si(tit.some(uy)) + si(tit.some(c => !uy(c))), 2],
    // Campañas (liga con 10 partidos o más)
    ['diez', 'Partido perfecto', 'Sacá un 10 de nota en un partido.', 'oro', 'diez', si(R.some(c => num(c.nota_max) >= 10)), 1],
    ['seleccion', 'De selección', 'Llegá al nivel Selección como DT.', 'oro', 'escarapela', Math.min(nivelMax, 1400), 1400],
    ['invicto', 'Invicto', 'Terminá una liga de 10 partidos o más sin perder.', 'oro', 'escudo', si(camp.some(c => num(c.p) === 0)), 1],
    ['muralla', 'Muralla', 'Recibí menos de 0,6 goles por partido en una liga de 10 partidos o más.', 'plata', 'muro', si(camp.some(c => num(c.gc) / num(c.pj) < 0.6)), 1],
    ['aplanadora', 'Aplanadora', 'Hacé 2,5 goles por partido o más en una liga de 10 partidos o más.', 'plata', 'pelota', si(camp.some(c => num(c.gf) / num(c.pj) >= 2.5)), 1],
    ['paliza', 'Paliza', 'Terminá una liga con +25 de diferencia de gol.', 'oro', 'flecha', si(camp.some(c => num(c.gf) - num(c.gc) >= 25)), 1],
    // Online y trayectoria
    ['verificado', 'Campeón verificado', 'Ganá un torneo online competitivo (8 personas con cuenta o más).', 'oro', 'tilde', si(tit.some(verificada)), 1],
    ['manoamano', 'Mano a mano', 'Ganá un mano a mano online.', 'bronce', 'vs', si(MM.some(c => c.campeon === true)), 1],
    ['mano10', 'Rey del mano a mano', 'Ganá 10 mano a mano online contra otras cuentas.', 'plata', 'vs', Math.min(MMc.filter(c => c.campeon === true).length, 10), 10],
    ['manoracha', 'Imparable', 'Ganá 3 mano a mano online seguidos contra otras cuentas.', 'oro', 'fuego', Math.min(rachaMax(MMc), 3), 3],
    // Filosofías (online)
    ['rustica', 'Rústico', 'Salí campeón online jugando con filosofía rústica.', 'plata', 'micro', si(conFilo(tit, 'rustica')), 1],
    ['lirica', 'Lírico', 'Salí campeón online jugando con filosofía lírica.', 'plata', 'galera', si(conFilo(tit, 'lirica')), 1],
    ['ofensiva', 'Ofensivo', 'Salí campeón online jugando con filosofía ofensiva.', 'plata', 'botin', si(conFilo(tit, 'ofensiva')), 1],
    ['podio', 'Habitué del podio', 'Llegá 5 veces al podio en torneos online competitivos.', 'plata', 'podio', Math.min(podios, 5), 5],
    ['fiel', 'Hincha fiel', 'Jugá 10 carreras con tu club favorito.', 'bronce', 'bandera', Math.min(conFav, 10), 10],
    ['clasicos', 'Ganador de clásicos', 'Ganá 5 clásicos.', 'plata', 'clasico', Math.min(clasicos, 5), 5],
    // Desafío del día
    ['desafio', 'Desafío cumplido', 'Salí campeón del desafío del día.', 'bronce', 'calendario', Math.min(desafios.length, 1), 1],
    ['semana', 'Semana perfecta', 'Cumplí el desafío del día 7 días seguidos.', 'oro', 'fuego', Math.min(Desafio.rachaMax(desafios), 7), 7],
    ['coleccionista', 'Coleccionista', 'Cumplí 30 desafíos del día.', 'plata', 'album', Math.min(desafios.length, 30), 30]
  ];
  return L.map(([id, nombre, desc, rango, icono, prog, meta]) => ({ id, nombre, desc, rango, icono, ok: prog >= meta, prog, meta }));
}
// tier del club en su división real: si la competición no es una división (copa barrial, 'all', 'custom'), se usa la división del club.
const tierDesde = Data => (club, comp) => (Data && Data.DIVS && Data.DIVS.some(t => t.teams.some(x => x.id === club))
  ? Data.teamTier(club, Data.DIVS.some(d => d.id === comp && d.teams.some(x => x.id === club)) ? comp : undefined) : 0);
// Lo que logros necesita saber de los clubes y las copas, a partir de public/data.js.
const opciones = Data => ({ tier: tierDesde(Data), min: Data.MIN_EQUIPOS, copa: id => (Data.CUPS || []).some(c => c.id === id && !c.nac && id !== 'regional' && id !== 'interior'), generico: club => !!(Data.genericos && Data.genericos(club)) });
const COLUMNAS = 'club,finalizado,modalidad,origen,competicion,formato,participantes,posicion,resultado,campeon,pj,g,e,p,gf,gc,pts,competitivo,filosofia,clasicos_ganados,rival_id,nota_suma,nota_pj,nota_max,esperado';

// Desafíos cumplidos de una cuenta, para la racha en cualquier dispositivo: { 'AAAA-MM-DD': club } (solo campeón y origen válido)
const DESAFIOS_SQL = "SELECT origen, club FROM carreras WHERE usuario_id=$1 AND campeon AND origen LIKE 'desafio:%' ORDER BY finalizado DESC LIMIT 400";
function desafiosDe(rows) {
  const out = {};
  for (const r of rows || []) { const m = /^desafio:(\d{4}-\d{2}-\d{2})$/.exec(String(r.origen || '')); if (m && r.campeon !== false && Desafio.valida(m[1]) && !out[m[1]]) out[m[1]] = String(r.club || ''); }
  return out;
}
// Mano a mano: racha y récord por rival, a partir de las filas ordenadas de la más nueva a la más vieja
// ({campeon, rival_id, rival, rival_club}). Racha: victorias (g) o derrotas (p) seguidas hasta hoy; mejor: la racha de victorias más larga.
function resumenMano(rows) {
  const R = Array.isArray(rows) ? rows : [];let n = 0;const t = R.length ? (R[0].campeon ? 'g' : 'p') : null;
  for (const x of R) { if ((x.campeon ? 'g' : 'p') === t) n++; else break; }
  let mejor = 0, c = 0; for (let i = R.length - 1; i >= 0; i--) { c = R[i].campeon ? c + 1 : 0; mejor = Math.max(mejor, c); }
  const M = new Map();
  for (const x of R) { const k = x.rival_id == null ? 'inv' : 'u' + x.rival_id, e = M.get(k) || { usuario: x.rival_id == null ? null : (x.rival || null), borrada: x.rival_id != null && !x.rival, club: x.rival_club || null, pj: 0, g: 0, p: 0 };
    e.pj++; if (x.campeon) e.g++; else e.p++; if (!e.club && x.rival_club) e.club = x.rival_club; M.set(k, e); }
  const conRival = R.some(x => x.rival_id != null || x.rival_club);
  return { racha: t ? { t, n } : null, mejor, rivales: conRival ? [...M.values()].sort((a, b) => b.pj - a.pj || b.g - a.g).slice(0, 5) : [] };
}
module.exports = { MANO_TOPE_DIA, manoComputables, resumenMano, calcular, clasicosValidos, rivalValido, rivalClubValido, tierDesde, opciones, COLUMNAS, filosofiaValida, esManoAMano, MANO_SQL, DESAFIOS_SQL, desafiosDe };
