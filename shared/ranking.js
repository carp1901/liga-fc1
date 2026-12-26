// Ranking de técnicos: UNA sola definición para el servidor Node (store.js) y el Worker (src/careers.mjs, src/social.mjs).
// Dos rankings separados (decisión del 27/11/2026, SEG-04):
//   online  = verificado: torneos online competitivos (el servidor jugó los partidos; ≥8 cuentas y ≥8 equipos, ver engine.js)
//   offline = informado:  carreras offline que el dispositivo informa (el servidor no puede verificar los partidos)
'use strict';
const DTP = require('../public/dt.js');
const TIPOS = ['online', 'offline'];
const tipoRanking = t => (t === 'offline' ? 'offline' : 'online');

// Condición SQL de las carreras que suman a cada ranking. minEquipos sale de public/data.js (MIN_EQUIPOS).
// tipo 'todas' = las dos (historial del perfil).
function eligibleCareerSql(a, tipo, minEquipos) {
  const m = Math.floor(Number(minEquipos));
  if (!(m > 0)) throw new Error('minEquipos inválido');
  if (!/^[a-z_]+$/.test(a)) throw new Error('alias inválido');
  const online = `(${a}.competitivo=true AND ${a}.modalidad IN ('clasico','barrial') AND ${a}.origen<>'offline')`;
  const offline = `(${a}.modalidad='offline' AND ${a}.participantes >= ${m})`;
  return tipo === 'todas' ? `(${online} OR ${offline})` : tipo === 'offline' ? offline : online;
}
// Una carrera ya elegible, ¿es verificada (online) o informada (offline)?
const tipoDeCarrera = c => (c && c.modalidad === 'offline' ? 'offline' : 'online');

// La misma regla sobre una fila ya leída (perfil propio y logros).
const elegible = (c, tipo, min = 8) => !!c && (tipo === 'offline' ? c.modalidad === 'offline' && Number(c.participantes) >= min : c.competitivo === true && (c.modalidad === 'clasico' || c.modalidad === 'barrial') && c.origen !== 'offline');
// Valor del resultado: solo ordena la tabla del Desafío del día. Los puntos del ranking de técnicos salen de public/dt.js.
function puntosTecnico(c) {
  const n = Math.max(1, Math.floor(Number(c.participantes) || 0)), pos = Math.floor(Number(c.posicion) || 0), fmt = String(c.formato || ''), res = String(c.resultado || '').toLowerCase();
  if (fmt === 'liga1' || fmt === 'liga2') return pos >= 1 && pos <= n ? n - pos + 1 : 0;
  let etapa = 7;
  if (res.includes('campeón')) etapa = 0; else if (res.includes('finalista')) etapa = 1; else if (res.includes('semifinal')) etapa = 2;
  else if (res.includes('cuartos')) etapa = 3; else if (res.includes('octavos')) etapa = 4; else if (res.includes('dieciseisavos')) etapa = 5; else if (res.includes('32avos')) etapa = 6;
  return Math.max(1, Math.ceil(n / Math.pow(2, etapa)));
}
const esPodio = c => ((c.formato === 'liga1' || c.formato === 'liga2') ? Number(c.posicion) <= 3 : /campeón|finalista|semifinal/i.test(c.resultado || ''));

