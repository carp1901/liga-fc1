// Pasa los clubes del Torneo Regional Federal Amateur 2026 (planteles/regional-2026/clubes.csv) a public/data.js, entre las marcas
// /*RA*/…/*FIN RA*/: una línea por región. «id» solo = club que ya tiene ficha en el juego; «id|Nombre|c1|c2» = club nuevo;
// RCOP reparte a los clubes nuevos en su copa regional (por provincia, y por ciudad en el conurbano).
// Un quinto campo «-» marca que no hay escudo (el juego dibuja uno genérico y no lo pide al servidor). Uso: node tools/regional-a-data.js
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const L = fs.readFileSync(path.join(ROOT, 'planteles/regional-2026/clubes.csv'), 'utf8').trim().split('\n').slice(1).map(x => x.split(','));
const R = new Map();
for (const [id, nombre, region, , , c1, c2] of L) {
  if (!R.has(region)) R.set(region, []);
  R.get(region).push(/^ra_/.test(id) ? [id.slice(3), nombre, c1.slice(1), c2.slice(1), ...(fs.existsSync(path.join(ROOT, 'public/crests', id + '.png')) ? [] : ['-'])].join('|') : '=' + id);
}
// copa regional de cada club. Villalonga y Patagones son de Buenos Aires pero juegan en la región Patagónica
const PROV = { Mendoza: 'cuyo', 'San Juan': 'cuyo', 'San Luis': 'cuyo', 'Santa Fe': 'litoral', 'Entre Ríos': 'litoral', Corrientes: 'litoral', Chaco: 'litoral', Formosa: 'litoral', Misiones: 'litoral', Tucumán: 'noa', Salta: 'noa', Jujuy: 'noa', Catamarca: 'noa', 'Santiago del Estero': 'noa', 'La Rioja': 'noa', Córdoba: 'cordoba', 'La Pampa': 'patagonia', Neuquén: 'patagonia', 'Río Negro': 'patagonia', Chubut: 'patagonia', 'Santa Cruz': 'patagonia', 'Tierra del Fuego': 'patagonia', 'Buenos Aires': 'bonaerense' };
const CIUDAD = { Ezeiza: 'sur', 'San Vicente': 'sur', 'Monte Grande': 'sur', 'El Jagüel': 'sur', Wilde: 'sur', 'José Ingenieros': 'oeste', Zárate: 'norte', Tortuguitas: 'norte', 'Ingeniero Maschwitz': 'norte', 'San Isidro': 'norte', 'Ingeniero Adolfo Sourdeaux': 'norte' };
const RCOP = {};
for (const [id, nombre, region, ciudad, prov] of L) {
  if (!/^ra_/.test(id)) continue;
  const c = region === 'Patagónica' ? 'patagonia' : prov === 'Buenos Aires' && CIUDAD[ciudad] || PROV[prov];
  if (!c) throw Error('sin copa regional: ' + nombre + ' (' + prov + ')');
  (RCOP[c] = RCOP[c] || []).push(id.slice(3));
}
const f = path.join(ROOT, 'public/data.js'), s = fs.readFileSync(f, 'utf8'), re = /\/\*RA\*\/[\s\S]*?\/\*FIN RA\*\//;
if (!re.test(s)) throw Error('faltan las marcas /*RA*/ en public/data.js');
fs.writeFileSync(f, s.replace(re, () => '/*RA*/const RA=[\n' + [...R].map(([k, v]) => "['" + k + "','" + v.join(';') + "']").join(',\n') + '];\nconst RCOP={' + Object.entries(RCOP).map(([k, v]) => k + ":'" + v.join(' ') + "'").join(',\n') + '};/*FIN RA*/'));
console.log(L.length + ' clubes en ' + R.size + ' regiones, ' + L.filter(x => /^ra_/.test(x[0])).length + ' nuevos; por copa: ' + Object.entries(RCOP).map(([k, v]) => k + ' ' + v.length).join(', '));
