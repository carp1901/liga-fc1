// PLA-02/07/08/10: corrige puestos cuando dos fuentes independientes (Transfermarkt y Promiedos) coinciden contra el CSV.
//   · Puesto específico: TM y Promiedos dan el mismo puesto (no genérico), cae en la línea del CSV y el CSV tiene otro →
//     se cambia rol_especifico.
//   · Línea: la línea del CSV no entra en el puesto de TM y Promiedos (grupo del plantel) coincide con una línea que sí
//     entra → se cambian la línea y el puesto (como el punto 2 de tools/revisar-choques.js). Nunca hacia o desde arquero.
// Lo demás no se toca y va al reporte. Lee los cachés de plantel-tm.js (--cache) y puestos-fuente.js --fuente promiedos.
// Uso: node tools/segunda-fuente.js --cache-tm tm-html.json --cache-prom prom-puestos.json [--aplicar] [--reporte r.md] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { parseCSV, q, buscar, FUENTES } = require('./puestos-fuente.js');
const { filasTM } = require('./tm-plantel.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', PROM = 'https://www.promiedos.com.ar';
const LINEA_PROM = { Arqueros: 'POR', Defensores: 'DEF', Mediocampistas: 'MED', Delanteros: 'DEL' };
const LINEA_TM_GEN = { Portero: ['POR'], Defensa: ['DEF'], Centrocampista: ['MED'], Delantero: ['DEL'] };
const POR_DEFECTO = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };
const ESPEJOS = { 'planteles/borradores/primera-b-metro-2026/completo.csv': ['tanda1.csv', 'tanda2.csv', 'tanda3.csv'].map(f => 'planteles/borradores/primera-b-metro-2026/' + f) };
const lineaDe = p => ({ ARQ: 'POR', GK: 'POR' })[p] || p;
// Un puesto que vino del dueño, de una planilla oficial o de la web de un club no se pisa: dos agregadores no alcanzan.
const AGREGADORES = /transfermarkt|footballmanagerblog|pelotita|wikipedia|sortitoutsi|mundoascenso|canchallena|soloascenso|promiedos|fotmob|tribuna\.com|365scores|goal\.com|fmag|sofascore|besoccer|ole\.com|tycsports|espn|soccerbase|ceroacero|soccerway|worldfootball|hs-data|lanacion|launion|clarin|infobae|mundodeportivo|bdfutbol|fbref/i;
const protegido = fr => /due[ñn]o|oficial/i.test(fr || '') || [...String(fr || '').matchAll(/https?:\/\/[^\s)]+/g)].some(m => !AGREGADORES.test(m[0]));

