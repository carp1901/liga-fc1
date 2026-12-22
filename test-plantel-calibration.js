'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

function parseCSV(input) {
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(value); value = ''; }
    else if (c === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = ''; }
    else value += c;
  }
  if (value.length || row.length) { row.push(value.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

const source = fs.readFileSync('public/data.js', 'utf8');
const match = source.match(/const ROLE_OFFSETS=\{([\s\S]*?)\n\};/);
assert(match, 'No se encontró ROLE_OFFSETS en public/data.js');
const supported = new Set([...match[1].matchAll(/^\s*([A-Z]+):\{/gm)].map(m => m[1]));
supported.add('POR'); // Perfil base de arquero en PROFILES.

const files = [
  'planteles/primera-2026.csv',
  ...Array.from({ length: 6 }, (_, i) => `planteles/borradores/primera-nacional-2026/bloque${i + 1}.csv`)
];
// Cantidades de los CSV (fuente de verdad, decisión del 27/11/2026). Bloque 1: 156 con Cristo Lozada Echenique (All Boys, D-7).
// Los bloques 2, 4, 5 y 6 ya tenían más filas que las fijadas antes (171/194/164/160); no se veía porque el test fallaba primero en el bloque 1.
// Primera Nacional suma 1038 (E5: −1 por Villalba duplicado), igual que el juego regenerado (test-squads, test-planteles-sync).
const expected = [893, 177, 166, 173, 178, 171, 167]; // 10/12/2026: altas y bajas con Transfermarkt + Promiedos (tools/vigencia-planteles.js, planteles/fuentes/vigencia-2026-12-10.md). Antes: 933, 156, 172, 180, 188, 170, 160 // 03/12/2026: tope de 32 por plantel (tools/recortar-planteles.js; recortados en planteles/recortados-2026.csv). Antes: 1012, 156, 173, 182, 194, 172, 161 // E5: bloque4 −1 (Villalba estaba duplicado en Almirante Brown y Chaco For Ever)
let total = 0;
for (let i = 0; i < files.length; i++) {
  const rows = parseCSV(fs.readFileSync(files[i], 'utf8'));
  const headers = rows.shift().map(x => x.trim().toLowerCase());
  const col = Object.fromEntries(headers.map((h, n) => [h, n]));
  for (const field of ['rating', 'rating_base', 'ajuste_rating', 'rol_especifico']) {
    assert.notEqual(col[field], undefined, files[i] + ': falta columna ' + field);
  }
  const technical = ['pas', 'ctl', 'reg', 'rem', 'des', 'mar', 'ant', 'ref'];
  if (i > 0) for (const field of ['posicion', ...technical]) {
    assert.notEqual(col[field], undefined, files[i] + ': falta columna ' + field);
  }
  const players = rows.filter(r => r.some(x => x.trim()));
  assert.equal(players.length, expected[i], files[i] + ': cantidad de jugadores inesperada');
  for (const [n, r] of players.entries()) {
    const rating = Number(r[col.rating]);
    const base = Number(r[col.rating_base]);
    const adjustment = Number(r[col.ajuste_rating]);
    assert(Number.isFinite(rating) && Number.isFinite(base), files[i] + ' fila ' + (n + 2) + ': rating inválido');
    assert.equal(adjustment, 0, files[i] + ' fila ' + (n + 2) + ': las medias van en escala real, sin el +10 (tools/quitar-mas10.js)');
    assert.equal(rating, base + adjustment, files[i] + ' fila ' + (n + 2) + ': rating no coincide con su base');
    const role = r[col.rol_especifico];
    assert(supported.has(role), files[i] + ' fila ' + (n + 2) + ': rol sin perfil de atributos: ' + role);
    if (i > 0) {
      for (const field of technical) {
        const value = Number(r[col[field]]);
        assert(Number.isInteger(value) && value >= 15 && value <= 99, files[i] + ' fila ' + (n + 2) + ': atributo inválido ' + field + '=' + r[col[field]]);
      }
      if (r[col.posicion] !== 'POR') assert.equal(Number(r[col.ref]), 15, files[i] + ' fila ' + (n + 2) + ': reflejos de jugador de campo deben ser 15');
    }
  }
  total += players.length;
}
console.log('OK: ' + total + ' jugadores; escala real sin aumento y todos los roles específicos tienen perfil de atributos.');
