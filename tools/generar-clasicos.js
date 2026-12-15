// Genera public/clasicos.js: dos rivalidades por club (la principal y una secundaria).
// Fuentes de cada par en planteles/fuentes/clasicos-2026-12-15.md. Los pares que no están ahí no se inventan:
// el lugar que falta se completa con el «Rival de la zona» (misma región del juego y la categoría más cercana).
// Uso: node tools/generar-clasicos.js          → escribe public/clasicos.js
//      node tools/generar-clasicos.js --check  → sale con 1 si el archivo no coincide con lo que se generaría
'use strict';
const fs = require('fs'), path = require('path');
const { DIVS, TM, CUPS, LEAGUES } = require('../public/data');

// [a, b, nombre del clásico o null]. El orden importa: para cada club, el primer par en el que aparece es su
// clásico principal y el segundo, el secundario. Van primero los de dos fuentes (A) y después los de Wikipedia (B).
// Las excepciones al orden A→B van comentadas.
const PARES = [
  // A. Dos fuentes
  ['boca', 'river', 'Superclásico'],
  ['independiente', 'racing', 'Clásico de Avellaneda'],
  ['rosario', 'newells', 'Clásico rosarino'],
  ['uy_penarol', 'uy_nacional', 'El Clásico'],
  ['ferro', 'velez', 'Clásico del Oeste'],
  ['atletico', 'sanmartintuc', 'Clásico tucumano'],
  ['almirantebrown', 'moron', 'Clásico del Oeste'],
  ['allboys', 'nuevachicago', 'Superclásico del Ascenso'],
  ['estudiantes', 'gimnasia', 'Clásico platense'],
  ['belgrano', 'talleres', 'Clásico cordobés'],
  ['colon', 'union', 'Clásico santafesino'],
  ['lanus', 'banfield', 'Clásico del Sur'],
  ['atlanta', 'chacarita', 'Clásico de Villa Crespo'], // antes que All Boys-Atlanta: es el clásico propio de Atlanta en W1
  ['allboys', 'atlanta', null],
  ['gimnasiamza', 'rivadavia', 'Clásico mendocino'],
  ['losandes', 'temperley', 'Clásico de Lomas'],
  ['villadalmine', 'defensoresunidos', null],
  // B. Solo Wikipedia (el dueño los aprobó como clásicos el 15/12)
  ['huracan', 'sanlorenzo', 'Clásico de Barrio'],
  ['platense', 'tigre', 'Clásico de la Zona Norte'],
  ['argentinos', 'platense', null],
  ['almagro', 'estudiantesba', 'Clásico de Tres de Febrero'],
  ['instituto', 'racingcba', null],
  ['godoycruz', 'sanmartinsj', 'Clásico de Cuyo'],
  ['acassuso', 'centralballester', null],
  ['argentinomerlo', 'deportivomerlo', 'Clásico de Merlo'],
  ['argentinoquilmes', 'quilmes', 'Clásico quilmeño'],
  ['arsenal', 'porvenir', null],
  ['banfield', 'losandes', null],
  ['barracas', 'sportivobarracas', 'Clásico de Barracas'],
  ['claypole', 'sanmartinburzaco', null],
  ['defensoresbelgrano', 'excursionistas', 'Clásico del Bajo'],
  ['espanol', 'sportivoitaliano', 'Clásico de las colectividades'],
  ['muniz', 'juventudunida', null],
  ['riestra', 'sacachispas', 'Clásico malevo'],
  ['docksud', 'santelmo', null],
  ['lanus', 'talleresre', null],
  ['lugano', 'yupanqui', null],
  ['flandria', 'lujan', null],
  ['chaco', 'sarmientores', 'Clásico chaqueño'],
  ['madryn', 'gbrown', 'Clásico de Puerto Madryn'],
  ['atenas', 'estudiantesrc', 'Clásico riocuartense'],
  ['nuevejulio', 'rafaela', 'Clásico rafaelino'],
  ['centralnorte', 'antoniana', 'Clásico salteño'],
  ['centralcba', 'guemes', 'Clásico santiagueño del oeste'],
  ['uy_danubio', 'uy_defensor', 'Clásico de los medianos'],
  ['uy_cerro', 'uy_rampla', 'Clásico de la Villa'], // Rampla no está en ninguna categoría: se descarta abajo
  ['uy_wanderers', 'uy_riverplate', 'Clásico del Prado'],
  ['uy_fenix', 'uy_racing', null],
  ['uy_cerrito', 'uy_rentistas', 'Clásico del Cerrito'],
  ['uy_tacuarembo', 'uy_cerrolargo', 'Clásico del Noreste'],
  ['uy_atenas', 'uy_maldonado', 'Clásico de Maldonado'],
  ['uy_juventud', 'uy_oriental', 'Clásico canario'],
  ['uy_central', 'uy_miramar', 'Clásico del muro'],
];

