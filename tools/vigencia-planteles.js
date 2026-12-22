// PLA-13: pone al día los planteles con dos fuentes independientes (Transfermarkt y Promiedos), sin inventar.
//   · Baja: el jugador no figura ni en el plantel actual de TM ni en el de Promiedos. Nunca deja un club con menos de
//     20 jugadores ni con menos de 2 arqueros; lo que no se aplica queda en el reporte.
//   · Alta: figura en los dos y no en nuestro CSV, y las dos fuentes coinciden en la línea (POR/DEF/MED/DEL). Se agrega
//     hasta 32 por plantel, en el orden de TM. Dorsal, edad, nacimiento, nacionalidad y pie salen de TM (el dorsal, si TM
//     no lo tiene, de Promiedos; si ninguno, se estima y se rotula). La media es una ESTIMACIÓN PROPIA: mediana de la misma
//     línea en el club (percentil 25 si tiene 20 años o menos), y queda rotulada así en rating_source.
// Solo trabaja con clubes que tienen plantel en las dos fuentes. Lee los cachés que dejan plantel-tm.js (--cache) y
// puestos-fuente.js --fuente promiedos (--cache); no baja nada.
// Uso: node tools/vigencia-planteles.js --cache-tm tm-html.json --cache-prom prom-puestos.json [--aplicar] [--reporte r.md] [--fecha AAAA-MM-DD]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { parseCSV, q, buscar, norm, FUENTES } = require('./puestos-fuente.js');
const { filasTM } = require('./tm-plantel.js');
const { CSV_FILES } = require('./regenerar-planteles.js');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const TM = 'https://www.transfermarkt.com.ar', PROM = 'https://www.promiedos.com.ar';
const MIN = 20, MAX = 32, MIN_POR = 2;
const LINEA_PROM = { Arqueros: 'POR', Defensores: 'DEF', Mediocampistas: 'MED', Delanteros: 'DEL' };
const LINEA_TM_GEN = { Portero: ['POR'], Defensa: ['DEF'], Centrocampista: ['MED'], Delantero: ['DEL'] };
const ROL_POR_DEFECTO = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };
const CODIGO = { Argentina: 'ARG', Uruguay: 'URU', Paraguay: 'PAR', Colombia: 'COL', Chile: 'CHI', Brasil: 'BRA', 'Perú': 'PER', Bolivia: 'BOL', Ecuador: 'ECU', Venezuela: 'VEN', 'España': 'ESP', Italia: 'ITA', 'México': 'MEX', 'Estados Unidos': 'USA' };
const DORSAL_ESTIMADO = 'Estimación propia por posición y orden del plantel; no se encontró dorsal confirmado.';
// B Metro guarda además el plantel repartido en tandas que su test compara: los cambios se replican ahí.
const ESPEJOS = { 'planteles/borradores/primera-b-metro-2026/completo.csv': ['tanda1.csv', 'tanda2.csv', 'tanda3.csv'].map(f => 'planteles/borradores/primera-b-metro-2026/' + f) };