function main() {
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const cacheTM = JSON.parse(fs.readFileSync(arg('--cache-tm'), 'utf8')), cacheProm = JSON.parse(fs.readFileSync(arg('--cache-prom'), 'utf8'));
  const mapaTM = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const mapaProm = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/promiedos-clubes.json'), 'utf8'));
  const rep = { puesto: [], linea: [], sinAcuerdo: [], arquero: [], protegidos: [] };
  const plantelTM = club => {
    const ruta = mapaTM[club]; if (!ruta) return null;
    for (const sid of [2026, 2025]) { const url = `${TM}${ruta.replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`, l = filasTM(cacheTM[url]); if (l.length) return { url, lista: l }; }
    return null;
  };
  const tmClub = {}, prClub = {};
  for (const f of CSV_FILES) {
    const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
    if (c('rol_especifico') < 0) continue;
    const datos = rows.slice(1).filter(r => r.some(x => String(x).trim())), usaARQ = datos.some(r => r[c('posicion')] === 'ARQ');
    const cambios = [];
    for (const r of datos) {
      const club = r[c('club_id')];
      if (!(club in tmClub)) { tmClub[club] = plantelTM(club); const pr = mapaProm[club] && cacheProm[mapaProm[club]]; prClub[club] = pr && pr.lista && pr.lista.length ? { url: pr.url || PROM + mapaProm[club], lista: pr.lista } : null; }
      const tm = tmClub[club], pr = prClub[club];
      if (!tm || !pr) continue;
      const nom = r[c('nombre')], p = buscar(tm.lista, nom), pp = buscar(pr.lista, nom);
      if (!p || !pp) continue;
      const mTM = FUENTES.transfermarkt.mapa[p.puesto], lineasTM = mTM ? mTM[1] : LINEA_TM_GEN[p.puesto] || [];
      const mP = FUENTES.promiedos.mapa[pp.puesto], lineaP = LINEA_PROM[pp.grupo], linea = lineaDe(r[c('posicion')]), actual = r[c('rol_especifico')];
      if (protegido(c('fuente_rol') >= 0 ? r[c('fuente_rol')] : '')) { rep.protegidos.push(`${club} · ${nom}: ${r[c('fuente_rol')].slice(0, 120)}`); continue; }
      const cita = `Transfermarkt «${p.puesto}» (${tm.url}) + Promiedos «${pp.puesto || pp.grupo}» (${pr.url}), consultados ${hoy}`;
      if (!lineasTM.includes(linea)) {
        if (!lineaP || !lineasTM.includes(lineaP) || lineaP === linea) { rep.sinAcuerdo.push(`${club} · ${nom}: línea ${linea}, TM «${p.puesto}», Promiedos «${pp.grupo}»`); continue; }
        if (lineaP === 'POR' || linea === 'POR') { rep.arquero.push(`${club} · ${nom}: línea ${linea}, las dos fuentes dicen ${lineaP} (no se cambia solo)`); continue; }
        const rol = mTM && mTM[1].includes(lineaP) ? mTM[0] : mP && mP[1].includes(lineaP) ? mP[0] : POR_DEFECTO[lineaP];
        cambios.push({ r, linea: lineaP, rol, cita });
        rep.linea.push(`${club} · ${nom}: ${linea}/${actual || '—'} → ${lineaP}/${rol}`);
      } else if (mTM && mP && mTM[0] === mP[0] && mTM[1].includes(linea) && actual !== mTM[0]) {
        cambios.push({ r, linea, rol: mTM[0], cita });
        rep.puesto.push(`${club} · ${nom}: ${actual || '—'} → ${mTM[0]}`);
      }
    }
    if (!aplicar || !cambios.length) continue;
    const espejo = {};
    for (const { r, linea, rol, cita } of cambios) {
      const viejo = r[c('rol_especifico')], cambiaLinea = linea !== lineaDe(r[c('posicion')]);
      // «rol»: si repite el puesto específico, va el nuevo; si es la línea (DEF, Defensor…), el formato de otra fila de esa línea.
      if (r[c('rol')] === viejo && viejo) r[c('rol')] = rol;
      else if (cambiaLinea) { const ref = datos.find(x => lineaDe(x[c('posicion')]) === linea && x[c('rol')] !== x[c('rol_especifico')]); r[c('rol')] = ref ? ref[c('rol')] : linea; }
      if (cambiaLinea) r[c('posicion')] = linea === 'POR' && usaARQ ? 'ARQ' : linea;
      r[c('rol_especifico')] = rol;
      if (c('fuente_rol') >= 0) r[c('fuente_rol')] = cita;
      espejo[r[c('club_id')] + '|' + r[c('nombre')]] = { posicion: r[c('posicion')], rol: r[c('rol')], rol_especifico: rol, fuente_rol: cita };
    }
    fs.writeFileSync(abs, rows.map(x => x.map(q).join(',')).join('\n').replace(/\n*$/, '\n'));
    for (const e of ESPEJOS[f] || []) {
      const a = path.join(ROOT, e), rr = parseCSV(fs.readFileSync(a, 'utf8')), h = rr[0], k = n => h.indexOf(n);
      let toca = false;
      for (const x of rr.slice(1)) { const v = espejo[x[k('club_id')] + '|' + x[k('nombre')]]; if (!v) continue; for (const [col, val] of Object.entries(v)) if (k(col) >= 0) x[k(col)] = val; toca = true; }
      if (toca) fs.writeFileSync(a, rr.map(x => x.map(q).join(',')).join('\n').replace(/\n*$/, '\n'));
    }
  }
  const lista = (t, xs) => `\n### ${t} (${xs.length})\n` + (xs.length ? xs.map(x => '- ' + x).join('\n') : '- ninguno') + '\n';
  const md = `## Puestos con dos fuentes: Transfermarkt + Promiedos · ${hoy}\n\nSe cambia solo cuando las dos fuentes coinciden contra el CSV.\n`
    + lista('Puesto específico corregido', rep.puesto) + lista('Línea corregida', rep.linea) + lista('Arqueros (no se cambian solos)', rep.arquero) + lista('Puesto con fuente oficial o del dueño (no se toca)', rep.protegidos) + lista('Choque de línea sin acuerdo entre fuentes (no se toca)', rep.sinAcuerdo);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(`puestos: ${rep.puesto.length} · líneas: ${rep.linea.length} · protegidos: ${rep.protegidos.length} · arqueros: ${rep.arquero.length} · sin acuerdo: ${rep.sinAcuerdo.length}${aplicar ? '' : ' (en seco)'}`);
}
main();
