// Planteles de los clubes extranjeros de las copas internacionales 2026 (Libertadores, PR 9a; Sudamericana, PR 9c).
// Escribe planteles/<copa>/<pais>.csv.
// Regla de datos del juego: cada jugador con dos fuentes y nada inventado.
//   · Fuente 1, Transfermarkt (plantel de la temporada 2026, saison_id 2025, vista plus/1): nombre, puesto, pie,
//     nacimiento, dorsal, nacionalidad y valor de mercado.
//   · Fuente 2, para confirmar que el jugador está en el plantel: ESPN Deportes (plantel del club), Promiedos (donde
//     cubre al club) o la plantilla de la ficha del club en Wikipedia en español. La de Wikipedia se usa solo si está
//     al día: al menos la mitad de sus jugadores tiene que figurar en el plantel 2026 de TM. Un jugador de TM que no
//     aparece en ninguna queda afuera y va al reporte.
//   · Media: estimada por valor de mercado y edad (tools/media-por-valor.js). Sin valor publicado: la mediana de su
//     línea en el club. Ambos casos quedan rotulados en rating_source.
// Tope de 32 jugadores por club (los de mayor valor, con al menos 2 arqueros), igual que el resto del juego.
//
// Uso: node tools/plantel-libertadores.js [--copa libertadores|sudamericana|previas] [--cache html.json] [--fecha AAAA-MM-DD] [--reporte archivo.md] [--clubes id1,id2]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, buscar, q, FUENTES } = require('./puestos-fuente.js');
const { filasTM } = require('./tm-plantel.js');
const MV = require('./media-por-valor.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const WIKI = 'https://es.wikipedia.org/w/index.php?action=raw&title=', TM = 'https://www.transfermarkt.com.ar', ESPN = 'https://espndeportes.espn.com/futbol/equipo/plantel/_/id/';
const TOPE = 32;

// Puesto de TM → [rol_especifico, línea del juego]. Los extremos van como DEL y la mediapunta como MO (MED), que es
// lo que usa la mayoría del plantel argentino; los puestos genéricos de TM no dan rol específico.
const PUESTO = {
  'Portero': ['POR', 'POR'], 'Defensa central': ['DFC', 'DEF'], 'Lateral derecho': ['LD', 'DEF'], 'Lateral izquierdo': ['LI', 'DEF'],
  'Pivote': ['MCD', 'MED'], 'Mediocentro': ['MC', 'MED'], 'Interior derecho': ['MD', 'MED'], 'Interior izquierdo': ['MI', 'MED'],
  'Mediocentro ofensivo': ['MO', 'MED'], 'Mediapunta': ['MO', 'MED'], 'Extremo derecho': ['ED', 'DEL'], 'Extremo izquierdo': ['EI', 'DEL'],
  'Delantero centro': ['DC', 'DEL'], 'Defensa': ['', 'DEF'], 'Centrocampista': ['', 'MED'], 'Delantero': ['', 'DEL'],
};
const ROL = { POR: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' };
const COLS = ['club_id', 'nombre', 'posicion', 'rating', 'edad', 'dorsal', 'rol', 'fuente', 'consultado', 'pie', 'nat', 'fecha_nacimiento',
  'rol_especifico', 'rating_source', 'dorsal_source', 'fuente_edad', 'fuente_rol', 'nat_source', 'pie_source', 'valor_tm', 'segunda_fuente'];
const COPA = arg('--copa') || 'libertadores', NOMBRE = { libertadores: 'Libertadores', sudamericana: 'Sudamericana', previas: 'Libertadores y la Sudamericana (fases previas)' }[COPA] || COPA;
const archivo = pais => 'planteles/' + COPA + '/' + pais.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + '.csv';

function espnLista(h) {
  const m = String(h || '').match(/window\['__espnfitt__'\]=(\{.*?\});<\/script>/s);
  const sq = m && JSON.parse(m[1]).page.content.squad;
  return ((sq && sq.groups) || []).flatMap(g => g.athletes).map(a => ({ nombre: a.name, dorsal: a.jersey || '' }));
}
// Plantilla {{Jugador de fútbol|no=..|name=[[Artículo|Nombre]]|..}} de la ficha del club en Wikipedia: en una sola línea o con un
// parámetro por línea (|num=..|nombre=..), según la ficha.
function wikiLista(t) {
  const s = String(t || ''), re = /\{\{\s*Jugador de fútbol\s*(\||\n)/gi, out = [];
  let m;
  while ((m = re.exec(s))) {
    const ini = m.index + m[0].length, sig = s.slice(ini).search(/\{\{\s*Jugador de fútbol/i), fin = s.slice(ini).search(/\n\s*\}\}/);
    const lim = m[1] === '|' && !/^[^\n]*\n\s*\|/.test(s.slice(ini, ini + 400)) ? s.indexOf('\n', ini) - ini : fin >= 0 && (sig < 0 || fin < sig) ? fin : sig >= 0 ? sig : 1500;
    const b = s.slice(ini, ini + (lim > 0 ? lim : 1500));
    const nm = b.match(/(?:^|\|)\s*(?:name|nombre)\s*=\s*\[\[([^\]]+)\]\]/i) || b.match(/(?:^|\|)\s*(?:name|nombre)\s*=\s*([^|}\n]+)/i), no = b.match(/(?:^|\|)\s*(?:no|num)\s*=\s*'*(\d+)/i);
    if (nm) out.push({ nombre: nm[1].split('|').pop().trim(), dorsal: no ? no[1] : '' });
  }
  return out;
}
const mediana = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

async function main() {
  const hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/' + COPA + '-2026.json'), 'utf8'));
  const modelo = MV.cargar(), solo = arg('--clubes') ? new Set(arg('--clubes').split(',')) : null;
  const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const traer = async (url, pausa) => { if (cache[url] === undefined) { cache[url] = await bajar(url); await dormir(pausa); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); } return cache[url]; };
  const porPais = {}, rep = [];
  for (const [id, c] of Object.entries(cfg.extranjeros)) {
    if (solo && !solo.has(id)) continue;
    const urlTM = `${TM}${c.tm.replace('/startseite/', '/kader/')}/saison_id/2025/plus/1`, urlE = ESPN + c.espn;
    const tm = filasTM(await traer(urlTM, FUENTES.transfermarkt.pausa));
    const espn = espnLista(await traer(urlE, 1500));
    const urlW = c.wiki ? WIKI + encodeURIComponent(c.wiki.replace(/ /g, '_')) : null;
    let wk = urlW ? wikiLista(await traer(urlW, 3000)) : [];
    const wkTM = wk.filter(w => buscar(tm, w.nombre)).length, wkVieja = wk.length > 0 && wkTM * 2 < wk.length;
    if (wkVieja) wk = [];
    let pm = [], urlP = null;
    if (c.promiedos) { urlP = FUENTES.promiedos.base + c.promiedos; const r = await FUENTES.promiedos.plantel(c.promiedos); pm = r ? r.lista : []; await dormir(1500); }
    const r = { id, nombre: c.nombre, tm: tm.length, espn: espn.length, pm: c.promiedos ? pm.length : null, wk: wkVieja ? 'vieja' : wk.length, wkTM, afuera: [], recortados: [], sinValor: 0 };
    let filas = [];
    for (const p of tm) {
      const [esp, linea] = PUESTO[p.puesto] || ['', ''];
      if (!linea) { r.afuera.push(`${p.nombre} (puesto «${p.puesto}» desconocido)`); continue; }
      const e = buscar(espn, p.nombre), pr = !e && buscar(pm, p.nombre), w = !e && !pr && buscar(wk, p.nombre);
      if (!e && !pr && !w) { r.afuera.push(`${p.nombre} (${p.puesto}): no figura en ESPN${c.promiedos ? ', Promiedos' : ''} ni Wikipedia`); continue; }
      const segunda = e ? `ESPN (${urlE})` : pr ? `Promiedos (${urlP})` : `Wikipedia (${urlW})`;
      filas.push({ p, esp, linea, media: MV.estimar(modelo, linea, p.valor, p.edad), segunda, dorsalE: (e || pr || w).dorsal || '' });
    }
    // Tope: los de mayor valor, sin bajar de 2 arqueros.
    filas.sort((a, b) => (b.p.valor || 0) - (a.p.valor || 0));
    if (filas.length > TOPE) {
      const arq = filas.filter(f => f.linea === 'POR').slice(0, 2), resto = filas.filter(f => !arq.includes(f)).slice(0, TOPE - arq.length);
      const quedan = new Set([...arq, ...resto]);
      r.recortados = filas.filter(f => !quedan.has(f)).map(f => f.p.nombre);
      filas = filas.filter(f => quedan.has(f));
    }
    // Homónimos en el mismo club (p. ej. dos «Danilo» en Botafogo): se distinguen con el año de nacimiento de TM.
    const rep2 = {}; filas.forEach(f => rep2[f.p.nombre] = (rep2[f.p.nombre] || 0) + 1);
    filas.forEach(f => { if (rep2[f.p.nombre] > 1 && f.p.fecha) f.p = { ...f.p, nombre: `${f.p.nombre} (${String(f.p.fecha).slice(0, 4)})` }; });
    const usados = new Set();
    for (const f of filas) {
      let fuenteMedia = `Estimada por valor de mercado (TM): ${modelo.formula.split(',')[0]}, calibrada el ${modelo.calibrado} con Primera 2026 (planteles/fuentes/media-por-valor.json)`;
      if (f.media == null) {
        r.sinValor++;
        f.media = mediana(filas.filter(x => x.linea === f.linea && x.p.valor).map(x => x.media)) || MV.TOPE[0];
        fuenteMedia = `Estimación propia: mediana de la línea ${f.linea} en el club (TM no publica su valor de mercado)`;
      }
      let dorsal = f.p.dorsal, dSrc = urlTM;
      if (!dorsal && f.dorsalE) { dorsal = f.dorsalE; dSrc = f.segunda.replace(/^[^(]+\(|\)$/g, ''); }
      if (dorsal && (usados.has(dorsal) || +dorsal < 1 || +dorsal > 99)) dorsal = '';
      if (dorsal) usados.add(dorsal);
      const fila = {
        club_id: id, nombre: f.p.nombre, posicion: f.linea, rating: f.media, edad: f.p.edad ?? '', dorsal, rol: ROL[f.linea], fuente: urlTM, consultado: hoy,
        pie: f.p.pie, nat: f.p.nat, fecha_nacimiento: f.p.fecha, rol_especifico: f.esp, rating_source: fuenteMedia, dorsal_source: dorsal ? dSrc : '',
        fuente_edad: f.p.fecha ? urlTM : '', fuente_rol: f.esp ? urlTM : '', nat_source: f.p.nat ? urlTM : '', pie_source: f.p.pie ? `Transfermarkt (plantel ${urlTM}, consultado ${hoy})` : '',
        valor_tm: f.p.valor ?? '', segunda_fuente: f.segunda,
      };
      (porPais[c.pais] = porPais[c.pais] || []).push(fila);
    }
    r.quedan = filas.length; r.arqueros = filas.filter(f => f.linea === 'POR').length;
    r.media = Math.round(filas.map(f => f.media).sort((a, b) => b - a).slice(0, 11).reduce((s, v) => s + v, 0) / Math.min(11, filas.length));
    rep.push(r);
    console.log(`${id}: TM ${r.tm} · ESPN ${r.espn}${r.pm != null ? ' · Promiedos ' + r.pm : ''} · Wikipedia ${r.wk} (${r.wkTM} en TM) → quedan ${r.quedan} (${r.arqueros} arq.), afuera ${r.afuera.length}, recortados ${r.recortados.length}, media XI ${r.media}`);
  }
  if (!solo) {
    fs.mkdirSync(path.join(ROOT, 'planteles', COPA), { recursive: true });
    for (const [pais, filas] of Object.entries(porPais)) fs.writeFileSync(path.join(ROOT, archivo(pais)), [COLS.join(','), ...filas.map(f => COLS.map(k => q(String(f[k] ?? ''))).join(','))].join('\n') + '\n');
  }
  const md = `## Planteles de los extranjeros de la ${NOMBRE} 2026 · ${hoy}\n\nFuente 1: Transfermarkt. Fuente 2: ESPN Deportes, Promiedos o la plantilla de Wikipedia en español (si está al día). Media estimada por valor de mercado y edad.\n\n`
    + '| Club | TM | ESPN | Promiedos | Wikipedia | Quedan | Arqueros | Sin valor | Media XI | Afuera | Recortados |\n|---|---|---|---|---|---|---|---|---|---|---|\n'
    + rep.map(r => `| ${r.nombre} | ${r.tm} | ${r.espn} | ${r.pm ?? '—'} | ${r.wk} | ${r.quedan} | ${r.arqueros} | ${r.sinValor} | ${r.media} | ${r.afuera.length} | ${r.recortados.length} |`).join('\n')
    + '\n\n### Afuera por no tener segunda fuente\n' + rep.flatMap(r => r.afuera.map(x => `- ${r.nombre}: ${x}`)).join('\n')
    + '\n\n### Recortados por el tope de 32\n' + (rep.flatMap(r => r.recortados.map(x => `- ${r.nombre}: ${x}`)).join('\n') || '- —') + '\n';
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
}
main().catch(e => { console.error(e.message); process.exit(1); });
