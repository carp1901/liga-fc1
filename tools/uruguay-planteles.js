// Arma los borradores de planteles reales de la Primera uruguaya 2026 (planteles/borradores/uruguay-primera-2026/).
// No lo usa el juego: es la herramienta de recopilación. El juego se alimenta de los CSV con tools/regenerar-planteles.js.
//
// Fuentes:
//   · Plantel (nombre, dorsal, puesto, nacionalidad, fecha de nacimiento, capitán): sección «Plantel 2026» de la página
//     de cada club en es.wikipedia.org (plantillas «Jugador de fútbol…», que citan la página oficial del club).
//   · Goles y asistencias 2026: FotMob, Liga AUF Uruguaya (data.fotmob.com, liga 161, temporada 31239).
//   · Medias: EA FC no incluye la liga uruguaya y FotMob no publica valoraciones de esta liga, así que TODAS las medias son
//     ESTIMACIONES PROPIAS IDENTIFICADAS (ver estimar()): nivel del club, puesto, edad, selección, capitán y goles/asistencias.
//     Sin aumento global: ajuste_rating = 0 (el +10 de antes se sacó el 22/12/2026, tools/quitar-mas10.js).
//
// Uso:
//   node tools/uruguay-planteles.js --cache DIR [--tanda N]   → escribe tandaN.csv (o las 4 tandas y completo.csv)
//   La carpeta DIR guarda las páginas descargadas (wp/<club>.txt, fotmob/*.json); si faltan, se bajan con pausas.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const CACHE = path.resolve(arg('--cache') || path.join(require('os').tmpdir(), 'uy-planteles'));
const DIV = arg('--div') || 'uy1', OUT = path.join(ROOT, DIV == 'uy2' ? 'planteles/borradores/uruguay-segunda-2026' : 'planteles/borradores/uruguay-primera-2026');
const REF = '2026-11-06', HOY = '2026-12-02', UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const D = require(path.join(ROOT, 'public/data.js'));

// club del juego → página de Wikipedia y equipo de FotMob. Tandas de 4 clubes.
const CLUBES = [
  ['uy_nacional', 'Club_Nacional_de_Football', 8304], ['uy_penarol', 'Club_Atlético_Peñarol', 8450], ['uy_defensor', 'Defensor_Sporting_Club', 7796], ['uy_danubio', 'Danubio_Fútbol_Club', 8562],
  ['uy_liverpool', 'Liverpool_Fútbol_Club', 2219], ['uy_wanderers', 'Montevideo_Wanderers_Fútbol_Club', 7863], ['uy_cerro', 'Club_Atlético_Cerro', 1836], ['uy_cerrolargo', 'Cerro_Largo_Fútbol_Club', 148967],
  ['uy_progreso', 'Club_Atlético_Progreso', 1838], ['uy_racing', 'Racing_Club_de_Montevideo', 6043], ['uy_boston', 'Club_Atlético_Boston_River', 188313], ['uy_torque', 'Montevideo_City_Torque', 395613],
  ['uy_juventud', 'Club_Atlético_Juventud_(Las_Piedras)', 9883], ['uy_albion', 'Albion_Football_Club', 924934], ['uy_central', 'Central_Español_Fútbol_Club', 1834], ['uy_maldonado', 'Club_Deportivo_Maldonado', 1833],
];
// Segunda 2026: solo los clubes con plantel 2026 en una fuente confiable (ver README de uruguay-segunda-2026). [id, fuente, página]
const SEGUNDA = [['uy_riverplate', 'wiki', 'Club_Atlético_River_Plate_(Uruguay)'], ['uy_fenix', 'wiki', 'Centro_Atlético_Fénix'], ['uy_rentistas', 'canchallena', 'rentistas-1jo5chfqowzcapj5ut60tgj4k']];
const CLL = 'https://canchallena.lanacion.com.ar';
const wikiUrl = p => 'https://es.wikipedia.org/wiki/' + encodeURI(p);

