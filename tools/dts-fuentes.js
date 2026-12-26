// Técnicos (DT) reales de todos los clubes del juego, con dos fuentes (Extras › Ranking de técnicos, paso 1).
// Solo lee páginas públicas y escribe un reporte para que el dueño lo revise; no toca el juego.
//   · Fuente 1, Transfermarkt: página «Equipo técnico» del club (/mitarbeiter/verein/<id>), el que figura como
//     «Entrenador» (o interino), con la fecha desde la que está en el cargo.
//   · Fuente 2, Promiedos: plantel del club (__NEXT_DATA__), el integrante con is_staff y puesto «Entrenador».
//     Donde Promiedos no cubre al club (Segunda de Uruguay, algunos extranjeros), la ficha del club en Wikipedia en
//     español (campo «entrenador» de la ficha), rotulada como tal.
// Un pedido por vez, con pausa entre pedidos y caché local. Si una fuente pide verificación humana o limita la
// frecuencia, el script se frena: no se saltea esa protección.
//
// Uso: node tools/dts-fuentes.js --cache DIR [--clubes id1,id2] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const WP_UA = 'ClashFutbolDatos/1.0 (script de datos del juego; consulta puntual) curl';
const TM = 'https://www.transfermarkt.com.ar', PR = 'https://www.promiedos.com.ar', WP = 'https://es.wikipedia.org';
const PAUSA = 2000, PAUSA_TM = 15000, CACHE = arg('--cache'), HOY = arg('--fecha') || new Date().toISOString().slice(0, 10);
if (!CACHE) { console.error('Falta --cache DIR'); process.exit(1); }
fs.mkdirSync(CACHE, { recursive: true });
const leer = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const dormir = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const sinAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const norm = s => sinAcento(s).toLowerCase().replace(/[^a-z .]/g, ' ').replace(/\s+/g, ' ').trim();
const texto = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

