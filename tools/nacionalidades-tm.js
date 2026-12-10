// Completa la nacionalidad (nat / nat_source) de los jugadores que no la tienen, con la bandera que Transfermarkt
// muestra en el plantel del club (temporada 2026 y, si no está ahí, 2025). Solo asigna cuando el nombre coincide
// (exacto o nombre + apellido, sin ambigüedad). No toca nacionalidades ya cargadas. Si TM muestra dos banderas,
// se usa la primera (la que TM pone como principal).
// En los CSV que guardan códigos de 3 letras (ARG, URU...) se escribe el código; en los que guardan el nombre, el nombre.
// Uso: node tools/nacionalidades-tm.js [--aplicar] [--reporte archivo.md] [--cache archivo.json] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, norm, parseCSV, q, buscar, FUENTES } = require('./puestos-fuente.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', PAUSA = FUENTES.transfermarkt.pausa;
const CODIGO = { Argentina: 'ARG', Uruguay: 'URU', Paraguay: 'PAR', Colombia: 'COL', Chile: 'CHI', Brasil: 'BRA', 'Perú': 'PER', Bolivia: 'BOL', Ecuador: 'ECU', Venezuela: 'VEN', 'España': 'ESP', Italia: 'ITA', 'México': 'MEX' };

function plantelConNacionalidad(h) {
  const out = [];
  for (const fila of h.split(/<tr class="(?:odd|even)[^"]*">/).slice(1)) {
    const n = fila.match(/<td class="hauptlink">\s*<a[^>]*href="\/[^/"]+\/profil\/spieler\/\d+"[^>]*>\s*([^<]+?)\s*(?:<span[^>]*>[^<]*<\/span>\s*)*<\/a>/);
    const banderas = [...fila.matchAll(/<img[^>]*title="([^"]+)"[^>]*class="flaggenrahmen"/g)].map(m => m[1]);
    if (n && banderas.length) out.push({ nombre: n[1].replace(/&#039;/g, "'").replace(/&amp;/g, '&'), nat: banderas[0], todas: banderas });
  }
  return out;
}

async function main() {
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const traer = async url => { if (cache[url] === undefined) { cache[url] = await bajar(url); await dormir(PAUSA); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); } return cache[url]; };
  const clubes = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const rep = { asignados: [], noEncontrados: [], sinClub: [], porClub: {} };
  for (const f of CSV_FILES) {
    const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
    if (c('nat') < 0) continue;
    const llenos = rows.slice(1).map(r => (r[c('nat')] || '').trim()).filter(Boolean);
    const usaCodigos = llenos.filter(x => /^[A-Z]{3}$/.test(x)).length > llenos.length / 2;
    const faltan = rows.slice(1).filter(r => r.some(x => x.trim()) && !(r[c('nat')] || '').trim());
    if (!faltan.length) continue;
    let cambios = 0;
    for (const club of [...new Set(faltan.map(r => r[c('club_id')]))]) {
      const ruta = clubes[club], suyos = faltan.filter(r => r[c('club_id')] === club);
      const cuenta = rep.porClub[club] = { faltaban: suyos.length, asignados: 0 };
      if (!ruta) { rep.sinClub.push(`${club} (${suyos.length} sin nacionalidad)`); continue; }
      const planteles = [];
      for (const sid of [2026, 2025]) { const url = `${TM}${ruta.replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`; planteles.push({ url, lista: plantelConNacionalidad(await traer(url)) }); }
      for (const r of suyos) {
        let p = null, url = null;
        for (const pl of planteles) { p = buscar(pl.lista, r[c('nombre')]); if (p) { url = pl.url; break; } }
        if (!p) { rep.noEncontrados.push(`${club} · ${r[c('nombre')]}`); continue; }
        const valor = usaCodigos && CODIGO[p.nat] ? CODIGO[p.nat] : p.nat;
        while (r.length < head.length) r.push('');
        r[c('nat')] = valor;
        if (c('nat_source') >= 0) r[c('nat_source')] = `Transfermarkt (plantel ${url}, consultado ${hoy})${p.todas.length > 1 ? `; también figura ${p.todas.slice(1).join(', ')}` : ''}`;
        rep.asignados.push(`${club} · ${r[c('nombre')]}: ${valor}${p.todas.length > 1 ? ` (también ${p.todas.slice(1).join(', ')})` : ''}`);
        cuenta.asignados++; cambios++;
      }
    }
    if (aplicar && cambios) fs.writeFileSync(abs, rows.filter(r => r.some(x => x.trim())).map(r => r.map(q).join(',')).join('\n') + '\n');
  }
  const sec = (t, l) => `\n### ${t} (${l.length})\n` + (l.length ? l.map(x => '- ' + x).join('\n') : '- —') + '\n';
  const tabla = '\n| Club | Sin nacionalidad | Asignadas |\n|---|---|---|\n' + Object.entries(rep.porClub).map(([k, v]) => `| ${k} | ${v.faltaban} | ${v.asignados} |`).join('\n') + '\n';
  const md = `## Nacionalidades desde Transfermarkt · ${hoy}\n` + tabla + sec('Asignadas', rep.asignados) + sec('No encontrados en TM', rep.noEncontrados) + sec('Clubes sin página en TM', rep.sinClub);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(md);
}
main().catch(e => { console.error(e.message); process.exit(1); });