// ---- descarga con caché y pausas (Wikipedia limita los pedidos anónimos)
const get = (url, file) => {
  if (fs.existsSync(file) && fs.statSync(file).size > 200) return fs.readFileSync(file, 'utf8');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync('curl', ['-s', '--compressed', '--max-time', '30', '-A', UA, '-o', file, url]);
  execFileSync('sleep', ['7']);
  return fs.readFileSync(file, 'utf8');
};
const wiki = p => get('https://es.wikipedia.org/w/index.php?action=raw&redirect=yes&title=' + encodeURIComponent(p), path.join(CACHE, 'wp', p.replace(/[^\w]/g, '_') + '.txt'));
const cll = (p, pausa) => get(CLL + p, path.join(CACHE, 'canchallena', p.replace(/[^\w]/g, '_') + '.html'));
const fotmob = f => JSON.parse(get('https://data.fotmob.com/stats/161/season/31239/' + f + '.json', path.join(CACHE, 'fotmob', f + '.json')));

// ---- lectura de plantillas de MediaWiki
function templates(txt, prefix) {   // devuelve el contenido de cada {{prefix…}} (respetando llaves y corchetes anidados)
  const out = []; let i = 0;
  while ((i = txt.indexOf('{{' + prefix, i)) >= 0) {
    let d = 0, j = i;
    for (; j < txt.length; j++) { if (txt.startsWith('{{', j)) { d++; j++; } else if (txt.startsWith('}}', j)) { d--; j++; if (!d) break; } }
    out.push(txt.slice(i + 2, j - 1)); i = j;
  }
  return out;
}
function params(t) {   // separa por | de primer nivel → {clave: valor}
  const parts = []; let d = 0, cur = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i], two = t.slice(i, i + 2);
    if (two == '{{' || two == '[[') { d++; cur += two; i++; continue; }
    if (two == '}}' || two == ']]') { d--; cur += two; i++; continue; }
    if (c == '|' && !d) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  const o = {}; parts.slice(1).forEach(p => { const k = p.indexOf('='); if (k > 0) o[p.slice(0, k).trim().toLowerCase()] = p.slice(k + 1).trim(); });
  return o;
}
const limpiar = s => String(s || '').replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const NAT = { URU: 'Uruguay', ARG: 'Argentina', BRA: 'Brasil', PAR: 'Paraguay', COL: 'Colombia', VEN: 'Venezuela', CHI: 'Chile', PER: 'Perú', ECU: 'Ecuador', BOL: 'Bolivia', PAN: 'Panamá', CRC: 'Costa Rica', MEX: 'México', USA: 'Estados Unidos', ESP: 'España', ITA: 'Italia', CUB: 'Cuba', HON: 'Honduras', DOM: 'República Dominicana', HAI: 'Haití', JAM: 'Jamaica', GUA: 'Guatemala', SLV: 'El Salvador', NCA: 'Nicaragua', JPN: 'Japón', POR: 'Portugal', FRA: 'Francia', GER: 'Alemania', CAN: 'Canadá', NGA: 'Nigeria', GHA: 'Ghana', CMR: 'Camerún', CIV: 'Costa de Marfil', SEN: 'Senegal', ANG: 'Angola', KOR: 'Corea del Sur', CHN: 'China', AUS: 'Australia', BEL: 'Bélgica', NED: 'Países Bajos', CRO: 'Croacia', SRB: 'Serbia', RUS: 'Rusia', TRI: 'Trinidad y Tobago' };
const NAT_EN = { Uruguay: 'Uruguay', Argentina: 'Argentina', Brazil: 'Brasil', Brasil: 'Brasil', Paraguay: 'Paraguay', Colombia: 'Colombia', Venezuela: 'Venezuela', Chile: 'Chile', Peru: 'Perú', Perú: 'Perú', Ecuador: 'Ecuador', Bolivia: 'Bolivia', Panama: 'Panamá', Panamá: 'Panamá', 'Costa Rica': 'Costa Rica', Mexico: 'México', México: 'México', Spain: 'España', España: 'España', Italy: 'Italia', Italia: 'Italia', Cuba: 'Cuba', Honduras: 'Honduras', Japan: 'Japón', Japón: 'Japón', 'United States': 'Estados Unidos', 'Estados Unidos': 'Estados Unidos', Portugal: 'Portugal', France: 'Francia', Francia: 'Francia', Germany: 'Alemania', Alemania: 'Alemania', Canada: 'Canadá', Canadá: 'Canadá' };
const natOf = v => { const s = limpiar(v).replace(/^bandera\|?/i, ''), up = s.toUpperCase(); return NAT[up] || NAT_EN[s] || (s.length > 3 ? s : ''); };
const POSN = { POR: 'POR', ARQ: 'POR', VOL: 'MED', VOLANTE: 'MED', GK: 'POR', DEF: 'DEF', DF: 'DEF', MED: 'MED', MC: 'MED', MF: 'MED', DEL: 'DEL', DC: 'DEL', FW: 'DEL', ATA: 'DEL' };
const ROL = { POR: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' };
function nacimiento(v) {
  let m = /\{\{\s*edad\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})\s*\|\s*(\d{4})/i.exec(v || '');
  if (m) return [m[3], m[2], m[1]];
  m = /\{\{\s*(?:fecha de nacimiento y edad|birth date and age)\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})/i.exec(v || '');
  if (m) return [m[1], m[2], m[3]];
  return null;
}
const iso = b => b ? b[0] + '-' + String(b[1]).padStart(2, '0') + '-' + String(b[2]).padStart(2, '0') : '';
const edadA = (b, ref) => { if (!b) return null; const [y, mo, d] = b.map(Number), [ry, rm, rd] = ref.split('-').map(Number); let a = ry - y; if (rm < mo || (rm == mo && rd < d)) a--; return a; };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// Sección del plantel: desde el primer título que nombra al plantel/plantilla hasta el siguiente título de igual o mayor nivel.
function seccionPlantel(txt) {
  const re = /^(=+)\s*([^=\n]*(?:Plantel|Plantilla)[^=\n]*?)\s*\1\s*$/gim; let m;
  while ((m = re.exec(txt))) {
    const lvl = m[1].length, rest = txt.slice(m.index + m[0].length), nx = new RegExp('^={1,' + lvl + '}[^=]', 'm').exec(rest), body = nx ? rest.slice(0, nx.index) : rest;
    if (/\{\{Jugador de f[uú]tbol/i.test(body)) return { titulo: m[2], body };
  }
  return { titulo: '(toda la página)', body: txt };
}

// ---- estimación de la media (escala real, sin aumento). Determinista: la variación individual sale de un hash del nombre.
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
// Nivel medio del plantel según el r del club (escala acordada con el dueño, 03/12/2026): Nacional y Peñarol (r 68) quedan como los
// clubes argentinos de segunda línea (Racing, Independiente, San Lorenzo, Estudiantes: promedio 66-70, once 72-75);
// los recién ascendidos (r 49), como la Primera Nacional argentina (promedio ~58-59).
const clubBase = r => 59 + (r - 49) * 0.45;
function estimar(j, base, ga) {
  const a = j.edad, edadAj = a == null ? 0 : a <= 18 ? -7 : a == 19 ? -5 : a == 20 ? -4 : a == 21 ? -3 : a == 22 ? -2 : a == 23 ? -1 : a <= 30 ? 1 : a <= 32 ? 0 : a <= 34 ? -1 : -2;
  const sel = /absoluta/i.test(j.intl) ? 5 : /sub-?2[03]|sub-?17/i.test(j.intl) ? 2 : 0;
  const gol = ga ? Math.min(5, Math.round((ga.g + ga.a * 0.6) / 2.5)) : 0;
  const ext = j.ext ? 2 : 0;   // llegó de un club del exterior (procedencia con bandera no uruguaya): suelen ser refuerzos del plantel principal
  const jit = (hash(j.nombre) % 9) - 4;
  return Math.max(45, Math.min(84, Math.round(base + edadAj + sel + (j.cap ? 1 : 0) + gol + ext + jit)));
}

// Canchallena (datos Opta): tabla «Plantel» del equipo + ficha de cada jugador (nombre completo, pie, carrera con PJ/minutos/goles).
const html2t = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const GRUPO = { ARQUEROS: 'POR', DEFENSORES: 'DEF', MEDIOCAMPISTAS: 'MED', DELANTEROS: 'DEL' };
const NAT3 = { ...NAT, URU: 'Uruguay' };
function deCanchallena(slug, clubRe) {
  const s = cll('/equipo/' + slug + '/'), i = s.indexOf('team-squad'), t = i > 0 ? s.slice(i, s.indexOf('</table>', i)) : '', jug = [], desc = [];
  let pos = null;
  for (const r of t.split(/<tr[^>]*>/).slice(1)) {
    const celdas = [...r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => m[1]), txt = html2t(celdas[0] || '').toUpperCase();
    if (GRUPO[txt]) { pos = GRUPO[txt]; continue; }
    const link = /href="(\/jugador\/[^"]+)"/.exec(r); if (!link || !pos) continue;
    const ficha = cll(link[1]), tit = (/<title>([^<]+?) - perfil/.exec(ficha) || [])[1] || html2t(celdas[0]), pie = (/Pie h[aá]bil","value":"([^"]+)"/.exec(ficha) || [])[1] || '';
    const nac = (/dateTime="(\d{4})-(\d{2})-(\d{2})"/.exec(r) || []).slice(1);
    const car = ficha.slice(ficha.indexOf('Carrera')), fila = [...car.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => html2t(c[1])))[1] || [];
    const corto = html2t(celdas[0]).replace(/^[A-ZÁÉÍÓÚÑ]\.\s*/, ''), largo = html2t(tit), nombre = corto && largo.includes(corto) && largo.split(' ').length > 2 ? largo.split(' ')[0] + ' ' + corto : largo;   // nombre de uso: primer nombre de la ficha + apellido de la tabla («R. Méndez» → «Ramiro Méndez»)
    if (!clubRe.test(fila[1] || '') || !/26$/.test(fila[2] || '')) { desc.push(nombre + ' (' + (fila[1] || '?') + ' ' + (fila[2] || '') + ')'); continue; }   // sin 2026 en el club: dato viejo
    const yy = (fila[2] || '').split('/').map(x => +x.slice(-2)), temps = yy.length > 1 ? yy[1] - yy[0] + 1 : 1, pj = +fila[4] || 0, min = +fila[5] || 0, gol = +fila[6] || 0;
    jug.push({ nombre, pos, dorsal: null, nat: NAT3[html2t(celdas[1] || '').toUpperCase()] || '', nac: nac.length ? nac : null, edad: nac.length ? edadA(nac, REF) : null, cap: false, intl: '', ext: false, pie, ficha: CLL + link[1], regular: min / temps >= 1200 ? 1 : pj == 0 ? -1 : 0, gol, pj });
  }
  return { titulo: 'Plantel (canchallena)', act: null, jug, url: CLL + '/equipo/' + slug + '/', descartados: desc };
}
function cerrar(id, src, ga, fmId) {
  const jug = src.jug, mios = ga.filter(x => x.team == fmId), buscar = j => { if (j.gol != null) return j.gol ? { g: j.gol, a: 0, m: j.pj } : null; const n = norm(j.nombre).split(' '), ap = n[n.length - 1]; const c = mios.filter(x => norm(x.name).split(' ').includes(ap)); return c.length == 1 ? c[0] : c.find(x => norm(x.name).includes(n[0])) || null; };
  const base = clubBase(D.TM[id].r), usados = new Set();
  jug.forEach(j => { if (j.dorsal != null && usados.has(j.dorsal)) { j.dorsalDup = j.dorsal; j.dorsal = null; } if (j.dorsal != null) usados.add(j.dorsal); });
  let libre = 26; jug.forEach(j => { if (j.dorsal == null) { while (usados.has(libre)) libre++; j.dorsal = libre; j.asignado = 1; usados.add(libre); } });
  jug.forEach(j => { const g = buscar(j); j.ga = g; j.base = Math.max(45, Math.min(84, estimar(j, base, g) + 2 * (j.regular || 0))); });
  return { id, ...src, jug };
}
function jugWiki(page) {
  const txt = wiki(page), { titulo, body } = seccionPlantel(txt), act = (/actualizaci[oó]n\s*=\s*\{\{fecha2?\|(\d+)\|(\d+)\|(\d{4})/i.exec(txt) || []).slice(1).reverse().join('-');
  const vistos = new Set(), jug = [];
  templates(body, 'Jugador de f').forEach(t => {
    if (/^Jugador de f[uú]tbol cedido/i.test(t) || /Cedido\s*\|\s*OUT/i.test(t)) return;   // cedidos a otros clubes: no son del plantel 2026
    const p = params(t), crudo = p.nombre || p.name || '', nombre = limpiar(crudo).replace(/\s*\(C\)\s*$/i, '').replace(/\s+\d+\s*[°º]\s*$/, '').trim(), pos = POSN[limpiar(p.pos).toUpperCase()];
    if (!nombre || !pos || vistos.has(norm(nombre))) return; vistos.add(norm(nombre));
    const b = nacimiento(p.edad || p.age || p.nacimiento || ''), num = parseInt(limpiar(p.num || p.no || p.número || ''), 10);
    jug.push({ nombre, pos, dorsal: Number.isInteger(num) && num > 0 && num < 100 ? num : null, nat: natOf(p.nac || p.nat || ''), nac: b, edad: edadA(b, REF), cap: /cap[ií]t[aá]n|\(C\)/i.test(crudo + (p.nota || '')), intl: limpiar(p.internacional || ''), ext: /\{\{\s*bandera\s*\|\s*(?!URU\b|Uruguay\b)[^}|]+\}\}/i.test(p.procedencia || '') });
  });
  return { titulo, act, jug };
}
// goles y asistencias de FotMob del mismo club; dorsales publicados (repetidos o faltantes: número libre, identificado como asignado)
// Tope de 32 por plantel (tools/recorte-32.js): salen los menos relevantes (media y participación); los rellenos y los «plantel 2025» primero.
function tope(c) { const { recortar } = require('./recorte-32.js'), sale = recortar(c.jug.map(j => ({ pos: j.pos, rating: j.base, apps: j.pj != null ? j.pj : j.ga ? j.ga.m : 0, relleno: j.relleno, viejo: j.src == 'wiki2025', edad: j.edad }))); c.recortados = c.jug.filter((_, i) => sale.has(i)).map(j => j.nombre); c.jug = c.jug.filter((_, i) => !sale.has(i)); return c; }
function club([id, page, fmId], ga) { const { titulo, act, jug } = jugWiki(page); return cerrar(id, { page, titulo, act, jug, url: wikiUrl(page) }, ga, fmId); }

const CSV_HEAD = 'club_id,nombre,posicion,rating,edad,dorsal,rol,fuente,consultado,pie,posiciones_secundarias,id,pas,ctl,reg,rem,des,mar,ant,ref,nat,abreviatura,fecha_nacimiento,rol_especifico,match_rating_2026,rating_apps_2026,rating_source,dorsal_source,fuente_edad,fuente_rol,nat_source,rating_base,ajuste_rating';
const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const FUENTE_MEDIA = 'Estimación propia identificada (no EA): nivel del club, puesto, edad, selección, capitán y goles/asistencias FotMob 2026';
function filas(c) {
  return c.jug.map(j => { const url = j.ficha || j.url || c.url; return [c.id, j.nombre, j.pos, j.base, j.edad == null ? '' : j.edad, j.dorsal, ROL[j.pos], url, HOY, j.pie || '', '', '', '', '', '', '', '', '', '', '', j.nat, '', iso(j.nac), j.pos == 'POR' ? 'POR' : '',
    '', '', (j.relleno ? 'Estimación propia identificada (no EA) · relleno del juego: juvenil sin dato real (se reemplaza cuando haya un plantel verificado)' : j.src == 'lista' ? FUENTE_MEDIA.replace(' y goles/asistencias FotMob 2026', '') + ' · jugador de la lista provista por el dueño (03/12/2026), sin verificación individual' : j.src == 'wiki2025' ? FUENTE_MEDIA.replace(' y goles/asistencias FotMob 2026', '') + ' · plantel 2025 de Wikipedia, sin confirmar en 2026' : j.ficha ? FUENTE_MEDIA.replace('goles/asistencias FotMob 2026', 'partidos, minutos y goles de canchallena (Opta)') + (j.pj != null ? ' (' + j.pj + ' PJ, ' + j.gol + ' goles en el club)' : '') : FUENTE_MEDIA + (j.ga ? ' (' + j.ga.g + ' goles, ' + j.ga.a + ' asistencias)' : '')), j.asignado ? 'Asignado internamente' : url, j.nac ? url : '', url, j.nat ? url : '', j.base, 0].map(q).join(','); });
}

function main() {
  const G = fotmob('goals').TopLists[0].StatList, A = fotmob('goal_assist').TopLists[0].StatList, ga = {};
  G.forEach(x => { ga[x.ParticiantId] = { name: x.ParticipantName, team: x.TeamId, g: x.StatValue, a: 0, m: x.MatchesPlayed }; });
  A.forEach(x => { const o = ga[x.ParticiantId] || (ga[x.ParticiantId] = { name: x.ParticipantName, team: x.TeamId, g: 0, a: 0, m: x.MatchesPlayed }); o.a = x.StatValue; o.m = Math.max(o.m, x.MatchesPlayed); });
  const lista = Object.values(ga);
  if (DIV == 'uy2') return segunda(lista);
  const t = arg('--tanda') ? [+arg('--tanda')] : [1, 2, 3, 4], prog = {};
  fs.mkdirSync(OUT, { recursive: true });
  const todas = [];
  for (const n of t) {
    const cs = CLUBES.slice((n - 1) * 4, n * 4).map(c => tope(club(c, lista))), rows = cs.flatMap(filas);
    fs.writeFileSync(path.join(OUT, 'tanda' + n + '.csv'), CSV_HEAD + '\n' + rows.join('\n') + '\n');
    cs.forEach(c => { prog[c.id] = { pagina: wikiUrl(c.page), seccion: c.titulo, actualizacion_wikipedia: c.act || null, jugadores: c.jug.length, sin_fecha: c.jug.filter(j => !j.nac).map(j => j.nombre), dorsales_asignados: c.jug.filter(j => j.asignado).map(j => j.nombre + (j.dorsalDup ? ' (repetía el ' + j.dorsalDup + ')' : '')), con_goles_fotmob: c.jug.filter(j => j.ga).length, media_promedio: +(c.jug.reduce((s, j) => s + j.base + 10, 0) / c.jug.length).toFixed(1), recortados_tope_32: c.recortados || [] }; console.log('tanda ' + n + ' · ' + c.id + ': ' + c.jug.length + ' jugadores · promedio ' + prog[c.id].media_promedio + ' · sin fecha ' + prog[c.id].sin_fecha.length + ' · dorsales asignados ' + prog[c.id].dorsales_asignados.length); });
    todas.push(...rows);
  }
  const pf = path.join(OUT, 'progreso.json'), viejo = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : {};
  fs.writeFileSync(pf, JSON.stringify({ ...viejo, ...prog }, null, 2) + '\n');
  if (t.length == 4) fs.writeFileSync(path.join(OUT, 'completo.csv'), CSV_HEAD + '\n' + todas.join('\n') + '\n');
}
// Segunda 2026: base = lista del dueño (lista-duenio.txt). River Plate, Fénix y Rentistas conservan su plantel con fuente y suman
// los nombres de la lista que falten. Fecha de nacimiento y nacionalidad: del plantel de Wikipedia del club cuando el jugador figura.
// Huecos (mínimo 3 POR, 6 DEF, 6 MED, 4 DEL, 22 en total): primero el plantel 2025 de Wikipedia (Plaza Colonia, Paysandú) y después
// juveniles de relleno identificados como tales (sin nombre real).
const LISTA_CLUB = { 'PLAZA COLONIA': 'uy_plaza', RENTISTAS: 'uy_rentistas', CERRITO: 'uy_cerrito', 'ATENAS DE SAN CARLOS': 'uy_atenas', 'FÉNIX': 'uy_fenix', 'RIVER PLATE': 'uy_riverplate', 'COLÓN FC': 'uy_colon', 'MIRAMAR MISIONES': 'uy_miramar', 'LA LUZ': 'uy_laluz', 'TACUAREMBÓ': 'uy_tacuarembo', ORIENTAL: 'uy_oriental', 'HURACÁN FC': 'uy_huracan', 'URUGUAY MONTEVIDEO': 'uy_uruguaymvd', 'PAYSANDÚ FC': 'uy_paysandu' };
const WIKI_SEG = { uy_plaza: ['Club_Plaza_Colonia_de_Deportes', 1], uy_paysandu: ['Paysandú_Fútbol_Club', 1], uy_cerrito: ['Club_Sportivo_Cerrito', 0], uy_atenas: ['Club_Atlético_Atenas_(San_Carlos)', 0], uy_tacuarembo: ['Tacuarembó_Fútbol_Club', 0], uy_laluz: ['La_Luz_Fútbol_Club', 0] };   // [página, ¿sirve para tapar huecos? (plantel 2025)]
const LPOS = { ARQUEROS: 'POR', DEFENSORES: 'DEF', MEDIOCAMPISTAS: 'MED', DELANTEROS: 'DEL' }, MIN = { POR: 3, DEF: 6, MED: 6, DEL: 4 }, TOTAL = 22;
function leerLista() {
  const out = {}; let id = null;
  fs.readFileSync(path.join(OUT, 'lista-duenio.txt'), 'utf8').split('\n').forEach(l => {
    const h = /^\d+\.\s*(.+?)\s*$/.exec(l); if (h) { id = LISTA_CLUB[h[1].toUpperCase()]; if (!id) throw Error('club desconocido en la lista: ' + h[1]); out[id] = []; return; }
    const m = /^(Arqueros|Defensores|Mediocampistas|Delanteros):\s*(.*)$/i.exec(l.trim()); if (!m || !id) return;
    m[2].replace(/\.\s*$/, '').split(',').map(x => x.trim()).filter(Boolean).forEach(n => out[id].push({ nombre: n, pos: LPOS[m[1].toUpperCase()] }));
  });
  return out;
}
const mismo = (a, b) => { const x = norm(a).split(' '), y = norm(b).split(' '); return x[x.length - 1] == y[y.length - 1] && (x[0] == y[0] || x[0][0] == y[0][0] && (x.length > 2 || y.length > 2)) || norm(a) == norm(b); };
function segunda(lista) {
  fs.mkdirSync(OUT, { recursive: true });
  const L = leerLista(), prog = {}, rows = [], LISTA = 'Lista provista por el dueño (03/12/2026)';
  for (const id of Object.values(LISTA_CLUB)) {
    const fijo = SEGUNDA.find(x => x[0] == id);
    let src = fijo ? (fijo[1] == 'wiki' ? { ...jugWiki(fijo[2]), url: wikiUrl(fijo[2]) } : deCanchallena(fijo[2], /Rentistas/i)) : { titulo: 'Lista del dueño', act: null, jug: [], url: LISTA };
    const jug = src.jug.map(j => ({ ...j, src: 'fuente' })), wk = WIKI_SEG[id] ? { ...jugWiki(WIKI_SEG[id][0]), url: wikiUrl(WIKI_SEG[id][0]), hueco: WIKI_SEG[id][1] } : null, cuenta = { fuente: jug.length, lista: 0, wiki2025: 0, relleno: 0 };
    (L[id] || []).forEach(x => {
      if (jug.some(j => mismo(j.nombre, x.nombre))) return;   // ya está con fuente
      const w = wk && wk.jug.find(j => mismo(j.nombre, x.nombre));
      jug.push({ nombre: x.nombre, pos: x.pos, dorsal: null, nat: w ? w.nat : '', nac: w ? w.nac : null, edad: w ? w.edad : null, cap: false, intl: '', ext: false, src: 'lista', url: w ? wk.url : LISTA }); cuenta.lista++;
    });
    const falta = () => Object.keys(MIN).filter(p => jug.filter(j => j.pos == p).length < MIN[p]);
    if (wk && wk.hueco) wk.jug.forEach(w => { const p = w.pos; if (jug.some(j => mismo(j.nombre, w.nombre))) return; if (jug.filter(j => j.pos == p).length < MIN[p] || (jug.length < TOTAL && !falta().length)) { jug.push({ ...w, dorsal: null, cap: false, src: 'wiki2025', url: wk.url }); cuenta.wiki2025++; } });
    const ROT = { POR: 'ARQ', DEF: 'DEF', MED: 'MED', DEL: 'DEL' }, n = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    const relleno = p => { n[p]++; jug.push({ nombre: 'Juvenil (' + ROT[p] + ') ' + n[p], pos: p, dorsal: null, nat: '', nac: null, edad: 18 + (n[p] % 2), cap: false, intl: '', ext: false, relleno: 1, src: 'relleno', url: 'Relleno del juego' }); cuenta.relleno++; };
    for (const p of Object.keys(MIN)) while (jug.filter(j => j.pos == p).length < MIN[p]) relleno(p);
    const orden = ['DEF', 'MED', 'DEL', 'MED', 'DEF']; let k = 0; while (jug.length < TOTAL) relleno(orden[k++ % orden.length]);
    const c = cerrar(id, { ...src, jug }, lista, -1);
    c.jug.forEach(j => { if (j.relleno) j.base = Math.max(45, j.base - 4); });   // los juveniles de relleno quedan al fondo del plantel
    tope(c);
    rows.push(...filas(c));
    prog[id] = { fuente: fijo ? c.url : LISTA, jugadores: c.jug.length, ...cuenta, arqueros: c.jug.filter(j => j.pos == 'POR').map(j => j.nombre), recortados_tope_32: c.recortados || [], descartados_sin_2026: c.descartados || [], media_promedio: +(c.jug.reduce((s2, j) => s2 + j.base, 0) / c.jug.length).toFixed(1) };
    console.log(id + ': ' + c.jug.length + ' jugadores (fuente ' + cuenta.fuente + ', lista ' + cuenta.lista + ', wiki 2025 ' + cuenta.wiki2025 + ', relleno ' + cuenta.relleno + ') · promedio ' + prog[id].media_promedio);
  }
  fs.writeFileSync(path.join(OUT, 'completo.csv'), CSV_HEAD + '\n' + rows.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, 'progreso.json'), JSON.stringify(prog, null, 2) + '\n');
}
module.exports = { estimar, clubBase, hash };   // los usa tools/uruguay-2027.js para estimar las altas con el mismo método
if (require.main === module) main();