// Cada archivo tiene su forma de rotular una media estimada (y sus tests la exigen): se respeta.
const PREFIJO = f => /federal-a-2026-tanda-[234]/.test(f) ? 'Estimación propia / ' : /primera-c-2026|promocional-amateur-2026/.test(f) ? 'Estimación propia inicial v1; ' : /uruguay-/.test(f) ? 'Estimación propia identificada (no EA): ' : 'Estimación propia: ';
// Primera y Primera Nacional guardan la media como base + ajuste, con ajuste 0 desde el 22/12/2026 (test-plantel-calibration) y la Nacional además los 8
// atributos técnicos: se calculan con la misma función del juego (mkAt de public/data.js) y reflejos 15 en el campo.
const CON_BASE = f => /planteles\/primera-2026\.csv|primera-nacional-2026\//.test(f);
const TECNICOS = ['pas', 'ctl', 'reg', 'rem', 'des', 'mar', 'ant', 'ref'];
let _mkAt = null;
function mkAt(pos, r, key, rol) {
  if (!_mkAt) {
    const vm = require('vm'); let src = fs.readFileSync(path.join(ROOT, 'public/data.js'), 'utf8'); const i = src.lastIndexOf('})(');
    src = src.slice(0, i) + ';globalThis.__x={mkAt,rng,hs};' + src.slice(i);
    const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); _mkAt = ctx.__x;
  }
  return _mkAt.mkAt(pos, r, _mkAt.rng(_mkAt.hs('at|' + key)), rol);
}
function completar(f, v) {
  if (!CON_BASE(f)) return v;
  const r = Number(v.rating); v.rating_base = String(r); v.ajuste_rating = '0';
  if (/primera-nacional-2026\//.test(f)) { const at = mkAt(lineaDe(v.posicion), r, v.club_id + '|' + v.nombre, v.rol_especifico); for (const k of TECNICOS) v[k] = String(k === 'ref' && lineaDe(v.posicion) !== 'POR' ? 15 : at[k]); }
  return v;
}
// Dorsal estimado: primero un número libre del grupo habitual de su línea (mismo criterio que test-bmetro-draft).
const GRUPOS_DORSAL = { POR: [1, 12, 22, 30, 40], DEF: [2, 3, 4, 6, 13, 14, 15, 16, 18, 21, 24, 25], MED: [5, 7, 8, 10, 17, 19, 20, 23, 26, 27, 28, 29, 31], DEL: [9, 11, 32, 33, 34, 35, 36, 37, 38, 39] };
const dorsalLibre = (linea, usados) => String((GRUPOS_DORSAL[linea] || []).find(i => !usados.has(String(i))) || [...Array(99).keys()].map(i => i + 1).find(i => !usados.has(String(i))));
const lineaDe = p => ({ ARQ: 'POR', GK: 'POR' })[p] || p;
const percentil = (xs, p) => { const s = [...xs].sort((a, b) => a - b); if (!s.length) return null; const i = (s.length - 1) * p, a = Math.floor(i); return Math.round(s[a] + (s[Math.ceil(i)] - s[a]) * (i - a)); };

function main() {
  if (process.argv.includes('--completar')) return completarExistentes();
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  const cacheTM = JSON.parse(fs.readFileSync(arg('--cache-tm'), 'utf8')), cacheProm = JSON.parse(fs.readFileSync(arg('--cache-prom'), 'utf8'));
  const mapaTM = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/transfermarkt-clubes.json'), 'utf8'));
  const mapaProm = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/promiedos-clubes.json'), 'utf8'));
  const rep = { bajas: [], altas: [], noBaja: [], noAlta: [], mismo: [], sinFuentes: [], porClub: [], apellido: [], renombres: [] };
  const resolver = process.argv.includes('--resolver-apellido'), renombresPorArchivo = {};

  const plantelTM = club => {
    const ruta = mapaTM[club]; if (!ruta) return null;
    for (const sid of [2026, 2025]) { const url = `${TM}${ruta.replace('/startseite/', '/kader/')}/saison_id/${sid}/plus/1`, l = filasTM(cacheTM[url]); if (l.length) return { url, lista: l }; }
    return null;
  };

  for (const f of CSV_FILES) {
    const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
    const datos = rows.slice(1).filter(r => r.some(x => String(x).trim()));
    const usaARQ = datos.some(r => r[c('posicion')] === 'ARQ'), usaCodigo = datos.filter(r => /^[A-Z]{3}$/.test(r[c('nat')] || '')).length > datos.length / 2;
    const clubes = [...new Set(datos.map(r => r[c('club_id')]))];
    const quitar = new Set(), nuevas = [], renombrar = [];
    for (const club of clubes) {
      const tm = plantelTM(club), pr = mapaProm[club] && cacheProm[mapaProm[club]];
      if (!tm || !pr || !pr.lista || !pr.lista.length) { rep.sinFuentes.push(club); continue; }
      const nuestros = datos.filter(r => r[c('club_id')] === club), urlP = pr.url || PROM + mapaProm[club];
      let n = nuestros.length, por = nuestros.filter(r => lineaDe(r[c('posicion')]) === 'POR').length;
      const cuenta = { club, antes: n, bajas: 0, altas: 0 };
      // Posible mismo jugador con otro nombre (apodo, nombre de pila distinto): misma fecha de nacimiento o mismo apellido
      // entre un «no figura» nuestro y un «nuevo» de TM. No se da de baja ni de alta: queda en el reporte.
      const apellido = s => norm(s).split(' ').pop(), todos = nuestros.map(r => ({ nombre: r[c('nombre')] }));
      const sinFuente = nuestros.filter(r => !buscar(tm.lista, r[c('nombre')]) && !buscar(pr.lista, r[c('nombre')]));
      const nuevosTM = tm.lista.filter(p => !buscar(todos, p.nombre)), mismoR = new Set(), mismoP = new Set();
      const paresApellido = [];
      for (const r of sinFuente) {
        const fr = (c('fecha_nacimiento') >= 0 && r[c('fecha_nacimiento')]) || '';
        // Primero la misma fecha (en todo el plantel nuevo de TM); recién después, el mismo apellido.
        const par = nuevosTM.find(p => !mismoP.has(p) && fr && p.fecha === fr) || nuevosTM.find(p => !mismoP.has(p) && apellido(p.nombre) === apellido(r[c('nombre')]));
        if (!par) {
          // Su par de apellido ya resultó ser otro jugador nuestro (misma fecha): es una persona distinta y no figura en ninguna fuente.
          const otro = resolver && nuevosTM.find(p => mismoP.has(p) && apellido(p.nombre) === apellido(r[c('nombre')]));
          if (otro) { paresApellido.push(r); rep.apellido.push(`${club} · nuestro «${r[c('nombre')]}» / TM «${otro.nombre}»: TM «${otro.nombre}» es otro jugador nuestro (misma fecha de nacimiento): personas distintas`); }
          continue;
        }
        const misma = fr && par.fecha === fr;
        if (resolver && !misma) {
          const d = decidirApellido(r, c, par);
          rep.apellido.push(`${club} · nuestro «${r[c('nombre')]}» / TM «${par.nombre}»: ${d.motivo}`);
          if (!d.mismo) { paresApellido.push(r, par); continue; }
          renombrar.push({ r, par, club, tm, pr });
        }
        mismoR.add(r); mismoP.add(par); rep.mismo.push(`${club} · nuestro «${r[c('nombre')]}» / TM «${par.nombre}»${misma ? ' (misma fecha de nacimiento)' : ' (mismo apellido)'}`);
      }
      // Con --resolver-apellido solo se aplican las bajas y altas de los pares que resultaron ser personas distintas.
      const soloPares = x => !resolver || paresApellido.includes(x);
      // Bajas
      for (const r of nuestros) {
        const nom = r[c('nombre')];
        if (!sinFuente.includes(r) || mismoR.has(r) || !soloPares(r)) continue;
        const esPor = lineaDe(r[c('posicion')]) === 'POR';
        if (n - 1 < MIN) { rep.noBaja.push(`${club} · ${nom}: el plantel quedaría con menos de ${MIN}`); continue; }
        if (esPor && por - 1 < MIN_POR) { rep.noBaja.push(`${club} · ${nom}: el plantel quedaría con menos de ${MIN_POR} arqueros`); continue; }
        quitar.add(r); n--; if (esPor) por--; cuenta.bajas++;
        rep.bajas.push(`${club} · ${nom} (${r[c('posicion')]}, ${r[c('rating')]}) — no figura en ${tm.url} ni en ${urlP}`);
      }
      // Altas
      const quedan = nuestros.filter(r => !quitar.has(r)), nombres = quedan.map(r => ({ nombre: r[c('nombre')] }));
      const dorsales = new Set(quedan.map(r => String(r[c('dorsal')] || '').trim()).filter(Boolean));
      for (const p of tm.lista) {
        if (mismoP.has(p) || buscar(nombres, p.nombre) || !soloPares(p)) continue;
        const pp = buscar(pr.lista, p.nombre);
        if (!pp) { rep.noAlta.push(`${club} · ${p.nombre}: solo en Transfermarkt`); continue; }
        const mTM = FUENTES.transfermarkt.mapa[p.puesto], lineasTM = mTM ? mTM[1] : LINEA_TM_GEN[p.puesto] || [], lineaP = LINEA_PROM[pp.grupo];
        if (!lineaP || !lineasTM.includes(lineaP)) { rep.noAlta.push(`${club} · ${p.nombre}: las fuentes no coinciden en la línea (TM «${p.puesto}», Promiedos «${pp.grupo}»)`); continue; }
        if (n >= MAX) { rep.noAlta.push(`${club} · ${p.nombre}: el plantel ya tiene ${MAX}`); continue; }
        const mP = FUENTES.promiedos.mapa[pp.puesto];
        const rol = mTM && mTM[1].includes(lineaP) ? mTM[0] : mP && mP[1].includes(lineaP) ? mP[0] : ROL_POR_DEFECTO[lineaP];
        const pos = lineaP === 'POR' && usaARQ ? 'ARQ' : lineaP;
        const misma = quedan.filter(r => lineaDe(r[c('posicion')]) === lineaP).map(r => Number(r[c('rating')])).filter(Number.isFinite);
        const todas = quedan.map(r => Number(r[c('rating')])).filter(Number.isFinite);
        const joven = p.edad != null && p.edad <= 20, base = misma.length ? misma : todas, rating = percentil(base, joven ? 0.25 : 0.5);
        let dorsal = p.dorsal, dSrc = `Transfermarkt (${tm.url}, consultado ${hoy})`;
        if (!dorsal || dorsales.has(dorsal)) { dorsal = pp.dorsal; dSrc = `Promiedos (${urlP}, consultado ${hoy})`; }
        if (!dorsal || dorsales.has(dorsal)) { dorsal = dorsalLibre(lineaP, dorsales); dSrc = DORSAL_ESTIMADO; }
        dorsales.add(dorsal);
        const ref = quedan.find(r => lineaDe(r[c('posicion')]) === lineaP && r[c('rol_especifico')] === rol) || quedan.find(r => lineaDe(r[c('posicion')]) === lineaP);
        const fuenteRol = `Transfermarkt «${p.puesto}» (${tm.url}) + Promiedos «${pp.puesto || pp.grupo}» (${urlP}), consultados ${hoy}`;
        const v = {
          club_id: club, nombre: p.nombre, posicion: pos, rating: String(rating), edad: p.edad != null ? String(p.edad) : '', dorsal,
          // rol: en los CSV donde «rol» repite el puesto específico se escribe el puesto; si no, el formato del club (Defensor, DEF…).
          rol: ref ? (ref[c('rol_especifico')] && ref[c('rol')] === ref[c('rol_especifico')] ? rol : ref[c('rol')]) : pos,
          fuente: tm.url, consultado: hoy, pie: p.pie, nat: usaCodigo ? CODIGO[p.nat] || '' : p.nat, fecha_nacimiento: p.fecha, rol_especifico: rol,
          rating_source: `${PREFIJO(f)}${joven ? 'percentil 25' : 'mediana'} de la línea ${lineaP} en el club; alta confirmada por Transfermarkt y Promiedos, sin ficha FM disponible. No es FM ni OVR oficial.`,
          dorsal_source: dSrc, fuente_edad: `${tm.url} (nacimiento ${p.fecha || 'sin dato'}; Promiedos ${pp.fecha || 'sin dato'})`, fuente_rol: fuenteRol,
          nat_source: p.nat ? `Transfermarkt (${tm.url}, consultado ${hoy})` : '', rating_base: String(rating), ajuste_rating: '0',
          fuente_participacion: `Plantel actual en Transfermarkt (${tm.url}) y Promiedos (${urlP}), consultados ${hoy}`,
          pie_source: p.pie ? `Transfermarkt (plantel ${tm.url}, consultado ${hoy})` : '',
        };
        nuevas.push({ despuesDe: quedan[quedan.length - 1], club, v: completar(f, v) });
        nombres.push({ nombre: p.nombre }); n++; if (lineaP === 'POR') por++; cuenta.altas++;
        rep.altas.push(`${club} · ${p.nombre} (${pos}/${rol}, media estimada ${rating}, dorsal ${dorsal}${dSrc === DORSAL_ESTIMADO ? ' estimado' : ''})`);
      }
      cuenta.despues = n; rep.porClub.push(cuenta);
    }
    // Misma persona con otro nombre: toma el nombre de las fuentes y conserva media, atributos y dorsal.
    for (const { r, par, club, tm, pr } of renombrar) {
      const antes = r[c('nombre')], enProm = buscar(pr.lista, par.nombre), cambios = [];
      const nota = `${enProm ? 'Transfermarkt y Promiedos lo nombran' : 'Transfermarkt lo nombra'} «${par.nombre}» (${tm.url}, consultado ${hoy}); antes figuraba como «${antes}». Mismo apellido, edad y línea.`;
      r[c('nombre')] = par.nombre; cambios.push('nombre');
      while (r.length < head.length) r.push('');
      if (c('fecha_nacimiento') >= 0 && !String(r[c('fecha_nacimiento')] || '').trim() && par.fecha) { r[c('fecha_nacimiento')] = par.fecha; cambios.push('nacimiento ' + par.fecha); }
      if (c('pie') >= 0 && !String(r[c('pie')] || '').trim() && par.pie) { r[c('pie')] = par.pie; if (c('pie_source') >= 0) r[c('pie_source')] = `Transfermarkt (plantel ${tm.url}, consultado ${hoy})`; cambios.push('pie ' + par.pie); }
      const col = ['fuente_participacion', 'fuente_edad'].map(c).find(i => i >= 0);
      if (col != null) r[col] = nota + (String(r[col] || '').trim() ? ' ' + r[col] : '');
      (renombresPorArchivo[f] = renombresPorArchivo[f] || []).push({ club, antes, despues: par.nombre });
      rep.renombres.push(`${club} · «${antes}» pasa a «${par.nombre}» (${cambios.join(', ')}; media ${r[c('rating')]} sin cambios)`);
    }
    if (!aplicar || (!quitar.size && !nuevas.length && !renombrar.length)) continue;
    const fila = v => head.map(k => q(v[k] != null ? String(v[k]) : ''));
    // Las altas van al final del bloque de su club, para no desordenar el archivo.
    const salida = [head.map(q).join(',')];
    for (const r of rows.slice(1)) {
      if (!r.some(x => String(x).trim())) continue;
      if (!quitar.has(r)) salida.push(r.map(q).join(','));
      const club = r[c('club_id')], ultimo = datos.filter(x => x[c('club_id')] === club).pop();
      if (r === ultimo) for (const a of nuevas.filter(x => x.club === club)) salida.push(fila(a.v).join(','));
    }
    fs.writeFileSync(abs, salida.join('\n') + '\n');
    for (const e of ESPEJOS[f] || []) espejo(path.join(ROOT, e), quitar, nuevas, head, c, renombresPorArchivo[f] || []);
  }
  if (resolver) {
    const lista = (t, xs) => `\n### ${t} (${xs.length})\n` + (xs.length ? xs.map(x => '- ' + x).join('\n') : '- ninguno') + '\n';
    const md = `## Pares «mismo apellido»: decisión · ${hoy}\n\nCriterio del dueño: si las dos fechas de nacimiento se conocen, mandan (distintas = personas distintas). Sin fecha nuestra: misma persona si la edad coincide con la de Transfermarkt (±1 año) y la línea de TM cae en la nuestra; sin edad, si la línea coincide y el nombre es compatible (inicial o nombre contenido). Si es la misma persona, toma el nombre de las fuentes y conserva media, atributos y dorsal. Si son distintas, se aplica el criterio de vigencia: baja del nuestro (no figura en ninguna fuente) y alta del de TM solo si Promiedos también lo tiene en la misma línea, con media estimada.\n`
      + lista('Decisión por par', rep.apellido) + lista('Renombrados (misma persona)', rep.renombres) + lista('Bajas', rep.bajas) + lista('Altas (media estimada)', rep.altas) + lista('Bajas no aplicadas', rep.noBaja) + lista('Altas no aplicadas', rep.noAlta);
    if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
    console.log(`pares: ${rep.apellido.length} · renombrados: ${rep.renombres.length} · bajas: ${rep.bajas.length} · altas: ${rep.altas.length} · no aplicadas: ${rep.noBaja.length + rep.noAlta.length}${aplicar ? '' : ' (en seco)'}`);
    if (process.argv.includes('--detalle')) console.log(md);
    return;
  }

  const tabla = rep.porClub.filter(x => x.bajas || x.altas).map(x => `| ${x.club} | ${x.antes} | ${x.bajas} | ${x.altas} | ${x.despues} |`).join('\n');
  const lista = (t, xs) => `\n### ${t} (${xs.length})\n` + (xs.length ? xs.map(x => '- ' + x).join('\n') : '- ninguno') + '\n';
  const md = `## Vigencia de planteles: Transfermarkt + Promiedos · ${hoy}\n\nBaja: no figura en ninguna de las dos fuentes. Alta: figura en las dos y coinciden en la línea; **la media de cada alta es una estimación propia** (mediana de su línea en el club; percentil 25 si tiene 20 años o menos). Mínimo ${MIN} por plantel y ${MIN_POR} arqueros; máximo ${MAX}.\n\n| Club | Antes | Bajas | Altas | Después |\n|---|---|---|---|---|\n${tabla}\n`
    + lista('Bajas', rep.bajas) + lista('Altas (media estimada)', rep.altas) + lista('Posible mismo jugador con otro nombre (no se toca)', rep.mismo) + lista('Bajas no aplicadas', rep.noBaja) + lista('Altas no aplicadas', rep.noAlta)
    + lista('Clubes sin plantel en alguna de las dos fuentes (no se tocan)', [...new Set(rep.sinFuentes)]);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(`bajas: ${rep.bajas.length} · altas: ${rep.altas.length} · posible mismo: ${rep.mismo.length} · bajas no aplicadas: ${rep.noBaja.length} · altas no aplicadas: ${rep.noAlta.length} · clubes sin las dos fuentes: ${new Set(rep.sinFuentes).size}${aplicar ? '' : ' (en seco)'}`);
}

// Par «mismo apellido» sin la misma fecha de nacimiento: ¿es la misma persona? (criterio del dueño, 10/12/2026)
function decidirApellido(r, c, p) {
  const fr = String((c('fecha_nacimiento') >= 0 && r[c('fecha_nacimiento')]) || '').trim();
  if (fr && p.fecha) return { mismo: false, motivo: `fechas distintas (${fr} / ${p.fecha}): personas distintas` };
  const mTM = FUENTES.transfermarkt.mapa[p.puesto], lineasTM = mTM ? mTM[1] : LINEA_TM_GEN[p.puesto] || [];
  const linea = lineaDe(r[c('posicion')]), lineaOk = lineasTM.includes(linea);
  const edad = Number(String(r[c('edad')] || '').trim()) || null;
  if (edad != null && p.edad != null) {
    const ok = Math.abs(edad - p.edad) <= 1 && lineaOk;
    return { mismo: ok, motivo: `sin fecha nuestra; edad ${edad} / ${p.edad}, línea ${linea} / TM «${p.puesto || 'sin puesto'}»: ${ok ? 'misma persona' : 'personas distintas'}` };
  }
  // Sin edad: alcanza la línea si el nombre es compatible (la inicial o el nombre nuestro aparece entre los de TM).
  const nuestros = norm(r[c('nombre')]).replace(/\./g, '').split(' ').slice(0, -1), suyos = norm(p.nombre).split(' ').slice(0, -1);
  const compatible = nuestros.length > 0 && nuestros.every(t => suyos.some(s => t.length === 1 ? s.startsWith(t) : s === t));
  const ok = lineaOk && compatible;
  return { mismo: ok, motivo: `sin fecha ni edad nuestra; línea ${linea} / TM «${p.puesto || 'sin puesto'}», nombre ${compatible ? 'compatible' : 'distinto'}: ${ok ? 'misma persona' : 'personas distintas'}` };
}

// Replica en un archivo «tanda» los cambios hechos en el completo (mismo club, columnas por nombre).
function espejo(abs, quitar, nuevas, headC, cC, renombres = []) {
  const rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
  const clave = r => r[c('club_id')] + '|' + r[c('nombre')], fuera = new Set([...quitar].map(r => r[cC('club_id')] + '|' + r[cC('nombre')]));
  const clubes = new Set(rows.slice(1).map(r => r[c('club_id')]));
  const salida = [head.map(q).join(',')], datos = rows.slice(1).filter(r => r.some(x => String(x).trim()));
  let renombrados = 0;
  for (const r of datos) {
    const rn = renombres.find(x => x.club === r[c('club_id')] && x.antes === r[c('nombre')]);
    if (rn) { r[c('nombre')] = rn.despues; renombrados++; }
    if (!fuera.has(clave(r))) salida.push(r.map(q).join(','));
    const club = r[c('club_id')];
    if (r === datos.filter(x => x[c('club_id')] === club).pop()) for (const a of nuevas.filter(x => x.club === club)) salida.push(head.map(k => q(a.v[k] != null ? String(a.v[k]) : '')).join(','));
  }
  if (renombrados || [...clubes].some(cl => nuevas.some(a => a.club === cl)) || datos.some(r => fuera.has(clave(r)))) fs.writeFileSync(abs, salida.join('\n') + '\n');
}

// Rehace los dorsales estimados de las altas (y los que quedaron fuera del grupo de su línea) con el grupo de su línea (sin repetir dentro del club) y replica en las tandas.
function dorsalesEstimados(f) {
  const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k), cambios = {};
  const datos = rows.slice(1).filter(r => r.some(x => String(x).trim()));
  for (const r of datos) {
    if (r[c('dorsal_source')] !== DORSAL_ESTIMADO) continue;
    const alta = /alta confirmada por Transfermarkt y Promiedos/.test(r[c('rating_source')] || '');
    // Fuera de las altas, solo se rehace si el dorsal estimado quedó fuera del grupo de su línea (p. ej. tras un cambio de línea).
    if (!alta && (GRUPOS_DORSAL[lineaDe(r[c('posicion')])] || []).includes(Number(r[c('dorsal')]))) continue;
    const club = r[c('club_id')], usados = new Set(datos.filter(x => x !== r && x[c('club_id')] === club).map(x => String(x[c('dorsal')])));
    const d = dorsalLibre(lineaDe(r[c('posicion')]), usados);
    if (d !== r[c('dorsal')]) { r[c('dorsal')] = d; cambios[club + '|' + r[c('nombre')]] = d; }
  }
  if (!Object.keys(cambios).length) return 0;
  fs.writeFileSync(abs, [head, ...datos].map(r => r.map(q).join(',')).join('\n') + '\n');
  for (const e of ESPEJOS[f] || []) {
    const a = path.join(ROOT, e), rr = parseCSV(fs.readFileSync(a, 'utf8')), h = rr[0], k = x => h.indexOf(x);
    const dd = rr.slice(1).filter(r => r.some(x => String(x).trim()));
    for (const x of dd) { const v = cambios[x[k('club_id')] + '|' + x[k('nombre')]]; if (v) x[k('dorsal')] = v; }
    fs.writeFileSync(a, [h, ...dd].map(r => r.map(q).join(',')).join('\n') + '\n');
  }
  return Object.keys(cambios).length;
}

// Aplica completar() a las altas ya cargadas (rating_source «alta confirmada por Transfermarkt y Promiedos»).
function completarExistentes() {
  let n = 0;
  for (const f of CSV_FILES) {
    if (f.includes('primera-b-metro-2026')) n += dorsalesEstimados(f);
    if (!CON_BASE(f)) continue;
    const abs = path.join(ROOT, f), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
    let t = 0;
    for (const r of rows.slice(1)) {
      if (!/alta confirmada por Transfermarkt y Promiedos/.test(r[c('rating_source')] || '')) continue;
      const v = completar(f, Object.fromEntries(head.map((k, i) => [k, r[i] || ''])));
      head.forEach((k, i) => { r[i] = v[k] != null ? v[k] : ''; }); t++;
    }
    if (t) { fs.writeFileSync(abs, rows.filter(r => r.some(x => String(x).trim())).map(r => r.map(q).join(',')).join('\n') + '\n'); n += t; }
  }
  console.log('altas completadas (base y atributos): ' + n);
}

main();