class Freno extends Error {}
const frenos = {};   // sitio → motivo: una vez que un sitio frena, no se le vuelve a consultar en esta corrida (solo lo guardado)
const sitio = url => new URL(url).host;
const archivoCache = url => path.join(CACHE, crypto.createHash('sha1').update(url).digest('hex') + '.html');
const tmUrl = ruta => { const id = (String(ruta).match(/verein\/(\d+)/) || [])[1]; return id ? `${TM}/${String(ruta).split('/')[1]}/mitarbeiter/verein/${id}` : null; };
const tmGuardado = ruta => { const u = tmUrl(ruta); return !!u && fs.existsSync(archivoCache(u)); };
// Fuentes que dan el mismo DT. Con dos que coinciden, el dato queda confirmado.
function acuerdo(r) {
  const n = [['Promiedos', r.pr], ['Wikipedia', r.wp], ['Transfermarkt', r.tm]].filter(([, x]) => x && x.nombre);
  for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if (mismo(n[i][1].nombre, n[j][1].nombre)) return { estado: 'coinciden', dt: (r.tm && r.tm.nombre && mismo(r.tm.nombre, n[i][1].nombre) ? r.tm : r.pr && r.pr.nombre && mismo(r.pr.nombre, n[i][1].nombre) ? r.pr : n[i][1]).nombre, con: [n[i][0], n[j][0]] };
  // Pedido del dueño (17/12): tener la mayor cantidad de DT posible. Con una sola fuente se toma esa; si difieren, la más al
  // día: Transfermarkt (trae la fecha de llegada), después Promiedos y por último Wikipedia.
  const pref = ['Transfermarkt', 'Promiedos', 'Wikipedia'].map(f => n.find(([g]) => g === f)).find(Boolean);
  return { estado: n.length >= 2 ? 'difieren' : n.length ? 'una' : 'sin', dt: pref ? pref[1].nombre : null, con: pref ? [pref[0]] : [] };
}
let ultimo = 0;
function bajar(url) {
  const f = archivoCache(url);
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  if (frenos[sitio(url)]) throw new Freno(frenos[sitio(url)]);
  for (let intento = 0; ; intento++) {
  const espera = ultimo + (url.startsWith(TM) ? PAUSA_TM : PAUSA) - Date.now(); if (espera > 0) dormir(espera);
  const ua = url.startsWith(WP) ? WP_UA : UA;   // Wikipedia pide a los scripts un User-Agent propio, no uno de navegador
  const out = execFileSync('curl', ['-sS', '--max-time', '40', '-A', ua, '-H', 'Accept-Language: es-AR,es;q=0.9', '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 64 << 20 });
  ultimo = Date.now();
  const i = out.lastIndexOf('\n'), code = out.slice(i + 1), body = out.slice(0, i);
  if (/<title>\s*Human Verification/i.test(body)) throw new Freno(frenos[sitio(url)] = url + ' → la fuente pide verificación humana');
  if (['403', '405', '429'].includes(code)) { if (intento >= 2) throw new Freno(frenos[sitio(url)] = url + ' → la fuente limita la frecuencia (HTTP ' + code + ')'); dormir(60000 * (intento + 1)); continue; }
  if (code === '404') return '';
  if (code !== '200') throw new Error(url + ': HTTP ' + code);
  fs.writeFileSync(f, body);
  return body;
  }
}

// Transfermarkt: cada enlace profil/trainer de la tabla del equipo técnico, con el cargo y la fecha de llegada.
function dtTM(rutaClub) {
  const url = tmUrl(rutaClub); if (!url) return null;
  const h = bajar(url), vistos = new Set(), staff = [];
  const re = /href="\/[^"]*\/profil\/trainer\/(\d+)"[^>]*>([^<]+)</g; let m;
  while ((m = re.exec(h))) {
    if (vistos.has(m[1]) || !texto(m[2]).trim()) continue; vistos.add(m[1]);
    const nombre = texto(m[2]).trim(), fin = h.indexOf('profil/trainer/', re.lastIndex), partes = texto(h.slice(re.lastIndex - 1, fin > 0 ? fin : re.lastIndex + 2500)).split(/\s{2,}/).map(s => s.trim()).filter(Boolean);
    const cargo = partes.find(p => p !== nombre && !/^\d/.test(p)) || '', desde = partes.find(p => /^\d{2}\/\d{2}\/\d{4}$/.test(p)) || '';
    staff.push({ nombre, cargo, desde });
  }
  const dt = staff.find(s => /^(primer )?entrenador( interino| provisional| en funciones)?$/i.test(s.cargo));
  return { url, nombre: dt ? dt.nombre : null, cargo: dt ? dt.cargo : null, desde: dt ? dt.desde : null };
}

// Promiedos: integrante del plantel marcado como cuerpo técnico con puesto «Entrenador».
function dtPR(ruta) {
  const url = PR + ruta, h = bajar(url), m = h.match(/__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  if (!m) return { url, nombre: null };
  let dt = null;
  (function walk(o) { if (dt || !o || typeof o != 'object') return; if (o.is_staff && /entrenador/i.test(o.formation_position || '')) { dt = o; return; } Object.values(o).forEach(walk); })(JSON.parse(m[1]));
  return { url, nombre: dt ? dt.name : null };
}

// Wikipedia en español: campo «entrenador» de la ficha del club.
function dtWP(titulo) {
  const url = `${WP}/w/index.php?action=raw&redirect=yes&title=` + encodeURIComponent(titulo.replace(/ /g, '_'));
  const t = bajar(url), m = t.match(/^\s*\|\s*entrenador\s*=\s*(.*)$/im);
  let v = m ? m[1] : '';
  v = v.replace(/\[\[(?:Archivo|File|Imagen|Image):[^\]]*\]\]/gi, '').replace(/<ref[^>]*\/>|<ref[^>]*>.*?<\/ref>|<!--.*?-->/g, '').replace(/\{\{[^{}|]*\|([^{}]*)\}\}/g, (a, b) => /^(bandera|bandera2|flagicon|ARG|URU)/i.test(a.slice(2)) ? '' : b.split('|').pop())
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1').replace(/\{\{[^}]*\}\}/g, '').replace(/'{2,}/g, '').replace(/\(.*?\)/g, '').replace(/<[^>]+>/g, ' ').split(/<br|,|\n|\|/)[0].replace(/\s*["«“][^"»”]*["»”]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const vacante = /^(vacante|vacant|a confirmar|sin entrenador|-+|—)$/i.test(v);
  return { url: `${WP}/wiki/` + encodeURI(titulo.replace(/ /g, '_')), nombre: vacante ? null : v || null, vacante };
}
const VACIAS = new Set(['club', 'atletico', 'ca', 'deportivo', 'sportivo', 'social', 'fc', 'cd', 'sc', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'uy', 'futbol', 'sociedad', 'asociacion', 'cultural', 'juniors', 'unido', 'sport']);
const claves = s => norm(s).replace(/\./g, ' ').split(' ').filter(x => x.length > 2 && !VACIAS.has(x));
// Página de búsqueda común (la API de búsqueda devuelve 429 desde este entorno). Se busca con el nombre completo del club que
// usa Transfermarkt en su enlace («club-atletico-sarmiento-junin-») y se acepta el primer resultado que contenga todas las
// palabras clave del nombre del juego y alguna del nombre completo; si ninguno cumple, no hay ficha.
function tituloWP(nombre, completo, pais) {
  const h = bajar(`${WP}/w/index.php?title=Especial:Buscar&ns0=1&search=` + encodeURIComponent(`${completo || nombre} ${pais}`));
  const k1 = claves(String(nombre).replace(/\(.*?\)/g, ' ').split(/\s+/).filter(w => !w.endsWith('.')).join(' ')), k2 = claves(completo || '');
  const cand = [...h.matchAll(/mw-search-result-heading"><a href="[^"]*" title="([^"]+)"/g)].map(m => texto(m[1]))
    .filter(t => !/femenino|reserva|baloncesto|básquet|temporada|plantilla|categoría|división/i.test(t) && k1.every(x => claves(t).includes(x)));
  const extra = k2.filter(x => !k1.includes(x));
  return cand.find(t => extra.some(x => claves(t).includes(x))) || cand[0] || null;
}

// Mismo DT: mismo apellido (último término, o uno contenido en el otro) y nombre compatible (inicial «J.» = «Javier»).
function mismo(a, b) {
  if (!a || !b) return false;
  if (norm(a).replace(/[ .]/g, '') === norm(b).replace(/[ .]/g, '')) return true;   // «Denegri» = «de Negri»
  const A = norm(a).replace(/\./g, ' ').split(' ').filter(Boolean), B = norm(b).replace(/\./g, ' ').split(' ').filter(Boolean);
  const largo = A.length >= B.length ? A : B, corto = largo === A ? B : A;
  const ape = corto.filter(x => x.length > 1);
  if (!ape.length || !ape.every(x => largo.includes(x))) return false;
  const ini = corto.find(x => x.length === 1);
  return !ini || largo.some(x => x !== ape[ape.length - 1] && x[0] === ini);
}

function clubes() {
  const D = require(path.join(ROOT, 'public/data.js')), div = {}, orden = [];
  for (const d of D.DIVS) for (const t of d.teams) if (!div[t.id]) { div[t.id] = d.name; orden.push(t.id); }
  const copas = { libertadores: leer('planteles/fuentes/libertadores-2026.json'), sudamericana: leer('planteles/fuentes/sudamericana-2026.json') };
  const previas = leer('planteles/fuentes/previas-2026.json').extranjeros;
  const ext = { ...previas, ...copas.sudamericana.extranjeros, ...copas.libertadores.extranjeros };
  for (const [cid, c] of Object.entries(copas)) for (const g of Object.values(c.grupos)) for (const id of g) if (!div[id]) { div[id] = 'Extranjeros (' + (cid == 'libertadores' ? 'Libertadores' : 'Sudamericana') + ')'; orden.push(id); }
  for (const id of Object.keys(previas)) if (!div[id]) { div[id] = 'Extranjeros (fases previas)'; orden.push(id); }
  for (const id of Object.keys(D.TM)) if (!div[id]) { div[id] = 'Uruguay (otros clubes del juego)'; orden.push(id); }
  return { D, div, orden, ext };
}

function main() {
  const { D, div, orden, ext } = clubes();
  const tm = leer('planteles/fuentes/transfermarkt-clubes.json'), pr = leer('planteles/fuentes/promiedos-clubes.json');
  const WIKI_UY = { uy_riverplate: 'Club Atlético River Plate (Uruguay)', uy_fenix: 'Centro Atlético Fénix', uy_plaza: 'Club Plaza Colonia de Deportes', uy_paysandu: 'Paysandú Fútbol Club', uy_cerrito: 'Club Sportivo Cerrito', uy_atenas: 'Club Atlético Atenas (San Carlos)', uy_tacuarembo: 'Tacuarembó Fútbol Club', uy_laluz: 'La Luz Fútbol Club' };
  const solo = (arg('--clubes') || '').split(',').filter(Boolean), lista = solo.length ? orden.filter(id => solo.includes(id)) : orden;
  const salida = path.join(ROOT, 'planteles/fuentes/tecnicos-2026.json'), prev = fs.existsSync(salida) && !solo.length ? leer('planteles/fuentes/tecnicos-2026.json').clubes || {} : {};
  const res = {};
  for (const id of lista) {
    const e = ext[id] || {}, nombre = D.TM[id].name, r = { club: nombre, division: div[id], pr: null, wp: null, tm: null };
    const intentar = f => { try { return f(); } catch (err) { if (err instanceof Freno) return null; r.error = err.message; return null; } };
    const rutaPR = pr[id] || e.promiedos || null;
    if (rutaPR) r.pr = intentar(() => dtPR(rutaPR));
    const rutaTM = tm[id] || e.tm, completo = rutaTM ? String(rutaTM).split('/')[1].replace(/-/g, ' ').trim() : '';
    const tit = e.wiki || WIKI_UY[id] || intentar(() => tituloWP(nombre.replace(/\s*\(UY\)/, ''), completo, id.startsWith('uy_') ? 'Uruguay' : e.pais || 'Argentina'));
    if (tit) r.wp = intentar(() => ({ titulo: tit, ...dtWP(tit) }));
    // Transfermarkt solo desempata (o ya está guardado): limita la frecuencia y pide verificación humana si se lo consulta mucho.
    if (rutaTM && (!acuerdo(r).dt || tmGuardado(rutaTM))) r.tm = intentar(() => dtTM(rutaTM));
    Object.assign(r, acuerdo(r));
    res[id] = r;
    process.stdout.write(`${id}: ${r.estado} · PR ${(r.pr && r.pr.nombre) || '—'} · WP ${(r.wp && r.wp.nombre) || '—'} · TM ${(r.tm && r.tm.nombre) || '—'}\n`);
  }
  const frenado = Object.values(frenos).join(' · ') || null;
  // Un DT no puede estar en dos clubes: queda en el de dato más firme (dos fuentes > Transfermarkt > Promiedos > Wikipedia).
  const firme = r => r.estado === 'coinciden' ? 0 : 1 + ['Transfermarkt', 'Promiedos', 'Wikipedia'].indexOf(r.con[0]);
  const todosAhora = { ...prev, ...res };
  for (const [id, r] of Object.entries(res)) if (r.dt) for (const [id2, r2] of Object.entries(todosAhora)) if (id2 !== id && r2.dt && mismo(r.dt, r2.dt) && (firme(r2) < firme(r) || (firme(r2) === firme(r) && id2 < id))) { r.repetido = { dt: r.dt, en: id2 }; r.dt = null; break; }
  const todos = { ...prev, ...res };
  if (!solo.length) {
    fs.writeFileSync(salida, JSON.stringify({ consultado: HOY, fuentes: 'Promiedos (plantel), Wikipedia en español (ficha del club) y Transfermarkt (equipo técnico, para desempatar)', clubes: todos }, null, 1) + '\n');
    fs.writeFileSync(path.join(ROOT, 'planteles/fuentes/tecnicos-2026.md'), reporte(todos, orden, frenado));
  }
  if (frenado) { console.error('Frenado: ' + frenado); process.exitCode = 2; }
}

function reporte(c, orden, frenado) {
  const ids = orden.filter(id => c[id]), cuenta = k => ids.filter(id => c[id].estado === k).length;
  const celda = x => x && x.nombre ? `[${x.nombre}](${x.url})${x.titulo ? ' («' + x.titulo + '»)' : ''}${x.cargo && !/^entrenador$/i.test(x.cargo) ? ' (' + x.cargo.toLowerCase() + ')' : ''}${x.desde ? ' · desde ' + x.desde : ''}` : '—';
  const nota = r => r.estado === 'una' ? ' (solo ' + r.con[0] + ')' : r.estado === 'difieren' ? ' (difieren; se toma ' + r.con[0] + ')' : '';
  const fila = id => { const r = c[id]; return `| ${r.club} | ${r.dt ? '**' + r.dt + '**' + nota(r) : r.repetido ? '— (' + r.repetido.dt + ' figura en ' + c[r.repetido.en].club + ')' : '—'} | ${celda(r.pr)} | ${celda(r.wp)} | ${celda(r.tm)} |`; };
  const tabla = l => l.length ? ['| Club | DT | Promiedos | Wikipedia | Transfermarkt |', '|---|---|---|---|---|', ...l.map(fila)].join('\n') : 'Ninguno.';
  const divs = [...new Set(ids.map(id => c[id].division))];
  return [
    '# Técnicos de los clubes del juego (2026)', '',
    `Consultado el ${HOY}. Fuentes: Promiedos, Wikipedia en español y Transfermarkt (este último solo para desempatar). A pedido del dueño se carga el DT aunque lo informe una sola fuente; si las fuentes difieren se toma Transfermarkt, después Promiedos y por último Wikipedia.`, '',
    `- **Con DT cargado: ${ids.filter(id => c[id].dt).length} de ${ids.length}**`,
    frenado ? `Algún sitio pidió verificación o limitó la frecuencia en esta corrida y no se le consultó más: ${frenado}\n` : '',
    `- Confirmados (dos fuentes coinciden): **${cuenta('coinciden')}**`,
    `- Las fuentes difieren (se toma la más al día): **${cuenta('difieren')}**`,
    `- Una sola fuente (se toma esa): **${cuenta('una')}**`,
    `- Sin DT en ninguna fuente (vacante o sin datos): **${cuenta('sin')}**`,
    `- Total: ${ids.length}`, '',
    '## Para revisar', '',
    '### Las fuentes difieren', '', tabla(ids.filter(id => c[id].estado === 'difieren')), '',
    '### Una sola fuente o sin datos', '', tabla(ids.filter(id => ['una', 'sin'].includes(c[id].estado))), '',
    '### DT repetido en otro club (ficha vieja)', '', tabla(ids.filter(id => c[id].repetido)), '',
    '## Por división', '',
    ...divs.flatMap(d => [`### ${d}`, '', tabla(ids.filter(id => c[id].division === d)), '']),
  ].join('\n');
}

main();
