// Línea y puesto de cada jugador (pedido del dueño: había volantes ofensivos cargados como delanteros): si la ficha trae puesto específico,
// la línea tiene que ser la de ese puesto. Única excepción: los extremos que la fuente carga como volantes (juegan de MD/MI o de extremo
// según la formación), que en Plantel y Mercado se muestran con los delanteros. node test-lineas-puestos.js
'use strict';
const D = require('./public/data'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const mal = [], sin = []; let n = 0;
for (const id of Object.keys(D.TM)) { const s = D.squad(id); for (const x of s) { const r = D.normalizeRole(x.specificRole || ''), g = D.roleGroup(r); if (!g) continue; n++; if (g !== x.p && !(x.p === 'MED' && (r === 'EI' || r === 'ED'))) mal.push(id + ': ' + x.n + ' ' + x.p + '/' + r); }
  const c = p => s.filter(x => x.p === p).length; if (!c('POR') || !c('DEF') || !c('MED') || !c('DEL')) sin.push(id); }
ok(n > 5500 && !mal.length, n + ' fichas con puesto: la línea coincide' + (mal.length ? ' (mal: ' + mal.slice(0, 8).join(', ') + ')' : ''));
ok(!sin.length, 'todos los clubes conservan jugadores en las cuatro líneas' + (sin.length ? ' (' + sin.join(', ') + ')' : ''));
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
