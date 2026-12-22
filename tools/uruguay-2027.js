// Pone al día los planteles uruguayos para la temporada 2027 (22/12/2026). Se aplica una sola vez;
// para rehacerlo hay que restaurar antes los CSV de origen (git checkout) y borrar el de los ascendidos.
//   1) Mercado: bajas, pases y altas confirmados (planteles/fuentes/uruguay-mercado-2027.csv).
//   2) Segunda 2026: compara cada club con su plantel de Transfermarkt (planteles/fuentes/uruguay-segunda-tm-2026-12-22.json).
//      Entran los que faltan; salen los «Juvenil» de relleno y los que no están en Transfermarkt ni en la lista del dueño.
//      Los de la lista del dueño se respetan. Mínimos por línea y máximo de 32 como en el resto del juego.
//   3) Clubes sin página en Transfermarkt: los nombres de planteles/fuentes/uruguay-segunda-2027.csv reemplazan a los «Juvenil».
//   4) Ascendidos de la Divisional C (Bella Vista y Bella Italia): plantel nuevo en planteles/borradores/uruguay-2027-ascensos/.
// Medias de las altas: el mismo método de tools/uruguay-planteles.js (estimar), sobre la mediana del club. Siempre identificadas como estimación.
//
// Uso: node tools/uruguay-2027.js [--tm tm.json]   (--tm: páginas bajadas de Transfermarkt, para rehacer el resumen de fuentes)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), R = f => path.join(ROOT, f), HOY = '2026-12-22', ANIO = '2025';   // saison_id 2025 = año calendario 2026 en Uruguay
const { parseCSV, buscar, norm, FUENTES } = require('./puestos-fuente.js'), { filasTM } = require('./tm-plantel.js'), { recortar } = require('./recorte-32.js'), { estimar, clubBase } = require('./uruguay-planteles.js');
const F1 = 'planteles/borradores/uruguay-primera-2026/completo.csv', F2 = 'planteles/borradores/uruguay-segunda-2026/completo.csv', F3 = 'planteles/borradores/uruguay-2027-ascensos/completo.csv', FA = 'planteles/primera-2026.csv';
const FTM = 'planteles/fuentes/uruguay-segunda-tm-2026-12-22.json', FSOFA = 'planteles/fuentes/uruguay-segunda-2027.csv', FMER = 'planteles/fuentes/uruguay-mercado-2027.csv';
const MIN = { POR: 3, DEF: 6, MED: 6, DEL: 4 }, TOTAL = 22, ROL = { POR: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' }, ROT = { POR: 'ARQ', DEF: 'DEF', MED: 'MED', DEL: 'DEL' };
const NUEVOS = { uy_bellavista: 43, uy_bellaitalia: 42 }, MISMO = { 'Michel Silveira': 'Stiwar Silveira' };   // Stiwar Michel Silveira
const EST = 'Estimación propia identificada (no EA): nivel del club, puesto y edad', JUV = 'Estimación propia identificada (no EA) · relleno del juego: juvenil sin dato real (se reemplaza cuando haya un plantel verificado)';
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const q = v => { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const leer = f => { const x = parseCSV(fs.readFileSync(R(f), 'utf8')), H = x[0]; return { H, filas: x.slice(1).filter(r => r[0]).map(r => Object.fromEntries(H.map((k, i) => [k, r[i] || '']))) }; };
const escribir = (f, t) => { fs.mkdirSync(path.dirname(R(f)), { recursive: true }); fs.writeFileSync(R(f), [t.H.join(','), ...t.filas.map(r => t.H.map(k => q(r[k])).join(','))].join('\n') + '\n'); };
if (fs.existsSync(R(F3))) { console.log('Ya está aplicado (' + F3 + ' existe). No se cambió nada.'); process.exit(0); }
const P = leer(F1), S = leer(F2), A = leer(FA), N = { H: S.H, filas: [] }, tablas = [P, S, A, N];
const rutas = JSON.parse(fs.readFileSync(R('planteles/fuentes/transfermarkt-clubes.json'), 'utf8')), urlTM = id => 'https://www.transfermarkt.com.ar' + rutas[id].replace('/startseite/', '/kader/') + '/saison_id/' + ANIO + '/plus/1';
const segunda = [...new Set(S.filas.map(r => r.club_id))], rep = [], juvenil = r => /^Juvenil \(/.test(r.nombre), delDuenio = r => /lista provista por el dueño/i.test(r.fuente + r.rating_source);
if (arg('--tm')) {
  const c = JSON.parse(fs.readFileSync(arg('--tm'), 'utf8')), o = {};
  for (const id of [...segunda, ...Object.keys(NUEVOS)]) { const t = rutas[id] && c[urlTM(id)] ? filasTM(c[urlTM(id)]) : []; if (t.length >= 11) o[id] = { url: urlTM(id), consultado: HOY, plantel: t.map(({ valor, perfil, ...p }) => p) }; }
  fs.writeFileSync(R(FTM), '{\n' + Object.entries(o).map(([k, v]) => ' ' + JSON.stringify(k) + ': {"url": ' + JSON.stringify(v.url) + ', "consultado": "' + v.consultado + '", "plantel": [\n  ' + v.plantel.map(p => JSON.stringify(p)).join(',\n  ') + '\n ]}').join(',\n') + '\n}\n');
}
const TM = JSON.parse(fs.readFileSync(R(FTM), 'utf8')), MAPA = FUENTES.transfermarkt.mapa, GEN = { Defensa: 'DEF', Centrocampista: 'MED', Delantero: 'DEL' };
const puestoTM = p => { const m = MAPA[p.puesto]; if (!m) return { pos: GEN[p.puesto] || null, rol: '' }; return { rol: m[0], pos: /^E[DI]$/.test(m[0]) ? 'DEL' : m[1][0] }; };
const delClub = (t, id) => t.filas.filter(r => r.club_id === id), dorsal = (g, pedido) => { const u = new Set(g.map(r => Number(r.dorsal))); if (pedido && !u.has(Number(pedido))) return Number(pedido); for (let n = 2; n < 100; n++) if (!u.has(n)) return n; };
const mediana = v => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const todos = () => tablas.flatMap(t => t.filas);
const enOtro = (id, nombre, fecha) => todos().find(r => r.club_id !== id && norm(r.nombre) === norm(nombre) && (!fecha || !r.fecha_nacimiento || r.fecha_nacimiento === fecha));
function fila(id, g, j, base) {   // j: {nombre,pos,rol,edad,fecha,nat,pie,dorsal,fuente,titular,media}
  const nota = estimar({ nombre: j.nombre, edad: j.edad == null || j.edad === '' ? null : Number(j.edad), intl: '', cap: false, ext: false }, base, null) + (j.titular ? 2 : 0), r = j.media || nota, dor = dorsal(g, j.dorsal);
  return { club_id: id, nombre: j.nombre, posicion: j.pos, rating: r, edad: j.edad == null ? '' : j.edad, dorsal: dor, rol: ROL[j.pos], fuente: j.fuente, consultado: HOY, pie: j.pie || '', nat: j.nat || '', fecha_nacimiento: j.fecha || '', rol_especifico: j.pos === 'POR' ? 'POR' : j.rol || '',
    rating_source: EST + (j.titular ? ' · titular 2026' : ''), dorsal_source: j.dorsal && Number(j.dorsal) === dor ? j.fuente : 'Asignado internamente', fuente_edad: j.edad ? j.fuente : '', fuente_rol: j.fuente, nat_source: j.nat ? j.fuente : '', rating_base: r, ajuste_rating: 0, pie_source: j.pie ? j.fuente : '' };
}
const sacar = (t, r) => t.filas.splice(t.filas.indexOf(r), 1), poner = (t, f) => { const i = t.filas.map(r => r.club_id).lastIndexOf(f.club_id); t.filas.splice(i < 0 ? t.filas.length : i + 1, 0, f); };
const tablaDe = id => tablas.find(t => t.filas.some(r => r.club_id === id)), baseDe = id => mediana(delClub(tablaDe(id), id).filter(r => !juvenil(r)).map(r => Number(r.rating)));

// 1) Mercado confirmado
for (const m of leer(FMER).filas) {
  const t = tablaDe(m.club_id), g = delClub(t, m.club_id), r = g.find(x => norm(x.nombre) === norm(m.nombre)) || (m.movimiento === 'alta' ? null : buscar(g, m.nombre));
  if (m.movimiento === 'baja') { if (r) { sacar(t, r); rep.push(['baja', m.club_id, r.nombre, m.detalle]); } }
  else if (m.movimiento === 'pase') {
    if (!r) continue;
    const d = tablaDe(m.hacia), gd = delClub(d, m.hacia); sacar(t, r);
    const f = { ...Object.fromEntries(d.H.map(k => [k, ''])), ...Object.fromEntries(d.H.filter(k => r[k] != null).map(k => [k, r[k]])), club_id: m.hacia, fuente: m.fuente, consultado: HOY }, n = dorsal(gd, r.dorsal);
    if (n !== Number(r.dorsal)) { f.dorsal = n; f.dorsal_source = 'Asignado internamente'; }
    if (/^uy_/.test(m.hacia) && !/Estimación propia identificada/.test(f.rating_source)) f.rating_source = 'Estimación propia identificada (no EA): conserva la media que tenía en ' + m.club_id + ' (' + (r.rating_source || 'sin fuente') + ')';
    poner(d, f); rep.push(['pase', m.club_id + ' → ' + m.hacia, r.nombre, m.detalle]);
  } else if (!r) { poner(t, fila(m.club_id, g, { nombre: m.nombre, pos: m.posicion, rol: m.rol_especifico, edad: m.edad, fecha: m.fecha_nacimiento, nat: m.nat, fuente: m.fuente }, baseDe(m.club_id))); rep.push(['alta', m.club_id, m.nombre, m.detalle]); }
}

// Facundo Alvez de Cerro Largo tenía la fecha de nacimiento del Facundo Álvez de Peñarol: son dos jugadores distintos.
{ const r = delClub(P, 'uy_cerrolargo').find(x => x.nombre === 'Facundo Alvez'), u = 'Transfermarkt (' + urlTM('uy_cerrolargo') + ', consultado ' + HOY + ')'; if (r) { Object.assign(r, { fecha_nacimiento: '2006-10-28', edad: 20, rol_especifico: 'LD', fuente_edad: u, fuente_rol: u }); rep.push(['corrección', 'uy_cerrolargo', r.nombre, 'fecha de nacimiento 28/10/2006 y puesto LD']); } }

// 2 y 3) Segunda 2026
const sofa = leer(FSOFA).filas, seFue = leer(FMER).filas.filter(m => m.movimiento !== 'alta');
for (const id of segunda) {
  const tm = TM[id], base = baseDe(id), nuevos = [];
  delClub(S, id).forEach(r => { const d = r.nombre.split(' '); if (d[0] === d[1]) r.nombre = d.slice(1).join(' '); });   // «Douglas Douglas Jardel»
  if (tm) for (const p of tm.plantel) {
    const g = delClub(S, id), r = g.find(x => norm(x.nombre) === norm(MISMO[p.nombre] || p.nombre)) || buscar(g.filter(x => !juvenil(x)), MISMO[p.nombre] || p.nombre), { pos, rol } = puestoTM(p);
    if (r) {   // ya está: se completa lo que falta
      if (!r.edad && p.edad) { r.edad = p.edad; r.fecha_nacimiento = p.fecha; r.fuente_edad = `Transfermarkt (${tm.url}, consultado ${tm.consultado})`; }
      if (!r.rol_especifico && rol && MAPA[p.puesto][1].includes(r.posicion)) { r.rol_especifico = rol; r.fuente_rol = `Transfermarkt (puesto «${p.puesto}», ${tm.url}, consultado ${tm.consultado})`; }
      continue;
    }
    if (seFue.some(m => m.club_id === id && buscar([p], m.nombre))) continue;   // Transfermarkt todavía no cargó la baja
    if (!pos) { rep.push(['sin puesto', id, p.nombre, p.puesto]); continue; }
    const otro = enOtro(id, p.nombre, p.fecha); if (otro) { rep.push(['ya está en otro club', id, p.nombre, otro.club_id]); continue; }
    nuevos.push({ nombre: p.nombre, pos, rol, edad: p.edad, fecha: p.fecha, nat: p.nat, pie: p.pie, dorsal: p.dorsal, fuente: tm.url });
  } else for (const p of sofa.filter(x => x.club_id === id)) {
    const g = delClub(S, id); if (buscar(g.filter(x => !juvenil(x)), p.nombre)) continue;
    const otro = enOtro(id, p.nombre); if (otro) { rep.push(['ya está en otro club', id, p.nombre, otro.club_id]); continue; }
    nuevos.push({ nombre: p.nombre, pos: p.posicion, rol: p.rol_especifico, edad: p.edad, nat: p.nat, titular: p.titular === '1', fuente: p.fuente });
  }
  nuevos.forEach(j => { poner(S, fila(id, delClub(S, id), j, base)); rep.push(['alta', id, j.nombre, j.pos + (j.rol ? ' ' + j.rol : '')]); });
  const cuenta = p => delClub(S, id).filter(r => r.posicion === p).length;
  for (const r of delClub(S, id).filter(juvenil)) if (cuenta(r.posicion) > MIN[r.posicion] && delClub(S, id).length > TOTAL) { sacar(S, r); rep.push(['juvenil', id, r.nombre, 'reemplazado por un jugador real']); }
  if (tm) for (const r of delClub(S, id)) if (!juvenil(r) && !delDuenio(r) && !tm.plantel.some(p => norm(MISMO[p.nombre] || '') === norm(r.nombre)) && !buscar(tm.plantel, r.nombre) && !/transfermarkt\.com|sofascore|elobservador/.test(r.fuente) && cuenta(r.posicion) > MIN[r.posicion] && delClub(S, id).length > TOTAL) { sacar(S, r); rep.push(['baja', id, r.nombre, 'no figura en Transfermarkt ni en la lista del dueño']); }
}

// 4) Ascendidos de la C
for (const [id, nivel] of Object.entries(NUEVOS)) {
  const base = clubBase(nivel), tm = TM[id], lista = sofa.filter(x => x.club_id === id);
  for (const p of lista) {
    const otro = enOtro(id, p.nombre), t = tm && buscar(tm.plantel, p.nombre); if (otro) rep.push(['mismo nombre en otro club', id, p.nombre, otro.club_id]);
    N.filas.push(fila(id, delClub(N, id), { nombre: p.nombre, pos: p.posicion, rol: p.rol_especifico || (t ? puestoTM(t).rol : ''), edad: p.edad || (t && t.edad) || null, fecha: t ? t.fecha : '', nat: p.nat || (t ? t.nat : ''), pie: t ? t.pie : '', titular: p.titular === '1', fuente: p.fuente }, base));
  }
  for (const pos of Object.keys(MIN)) for (let k = 1; delClub(N, id).filter(r => r.posicion === pos).length < MIN[pos]; k++) { const j = fila(id, delClub(N, id), { nombre: `Juvenil (${ROT[pos]}) ${k}`, pos, edad: 19, fuente: 'Relleno del juego' }, base - 4); j.rating_source = JUV; N.filas.push(j); }
}

// Máximo de 32 (tools/recorte-32.js) y salida
for (const t of [P, S, N]) for (const id of [...new Set(t.filas.map(r => r.club_id))]) { const g = delClub(t, id), f = recortar(g.map(r => ({ pos: r.posicion, rating: Number(r.rating) + (delDuenio(r) ? 10 : 0), apps: r.rating_apps_2026, relleno: juvenil(r), edad: r.edad === '' ? null : Number(r.edad) }))); [...f].map(i => g[i]).forEach(r => { sacar(t, r); rep.push(['recorte 32', id, r.nombre, 'media ' + r.rating]); }); }
escribir(F1, P); escribir(F2, S); escribir(F3, N); escribir(FA, A);
if (rep.length) fs.writeFileSync(R('planteles/fuentes/uruguay-actualizacion-2026-12-22.md'), '# Uruguay 2027: cambios de planteles (22/12/2026)\n\nLo genera `tools/uruguay-2027.js`.\n\n| Movimiento | Club | Jugador | Detalle |\n|---|---|---|---|\n' + rep.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n');
const n = {}; rep.forEach(r => n[r[0]] = (n[r[0]] || 0) + 1); console.log(n); if (process.argv.includes('--ver')) rep.forEach(r => console.log(r.join(' · ')));
