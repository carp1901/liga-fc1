// Ranking de técnicos: UNA sola definición para el servidor Node (store.js) y el Worker (src/careers.mjs, src/social.mjs).
// Dos rankings separados (decisión del 27/11/2026, SEG-04):
//   online  = verificado: torneos online competitivos (el servidor jugó los partidos; ≥8 cuentas y ≥8 equipos, ver engine.js)
//   offline = informado:  carreras offline que el dispositivo informa (el servidor no puede verificar los partidos)
'use strict';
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

function puntosTecnico(c) {
  const n = Math.max(1, Math.floor(Number(c.participantes) || 0)), pos = Math.floor(Number(c.posicion) || 0), fmt = String(c.formato || ''), res = String(c.resultado || '').toLowerCase();
  if (fmt === 'liga1' || fmt === 'liga2') return pos >= 1 && pos <= n ? n - pos + 1 : 0;
  let etapa = 7;
  if (res.includes('campeón')) etapa = 0; else if (res.includes('finalista')) etapa = 1; else if (res.includes('semifinal')) etapa = 2;
  else if (res.includes('cuartos')) etapa = 3; else if (res.includes('octavos')) etapa = 4; else if (res.includes('dieciseisavos')) etapa = 5; else if (res.includes('32avos')) etapa = 6;
  return Math.max(1, Math.ceil(n / Math.pow(2, etapa)));
}
const esPodio = c => ((c.formato === 'liga1' || c.formato === 'liga2') ? Number(c.posicion) <= 3 : /campeón|finalista|semifinal/i.test(c.resultado || ''));

// Agrupa las carreras (filas con usuario, club_favorito, formato, participantes, posicion, resultado, campeon, finalizado)
// por técnico y devuelve la tabla ordenada, con posición compartida en caso de empate de puntos.
function agruparTecnicos(rows) {
  const by = new Map();
  for (const c of rows) {
    const k = String(c.usuario).toLowerCase(), x = by.get(k) || { usuario: c.usuario, clubFavorito: c.club_favorito, puntos: 0, torneos: 0, campeonatos: 0, podios: 0, ultimo: null };
    x.puntos += puntosTecnico(c); x.torneos++;
    if (c.campeon) x.campeonatos++;
    if (esPodio(c)) x.podios++;
    if (!x.ultimo || new Date(c.finalizado) > new Date(x.ultimo)) x.ultimo = c.finalizado;
    if (!x.clubFavorito && c.club_favorito) x.clubFavorito = c.club_favorito;
    by.set(k, x);
  }
  const out = [...by.values()].filter(x => x.puntos > 0).sort((a, b) => b.puntos - a.puntos || b.campeonatos - a.campeonatos || b.podios - a.podios || b.torneos - a.torneos || a.usuario.localeCompare(b.usuario, 'es'));
  let pos = 0; out.forEach((x, i) => { if (i === 0 || x.puntos !== out[i - 1].puntos) pos = i + 1; x.pos = pos; });
  return out;
}
const resumenVacio = () => ({ puntos: 0, torneos: 0, campeonatos: 0, podios: 0, pos: null });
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
// Ranking de mano a mano: filas {usuario, club, pj, g} (cuentas con al menos MANO_MIN jugados). Orden: ganados, porcentaje y nombre; los empatados comparten puesto.
// Mismo criterio que los logros (shared/logros.js, manoComputables): solo contra otra cuenta y hasta 3 victorias por día (hora argentina)
// contra el mismo rival; las victorias de más no cuentan ni como jugadas.
const MANO_MIN = 5;
const MANO_SQL_RANK = "SELECT usuario,club,count(*)::int AS pj,count(*) FILTER (WHERE campeon)::int AS g FROM (" +
  "SELECT u.usuario,p.club_favorito AS club,c.campeon,row_number() OVER (PARTITION BY c.usuario_id,c.rival_id,c.campeon,(c.finalizado AT TIME ZONE 'America/Argentina/Buenos_Aires')::date ORDER BY c.finalizado,c.id) AS n " +
  "FROM carreras c JOIN usuarios u ON u.id=c.usuario_id LEFT JOIN perfiles p ON p.usuario_id=u.id " +
  "WHERE c.modalidad<>'offline' AND c.participantes=2 AND c.rival_id IS NOT NULL AND c.rival_id<>c.usuario_id) t " +
  "WHERE NOT campeon OR n<=3 GROUP BY usuario,club HAVING count(*)>=" + MANO_MIN;
function ordenarMano(rows) {
  const R = (rows || []).map(x => { const pj = Number(x.pj) || 0, g = Number(x.g) || 0; return { usuario: x.usuario, club: x.club || null, pj, g, p: pj - g, pct: pj ? Math.round(g / pj * 1000) / 10 : 0 }; })
    .filter(x => x.pj >= MANO_MIN).sort((a, b) => b.g - a.g || b.pct - a.pct || String(a.usuario).localeCompare(String(b.usuario), 'es'));
  R.forEach((x, i) => { const q = R[i - 1]; x.pos = q && q.g === x.g && q.pct === x.pct ? q.pos : i + 1; x.empate = !!(q && q.pos === x.pos) || !!(R[i + 1] && R[i + 1].g === x.g && R[i + 1].pct === x.pct); });
  return R.slice(0, 50);
}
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
module.exports = { DESAFIO_SQL, DESAFIO_TOP, tablaDesafio, MANO_MIN, MANO_SQL_RANK, ordenarMano, TIPOS, tipoRanking, eligibleCareerSql, tipoDeCarrera, puntosTecnico, esPodio, agruparTecnicos, resumenDe, resumenVacio, cacheCorto, RANKING_TTL_MS };
