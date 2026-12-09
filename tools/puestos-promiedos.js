// Asigna el puesto exacto (rol_especifico) a jugadores del ascenso usando el plantel de Promiedos.
// Criterio (AUDITORIA_MAESTRA, PLA-05/06): solo se usa el puesto de Promiedos si cae dentro de la línea
// (POR/DEF/MED/DEL) que el CSV ya tiene de otra fuente. «Mediocampista Central» no cuenta como evidencia
// (Promiedos lo usa también como valor por defecto). Los choques de línea no se tocan: van al reporte.
//
// Uso:
//   node tools/puestos-promiedos.js --csv planteles/.../completo.csv --clubes club_id=/team/slug/id,...  [--aplicar] [--reporte archivo.md]
// Sin --aplicar solo muestra lo que cambiaría.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };

function parseCSV(s) { const rows = []; let row = [], v = '', q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c == '"' && s[i + 1] == '"') { v += '"'; i++ } else if (c == '"') q = false; else v += c } else if (c == '"') q = true; else if (c == ',') { row.push(v); v = '' } else if (c == '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = '' } else v += c } if (v || row.length) { row.push(v.replace(/\r$/, '')); rows.push(row) } return rows; }
const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// Puesto de Promiedos → [rol_especifico, líneas en las que es válido]
const MAPA = {
  'Arquero': ['POR', ['POR']],
  'Defensa Central': ['DFC', ['DEF']],
  'Defensa Lateral Derecho': ['LD', ['DEF']],
  'Defensa Lateral Izquierdo': ['LI', ['DEF']],
  'Centrocampista defensivo': ['MCD', ['MED']],
  'Mediocampista Ofensivo': ['MO', ['MED', 'DEL']],
  'Volante Derecho': ['MD', ['MED']],
  'Volante Izquierdo': ['MI', ['MED']],
  'Delantero Derecho': ['ED', ['DEL']],
  'Delantero Izquierdo': ['EI', ['DEL']],
  'Segundo Delantero': ['SD', ['DEL']],
  'Centro Delantero': ['DC', ['DEL']],
};
const SIN_EVIDENCIA = new Set(['', 'Mediocampista Central']);

async function plantel(ruta) {
  const r = await fetch('https://www.promiedos.com.ar' + ruta, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`);
  const m = (await r.text()).match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const d = m && JSON.parse(m[1]).props.pageProps.data;
  if (!d || !d.squad) return null;
  const out = [];
  for (const g of d.squad.groups) for (const row of g.rows) { const o = row.entity.object; if (!o.is_staff) out.push({ nombre: o.name, puesto: o.formation_position || '' }); }
  return out;
}

function buscar(lista, nombre) {
  const n = norm(nombre), exacto = lista.filter(p => norm(p.nombre) === n);
  if (exacto.length === 1) return exacto[0];
  const t = n.split(' '), cand = lista.filter(p => { const u = norm(p.nombre).split(' '); return u[0] === t[0] && u[u.length - 1] === t[t.length - 1]; });
  return cand.length === 1 ? cand[0] : null;
}

async function main() {
  const csv = arg('--csv'), clubes = Object.fromEntries((arg('--clubes') || '').split(',').filter(Boolean).map(x => x.split('=')));
  const aplicar = process.argv.includes('--aplicar'), hoy = arg('--fecha') || new Date().toISOString().slice(0, 10);
  if (!csv || !Object.keys(clubes).length) { console.error('Faltan --csv y --clubes'); process.exit(1); }
  const abs = path.resolve(ROOT, csv), rows = parseCSV(fs.readFileSync(abs, 'utf8')), head = rows[0], c = k => head.indexOf(k);
  for (const k of ['club_id', 'nombre', 'posicion', 'rol_especifico', 'fuente_rol', 'fuente']) if (c(k) < 0) throw new Error(`${csv}: falta la columna ${k}`);
  const rep = { cambios: [], confirmados: 0, choques: [], sinEvidencia: [], noEncontrados: [], sinPlantel: [] };
  for (const [club, ruta] of Object.entries(clubes)) {
    const lista = await plantel(ruta);
    if (!lista) { rep.sinPlantel.push(club); continue; }
    for (const r of rows.slice(1)) {
      if (r[c('club_id')] !== club) continue;
      const p = buscar(lista, r[c('nombre')]), linea = r[c('posicion')], actual = r[c('rol_especifico')];
      if (!p) { rep.noEncontrados.push(`${club} · ${r[c('nombre')]}`); continue; }
      if (SIN_EVIDENCIA.has(p.puesto)) { rep.sinEvidencia.push(`${club} · ${r[c('nombre')]} (${linea}, Promiedos «${p.puesto || 'sin puesto'}»)`); continue; }
      const m = MAPA[p.puesto];
      if (!m || !m[1].includes(linea)) { rep.choques.push(`${club} · ${r[c('nombre')]}: línea ${linea}, Promiedos «${p.puesto}»`); continue; }
      if (m[0] === actual) { rep.confirmados++; continue; }
      rep.cambios.push(`${club} · ${r[c('nombre')]}: ${actual || '—'} → ${m[0]} («${p.puesto}»)`);
      r[c('rol_especifico')] = m[0];
      r[c('fuente_rol')] = `Promiedos (puesto «${p.puesto}», https://www.promiedos.com.ar${ruta}, consultado ${hoy}) + línea ${linea} según ${r[c('fuente')]}`;
    }
  }
  if (aplicar) fs.writeFileSync(abs, rows.filter(r => r.some(x => x.trim())).map(r => r.map(q).join(',')).join('\n') + '\n');
  const sec = (t, l) => `\n### ${t} (${l.length})\n` + (l.length ? l.map(x => '- ' + x).join('\n') : '- —') + '\n';
  const md = `## Puestos desde Promiedos · ${csv}\n\nConfirmados sin cambio: ${rep.confirmados}\n` + sec('Cambios', rep.cambios) + sec('Choque de línea (no se tocan)', rep.choques)
    + sec('Sin evidencia («Mediocampista Central» o vacío)', rep.sinEvidencia) + sec('No encontrados en Promiedos', rep.noEncontrados) + sec('Clubes sin plantel en Promiedos', rep.sinPlantel);
  if (arg('--reporte')) fs.writeFileSync(path.resolve(arg('--reporte')), md);
  console.log(md);
}
main().catch(e => { console.error(e.message); process.exit(1); });