// Columnas que hacen falta para los puntos y el nivel (la consulta del ranking es la misma en los dos servidores).
const DT_COLS = 'formato,participantes,posicion,resultado,campeon,finalizado,pj,g,e,p,gf,gc,clasicos_ganados,nota_suma,nota_pj,nota_max,esperado';
const tecnicosSQL = elig => `SELECT u.usuario,p.club_favorito,c.torneo_id,${DT_COLS.split(',').map(x => 'c.' + x).join(',')} FROM carreras c JOIN usuarios u ON u.id=c.usuario_id LEFT JOIN perfiles p ON p.usuario_id=u.id WHERE ${elig} ORDER BY c.finalizado DESC`;
// Períodos: mes y temporada (año) en hora argentina, o todo.
const PERIODOS = ['mes', 'temporada', 'historico'], periodoRanking = p => (PERIODOS.includes(p) ? p : 'historico');
const claveAR = (f, k) => new Date(new Date(f || 0).getTime() - 3 * 3600e3).toISOString().slice(0, k);
const enPeriodo = (f, per, ahora = Date.now()) => per === 'historico' || claveAR(f, per === 'mes' ? 7 : 4) === claveAR(ahora, per === 'mes' ? 7 : 4);
// Agrupa las carreras por técnico. Los puntos, títulos y podios son los del período; el nivel siempre sale de todo el historial.
// Devuelve la tabla ordenada por puntos, con posición compartida si empatan.
function agruparTecnicos(rows, per = 'historico', ahora = Date.now()) {
  const by = new Map(), todo = new Map();
  for (const c of rows) {
    const k0 = String(c.usuario).toLowerCase(); if (!todo.has(k0)) todo.set(k0, []); todo.get(k0).push(c);
    if (!enPeriodo(c.finalizado, per, ahora)) continue;
    const k = String(c.usuario).toLowerCase(), x = by.get(k) || { usuario: c.usuario, clubFavorito: c.club_favorito, puntos: 0, torneos: 0, campeonatos: 0, podios: 0, ultimo: null };
    x.puntos += DTP.puntos(c).total; x.torneos++;
    if (c.campeon) x.campeonatos++;
    if (esPodio(c)) x.podios++;
    if (!x.ultimo || new Date(c.finalizado) > new Date(x.ultimo)) x.ultimo = c.finalizado;
    if (!x.clubFavorito && c.club_favorito) x.clubFavorito = c.club_favorito;
    by.set(k, x);
  }
  by.forEach((x, k) => { const n = DTP.nivel(todo.get(k)); x.nivel = n.nivel; x.nombreNivel = n.nombre; x.ultimoNivel = n.ultimo; x.torneosNivel = n.torneos; });
  const out = [...by.values()].filter(x => x.puntos > 0).sort((a, b) => b.puntos - a.puntos || b.campeonatos - a.campeonatos || b.podios - a.podios || b.torneos - a.torneos || a.usuario.localeCompare(b.usuario, 'es'));
  let pos = 0; out.forEach((x, i) => { if (i === 0 || x.puntos !== out[i - 1].puntos) pos = i + 1; x.pos = pos; });
  return out;
}
const resumenVacio = () => ({ puntos: 0, torneos: 0, campeonatos: 0, podios: 0, pos: null, nivel: DTP.BASE, nombreNivel: DTP.nombreNivel(DTP.BASE), ultimoNivel: 0, torneosNivel: 0 });
// Puntos y nivel de una cuenta a partir de sus propias filas (perfil propio): { online, offline }, sin puesto.
const dtDe = (rows, min) => Object.fromEntries(TIPOS.map(t => { const R = (rows || []).filter(c => elegible(c, t, min)), n = DTP.nivel(R); return [t, { puntos: R.reduce((a, c) => a + DTP.puntos(c).total, 0), torneos: R.length, nivel: n.nivel, nombreNivel: n.nombre, ultimoNivel: n.ultimo, torneosNivel: n.torneos }]; }));
const resumenDe = (tabla, usuario) => tabla.find(x => x.usuario.toLowerCase() === String(usuario).toLowerCase()) || resumenVacio();

// Caché corto (REN-06): el ranking y el perfil recorren todas las carreras; se recalculan como mucho cada RANKING_TTL_MS.
const RANKING_TTL_MS = 30000;
function cacheCorto(ttl = RANKING_TTL_MS) {
  const m = new Map();
  return {
    async get(key, calc) { const now = Date.now(), hit = m.get(key); if (hit && now - hit.t < ttl) return hit.v; const v = await calc(); m.set(key, { t: now, v }); if (m.size > 500) m.delete(m.keys().next().value); return v; },
    clear() { m.clear(); },
  };
}
// Mano a mano: nivel tipo Elo entre cuentas (public/dt.js, eloMano), calculado de los partidos guardados. Mismo criterio que los logros
// (shared/logros.js, manoComputables): solo contra otra cuenta y hasta 3 victorias por día (hora argentina) contra el mismo rival; las de más no cuentan.
// Para figurar en la tabla hacen falta MANO_MIN jugados; el nivel propio se ve desde el primero.
const MANO_MIN = 5, MANO_TOPE_FILAS = 40000;
const MANO_SQL_RANK = "SELECT c.torneo_id,c.usuario_id,c.rival_id,c.campeon,c.finalizado,u.usuario,p.club_favorito AS club FROM carreras c JOIN usuarios u ON u.id=c.usuario_id LEFT JOIN perfiles p ON p.usuario_id=u.id " +
  "WHERE c.modalidad<>'offline' AND c.participantes=2 AND c.rival_id IS NOT NULL AND c.rival_id<>c.usuario_id ORDER BY c.finalizado DESC,c.id DESC LIMIT " + MANO_TOPE_FILAS;
