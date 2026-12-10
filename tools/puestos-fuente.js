// Asigna el puesto exacto (rol_especifico) a jugadores del ascenso a partir del plantel publicado por una fuente
// (Promiedos o Transfermarkt). Criterio (AUDITORIA_MAESTRA, PLA-05/06): el puesto de la fuente solo se usa si cae
// dentro de la línea (POR/DEF/MED/DEL) que el CSV ya tiene de otra fuente; los puestos genéricos de la fuente
// («Mediocampista Central» en Promiedos, «Defensa»/«Centrocampista»/«Delantero» en Transfermarkt) no cuentan como
// evidencia; los choques de línea no se tocan y van al reporte. No cambia nombres, medias ni dorsales.
//
// Uso:
//   node tools/puestos-fuente.js --fuente promiedos|transfermarkt --csv A.csv[,B.csv]
//        (--clubes club_id=/ruta,... | --mapa planteles/fuentes/transfermarkt-clubes.json)
//        [--aplicar] [--solo-aplanados] [--reporte archivo.md] [--fecha AAAA-MM-DD]
// Sin --aplicar solo muestra lo que cambiaría.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const dormir = ms => new Promise(r => setTimeout(r, ms));

function parseCSV(s) { const rows = []; let row = [], v = '', q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c == '"' && s[i + 1] == '"') { v += '"'; i++ } else if (c == '"') q = false; else v += c } else if (c == '"') q = true; else if (c == ',') { row.push(v); v = '' } else if (c == '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = '' } else v += c } if (v || row.length) { row.push(v.replace(/\r$/, '')); rows.push(row) } return rows; }
const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// Se baja con curl: Transfermarkt rechaza (403) el fetch de Node aunque lleve el mismo User-Agent.
// Si la fuente limita la frecuencia (403/405/429), espera y reintenta hasta 4 veces.
async function bajar(url) {
  for (let intento = 0; ; intento++) {
    const out = require('child_process').execFileSync('curl', ['-sS', '--max-time', '40', '-A', UA, '-H', 'Accept-Language: es-AR,es;q=0.9', '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 64 << 20 });
    const i = out.lastIndexOf('\n'), code = out.slice(i + 1);
    if (code === '200') return out.slice(0, i);
    if (code === '404') return '';   // temporada sin página (p. ej. saison_id 2026 de un club argentino): se prueba la siguiente
    if (!['403', '405', '429'].includes(code) || intento >= 4) throw new Error(`${url}: HTTP ${code}`);
    await dormir(30000 * (intento + 1));
  }
}

// Cada fuente: cómo bajar el plantel ({nombre, puesto}[] o null), su mapeo puesto → [rol, líneas válidas] y sus genéricos.
const FUENTES = {
  promiedos: {
    base: 'https://www.promiedos.com.ar',
    pausa: 0,
    async plantel(ruta) {
      const m = (await bajar(this.base + ruta)).match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      const d = m && JSON.parse(m[1]).props.pageProps.data;
      if (!d || !d.squad) return null;
      const out = [];
      for (const g of d.squad.groups) for (const row of g.rows) { const o = row.entity.object; if (!o.is_staff) out.push({ nombre: o.name, puesto: o.formation_position || '', grupo: o.position || g.name || '', fecha: o.birthdate || '', dorsal: o.num || '' }); }
      return { url: this.base + ruta, lista: out };
    },
    mapa: {
      'Arquero': ['POR', ['POR']],
      'Defensa Central': ['DFC', ['DEF']],
      'Defensa Lateral Derecho': ['LD', ['DEF']],
      'Defensa Lateral Izquierdo': ['LI', ['DEF']],
      'Centrocampista defensivo': ['MCD', ['MED']],
      'Mediocampista Ofensivo': ['MO', ['MED', 'DEL']],
      'Volante Derecho': ['MD', ['MED']],
      'Volante Izquierdo': ['MI', ['MED']],
      'Delantero Derecho': ['ED', ['DEL']],
      'Delantero Izquierdo': ['EI', ['DEL']],
      'Segundo Delantero': ['SD', ['DEL']],
      'Centro Delantero': ['DC', ['DEL']],
    },
    genericos: ['', 'Mediocampista Central'],
  },
  transfermarkt: {
    base: 'https://www.transfermarkt.com.ar',
    pausa: 4000,   // un pedido cada 4 s: más rápido, Transfermarkt corta con 405
    // Plantel de la temporada más reciente con datos (saison_id 2026 y, si no hay, 2025).
    async plantel(ruta) {
      for (const sid of [2026, 2025]) {
        const url = `${this.base}${ruta.replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`;
        const h = await bajar(url); await dormir(this.pausa);
        const lista = require('./tm-plantel.js').filasTM(h).map(({ nombre, puesto }) => ({ nombre, puesto }));
        if (lista.length) return { url, lista };
      }
      return null;
    },
    mapa: {
      'Portero': ['POR', ['POR']],
      'Defensa central': ['DFC', ['DEF']],
      'Lateral derecho': ['LD', ['DEF']],
      'Lateral izquierdo': ['LI', ['DEF']],
      'Pivote': ['MCD', ['MED']],
      'Mediocentro': ['MC', ['MED']],
      'Interior derecho': ['MD', ['MED']],
      'Interior izquierdo': ['MI', ['MED']],
      'Mediocentro ofensivo': ['MO', ['MED', 'DEL']],
      'Extremo derecho': ['ED', ['MED', 'DEL']],
      'Extremo izquierdo': ['EI', ['MED', 'DEL']],
      'Mediapunta': ['MO', ['MED', 'DEL']],   // D-4: la mediapunta (MP) se carga como MO
      'Delantero centro': ['DC', ['DEL']],
    },
    genericos: ['', 'Defensa', 'Centrocampista', 'Delantero'],
  },
};

function buscar(lista, nombre) {
  const n = norm(nombre), exacto = lista.filter(p => norm(p.nombre) === n);
  if (exacto.length === 1) return exacto[0];
  const t = n.split(' ').filter(Boolean), unico = f => { const c = lista.filter(p => f(norm(p.nombre).split(' ').filter(Boolean))); return c.length === 1 ? c[0] : null; };
  if (!t.length) return null;
  const ult = t[t.length - 1];
  // 1) primer nombre + último apellido; 2) un nombre contiene al otro como secuencia (nombres o apellidos de más/de menos);
  // 3) mismo nombre y uno usa solo el apellido paterno; misma inicial y mismo último apellido; 4) dos palabras en común que no son conectores. Siempre candidato único.
  const debiles = new Set(['de', 'del', 'la', 'los', 'da', 'dos', 'y', 'junior', 'jr']);
  const sub = (a, b) => a.length < b.length && a[a.length - 1] === b[b.length - 1] && a.every(w => b.includes(w)) && a.filter(w => !debiles.has(w)).length >= 2;
  return unico(u => u[0] === t[0] && u[u.length - 1] === ult)
    || unico(u => sub(u, t) || sub(t, u))
    || unico(u => u[0] === t[0] && u.length > 1 && t.length > 1 && (u[u.length - 2] === ult || t[t.length - 2] === u[u.length - 1]))
    || unico(u => u[0][0] === t[0][0] && u.length > 1 && u[u.length - 1] === ult)
    || unico(u => u.includes(ult) && t.includes(u[u.length - 1]) && u.filter(w => !debiles.has(w) && w.length > 2 && t.includes(w)).length >= 2);
}

async function main() {
  const F = FUENTES[arg('--fuente') || 'promiedos'];
  if (!F) { console.error('--fuente debe ser promiedos o transfermarkt'); process.exit(1); }
  const nombreFuente = arg('--fuente') == 'transfermarkt' ? 'Transfermarkt' : 'Promiedos';
  const csvs = (arg('--csv') || '').split(',').filter(Boolean);
  const clubes = arg('--mapa') ? JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('--mapa')), 'utf8'))
    : Object.fromEntries((arg('--clubes') || '').split(',').filter(Boolean).map(x => x.split('=')));
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  if (!csvs.length || !Object.keys(clubes).length) { console.error('Faltan --csv y --clubes/--mapa'); process.exit(1); }
  const GEN = new Set(F.genericos);
  const archivos = csvs.map(f => { const abs = path.resolve(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')); return { f, abs, rows, head: rows[0], cambios: 0 }; });
  for (const a of archivos) for (const k of ['club_id', 'nombre', 'posicion', 'fuente']) if (a.head.indexOf(k) < 0) throw new Error(`${a.f}: falta la columna ${k}`);
  const soloAplanados = process.argv.includes('--solo-aplanados');
  const rep = { cambios: [], confirmados: 0, discrepancias: [], choques: [], genericos: [], noEncontrados: [], sinPlantel: [], porClub: [] };
  const presentes = new Set(archivos.flatMap(a => a.rows.slice(1).map(r => r[a.head.indexOf('club_id')])));
  for (const [club, ruta] of Object.entries(clubes)) {
    if (!presentes.has(club) || !ruta) continue;
    // --cache archivo.json: guarda los planteles bajados para no repetir pedidos entre la corrida de prueba y la real.
    const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
    let pl = cache[ruta];
    if (pl === undefined) { pl = await F.plantel(ruta); await dormir(F.pausa); if (cacheF) { cache[ruta] = pl; fs.writeFileSync(cacheF, JSON.stringify(cache)); } }
    if (!pl) { rep.sinPlantel.push(club); continue; }
    const cuenta = { club, fuente: pl.lista.length, nuestros: 0, encontrados: 0, cambios: 0 };
    for (const a of archivos) {
      const c = k => a.head.indexOf(k);
      for (const r of a.rows.slice(1)) {
        if (r[c('club_id')] !== club) continue;
        cuenta.nuestros++;
        const p = buscar(pl.lista, r[c('nombre')]), linea = ({ ARQ: 'POR', GK: 'POR' })[r[c('posicion')]] || r[c('posicion')], actual = c('rol_especifico') >= 0 ? r[c('rol_especifico')] : '';
        if (!p) { rep.noEncontrados.push(`${club} · ${r[c('nombre')]}`); continue; }
        cuenta.encontrados++;
        if (GEN.has(p.puesto)) { rep.genericos.push(`${club} · ${r[c('nombre')]} (${linea}, ${nombreFuente} «${p.puesto || 'sin puesto'}»)`); continue; }
        const m = F.mapa[p.puesto];
        if (!m || !m[1].includes(linea)) { rep.choques.push(`${club} · ${r[c('nombre')]}: línea ${linea}, ${nombreFuente} «${p.puesto}»`); continue; }
        if (m[0] === actual) { rep.confirmados++; continue; }
        // --solo-aplanados: en divisiones con puestos ya cargados con fuente, solo se completan los aplanados
        // (vacío o el puesto por defecto de la línea: DFC, MC, DC); un puesto específico distinto va al reporte.
        if (soloAplanados && actual && actual !== ({ POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' })[linea]) { rep.discrepancias.push(`${club} · ${r[c('nombre')]}: cargado ${actual}, ${nombreFuente} «${p.puesto}» (${m[0]})`); continue; }
        rep.cambios.push(`${club} · ${r[c('nombre')]}: ${actual || '—'} → ${m[0]} («${p.puesto}»)`);
        cuenta.cambios++; a.cambios++;
        for (const k of ['rol_especifico', 'fuente_rol']) if (c(k) < 0) { a.head.push(k); a.rows.slice(1).forEach(x => { if (x.some(y => y.trim())) while (x.length < a.head.length) x.push('') }); }
        while (r.length < a.head.length) r.push('');
        r[c('rol_especifico')] = m[0];
        r[c('fuente_rol')] = `${nombreFuente} (puesto «${p.puesto}», ${pl.url}, consultado ${hoy}) + línea ${linea} según ${r[c('fuente')]}`;
      }
    }
    rep.porClub.push(cuenta);
  }
  if (aplicar) for (const a of archivos) if (a.cambios) fs.writeFileSync(a.abs, a.rows.filter(r => r.some(x => x.trim())).map(r => r.map(q).join(',')).join('\n') + '\n');
  const sec = (t, l) => `\n### ${t} (${l.length})\n` + (l.length ? l.map(x => '- ' + x).join('\n') : '- —') + '\n';
  const tabla = '\n| Club | En la fuente | Nuestros | Encontrados | Cambios |\n|---|---|---|---|---|\n' + rep.porClub.map(x => `| ${x.club} | ${x.fuente} | ${x.nuestros} | ${x.encontrados} | ${x.cambios} |`).join('\n') + '\n';
  const md = `## Puestos desde ${nombreFuente} · ${csvs.join(', ')}\n\nConfirmados sin cambio: ${rep.confirmados}\n` + tabla + sec('Cambios', rep.cambios) + (soloAplanados ? sec('Puesto específico distinto ya cargado (no se toca)', rep.discrepancias) : '') + sec('Choque de línea (no se tocan)', rep.choques)
    + sec('Puesto genérico en la fuente (sin evidencia)', rep.genericos) + sec('No encontrados en la fuente', rep.noEncontrados) + sec('Clubes sin plantel en la fuente', rep.sinPlantel);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(md);
}
module.exports = { bajar, dormir, norm, parseCSV, q, buscar, FUENTES };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
