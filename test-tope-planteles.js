// Tope de 32 jugadores por plantel cargado (pedido del dueño, 03/12/2026; tools/recorte-32.js). node test-tope-planteles.js
'use strict';
const S = require('./public/squads.json'), { recortar, MAX } = require('./tools/recorte-32.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const largos = Object.entries(S).filter(([, v]) => v.length > MAX).map(([k, v]) => k + ' ' + v.length);
ok(!largos.length, 'ningún plantel cargado supera los ' + MAX + ' jugadores' + (largos.length ? ': ' + largos.join(', ') : ''));
// el recorte respeta cupos: un plantel de 40 con 6 arqueros queda en 32 con 4 arqueros y los mínimos por puesto
const L = [...Array(6)].map((_, i) => ({ pos: 'POR', rating: 60 + i })).concat([...Array(12)].map((_, i) => ({ pos: 'DEF', rating: 55 + i })), [...Array(12)].map((_, i) => ({ pos: 'MED', rating: 70 + i })), [...Array(10)].map((_, i) => ({ pos: 'DEL', rating: 50 + i })));
const f = recortar(L), q = L.filter((_, i) => !f.has(i)), n = p => q.filter(j => j.pos == p).length;
ok(q.length == 32 && n('POR') == 4 && n('DEF') >= 9 && n('MED') >= 9 && n('DEL') >= 6, 'recorte de prueba: 32 jugadores, 4 arqueros y cupos mínimos (' + ['POR', 'DEF', 'MED', 'DEL'].map(p => p + ' ' + n(p)).join(', ') + ')');
ok(recortar(q).size == 0, 'idempotente: un plantel de 32 no se recorta');
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