// Devuelve { rows: tabla (50 primeros), de(usuario): su fila aunque no llegue al mínimo, elo(uid) }. Los ids de cuenta no salen de acá.
function tablaMano(filas) {
  const J = DTP.eloMano(filas), quien = new Map(); (filas || []).forEach(c => { const k = String(c.usuario_id); if (!quien.has(k)) quien.set(k, { usuario: c.usuario, club: c.club || null }); });
  const T = [...J].filter(([k]) => quien.has(k)).map(([k, x]) => ({ ...quien.get(k), elo: x.elo, rango: DTP.rango(x.elo), max: x.max, ultimo: x.ultimo, pj: x.pj, g: x.g, p: x.p, pct: Math.round(x.g / (x.pj || 1) * 1000) / 10 }));
  const R = T.filter(x => x.pj >= MANO_MIN).sort((a, b) => b.elo - a.elo || b.g - a.g || String(a.usuario).localeCompare(String(b.usuario), 'es'));
  R.forEach((x, i) => { const q = R[i - 1]; x.pos = q && q.elo === x.elo ? q.pos : i + 1; x.empate = !!(q && q.pos === x.pos) || !!(R[i + 1] && R[i + 1].elo === x.elo); });
  return { rows: R.slice(0, 50), total: R.length, de: u => T.find(x => String(x.usuario).toLowerCase() === String(u || '').toLowerCase()) || null, elo: uid => { const x = J.get(String(uid)); return x ? x.elo : null; } };
}
const respuestaMano = (t, usuario) => ({ enabled: true, minimo: MANO_MIN, total: t.total, rows: t.rows, ...(usuario ? { yo: t.de(usuario) || { elo: DTP.BASE, rango: DTP.rango(DTP.BASE), pj: 0, g: 0, p: 0, ultimo: 0 } } : {}) });
// Tabla del Desafío del día (origen 'desafio:AAAA-MM-DD'): cuenta solo el PRIMER intento terminado de cada cuenta en esa fecha.
// Orden: mejor resultado (puntosTecnico: posición en liga, ronda alcanzada en copa), después más puntos, más diferencia de gol
// y más goles a favor; si todo eso empata comparten puesto y se listan por quién terminó antes. Devuelve los 50 primeros, la fila de «yo» (si jugó) y la cuenta del día.
const DESAFIO_SQL = "SELECT DISTINCT ON (c.usuario_id) u.usuario, c.club, c.club_nombre, c.formato, c.participantes, c.posicion, c.resultado, c.campeon, c.g, c.e, c.p, c.gf, c.gc, c.pts, c.finalizado, c.id FROM carreras c JOIN usuarios u ON u.id=c.usuario_id WHERE c.origen=$1 ORDER BY c.usuario_id, c.finalizado ASC, c.id ASC";
const DESAFIO_TOP = 50;
const nz = v => Number(v) || 0, cmpDesafio = (a, b) => b.puntos - a.puntos || nz(b.pts) - nz(a.pts) || (nz(b.gf) - nz(b.gc)) - (nz(a.gf) - nz(a.gc)) || nz(b.gf) - nz(a.gf);
function tablaDesafio(rows, yo) {
  const R = (rows || []).map(c => ({ usuario: String(c.usuario), club: c.club, clubNombre: c.club_nombre || c.club, formato: c.formato, resultado: c.resultado || '',
    campeon: !!c.campeon, posicion: c.posicion == null ? null : Number(c.posicion), g: c.g, e: c.e, p: c.p, gf: c.gf, gc: c.gc, pts: c.pts,
    puntos: puntosTecnico(c), t: new Date(c.finalizado).getTime() || 0, id: Number(c.id) || 0 }))
    .sort((a, b) => cmpDesafio(a, b) || a.t - b.t || a.id - b.id);
  R.forEach((x, i) => { const q = R[i - 1]; x.pos = q && !cmpDesafio(q, x) ? q.pos : i + 1; });
  R.forEach((x, i) => { x.empate = !!(R[i - 1] && R[i - 1].pos === x.pos) || !!(R[i + 1] && R[i + 1].pos === x.pos); });
  const out = x => { const { t, id, puntos, ...o } = x; return o; }, k = String(yo || '').toLowerCase(), mio = k ? R.find(x => x.usuario.toLowerCase() === k) : null;
  return { jugaron: R.length, campeones: R.filter(x => x.campeon).length, rows: R.slice(0, DESAFIO_TOP).map(out), yo: mio ? out(mio) : null };
}
module.exports = { DESAFIO_SQL, DESAFIO_TOP, tablaDesafio, MANO_MIN, MANO_SQL_RANK, tablaMano, respuestaMano, elegible, tecnicosSQL, DT_COLS, periodoRanking, enPeriodo, dtDe, TIPOS, tipoRanking, eligibleCareerSql, tipoDeCarrera, puntosTecnico, esPodio, agruparTecnicos, resumenDe, resumenVacio, cacheCorto, RANKING_TTL_MS };
