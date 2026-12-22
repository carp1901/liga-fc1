// Genera public/clasicos.js con las rivalidades de cada club: principal y secundaria (0 a 2).
// Fuente: la lista del dueño (planteles/fuentes/rivalidades-dueno-2026-12-15.md) con sus correcciones posteriores (CORRECCIONES).
// Los nombres de los clásicos salen de planteles/fuentes/clasicos-2026-12-15.md (Wikipedia y diarios). No se completa nada
// por cercanía: «—» queda vacío y un rival que no está en el juego se descarta.
// Uso: node tools/generar-clasicos.js          → escribe public/clasicos.js
//      node tools/generar-clasicos.js --check  → sale con 1 si el archivo no coincide con lo que se generaría
'use strict';
const fs = require('fs'), path = require('path');
const { DIVS, TM } = require('../public/data');
const LISTA = path.join(__dirname, '..', 'planteles', 'fuentes', 'rivalidades-dueno-2026-12-15.md');

// Correcciones del dueño sobre su propia lista: [club, casillero, rival]. 15/12: Unión y Vélez.
// 22/12: Gimnasia (CdU)–Juventud Unida (G) es clásico (principales mutuos); el principal que tenía, Def. Belgrano (VR), pasa a secundario.
const CORRECCIONES = [['union', 1, 'newells'], ['velez', 1, 'huracan'], ['gimcdu', 0, 'juventudunidag'], ['gimcdu', 1, 'defbelgranovr']];
// Nombres de la lista que no coinciden literal con TM[id].name
const ALIAS = { 'Estrella de Berisso': 'estrellaberisso', 'Leandro N. Alem': 'alem', 'Defensa y Justicia': 'defensa', 'Estrella del Sur': 'estrelladelsur', 'Villa San Carlos': 'villasancarlos', 'Defensores de Glew': 'defglew' };
// Rivales de la lista que no están en el juego: se descartan (el casillero queda vacío)
const FUERA = new Set();   // hasta 2026: Altos Hornos Zapla, que entró al Federal A en 2027
// Clubes sin categoría en 2027 (ocultos): conservan los rivales de la lista.
const ARCHIVO_2027 = ['santamarina', 'sarmientores', 'soldemayo', 'tucumancentral', 'muniz', 'uy_cerrito', 'uy_uruguaymvd'];
// Ascendidos al Federal A 2027 que no están en la lista: el dueño buscó y no encontró rivales (22/12).
// Bella Vista y Bella Italia, ascendidos de la Divisional C uruguaya, tampoco: quedan vacíos hasta que el dueño pase sus rivales.
const SIN_FILA = new Set(['huracaniw', 'pacificoga', 'uy_bellavista', 'uy_bellaitalia']);
// Zapla no tiene fila propia, pero la lista lo pone de principal de Gimnasia (J): el dueño confirmó el clásico el 22/12.
// Juventud Unida (G): principal y secundario que pasó el dueño el 22/12.
const FILAS_2027 = { zapla: ['gimnasiajujuy', null], juventudunidag: ['gimcdu', 'douglashaig'] };
// Nombre propio del clásico, cuando lo tiene (fuentes: clasicos-2026-12-15.md)
const NOMBRES = {
  'boca|river': 'Superclásico', 'independiente|racing': 'Clásico de Avellaneda', 'newells|rosario': 'Clásico rosarino',
  'uy_nacional|uy_penarol': 'El Clásico', 'ferro|velez': 'Clásico del Oeste', 'atletico|sanmartintuc': 'Clásico tucumano',
  'almirantebrown|moron': 'Clásico del Oeste', 'allboys|nuevachicago': 'Superclásico del Ascenso', 'estudiantes|gimnasia': 'Clásico platense',
  'belgrano|talleres': 'Clásico cordobés', 'colon|union': 'Clásico santafesino', 'banfield|lanus': 'Clásico del Sur',
  'atlanta|chacarita': 'Clásico de Villa Crespo', 'gimnasiamza|rivadavia': 'Clásico mendocino', 'losandes|temperley': 'Clásico de Lomas',
  'huracan|sanlorenzo': 'Clásico de Barrio', 'platense|tigre': 'Clásico de la Zona Norte', 'almagro|estudiantesba': 'Clásico de Tres de Febrero',
  'godoycruz|sanmartinsj': 'Clásico de Cuyo', 'argentinomerlo|deportivomerlo': 'Clásico de Merlo', 'argentinoquilmes|quilmes': 'Clásico quilmeño',
  'barracas|sportivobarracas': 'Clásico de Barracas', 'defensoresbelgrano|excursionistas': 'Clásico del Bajo', 'espanol|sportivoitaliano': 'Clásico de las colectividades',
  'riestra|sacachispas': 'Clásico malevo', 'chaco|sarmientores': 'Clásico chaqueño', 'gbrown|madryn': 'Clásico de Puerto Madryn',
  'atenas|estudiantesrc': 'Clásico riocuartense', 'nuevejulio|rafaela': 'Clásico rafaelino', 'antoniana|centralnorte': 'Clásico salteño',
  'centralcba|guemes': 'Clásico santiagueño del oeste', 'uy_danubio|uy_defensor': 'Clásico de los medianos', 'uy_riverplate|uy_wanderers': 'Clásico del Prado',
  'uy_cerrito|uy_rentistas': 'Clásico del Cerrito', 'uy_cerrolargo|uy_tacuarembo': 'Clásico del Noreste', 'uy_atenas|uy_maldonado': 'Clásico de Maldonado',
  'uy_juventud|uy_oriental': 'Clásico canario', 'uy_central|uy_miramar': 'Clásico del muro',
};
const clave = (a, b) => [a, b].sort().join('|');

