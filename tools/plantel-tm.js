// Contraste de planteles con Transfermarkt (auditoría maestra: PLA-16 pie hábil, PLA-13 vigencia, PLA-02/07/08/10 puestos).
// Baja una sola vez por club el plantel de TM (temporada 2026 y, si no hay, 2025; vista «plus/1») y:
//   · completa el pie hábil (columna `pie`, con su fuente en `pie_source`) solo donde está vacío y el nombre coincide
//     (exacto o nombre + apellido sin ambigüedad, mismo criterio que tools/puestos-fuente.js);
//   · informa qué jugadores nuestros no figuran en TM y qué jugadores de TM no figuran en el CSV (no agrega ni borra);
//   · deja un caché de puestos compatible con `tools/puestos-fuente.js --cache` para no volver a bajar los planteles.
// No cambia nombres, medias, dorsales ni nacionalidades.
// Uso: node tools/plantel-tm.js [--clubes id1,id2] [--aplicar] [--reporte archivo.md] [--cache html.json]
//        [--cache-puestos puestos.json] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, parseCSV, q, buscar, norm, FUENTES } = require('./puestos-fuente.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', PAUSA = FUENTES.transfermarkt.pausa;
const ent = s => s.replace(/&amp;/g, '&').replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"');
const PIES = { derecho: 'Derecho', izquierdo: 'Izquierdo', ambidiestro: 'Ambidiestro' };

// Filas del plantel: nombre, puesto, pie (si TM lo publica).
function plantel(h) {
  const out = [];
  for (const fila of h.split(/<tr class="(?:odd|even)">/).slice(1)) {
    const n = fila.match(/<td class="hauptlink">\s*<a[^>]*href="\/[^/"]+\/profil\/spieler\/\d+"[^>]*>\s*([^<]+?)\s*<\/a>/);
    if (!n) continue;
    const puesto = (fila.match(/<tr>\s*<td>\s*([^<]+?)\s*<\/td>/) || [])[1] || '';
    const celdas = [...fila.matchAll(/<td class="zentriert">\s*([^<]*?)\s*<\/td>/g)].map(m => m[1].trim().toLowerCase());
    const pie = PIES[celdas.find(x => PIES[x])] || '';
    out.push({ nombre: ent(n[1]), puesto: ent(puesto), pie });
  }
  return out;
}

async function main() {
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const mapa = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const solo = arg('--clubes') ? new Set(arg('--clubes').split(',')) : null;
  const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const traer = async url => { if (cache[url] === undefined) { cache[url] = await bajar(url); await dormir(PAUSA); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); } return cache[url]; };
  const archivos = CSV_FILES.map(f => { const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')); return { f, abs, rows, head: rows[0], cambios: 0 }; });
  const clubes = [...new Set(archivos.flatMap(a => a.rows.slice(1).filter(r => r[0]).map(r => r[a.head.indexOf('club_id')])))].filter(c => mapa[c] && (!solo || solo.has(c)));
  const puestos = {}, rep = { pies: 0, porClub: [], faltanEnTM: [], sobranEnTM: [], sinPagina: [] };
  for (const club of clubes) {
    const ruta = mapa[club];
    let lista = [], url = null;
    for (const sid of [2026, 2025]) {
      url = `${TM}${ruta.replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`;
      lista = plantel(await traer(url));
      if (lista.length) break;
    }
    if (!lista.length) { rep.sinPagina.push(club); continue; }
    puestos[ruta] = { url, lista: lista.map(({ nombre, puesto }) => ({ nombre, puesto })) };
    const cuenta = { club, tm: lista.length, nuestros: 0, encontrados: 0, pies: 0 }, usados = new Set();
    for (const a of archivos) {
      const c = k => a.head.indexOf(k);
      for (const r of a.rows.slice(1)) {
        if (r[c('club_id')] !== club) continue;
        cuenta.nuestros++;
        const p = buscar(lista, r[c('nombre')]);
        if (!p) { rep.faltanEnTM.push(`${club} · ${r[c('nombre')]} (${r[c('posicion')]})`); continue; }
        cuenta.encontrados++; usados.add(p);
        if (!p.pie) continue;
        for (const k of ['pie', 'pie_source']) if (c(k) < 0) { a.head.push(k); a.rows.slice(1).forEach(x => { if (x.some(y => y.trim())) while (x.length < a.head.length) x.push(''); }); }
        while (r.length < a.head.length) r.push('');
        if ((r[c('pie')] || '').trim()) continue;
        r[c('pie')] = p.pie;
        r[c('pie_source')] = `Transfermarkt (plantel ${url}, consultado ${hoy})`;
        cuenta.pies++; rep.pies++; a.cambios++;
      }
    }
    for (const p of lista) if (!usados.has(p)) rep.sobranEnTM.push(`${club} · ${p.nombre} (${p.puesto || 'sin puesto'})`);
    rep.porClub.push(cuenta);
  }
  if (aplicar) for (const a of archivos) if (a.cambios) fs.writeFileSync(a.abs, a.rows.filter(r => r.some(x => x.trim())).map(r => r.map(q).join(',')).join('\n') + '\n');
  if (arg('--cache-puestos')) fs.writeFileSync(path.resolve(arg('--cache-puestos')), JSON.stringify(puestos));
  const sec = (t, l) => `\n### ${t} (${l.length})\n` + (l.length ? l.map(x => '- ' + x).join('\n') : '- —') + '\n';
  const tabla = '\n| Club | En TM | Nuestros | Encontrados | Pie completado |\n|---|---|---|---|---|\n' + rep.porClub.map(v => `| ${v.club} | ${v.tm} | ${v.nuestros} | ${v.encontrados} | ${v.pies} |`).join('\n') + '\n';
  const md = `## Planteles contra Transfermarkt · ${hoy}\n\nPie hábil completado: ${rep.pies}. Las listas «no figuran» son una cola de contraste: un nombre escrito distinto también aparece ahí, así que no se agrega ni se borra a nadie por esto.\n` + tabla
    + sec('Nuestros que no figuran en el plantel de TM', rep.faltanEnTM) + sec('De TM que no figuran en nuestro CSV', rep.sobranEnTM) + sec('Clubes sin plantel en TM', rep.sinPagina);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(`pie completado: ${rep.pies} · clubes: ${rep.porClub.length} · sin página: ${rep.sinPagina.length} · no figuran en TM: ${rep.faltanEnTM.length}`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
