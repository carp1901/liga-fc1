// Vuelve las medias a la escala real (pedido del dueño, 22/12/2026): saca el +10 que se había sumado a Primera, Primera Nacional y Uruguay.
//
//   node tools/quitar-mas10.js            → muestra qué cambiaría
//   node tools/quitar-mas10.js --aplicar  → corrige los CSV (una sola vez: queda anotado en planteles/escala-medias.json)
//
// - Argentina (Primera y Primera Nacional) y Uruguay: rating −10 y ajuste_rating = 0. En la Primera uruguaya, 112 fichas de relleno figuraban
//   con ajuste 0 pero se habían estimado con la mediana de su club ya aumentada, así que también bajan 10 (y su rating_base con ellas).
// - Clubes extranjeros de Libertadores y Sudamericana: su media se calibró contra la Primera ya aumentada (tools/media-por-valor.js): bajan 10.
// - Atributos cargados a mano: bajan lo mismo, para que coincidan con la media. Los reflejos de un jugador de campo (15) no se tocan.
// - B Metropolitana, Federal A, Primera C y Promocional nunca tuvieron el aumento: no cambian.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { CSV_FILES } = require('./regenerar-planteles.js'), { editar } = require('./csv-celdas.js');
const MARCA = path.join(ROOT, 'planteles', 'escala-medias.json'), APLICAR = process.argv.includes('--aplicar');
const AUMENTADOS = f => /primera-2026\.csv$|primera-nacional-2026\/|uruguay-(primera|segunda)-2026\/|planteles\/(libertadores|sudamericana)\//.test(f);
const ATR = ['pas', 'ctl', 'reg', 'rem', 'des', 'mar', 'ant', 'ref'];
module.exports = { AUMENTADOS };
if (require.main !== module) return;
if (fs.existsSync(MARCA)) { console.log('Las medias ya están en la escala real (' + path.relative(ROOT, MARCA) + '): no hay nada que hacer.'); process.exit(0); }
const clubes = new Set(), res = {};
for (const f of CSV_FILES.filter(AUMENTADOS)) {
  let n = 0;
  editar(path.join(ROOT, f), x => {
    const r = Number(x.get('rating')); if (!Number.isFinite(r)) throw Error(f + ': media inválida en ' + x.get('nombre'));
    n++; clubes.add(x.get('club_id')); x.set('rating', r - 10);
    if (x.tiene('ajuste_rating')) { x.set('rating_base', r - 10); x.set('ajuste_rating', 0); }
    for (const a of ATR) { const v = x.get(a); if (v === '' || (a === 'ref' && x.get('posicion') !== 'POR')) continue; x.set(a, Math.max(15, Number(v) - 10)); }
  }, { escribir: APLICAR });
  res[f] = n; console.log(f + ': ' + n + ' fichas −10');
}
if (APLICAR) fs.writeFileSync(MARCA, JSON.stringify({ escala: 'real', desde: '2026-12-22', nota: 'Medias sin el +10. Aplicado una sola vez por tools/quitar-mas10.js; no volver a sumarlo.', fichas: res, clubes: [...clubes].sort() }, null, 1) + '\n');
console.log(APLICAR ? 'Aplicado. Falta: node tools/regenerar-planteles.js' : 'Sin cambios (usar --aplicar).');
