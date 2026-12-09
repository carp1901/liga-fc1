// Revisa los choques de línea que dejaron tools/puestos-fuente.js (Transfermarkt) y la pasada de Promiedos:
// jugadores cuya línea del CSV no coincide con el puesto principal de la fuente. Para cada uno baja su ficha de
// Transfermarkt (puesto principal y secundarios) y decide sin inventar:
//   1) el principal o, si no, algún secundario de TM cae en la línea del CSV → se asigna ese puesto (la línea no cambia),
//      salvo que el principal de TM y Promiedos coincidan en otra línea: eso pesa más (punto 2);
//   2) si no, y otra fuente independiente (Promiedos) coincide con la línea del principal de TM → dos fuentes contra
//      una: se cambia la línea (posicion y rol) y se asigna el puesto;
//   3) si no → no se toca; queda pendiente en el reporte.
// Uso: node tools/revisar-choques.js [--aplicar] [--reporte archivo.md] [--cache archivo.json] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { bajar, dormir, norm, parseCSV, q, FUENTES } = require('./puestos-fuente.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', MAPA = FUENTES.transfermarkt.mapa, PAUSA = FUENTES.transfermarkt.pausa;
const LINEA_DE = { POR: 'POR', DFC: 'DEF', LD: 'DEF', LI: 'DEF', MCD: 'MED', MC: 'MED', MD: 'MED', MI: 'MED', MO: 'MED', ED: 'DEL', EI: 'DEL', SD: 'DEL', DC: 'DEL' };
const PROMIEDOS_LINEA = { 'Delantero Izquierdo': 'DEL', 'Delantero Derecho': 'DEL', 'Defensa Lateral Derecho': 'DEF' };

// Choques de la pasada de Promiedos (#150): perfil de TM encontrado con el buscador y verificado por club actual.
const DE_PROMIEDOS = [
  { club: 'gimcdu', nombre: 'Nicolás Germanier', perfil: '/nicolas-germanier/profil/spieler/1157839', promiedos: 'Delantero Izquierdo', urlProm: 'https://www.promiedos.com.ar/team/gimnasia-de-concepcion-del-uruguay/jcif' },
  { club: 'sarmientores', nombre: 'Ivo Di Buo', perfil: '/ivo-di-buo/profil/spieler/993039', promiedos: 'Delantero Derecho', urlProm: 'https://www.promiedos.com.ar/team/sarmiento-de-resistencia/jdac' },
  { club: 'gimnasiatiro', nombre: 'Ivo Cháves', perfil: '/ivo-chaves/profil/spieler/439625', promiedos: 'Defensa Lateral Derecho', urlProm: 'https://www.promiedos.com.ar/team/gimnasia-y-tiro/jchi' },
];

function choquesTM() {
  const md = fs.readFileSync(path.join(ROOT, 'planteles/fuentes/reporte-transfermarkt-2026-12-09.md'), 'utf8');
  const sec = md.split('### Choque de línea')[1].split('### ')[0];
  return [...sec.matchAll(/^- (\S+) · (.+?): línea \w+, Transfermarkt «(.+?)»$/gm)].map(m => ({ club: m[1], nombre: m[2] }));
}