// Región de cada club uruguayo según su ciudad en Wikipedia (Primera y Segunda División de Uruguay, temporada 2026,
// y el artículo de cada club para Albion, Central Español y Deportivo Maldonado). El resto es Montevideo.
const UY_REG = { uy_juventud: 'can', uy_oriental: 'can', uy_cerrolargo: 'int', uy_maldonado: 'int', uy_plaza: 'int', uy_atenas: 'int', uy_paysandu: 'int', uy_tacuarembo: 'int' };
// Si la región no tiene a nadie más, se busca en la vecina (Canelones linda con Montevideo).
const VECINA = { can: 'mvd', mvd: 'can' };

function generar() {
  const div = {}, cat = {};
  for (const L of LEAGUES) L.order.forEach((d, i) => { cat[d] = i; });
  for (const d of DIVS) for (const t of d.teams) div[t.id] = d.id;
  const ids = Object.keys(div).sort(), reg = {};
  for (const c of CUPS) for (const id of c.clubs) reg[id] = c.id;
  for (const id of ids) if (id.startsWith('uy_')) reg[id] = UY_REG[id] || 'mvd';
  const sinReg = ids.filter(id => !reg[id]);
  if (sinReg.length) throw Error('clubes sin región: ' + sinReg.join(', '));

  const R = {}; ids.forEach(id => { R[id] = []; });
  for (const [a, b, n] of PARES) {
    if (!div[a] || !div[b]) continue; // un club que hoy no está en el juego
    for (const [x, y] of [[a, b], [b, a]]) if (R[x].length < 2) R[x].push([y, R[x].length ? 's' : 'c', n, 'f']);
  }
  const pais = id => id.startsWith('uy_') ? 'uy' : 'ar';
  const zona = id => {
    const ya = new Set([id, ...R[id].map(e => e[0])]);
    let cand = ids.filter(x => !ya.has(x) && reg[x] === reg[id]);
    if (!cand.length && VECINA[reg[id]]) cand = ids.filter(x => !ya.has(x) && reg[x] === VECINA[reg[id]]);
    if (!cand.length) cand = ids.filter(x => !ya.has(x) && pais(x) === pais(id));
    const k = x => [Math.abs(cat[div[x]] - cat[div[id]]), Math.abs(TM[x].r - TM[id].r), TM[x].name];
    return cand.sort((p, q) => { const a = k(p), b = k(q); return a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2], 'es'); })[0];
  };
  for (const id of ids) while (R[id].length < 2) R[id].push([zona(id), R[id].length ? 's' : 'c', null, 'z']);
  return R;
}

function archivo(R) {
  const filas = Object.keys(R).map(id => JSON.stringify(id) + ':' + JSON.stringify(R[id])).join(',\n');
  return `// Generado por tools/generar-clasicos.js: no editar a mano. Fuentes: planteles/fuentes/clasicos-2026-12-15.md
// RIV[club] = [[rival, nivel, nombre, origen], …]: nivel 'c' principal / 's' secundario; origen 'f' con fuentes / 'z' rival de la zona.
(function(){
const RIV={
${filas}};
// Clásico de un partido: el par tiene fuentes y es el principal de al menos uno de los dos clubes. Devuelve {n:nombre|null} o null.
function clasico(a,b){const x=(RIV[a]||[]).find(e=>e[0]==b),y=(RIV[b]||[]).find(e=>e[0]==a),f=[x,y].filter(e=>e&&e[3]=='f');
 if(!f.length||!f.some(e=>e[1]=='c'))return null;return{n:f[0][2]}}
// Rivalidad de cualquier tipo entre dos clubes: 'c' clásico, 'r' rival (secundario o de la zona) o null.
function rival(a,b){if(clasico(a,b))return'c';return(RIV[a]||[]).some(e=>e[0]==b)||(RIV[b]||[]).some(e=>e[0]==a)?'r':null}
const API={RIV,clasico,rival};if(typeof module!=='undefined')module.exports=API;else window.CLASICOS=API;
})();
`;
}

if (require.main === module) {
  const out = path.join(__dirname, '..', 'public', 'clasicos.js'), txt = archivo(generar());
  if (process.argv.includes('--check')) {
    const ok = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === txt;
    console.log(ok ? 'public/clasicos.js al día' : 'public/clasicos.js no coincide: correr node tools/generar-clasicos.js');
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(out, txt);
  console.log('Escrito public/clasicos.js');
}
module.exports = { PARES, generar };
