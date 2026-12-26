// Pasa los clubes del Torneo Regional Federal Amateur 2026 (planteles/regional-2026/clubes.csv) a public/data.js, entre las marcas
// /*RA*/…/*FIN RA*/: una línea por región, con sus zonas separadas por «/». «id» solo = club que ya tiene ficha en el juego; «id|Nombre|c1|c2» = club nuevo;
// un quinto campo «-» marca que no hay escudo (el juego dibuja uno genérico y no lo pide al servidor). Uso: node tools/regional-a-data.js
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const L = fs.readFileSync(path.join(ROOT, 'planteles/regional-2026/clubes.csv'), 'utf8').trim().split('\n').slice(1).map(x => x.split(','));
const R = new Map();
for (const [id, nombre, region, , , c1, c2, ...resto] of L) {
  const zona = +resto[resto.length - 1];   // última columna: el nombre completo puede llevar comas
  if (!R.has(region)) R.set(region, []);
  const Z = R.get(region); (Z[zona - 1] = Z[zona - 1] || []).push(/^ra_/.test(id) ? [id.slice(3), nombre, c1.slice(1), c2.slice(1), ...(fs.existsSync(path.join(ROOT, 'public/crests', id + '.png')) ? [] : ['-'])].join('|') : '=' + id);
}
const f = path.join(ROOT, 'public/data.js'), s = fs.readFileSync(f, 'utf8'), re = /\/\*RA\*\/[\s\S]*?\/\*FIN RA\*\//;
if (!re.test(s)) throw Error('faltan las marcas /*RA*/ en public/data.js');
fs.writeFileSync(f, s.replace(re, () => '/*RA*/const RA=[\n' + [...R].map(([k, v]) => "['" + k + "','" + v.map(z => z.join(';')).join('/') + "']").join(',\n') + '];/*FIN RA*/'));
console.log(L.length + ' clubes en ' + R.size + ' regiones, ' + L.filter(x => /^ra_/.test(x[0])).length + ' nuevos');
