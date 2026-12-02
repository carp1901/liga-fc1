// Aplica el tope de 32 jugadores por club a los CSV de planteles (tools/recorte-32.js). node tools/recortar-planteles.js
// Las filas que salen se archivan en planteles/recortados-2026.csv (con su CSV de origen) para poder recuperarlas.
// Los CSV uruguayos los arma tools/uruguay-planteles.js, que ya aplica el mismo tope. Idempotente.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { CSV_FILES } = require('./regenerar-planteles.js'), { recortar, MAX } = require('./recorte-32.js');
const ARCH = path.join(ROOT, 'planteles/recortados-2026.csv');
function parseCSV(s) { const rows = []; let row = [], v = '', q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c == '"' && s[i + 1] == '"') { v += '"'; i++ } else if (c == '"') q = false; else v += c } else if (c == '"') q = true; else if (c == ',') { row.push(v); v = '' } else if (c == '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = '' } else v += c } if (v || row.length) { row.push(v.replace(/\r$/, '')); rows.push(row) } return rows; }
const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const POS = { POR: 'POR', ARQ: 'POR', GK: 'POR', DEF: 'DEF', MED: 'MED', DEL: 'DEL' };
const archivo = fs.existsSync(ARCH) ? fs.readFileSync(ARCH, 'utf8').trim().split('\n') : [];
let total = 0;
for (const f of CSV_FILES.filter(x => !/uruguay-/.test(x))) {
  const abs = path.join(ROOT, f), txt = fs.readFileSync(abs, 'utf8'), rows = parseCSV(txt), head = rows.shift(), h = head.map(x => x.trim().toLowerCase()), c = k => h.indexOf(k);
  const datos = rows.filter(r => r.some(x => x.trim())), porClub = {};
  datos.forEach((r, i) => (porClub[r[c('club_id')]] = porClub[r[c('club_id')]] || []).push(i));
  const fuera = new Set();
  for (const [club, idx] of Object.entries(porClub)) {
    if (idx.length <= MAX) continue;
    const lista = idx.map(i => { const r = datos[i]; return { pos: POS[(r[c('posicion')] || '').trim().toUpperCase()] || 'MED', rating: +r[c('rating')], apps: c('rating_apps_2026') >= 0 ? +r[c('rating_apps_2026')] || 0 : 0, edad: r[c('edad')] !== '' ? +r[c('edad')] : null }; });
    const sale = recortar(lista); sale.forEach(k => fuera.add(idx[k]));
    console.log(f + ' · ' + club + ': ' + idx.length + ' → ' + (idx.length - sale.size) + ' (salen ' + [...sale].map(k => datos[idx[k]][c('nombre')]).join(', ') + ')');
  }
  if (!fuera.size) continue;
  total += fuera.size;
  if (!archivo.length) archivo.push(['csv_origen', 'motivo', ...head].map(q).join(','));
  datos.forEach((r, i) => { if (fuera.has(i)) archivo.push([f, 'Tope 32: menor relevancia (media y partidos)', ...r].map(q).join(',')); });
  const resto = datos.filter((_, i) => !fuera.has(i));
  fs.writeFileSync(abs, [head, ...resto].map(r => r.map(q).join(',')).join('\n') + '\n');
}
if (total) fs.writeFileSync(ARCH, archivo.join('\n') + '\n');
console.log(total ? 'Recortados: ' + total + ' jugadores (archivados en planteles/recortados-2026.csv)' : 'Nada para recortar: todos los planteles tienen 32 o menos');
