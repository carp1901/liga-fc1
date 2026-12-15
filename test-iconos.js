// Íconos por código (10/12/2026): la interfaz no usa emojis (se ven distinto en cada teléfono y en algunos Android salen
// como cuadraditos); usa los dibujos de public/iconos.js.
'use strict';
const assert = require('assert'), fs = require('fs'), vm = require('vm');
const I = require('./public/iconos.js');
const html = fs.readFileSync('public/index.html', 'utf8');

// 1) Ningún emoji ni bandera emoji en la interfaz (© es texto, no emoji)
const emojis = (html.match(/\p{Extended_Pictographic}|\p{Regional_Indicator}/gu) || []).filter(c => c !== '©');
assert.deepStrictEqual([...new Set(emojis)], [], 'quedan emojis en index.html');

// 2) Todo ico('x') / icoCanvas(cx,'x') que usa la interfaz existe
const usados = new Set([...html.matchAll(/ico\('([a-z]+)'/g), ...html.matchAll(/icoCanvas\(cx,'([a-z]+)'/g)].map(m => m[1]));
const faltan = [...usados].filter(n => !I.nombres.includes(n));
assert.deepStrictEqual(faltan, [], 'íconos usados que no existen');
assert(usados.size >= 40, 'la interfaz usa los íconos (' + usados.size + ')');

// 3) Cada ícono es un SVG válido, sin comillas que rompan el HTML en el que se inserta
for (const n of I.nombres) {
  const s = I.ico(n);
  assert(/^<svg class="ic" viewBox="0 0 24 24"[^>]*aria-hidden="true"[^>]*>(<path d="[^"]+"( fill="[^"]+")?\/>)+<\/svg>$/.test(s), 'SVG inválido: ' + n);
  assert(!s.includes("'"), 'comilla simple en ' + n);
}
assert.strictEqual(I.ico('no-existe'), '');

// 4) Banderas: todas las nacionalidades conocidas del juego tienen bandera dibujada; una desconocida cae en la blanca
const cod = html.match(/NAT_COD=\{([^}]*)\}/);
assert(cod, 'NAT_COD en index.html');
const paises = [...new Set([...cod[1].matchAll(/:'([^']+)'/g)].map(m => m[1]))];
const sinBandera = paises.filter(p => !I.paises.includes(p));
assert.deepStrictEqual(sinBandera, [], 'nacionalidades sin bandera');
for (const p of I.paises) assert(/^<svg class="ic ic-flag" viewBox="0 0 30 20"/.test(I.bandera(p)), 'bandera inválida: ' + p);
assert(I.bandera('Narnia').includes('viewBox="0 0 24 24"'), 'país desconocido → bandera blanca');

// 5) icoCanvas dibuja con Path2D (canvas simulado) y no rompe sin Path2D
const llamadas = [];
const cx = { save() {}, restore() {}, translate() {}, scale() {}, set fillStyle(v) { llamadas.push(v); }, fill(p, r) { llamadas.push(r); } };
globalThis.Path2D = class { constructor(d) { this.d = d; } };
I.icoCanvas(cx, 'choque', 10, 10, 15);
assert(llamadas.length >= 2, 'icoCanvas pinta');
delete globalThis.Path2D;
I.icoCanvas(cx, 'choque', 10, 10, 15); // sin Path2D no hace nada

// 6) El script se carga antes de la interfaz (que usa ico al armar las pantallas)
assert(/<script src="iconos\.js\?v=[a-f0-9]+"><\/script>(<script src="[\w.-]+\?v=[a-f0-9]+"><\/script>)*<script>/.test(html), 'iconos.js se carga antes del script principal');
vm.runInNewContext(fs.readFileSync('public/iconos.js', 'utf8'), { window: {} });

// Los íconos escritos fijos en el HTML (fuera de los scripts) son copias: tienen que coincidir con el dibujo actual
// de iconos.js (al cambiar la pelota, el menú de abajo seguía con la vieja)
const actuales = new Set(I.nombres.map(n => I.ico(n)));
const viejos = (html.match(/<svg class="ic"[\s\S]*?<\/svg>/g) || []).filter(s => !actuales.has(s));
assert.deepStrictEqual(viejos.map(s => s.slice(0, 120)), [], 'hay íconos fijos en index.html que no coinciden con iconos.js');

console.log(`OK: íconos por código — ${usados.size} íconos en uso, ${I.paises.length} banderas, sin emojis en la interfaz`);
