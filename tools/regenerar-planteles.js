// Regenera desde cero los archivos que consume el juego (public/squads.json, squads.js y squads-meta.json)
// a partir de TODOS los CSV de planteles, en un orden fijo. Es la única vía de publicación de datos:
// el juego queda igual a los CSV, sin acumular importaciones anteriores.
//
// Uso:
//   node tools/regenerar-planteles.js                 → regenera public/
//   node tools/regenerar-planteles.js --out DIR       → regenera en DIR (no toca public/)
//   node tools/regenerar-planteles.js --snapshots DIR → además guarda en DIR la base previa a cada división
//                                                       (antes-primera-c.json, antes-promocional.json) para los tests runtime
//   --updated-at ISO  fecha de squads-meta.json. Por defecto, la del último commit que tocó planteles/ o el importador;
//                     así dos corridas sobre el mismo commit dan archivos idénticos.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const OUT = path.resolve(arg('--out') || path.join(ROOT, 'public'));
const SNAP = arg('--snapshots') ? path.resolve(arg('--snapshots')) : null;

// Orden fijo de publicación (mismo orden histórico de los workflows).
const PRIMERA_Y_NACIONAL = ['planteles/primera-2026.csv', ...[1, 2, 3, 4, 5, 6].map(n => `planteles/borradores/primera-nacional-2026/bloque${n}.csv`)];
const ETAPAS = [
  { csv: 'planteles/borradores/primera-b-metro-2026/completo.csv' },
  ...[1, 2, 3, 4].map(n => ({ csv: `planteles/borradores/federal-a-2026-tanda-${n}/completo.csv` })),
  { csv: 'planteles/borradores/federal-a-2027-ascensos/completo.csv' },   // Federal A 2027: los 4 ascendidos del Regional Amateur 2026 (Soloascenso)
  { csv: 'planteles/borradores/interior-2027/completo.csv' },   // Los otros 10 finalistas del Regional Amateur 2026: torneos regionales y Argentino del Interior 2027
  { csv: 'planteles/borradores/regional-2026/completo.csv' },   // Regional Amateur 2026: nueve clubes más con plantel publicado; el resto usa uno genérico (data.js)
  ...[1, 2, 3, 4].map(n => ({ csv: `planteles/borradores/primera-c-2026/tanda${n}-inicial.csv`, snapshot: n === 1 ? 'antes-primera-c.json' : null })),
  ...[1, 2].map(n => ({ csv: `planteles/borradores/promocional-amateur-2026/tanda${n}-inicial.csv`, snapshot: n === 1 ? 'antes-promocional.json' : null })),
  { csv: 'planteles/borradores/uruguay-primera-2026/completo.csv', extra: ['--require-uy1-complete'] },   // Uruguay: Primera 2026 (medias estimadas e identificadas)
  { csv: 'planteles/borradores/uruguay-segunda-2026/completo.csv' },   // Uruguay: Segunda 2026, al día con Transfermarkt (tools/uruguay-2027.js)
  { csv: 'planteles/borradores/uruguay-2027-ascensos/completo.csv' },   // Uruguay: Segunda 2027, los 2 ascendidos de la Divisional C (Bella Vista y Bella Italia)
  // Copa Libertadores 2026: los 24 extranjeros (TM + ESPN/Promiedos, media por valor de mercado; tools/plantel-libertadores.js)
  ...['bolivia', 'brasil', 'chile', 'colombia', 'ecuador', 'paraguay', 'peru', 'venezuela'].map(p => ({ csv: `planteles/libertadores/${p}.csv` })),
  // Copa Sudamericana 2026: los 23 extranjeros, mismo método (TM + ESPN/Wikipedia; tools/plantel-libertadores.js --copa sudamericana)
  ...['bolivia', 'brasil', 'chile', 'colombia', 'ecuador', 'paraguay', 'peru', 'venezuela'].map(p => ({ csv: `planteles/sudamericana/${p}.csv` })),
  // Fases previas 2026 de las dos copas: los 23 extranjeros que no llegaron a los grupos, mismo método (--copa previas)
  ...['bolivia', 'brasil', 'chile', 'colombia', 'ecuador', 'paraguay', 'peru', 'venezuela'].map(p => ({ csv: `planteles/previas/${p}.csv` })),
];

// Todos los CSV que alimentan el juego, en orden de publicación (los usa también test-planteles-sync.js).
const CSV_FILES = [...PRIMERA_Y_NACIONAL, ...ETAPAS.map(e => e.csv)];
module.exports = { CSV_FILES };
if (require.main !== module) return;

function updatedAt() {
  const given = arg('--updated-at');
  if (given) { if (isNaN(Date.parse(given))) throw Error('--updated-at inválido: ' + given); return new Date(given).toISOString(); }
  try {
    const iso = execFileSync('git', ['log', '-1', '--format=%cI', '--', 'planteles', 'import-squads.js'], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (iso) return new Date(iso).toISOString();
  } catch (e) { /* sin git */ }
  throw Error('No se pudo determinar la fecha de los datos: usar --updated-at ISO');
}

const env = { ...process.env, SQUADS_OUT_DIR: OUT, SQUADS_UPDATED_AT: updatedAt() };
const run = (csv, extra = []) => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'import-squads.js'), csv, ...extra], { cwd: ROOT, env, encoding: 'utf8' });
  return out.trim().split('\n').pop();
};

fs.mkdirSync(OUT, { recursive: true });
for (const f of ['squads.json', 'squads.js', 'squads-meta.json']) fs.rmSync(path.join(OUT, f), { force: true });
if (SNAP) fs.mkdirSync(SNAP, { recursive: true });

// Primera y Primera Nacional se publican juntas y deben quedar completas (66 clubes).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'planteles-'));
const unido = path.join(tmp, 'planteles-2026.csv');
const partes = PRIMERA_Y_NACIONAL.map((f, i) => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r?\n$/, ''); return i ? s.split(/\r?\n/).slice(1).join('\n') : s; });
fs.writeFileSync(unido, partes.join('\n') + '\n');
try {
  console.log('Primera + Primera Nacional:', run(unido, ['--require-both-divisions']));
  for (const e of ETAPAS) {
    if (SNAP && e.snapshot) fs.copyFileSync(path.join(OUT, 'squads.json'), path.join(SNAP, e.snapshot));
    console.log(e.csv + ':', run(e.csv, e.extra || []));
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
// Si se publicó en public/, squads.js cambió: actualizar su ?v en index.html (UI-02).
if (OUT === path.join(ROOT, 'public')) { const V = require('./versionar-estaticos'), idx = path.join(ROOT, 'public', 'index.html'), html = fs.readFileSync(idx, 'utf8'), next = V.version(html); if (next !== html) { fs.writeFileSync(idx, next); console.log('index.html: ?v actualizado'); } }
