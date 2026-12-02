// Tope de 32 jugadores por plantel (pedido del dueño, 03/12/2026). Lo usan tools/recortar-planteles.js (CSV argentinos)
// y tools/uruguay-planteles.js (CSV uruguayos). Se recorta a los menos relevantes respetando cupos por puesto.
'use strict';
const MAX = 32, MIN = { POR: 3, DEF: 9, MED: 9, DEL: 6 }, MAX_POR = 4;
// j: {pos:'POR'|'DEF'|'MED'|'DEL', rating, apps, relleno, viejo, edad}
const puntaje = j => (Number(j.rating) || 0) + Math.min(8, (Number(j.apps) || 0) * 0.3) - (j.relleno ? 100 : 0) - (j.viejo ? 20 : 0) - (j.edad != null && j.edad < 20 ? 0.5 : 0);
// Devuelve los índices (de la lista recibida) que salen del plantel.
function recortar(lista) {
  if (lista.length <= MAX) return new Set();
  const fuera = new Set(), cuenta = p => lista.filter((j, i) => !fuera.has(i) && j.pos == p).length, quedan = () => lista.length - fuera.size;
  const orden = lista.map((j, i) => ({ j, i, s: puntaje(j) })).sort((a, b) => a.s - b.s || a.i - b.i);
  // primero, arqueros por encima de 4
  for (const o of orden) { if (quedan() <= MAX) break; if (o.j.pos == 'POR' && cuenta('POR') > MAX_POR) fuera.add(o.i); }
  for (const o of orden) { if (quedan() <= MAX) break; if (fuera.has(o.i)) continue; if (cuenta(o.j.pos) <= (MIN[o.j.pos] || 0)) continue; fuera.add(o.i); }
  return fuera;
}
module.exports = { MAX, MIN, MAX_POR, puntaje, recortar };
