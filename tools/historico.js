// Modo historia: arma public/historicos/<id>.json desde planteles/historicos/*.csv y anota su versión en public/historicos.js.
// Uso: node tools/historico.js          → genera
//      node tools/historico.js --check  → solo verifica que lo generado esté al día (sale con 1 si no)
// Un torneo con algún club por debajo del mínimo (16 jugadores, 2 arqueros) no se genera ni se ofrece: se avisa cuál falta.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAIZ = path.join(__dirname, '..'), CSV = path.join(RAIZ, 'planteles/historicos'), SAL = path.join(RAIZ, 'public/historicos'), JS = path.join(RAIZ, 'public/historicos.js');
const H = require(JS);
const ARCHIVO = { h73: ['metropolitano-1973', '1973-07-01'], h80: ['metropolitano-1980', '1980-07-01'], h97: ['apertura-1997', '1997-08-24'], h06: ['apertura-2006', '2006-08-04'], h09: ['clausura-2009', '2009-02-06'] };   // la fecha es la de referencia para la edad
const MIN = { jug: 16, arq: 2 };

function filas(txt) {
  const [cab, ...r] = txt.trim().split(/\r?\n/).map(l => { const o = []; let c = '', q = 0; for (const x of l) { if (x === '"') q = !q; else if (x === ',' && !q) { o.push(c); c = ''; } else c += x; } o.push(c); return o; });
  return r.map(f => Object.fromEntries(cab.map((k, i) => [k, f[i] || ''])));
}
const edad = (nac, ref) => { if (!nac) return 0; const [a, m, d] = nac.split('-').map(Number), [A, M, D] = ref.split('-').map(Number); return A - a - (M < m || (M === m && D < d) ? 1 : 0); };
function torneo(t) {
  const [arch, ref] = ARCHIVO[t.id], F = filas(fs.readFileSync(path.join(CSV, arch + '.csv'), 'utf8')), out = {}, faltan = [];
  for (const c of t.clubes) {
    const L = F.filter(f => f.club_id === c), arq = L.filter(f => f.rol === 'POR').length;
    if (L.length < MIN.jug || arq < MIN.arq) faltan.push(c + ' (' + L.length + ' jugadores, ' + arq + ' arquero' + (arq === 1 ? '' : 's') + ')');
    out[c] = L.map(f => { if (!H.GRUPO[f.rol] || !f.nombre || !+f.media || !/^https:/.test(f.fuente)) throw Error(t.id + ' ' + c + ': fila inválida ' + JSON.stringify(f)); const x = [f.nombre, f.rol, +f.media, edad(f.nacimiento, ref), f.nat]; while (!x[x.length - 1]) x.pop(); return x; });
  }
  return { faltan, json: JSON.stringify(out) };
}
module.exports = { torneo, filas, ARCHIVO, MIN, CSV };

if (require.main === module) {
  const V = {}, check = process.argv.includes('--check'); let mal = 0;
  fs.mkdirSync(SAL, { recursive: true });
  for (const t of H.T) {
    const f = path.join(SAL, t.id + '.json'), { faltan, json } = torneo(t);
    if (faltan.length) { console.log(t.id + ': NO se publica, falta completar ' + faltan.join(', ')); if (fs.existsSync(f)) { if (check) mal = 1; else fs.unlinkSync(f); } continue; }
    V[t.id] = crypto.createHash('sha256').update(json).digest('hex').slice(0, 12);
    if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== json) mal = 1; } else fs.writeFileSync(f, json);
    console.log(t.id + ': ' + t.clubes.length + ' clubes, ' + (json.length / 1024).toFixed(1) + ' KB');
  }
  const js = fs.readFileSync(JS, 'utf8'), nuevo = js.replace(/\/\*V\*\/.*?\/\*V\*\//, () => '/*V*/' + JSON.stringify(V) + '/*V*/');
  if (check) { if (js !== nuevo) mal = 1; console.log(mal ? 'VIEJO: corré node tools/historico.js' : 'Al día'); process.exit(mal); }
  if (js !== nuevo) fs.writeFileSync(JS, nuevo);
}
