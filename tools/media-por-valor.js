// Media estimada por valor de mercado de Transfermarkt (copas internacionales, PR 9a).
// Los clubes extranjeros de la Libertadores no tienen media publicada en las fuentes del juego. Se estima con un ajuste
// por línea (POR/DEF/MED/DEL), calibrado con los jugadores de Primera 2026 que sí tienen media externa (fcscoutdb o EA):
//
//   media = a + b·log10(valor en €) + c·(edad − 26) + d·(edad − 26)²      (edad acotada a 17–38)
//
// Las medias de Uruguay no entran en la calibración: también son estimaciones propias, no una fuente externa.
// El resultado queda en planteles/fuentes/media-por-valor.json (coeficientes, cantidad de jugadores y error medio).
//
// Uso:
//   node tools/media-por-valor.js --calibrar [--cache html.json] [--fecha AAAA-MM-DD] [--reporte archivo.md]
//     baja (o lee del caché) el plantel de TM de cada club de Primera, cruza nombres con el CSV y ajusta.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const SALIDA = path.join(ROOT, 'planteles/fuentes/media-por-valor.json');
const LINEAS = ['POR', 'DEF', 'MED', 'DEL'];
const TOPE = [45, 88];   // ninguna media estimada sale de este rango
const TM_URL = 'https://www.transfermarkt.com.ar';

const rasgos = (valor, edad) => { const e = Math.min(38, Math.max(17, edad || 26)) - 26; return [1, Math.log10(valor), e, e * e]; };

// Mínimos cuadrados por ecuaciones normales (4×4, eliminación de Gauss-Jordan con pivoteo).
function ols(X, y) {
  const k = X[0].length, A = Array.from({ length: k }, () => Array(k + 1).fill(0));
  X.forEach((x, i) => { for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += x[a] * x[b]; A[a][k] += x[a] * y[i]; } });
  for (let i = 0; i < k; i++) {
    let m = i; for (let j = i + 1; j < k; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
    [A[i], A[m]] = [A[m], A[i]];
    for (let j = 0; j < k; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let t = i; t <= k; t++) A[j][t] -= f * A[i][t]; }
  }
  return A.map((r, i) => r[k] / r[i]);
}

// puntos: [{linea, media, valor, edad}] → {POR: {coef, n, mae, r2, dentro3}, …}
function ajustar(puntos) {
  const out = {};
  for (const L of LINEAS) {
    const P = puntos.filter(p => p.linea === L && p.valor > 0);
    if (P.length < 20) throw Error(`Pocos jugadores para calibrar ${L}: ${P.length}`);
    const X = P.map(p => rasgos(p.valor, p.edad)), y = P.map(p => p.media), coef = ols(X, y);
    const pred = X.map(x => x.reduce((s, v, i) => s + v * coef[i], 0)), err = pred.map((v, i) => v - y[i]);
    const media = y.reduce((a, b) => a + b, 0) / y.length;
    out[L] = {
      coef: coef.map(v => Math.round(v * 10000) / 10000), n: P.length,
      mae: Math.round(err.reduce((s, e) => s + Math.abs(e), 0) / err.length * 100) / 100,
      r2: Math.round((1 - err.reduce((s, e) => s + e * e, 0) / y.reduce((s, v) => s + (v - media) ** 2, 0)) * 100) / 100,
      dentro3: Math.round(err.filter(e => Math.abs(e) <= 3).length / err.length * 100),
    };
  }
  return out;
}

// Media estimada (entera, dentro de TOPE). Sin valor de mercado devuelve null: se usa la mediana de la línea en el club.
function estimar(modelo, linea, valor, edad) {
  if (!(valor > 0)) return null;
  const c = (modelo.lineas || modelo)[linea];
  if (!c) throw Error('Línea desconocida: ' + linea);
  const v = rasgos(valor, edad).reduce((s, x, i) => s + x * c.coef[i], 0);
  return Math.min(TOPE[1], Math.max(TOPE[0], Math.round(v)));
}

const cargar = () => JSON.parse(fs.readFileSync(SALIDA, 'utf8'));

async function calibrar() {
  const { bajar, dormir, parseCSV, buscar, FUENTES } = require('./puestos-fuente.js');
  const { filasTM } = require('./tm-plantel.js');
  const hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const mapa = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const traer = async url => { if (cache[url] === undefined) { cache[url] = await bajar(url); await dormir(FUENTES.transfermarkt.pausa); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); } return cache[url]; };
  const rows = parseCSV(fs.readFileSync(path.join(ROOT, 'planteles/primera-2026.csv'), 'utf8')), h = rows[0], c = k => h.indexOf(k);
  const planteles = {}, puntos = [], cuenta = { conMedia: 0, sinTM: 0, sinValor: 0 };
  for (const r of rows.slice(1)) {
    if (!r[0] || !/fcscoutdb|ea\.com/.test(r[c('rating_source')])) continue;
    cuenta.conMedia++;
    const club = r[c('club_id')];
    if (!planteles[club]) planteles[club] = mapa[club] ? filasTM(await traer(`${TM_URL}${mapa[club].replace('/startseite/', '/kader/')}/saison_id/2025/plus/1`)) : [];
    const p = buscar(planteles[club], r[c('nombre')]);
    if (!p) { cuenta.sinTM++; continue; }
    if (!p.valor) { cuenta.sinValor++; continue; }
    puntos.push({ linea: r[c('posicion')], media: Number(r[c('rating')]), valor: p.valor, edad: p.edad || Number(r[c('edad')]) || null, nombre: r[c('nombre')], club });
  }
  const lineas = ajustar(puntos);
  const modelo = {
    formula: 'media = a + b·log10(valor €) + c·(edad−26) + d·(edad−26)², edad acotada a 17–38, resultado acotado a ' + TOPE.join('–'),
    calibrado: hoy, fuente_media: 'planteles/primera-2026.csv (solo rating_source fcscoutdb o EA)',
    fuente_valor: 'Transfermarkt, plantel temporada 2026 (saison_id 2025, vista plus/1)', cruce: cuenta, lineas,
  };
  fs.writeFileSync(SALIDA, JSON.stringify(modelo, null, 2) + '\n');
  const md = `## Media por valor de mercado · ${hoy}\n\nJugadores de Primera con media externa: ${cuenta.conMedia}. Cruzados con TM: ${puntos.length} (sin TM: ${cuenta.sinTM}, sin valor: ${cuenta.sinValor}).\n\n| Línea | Jugadores | a | b | c | d | Error medio | R² | A ±3 |\n|---|---|---|---|---|---|---|---|---|\n`
    + LINEAS.map(L => { const x = lineas[L]; return `| ${L} | ${x.n} | ${x.coef.join(' | ')} | ${x.mae} | ${x.r2} | ${x.dentro3} % |`; }).join('\n') + '\n';
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(md);
}

module.exports = { ajustar, estimar, cargar, rasgos, LINEAS, TOPE };
if (require.main === module) {
  if (!process.argv.includes('--calibrar')) { console.error('Uso: node tools/media-por-valor.js --calibrar [--cache html.json] [--reporte archivo.md]'); process.exit(1); }
  calibrar().catch(e => { console.error(e.message); process.exit(1); });
}
