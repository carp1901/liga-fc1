// Arma planteles/fuentes/promiedos-clubes.json (club_id → ruta del equipo en Promiedos) a partir de las páginas de liga
// de Promiedos, para usar Promiedos como segunda fuente de planteles (tools/segunda-fuente.js, tools/vigencia-planteles.js).
// Empareja por nombre con public/data.js; los nombres ambiguos se resuelven en MANUAL y los que no aparecen van al reporte.
// Uso: node tools/mapa-promiedos.js [--aplicar] [--html cache.json]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, norm } = require('./puestos-fuente.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const BASE = 'https://www.promiedos.com.ar';
const LIGAS = ['/league/liga-profesional/hc', '/league/primera-nacional/ebj', '/league/primera-b-metropolitana/fahh', '/league/federal-a/fahi',
  '/league/primera-c/ffjb', '/league/promocional-amateur/iage', '/league/uruguayan-championship/gbh'];
// Asignaciones a mano cuando el nombre se repite entre clubes o no alcanza para decidir (club_id → ruta).
const MANUAL = {
  argentinoquilmes: '/team/argentino-quilmes/bbjdg', argentinorosario: '/team/argentino-rosario/bbjdj', belgrano: '/team/belgrano/fhid',
  belgranozarate: '/team/club-atletico-belgrano-(zarate)/hjbeg', brownadrogue: '/team/brown-adrogue/hbbj', estudiantes: '/team/estudiantes-de-la-plata/igh',
  estudiantesba: '/team/estudiantes-buenos-aires/hbbg', estudiantesrc: '/team/estudiantes-rio-cuarto/bheaf', gimnasia: '/team/gimnasia-la-plata/iia',
  gimnasiajujuy: '/team/gimnasia-jujuy/iib', gimnasiamza: '/team/gimnasia-mendoza/bbjbf', indchivilcoy: '/team/independiente-chivilcoy/cbjbf',
  jjurquiza: '/team/justo-jose-urquiza/bfjej', juventudunida: '/team/juventud-unida-sm/bejfe', sanmartinburzaco: '/team/san-martin-burzaco/bedhe',
  sanmartinformosa: '/team/san-martin-de-formosa/cijea', sanmartinsj: '/team/san-martin/hcai', sarmiento: '/team/sarmiento-junin/hbbh',
  talleres: '/team/talleres-cordoba/jche', union: '/team/union-santa-fe/hcag',
  argentinos: '/team/argentinos-juniors/ihb', armenio: '/team/deportivo-armenio/hbaj', atpilar: '/team/club-atletico-pilar/hjbei',
  atsanmartinmza: '/team/san-martin-mendoza/bbjbg', cambaceres: '/team/defensores-cambaceres/bbijg', centralcba: '/team/central-cordoba-sde/beafh',
  centralcordobarosario: '/team/central-cordoba-de-rosario/hbbf', chacarita: '/team/chacarita-juniors/gbjg', defbelgranovr: '/team/defensores-belgrano-(vr)/beafg',
  defensoresbelgrano: '/team/defensores-de-belgrano/hbid', defensoresunidos: '/team/defensores-unidos/bbjdc', defglew: '/team/defensores-de-glew/hjbeh',
  deportivomerlo: '/team/deportivo-merlo/hccc', gimcdu: '/team/gimnasia-de-concepcion-del-uruguay/jcif', gimchivilcoy: '/team/cscyd-gimnasia-y-esgrima-(chivilcoy)/ieega',
  lamadrid: '/team/general-lamadrid/jaff', maipu: '/team/deportivo-maipu/jcid', metalurgico: '/team/club-deportivo-metalurgico/hjbej',
  moron: '/team/deportivo-moron/hbba', newells: "/team/newell's-old-boys/ihh", paraguayo: '/team/deportivo-paraguayo/bbjed', rafaela: '/team/atletico-rafaela/fjgi',
  riestra: '/team/riestra/bbjea', rincon: '/team/deportivo-rincon/fajej', rivadavia: '/team/independiente-rivadavia/hcch',
  vilelas: '/team/defensores-de-vilelas-(puerto-vilelas)/jbifb',
};
const SALIDA = path.join(ROOT, 'planteles/fuentes/promiedos-clubes.json');

const sinRelleno = s => norm(s).replace(/\b(club|atletico|deportivo|ca|cd|fc|sc|ac|asociacion|sportivo|social|y|de|del|la|el|uy|juniors?)\b/g, ' ').replace(/\s+/g, ' ').trim();

async function main() {
  const cacheF = arg('--html'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const equipos = new Map();
  for (const liga of LIGAS) {
    if (cache[liga] === undefined) { cache[liga] = await bajar(BASE + liga); await dormir(1000); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); }
    const m = (cache[liga] || '').match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) { console.error('sin datos:', liga); continue; }
    const j = JSON.stringify(JSON.parse(m[1]));
    for (const x of j.matchAll(/"name":"([^"]+)","short_name":"([^"]*)","url_name":"([^"]+)","id":"([a-z]+)"/g)) equipos.set(`/team/${x[3]}/${x[4]}`, { nombre: x[1], corto: x[2], ruta: `/team/${x[3]}/${x[4]}`, liga });
  }
  const datos = fs.readFileSync(path.join(ROOT, 'public/data.js'), 'utf8');
  const nombres = Object.fromEntries([...datos.matchAll(/([a-z][a-z0-9_]*)\|([^|'\n]+)\|#/g)].map(x => [x[1], x[2]]));
  const usados = new Set(CSV_FILES.flatMap(f => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').slice(1).map(l => l.split(',')[0]).filter(Boolean)));
  const lista = [...equipos.values()], mapa = {}, dudosos = [], sinPar = [];
  for (const id of [...usados].sort()) {
    if (MANUAL[id]) { mapa[id] = MANUAL[id]; continue; }
    const n = nombres[id];
    if (!n) { sinPar.push(id + ' (sin nombre en data.js)'); continue; }
    const uy = id.startsWith('uy_'), pool = lista.filter(e => (e.liga.includes('uruguay')) === uy);
    const a = sinRelleno(n), exacto = pool.filter(e => sinRelleno(e.nombre) === a || sinRelleno(e.corto) === a);
    let cand = exacto;
    if (cand.length !== 1) { const t = a.split(' ').filter(w => w.length > 2); cand = pool.filter(e => { const u = sinRelleno(e.nombre).split(' '); return t.length && t.every(w => u.includes(w)); }); }
    if (cand.length === 1) mapa[id] = cand[0].ruta;
    else if (cand.length > 1) dudosos.push(`${id} (${n}): ${cand.map(e => e.nombre + ' ' + e.ruta).join(' | ')}`);
    else sinPar.push(`${id} (${n})`);
  }
  console.log(`equipos en Promiedos: ${lista.length} · emparejados: ${Object.keys(mapa).length} · dudosos: ${dudosos.length} · sin par: ${sinPar.length}`);
  if (dudosos.length) console.log('\nDudosos:\n' + dudosos.join('\n'));
  if (sinPar.length) console.log('\nSin par:\n' + sinPar.join('\n'));
  const rutas = Object.values(mapa), rep = rutas.filter((r, i) => rutas.indexOf(r) !== i);
  if (rep.length) console.log('\nRuta repetida (revisar):\n' + [...new Set(rep)].map(r => r + ' ← ' + Object.keys(mapa).filter(k => mapa[k] === r).join(', ')).join('\n'));
  if (process.argv.includes('--aplicar')) fs.writeFileSync(SALIDA, JSON.stringify(Object.fromEntries(Object.entries(mapa).sort()), null, 2) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
