// Planteles de reserva (cantera) reales, desde Transfermarkt.
// Paso 1: en la página de cada club busca el enlace a su equipo de reserva («… II» o «… Reserva»; no usa Sub-20 ni juveniles sueltos).
// Paso 2: baja ese plantel (temporada 2026, vista plus/1) y lo guarda en el caché.
// Con --aplicar no baja nada: arma planteles/reservas-2026.csv y public/reservas.js con el caché (ver armar()). Un pedido cada 12 s: más rápido, Transfermarkt corta con 405.
// Uso: node tools/reservas-tm.js --cache reservas.json [--clubes id1,id2] [--pausa ms]
//      node tools/reservas-tm.js --aplicar --cache reservas.json [--prom promiedos.json] [--primera primeros-equipos.json] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, FUENTES } = require('./puestos-fuente.js');
const { filasTM, ent } = require('./tm-plantel.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', PAUSA = Number(arg('--pausa')) || 3 * FUENTES.transfermarkt.pausa;   // son muchos pedidos seguidos: más lento que en las otras herramientas

// Enlaces a los otros equipos del club (reserva, Sub-20, juveniles) que muestra su página.
function otrosEquipos(html, idPropio) {
  const out = new Map();
  for (const m of String(html).matchAll(/href="\/([a-z0-9-]+)\/startseite\/verein\/(\d+)[^"]*"[^>]*>\s*([^<]{3,60}?)\s*</g)) {
    if (m[2] === idPropio) continue;
    const n = ent(m[3]);
    if (/ (II|Reserva|B|U-?\d\d|Sub-?\d\d|Juveniles)$/i.test(n) && !out.has(m[2])) out.set(m[2], { id: m[2], slug: m[1], n });
  }
  return [...out.values()];
}
const esReserva = e => / (II|Reserva|B)$/.test(e.n);   // «B» es como Transfermarkt nombra a la reserva de los clubes uruguayos

async function main() {
  const cacheF = arg('--cache'), cache = fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const mapa = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const D = require('../public/data.js'), orden = ['ar1','ar2','uy1','ar3','uy2','ar4','ar5','ar6'].map(k => D.DIVS.find(d => d.id === k)).flatMap(d => d.teams.map(t => t.id));
  const ids = arg('--clubes') ? arg('--clubes').split(',') : orden.filter(id => mapa[id]);
  const guardar = () => fs.writeFileSync(cacheF, JSON.stringify(cache));
  for (const id of ids) {
    const c = cache[id] = cache[id] || {};
    try {
      if (!c.otros) { c.otros = otrosEquipos(await bajar(TM + mapa[id]), (mapa[id].match(/verein\/(\d+)/) || [])[1]); await dormir(PAUSA); guardar(); }
      const r = c.otros.find(esReserva);
      if (r && !c.pl) {
        // saison_id 2025 = temporada 2026 en Sudamérica
        c.url = `${TM}/${r.slug}/kader/verein/${r.id}/saison_id/2025/plus/1`;
        c.pl = filasTM(await bajar(c.url)); c.temp = 2026; await dormir(PAUSA);
        guardar();
      }
      console.log(id, r ? `${r.n} (${c.temp}): ${c.pl.length}` : 'sin reserva', c.otros.filter(e => e !== r).map(e => e.n).join(' / '));
    } catch (e) { console.log(id, 'ERROR', String(e.message || e).slice(0, 120)); delete c.pl; await dormir(PAUSA * 3); }
  }
}

// Arma planteles/reservas-2026.csv y public/reservas.js con lo bajado.
//   · Base: el plantel de reserva de Transfermarkt. Si el club no lo tiene, el de Promiedos (--prom prom.json, {club: {url, l}}).
//   · Quedan los de 16 a 22 años con puesto conocido que no estén ya en un plantel del juego (mismo nombre) ni en el primer equipo de su club:
//     se busca también con el nombre escrito distinto, en el plantel del juego, en los recortados por el tope de 32 y en el de Promiedos (--primera).
//   · `confirmado`: el jugador también figura en la reserva de Promiedos.
//   · Media: solo si Transfermarkt publica valor (tools/media-por-valor.js). Sin valor va vacía: la estima el juego por edad y nivel del club.
//   · No se guarda la fecha de nacimiento, solo la edad.
const ROL = { 'Portero': 'POR', 'Defensa central': 'DFC', 'Lateral derecho': 'LD', 'Lateral izquierdo': 'LI', 'Defensa': 'DFC', 'Pivote': 'MCD', 'Mediocentro': 'MC', 'Centrocampista': 'MC', 'Mediocentro ofensivo': 'MO', 'Interior derecho': 'MD', 'Interior izquierdo': 'MI', 'Extremo derecho': 'ED', 'Extremo izquierdo': 'EI', 'Mediapunta': 'SD', 'Delantero centro': 'DC', 'Delantero': 'DC' };
const LINEA = r => r === 'POR' ? 'POR' : ['DFC', 'LD', 'LI'].includes(r) ? 'DEF' : ['DC', 'SD', 'ED', 'EI'].includes(r) ? 'DEL' : 'MED';
const PROM_GRUPO = { Arqueros: 'POR', Defensores: 'DFC', Mediocampistas: 'MC', Volantes: 'MC', Delanteros: 'DC' };
const csvC = x => /[",\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : String(x);
function edadEn(f, hoy) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(f || ''); if (!m) return null; const h = new Date(hoy); return h.getUTCFullYear() - m[3] - ((h.getUTCMonth() + 1) * 100 + h.getUTCDate() < +m[2] * 100 + +m[1] ? 1 : 0); }
function armar(cache, prom, fecha, primera = {}) {
  const D = require('../public/data.js'), { norm, buscar, parseCSV } = require('./puestos-fuente.js'), { estimar, cargar } = require('./media-por-valor.js'), modelo = cargar();
  const usados = new Set(D.DIVS.flatMap(d => d.teams.flatMap(t => D.squad(t.id).map(p => norm(p.n))))), sinPuesto = {}, filas = [], js = {}, res = { real: 0, fuera: 0, yaEstan: 0 };
  const rec = parseCSV(fs.readFileSync(path.join(ROOT, 'planteles/recortados-2026.csv'), 'utf8')), iC = rec[0].indexOf('club_id'), iN = rec[0].indexOf('nombre'), iE = rec[0].indexOf('edad');
  const FP = require('./puestos-fuente.js').FUENTES.promiedos;
  for (const id of new Set([...Object.keys(cache), ...Object.keys(prom)])) {
    const c = cache[id] || {}, pr = prom[id], enProm = new Set((pr ? pr.l : []).map(p => norm(p.nombre)));
    const usaTM = c.pl && c.pl.length >= 5, L = usaTM ? c.pl : (pr ? pr.l.map(p => ({ nombre: p.nombre, rol: (FP.mapa[p.puesto] || [PROM_GRUPO[p.grupo]])[0], edad: edadEn(p.fecha, fecha), pie: '', nat: '', valor: null })) : []);
    const arriba = [...(D.TM[id] ? D.squad(id) : []).map(p => ({ nombre: p.n, edad: p.age })), ...rec.slice(1).filter(r => r[iC] === id).map(r => ({ nombre: r[iN], edad: +r[iE] })), ...(primera[id] || []).map(p => ({ nombre: p.nombre, edad: edadEn(p.fecha, fecha) }))];
    for (const p of L) {
      const rol = p.rol || ROL[p.puesto], n = norm(p.nombre);
      if (!rol) { sinPuesto[p.puesto || '-'] = (sinPuesto[p.puesto || '-'] || 0) + 1; continue; }
      if (!(p.edad >= 16 && p.edad <= 22)) { res.fuera++; continue; }
      if (usados.has(n)) { res.yaEstan++; continue; }
      const q = [arriba, primera[id] || []].map(l => buscar(l, p.nombre)).find(q => q && (q.edad == null || Math.abs(q.edad - p.edad) <= 1));
      if (q) { res.yaEstan++; console.log('ya en Primera:', id, p.nombre, '=', q.nombre); continue; }
      usados.add(n);
      const m = p.valor ? estimar(modelo, LINEA(rol), p.valor, p.edad) : 0;
      (js[id] = js[id] || []).push([p.nombre, rol, p.edad, (p.pie || '')[0] || '', p.nat || '', m || 0]); res.real++;
      filas.push([id, p.nombre, rol, p.edad, p.pie, p.nat, p.valor || '', m || '', usaTM ? c.url : pr.url, usaTM && enProm.has(n) ? 'Promiedos' : '', fecha]);
    }
  }
  // Tope de 30, el de la cantera: se sacan los más grandes de la línea más poblada (así no quedan afuera siempre los delanteros, que van al final).
  const IDEAL = { POR: 3, DEF: 7, MED: 7, DEL: 5 };
  for (const id in js) while (js[id].length > 30) {
    const n = k => js[id].filter(p => LINEA(p[1]) === k).length, k = Object.keys(IDEAL).sort((a, b) => n(b) / IDEAL[b] - n(a) / IDEAL[a])[0];
    const x = js[id].filter(p => LINEA(p[1]) === k).sort((a, b) => b[2] - a[2])[0];
    js[id].splice(js[id].indexOf(x), 1); filas.splice(filas.findIndex(f => f[0] === id && f[1] === x[0]), 1); res.real--; res.tope = (res.tope || 0) + 1;
  }
  return { filas, js, res, sinPuesto };
}
function aplicar() {
  const leer = f => f && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}, fecha = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const { filas, js, res, sinPuesto } = armar(leer(arg('--cache')), leer(arg('--prom')), fecha, leer(arg('--primera')));
  fs.writeFileSync(path.join(ROOT, 'planteles/reservas-2026.csv'), 'club_id,nombre,rol_especifico,edad,pie,nat,valor_eur,media_estimada,fuente,confirmado,consultado\n' + filas.map(f => f.map(csvC).join(',')).join('\n') + '\n');
  escribirJS(js);
  console.log(res, 'sin puesto:', sinPuesto, Object.entries(js).map(([k, v]) => k + ':' + v.length).join(' '));
}
function escribirJS(js) {
  fs.writeFileSync(path.join(ROOT, 'public/reservas.js'), '// Reservas reales 2026 (cantera de las carreras). Lo genera tools/reservas-tm.js desde planteles/reservas-2026.csv: no editar a mano.\n// club: [nombre, puesto, edad, pie (D/I/A), nacionalidad, media por valor de mercado (0 = la estima el juego)]\n(function(){const R={\n' + Object.entries(js).map(([k, v]) => k + ':' + JSON.stringify(v)).join(',\n') + '\n};if(typeof module!=="undefined"&&module.exports)module.exports=R;else if(typeof window!=="undefined")window.RESERVAS=R})();\n');
}
module.exports = { otrosEquipos, esReserva, armar };
if (require.main === module) { if (process.argv.includes('--aplicar')) aplicar(); else main(); }