async function main() {
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const cacheF = arg('--cache'), cache = cacheF && fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
  const traer = async url => { if (cache[url] === undefined) { cache[url] = await bajar(url); await dormir(PAUSA); if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(cache)); } return cache[url]; };
  const clubes = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const casos = [...choquesTM(), ...DE_PROMIEDOS];
  // Dónde está cada jugador.
  const archivos = CSV_FILES.filter(f => !/uruguay-/.test(f)).map(f => { const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')); return { f, abs, rows, head: rows[0], cambios: 0 }; });
  const rep = { asignados: [], cambiaLinea: [], pendientes: [] };
  for (const caso of casos) {
    let a, r;
    for (const x of archivos) { const c = k => x.head.indexOf(k); const y = x.rows.find(z => z[c('club_id')] === caso.club && z[c('nombre')] === caso.nombre); if (y) { a = x; r = y; break; } }
    if (!r) { rep.pendientes.push(`${caso.club} · ${caso.nombre}: no está en los CSV`); continue; }
    const c = k => a.head.indexOf(k), linea = ({ ARQ: 'POR', GK: 'POR' })[r[c('posicion')]] || r[c('posicion')];
    // Perfil: el del caso o el link del plantel del club en TM.
    let perfil = caso.perfil;
    if (!perfil) {
      for (const sid of [2026, 2025]) {
        const h = await traer(`${TM}${clubes[caso.club].replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`);
        const l = [...h.matchAll(/<a[^>]*href="(\/[^/"]+\/profil\/spieler\/\d+)"[^>]*>\s*([^<]+?)\s*<\/a>/g)].find(m => norm(m[2]) === norm(caso.nombre));
        if (l) { perfil = l[1]; break; }
      }
    }
    if (!perfil) { rep.pendientes.push(`${caso.club} · ${caso.nombre} (${linea}): no se encontró su ficha en TM`); continue; }
    const h = await traer(TM + perfil), corte = h.indexOf('Posición secundaria');
    const pos = s => [...s.matchAll(/detail-position__position">\s*([^<]+?)\s*</g)].map(m => m[1]);
    const principal = pos(corte > 0 ? h.slice(0, corte) : h)[0] || '', secundarias = corte > 0 ? pos(h.slice(corte)) : [];
    const url = TM + perfil, detalle = `TM principal «${principal || '—'}»${secundarias.length ? `, secundarias «${secundarias.join('», «')}»` : ''}`;
    const enLinea = secundarias.find(s => MAPA[s] && MAPA[s][1].includes(linea));
    const fijar = (rol, nuevaLinea, texto) => {
      for (const k of ['rol_especifico', 'fuente_rol']) if (c(k) < 0) { a.head.push(k); a.rows.slice(1).forEach(x => { if (x.some(y => y.trim())) while (x.length < a.head.length) x.push('') }); }
      while (r.length < a.head.length) r.push('');
      if (nuevaLinea) { r[c('posicion')] = nuevaLinea; if (c('rol') >= 0) r[c('rol')] = nuevaLinea; }
      r[c('rol_especifico')] = rol; r[c('fuente_rol')] = texto; a.cambios++;
    };
    const mp = MAPA[principal], lineaProm = caso.promiedos && PROMIEDOS_LINEA[caso.promiedos];
    // a) El principal de TM cae en la línea del CSV (choques que vienen de Promiedos): se asigna el principal.
    if (mp && mp[1].includes(linea)) {
      rep.asignados.push(`${caso.club} · ${caso.nombre} (${linea}): → ${mp[0]} por principal «${principal}» (${detalle}${caso.promiedos ? `; Promiedos «${caso.promiedos}»` : ''})`);
      fijar(mp[0], null, `Transfermarkt (principal «${principal}», ${url}, consultado ${hoy}) + línea ${linea} según ${r[c('fuente')]}`);
      continue;
    }
    // b) TM principal y Promiedos coinciden en otra línea: dos fuentes contra una.
    if (mp && lineaProm && LINEA_DE[mp[0]] === lineaProm && lineaProm !== linea) {
      rep.cambiaLinea.push(`${caso.club} · ${caso.nombre}: ${linea} → ${lineaProm} (${mp[0]}); ${detalle}; Promiedos «${caso.promiedos}»`);
      fijar(mp[0], lineaProm, `Transfermarkt (principal «${principal}», ${url}) + Promiedos («${caso.promiedos}», ${caso.urlProm}), consultados ${hoy}: dos fuentes coinciden en ${lineaProm}; la línea ${linea} anterior venía de ${r[c('fuente')]}`);
      continue;
    }
    // c) Algún secundario de TM cae en la línea del CSV.
    if (enLinea) {
      const rol = MAPA[enLinea][0];
      rep.asignados.push(`${caso.club} · ${caso.nombre} (${linea}): → ${rol} por secundaria «${enLinea}» (${detalle})`);
      fijar(rol, null, `Transfermarkt (principal «${principal}»; secundaria «${enLinea}», ${url}, consultado ${hoy}) + línea ${linea} según ${r[c('fuente')]}`);
      continue;
    }
    rep.pendientes.push(`${caso.club} · ${caso.nombre} (${linea}): ${detalle}${caso.promiedos ? `; Promiedos «${caso.promiedos}»` : ''}`);
  }
  if (aplicar) for (const a of archivos) if (a.cambios) fs.writeFileSync(a.abs, a.rows.filter(r => r.some(x => x.trim())).map(r => r.map(q).join(',')).join('\n') + '\n');
  const sec = (t, l) => `\n### ${t} (${l.length})\n` + (l.length ? l.map(x => '- ' + x).join('\n') : '- —') + '\n';
  const md = `## Revisión de choques de línea (${casos.length} casos) · ${hoy}\n\nCriterio, en orden: a) principal de TM dentro de la línea del CSV → se asigna; b) TM principal + Promiedos coinciden en otra línea → se cambia la línea; c) secundario de TM dentro de la línea → se asigna; si no, pendiente.\n`
    + sec('1) Asignados (principal o secundaria de TM dentro de la línea)', rep.asignados) + sec('2) Cambio de línea (dos fuentes coinciden)', rep.cambiaLinea) + sec('3) Pendientes (sin segunda fuente)', rep.pendientes);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(md);
}
main().catch(e => { console.error(e.message); process.exit(1); });