function leer() {
  // Clubes del juego: los de las divisiones y los sin categoría en 2027 (ocultos en TM, planteles/archivo-2027.md), que conservan su fila.
  const ids = [...DIVS.flatMap(d => d.teams.map(t => t.id)), ...ARCHIVO_2027.filter(id => TM[id])], en = new Set(ids), ar = {}, uy = {};
  for (const id of ids) (id.startsWith('uy_') ? uy : ar)[TM[id].name] = id;
  const txt = fs.readFileSync(LISTA, 'utf8'), L = {}, desc = [];
  let pais = 'ar';
  const resolver = (n, ctx) => {
    if (n === '—' || FUERA.has(n)) { if (FUERA.has(n)) desc.push(ctx + ' → ' + n); return null; }
    const id = ALIAS[n] || (pais === 'uy' ? uy[n] || uy[n + ' (UY)'] || uy['Deportivo ' + n] : ar[n]);
    if (!id || !en.has(id)) throw Error('nombre sin club en el juego: «' + n + '» (' + ctx + ')');
    return id;
  };
  for (const l of txt.split('\n')) {
    if (l.startsWith('## ')) pais = /Uruguay/.test(l) ? 'uy' : 'ar';
    if (/^## Criterios/.test(l)) break;
    const m = l.match(/^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/);
    if (!m || m[1].trim() === 'Club' || /^-+$/.test(m[1].trim())) continue;
    const c = resolver(m[1].trim(), 'club');
    if (L[c]) throw Error('club repetido en la lista: ' + m[1]);
    L[c] = [resolver(m[2].trim(), m[1].trim()), resolver(m[3].trim(), m[1].trim())];
  }
  for (const id of SIN_FILA) if (en.has(id) && !L[id]) L[id] = [null, null];
  for (const [id, f] of Object.entries(FILAS_2027)) if (en.has(id) && !L[id]) L[id] = f.slice();
  const falta = ids.filter(id => !L[id]);
  if (falta.length) throw Error('clubes sin fila en la lista: ' + falta.join(', '));
  for (const [c, k, r] of CORRECCIONES) L[c][k] = r;
  return { L, desc };
}

function generar() {
  const { L } = leer(), R = {};
  for (const id of Object.keys(L).sort()) R[id] = L[id].map((r, k) => r && r !== id ? [r, k ? 's' : 'p', NOMBRES[clave(id, r)] || null] : null).filter(Boolean);
  return R;
}

function archivo(R) {
  const filas = Object.keys(R).map(id => JSON.stringify(id) + ':' + JSON.stringify(R[id])).join(',\n');
  return `// Generado por tools/generar-clasicos.js: no editar a mano. Fuente: planteles/fuentes/rivalidades-dueno-2026-12-15.md
// RIV[club] = [[rival, casillero, nombre del clásico|null], …]: casillero 'p' principal / 's' secundario (0 a 2 por club).
(function(){
const RIV={
${filas}};
const lado=(a,b)=>{const e=(RIV[a]||[]).find(x=>x[0]==b);return e?e[1]:null};
// Nivel de un partido: 'c' clásico (principales mutuos) · 'p' pica (se nombran los dos, sin ser principales mutuos)
// · 'r' rivales (solo uno nombra al otro) · null sin rivalidad.
function nivel(a,b){const x=lado(a,b),y=lado(b,a);if(!x&&!y)return null;if(x&&y)return x=='p'&&y=='p'?'c':'p';return'r'}
function nombre(a,b){const e=(RIV[a]||[]).find(x=>x[0]==b)||(RIV[b]||[]).find(x=>x[0]==a);return e?e[2]:null}
// Clásico de un partido: {n: nombre|null} o null (solo nivel 'c').
function clasico(a,b){return nivel(a,b)=='c'?{n:nombre(a,b)}:null}
const API={RIV,nivel,nombre,clasico};if(typeof module!=='undefined')module.exports=API;else window.CLASICOS=API;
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
  console.log('Escrito public/clasicos.js. Descartados (no están en el juego): ' + (leer().desc.join(', ') || 'ninguno'));
}
module.exports = { generar, leer, CORRECCIONES, NOMBRES, SIN_FILA, ARCHIVO_2027 };
