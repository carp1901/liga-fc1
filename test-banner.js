// Banner del perfil (shared/banner.js): validación, lectura segura y mismos diseños que la pantalla. node test-banner.js
'use strict';
const fs = require('fs'), path = require('path'), B = require('./shared/banner.js'), Logros = require('./shared/logros.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const ids = Logros.calcular([], {}).map(l => l.id), v = x => B.validar(x);

const h = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8');
const kitd = [...h.match(/const KITD=(\[[\s\S]*?\]\]);/)[1].matchAll(/\['(\w+)','/g)].map(x => x[1]);
ok(kitd.length === 28 && JSON.stringify(kitd) === JSON.stringify(B.DISENOS), 'los ' + kitd.length + ' diseños de la pantalla son los que acepta el servidor');
const kitg = h.slice(h.indexOf('const KITG='), h.indexOf('kitCols='));
ok(B.DISENOS.every(d => new RegExp('[{,\\s]' + d + ':').test(kitg)), 'todos los diseños tienen dibujo');

ok(v(null).v === null && v({}).v === null && v({ d: '', c: [], n: '', l: [] }).v === null, 'sin cambios se guarda vacío (el del club)');
const b = { d: 'sash', c: ['#0B2A6B', '#ffffff'], n: 'dt', l: ids.slice(0, 3) };
ok(v(b).v === JSON.stringify({ d: 'sash', c: ['#0b2a6b', '#ffffff'], n: 'dt', l: ids.slice(0, 3) }), 'un banner completo se guarda');
ok(v({ n: 'mm' }).v && v({ l: [ids[0]] }).v, 'se puede sumar solo la insignia o solo logros, con el diseño del club');
ok(v({ ...b, extra: '<script>' }).v === v(b).v, 'los campos de más no se guardan');
const malos = { undefined, texto: 'x', lista: [], numero: 7, 'diseño inventado': { ...b, d: 'x' }, constructor: { ...b, d: 'constructor' }, 'diseño raro': { ...b, d: { a: 1 } }, 'un solo color': { ...b, c: ['#ffffff'] }, 'cinco colores': { ...b, c: Array(5).fill('#ffffff') },
  'color con código': { ...b, c: ['#ffffff', 'red;}body{display:none'] }, 'color corto': { ...b, c: ['#fff', '#000'] }, 'colores sin lista': { ...b, c: '#ffffff' }, 'colores sin diseño': { c: ['#ffffff', '#000000'] }, 'insignia inventada': { ...b, n: 'zz' }, 'cuatro logros': { ...b, l: ids.slice(0, 4) }, 'logro repetido': { ...b, l: [ids[0], ids[0]] }, 'logro inventado': { ...b, l: ['nada'] }, 'logro raro': { ...b, l: [{}] }, 'logros sin lista': { ...b, l: 'abc' } };
for (const k in malos) ok(!!v(malos[k]).error && !('v' in v(malos[k])), 'rechaza: ' + k);

const mios = ids.map((id, i) => ({ id, ok: i === 1 }));
ok(JSON.stringify(B.leer(v(b).v, mios).l) === JSON.stringify([ids[1]]), 'solo se muestran los logros desbloqueados');
ok(B.leer(v(b).v, []).l.length === 0 && B.leer(v(b).v).d === 'sash', 'sin logros queda el resto del banner');
ok([null, '', undefined, '{', 'null', '[]', '7', '{"d":"x"}', '{"d":"sash","c":["a","b"]}'].every(t => B.leer(t, mios) === null), 'un dato guardado roto no se muestra');
let corto = null; try { corto = B.leer('{"d":"sash","c":["#ffffff","#000000"]}', mios); } catch (e) { /* queda null */ }
ok(corto && corto.d === 'sash' && corto.n === '' && corto.l.length === 0, 'un dato guardado sin insignia ni logros se lee igual');

console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK'); process.exit(fails ? 1 : 0);
