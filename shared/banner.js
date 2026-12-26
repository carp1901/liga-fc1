// Banner del perfil: UNA sola validación para el servidor Node (store.js) y el Worker (src/social.mjs).
// Se guarda en perfiles.banner como JSON corto { d, c, n, l }; NULL = el del club favorito.
//   d: diseño de camiseta ('' = el del club) · c: de 2 a 4 colores #rrggbb (solo con d) · n: insignia ('' | 'dt' | 'mm') · l: hasta 3 logros (ids)
'use strict';
const Logros = require('./logros.js');

// Mismos diseños que KITD / KITG de public/index.html (test-banner.js comprueba que no se separen).
const DISENOS = ['plain', 'stripes', 'stripesf', 'hstripes', 'sash', 'hband', 'half', 'v', 'vband', 'lados', 'hombros', 'hstripesf', 'sashi', 'sash2', 'sash3', 'hband2', 'hhalf', 'diagHalf', 'tricolor', 'htri', 'checker', 'dama', 'cross', 'diamond', 'vinv', 'chev', 'v3', 'quadri'];
const INSIGNIAS = ['', 'dt', 'mm'], LOGROS_MAX = 3;
const LOGROS = new Set(Logros.calcular([], {}).map(l => l.id));
const esColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

// → { v: texto para guardar, o null si queda igual al del club } o { error }
function validar(b) {
  if (b === null) return { v: null };
  if (typeof b !== 'object' || Array.isArray(b)) return { error: 'Banner inválido' };
  const d = b.d ?? '', c = b.c ?? [], n = b.n ?? '', l = b.l ?? [];
  if (d !== '' && !DISENOS.includes(d)) return { error: 'Elegí un diseño válido' };
  if (!Array.isArray(c) || (d ? c.length < 2 || c.length > 4 || !c.every(esColor) : c.length)) return { error: 'Elegí colores válidos' };
  if (!INSIGNIAS.includes(n)) return { error: 'Elegí una insignia válida' };
  if (!Array.isArray(l) || l.length > LOGROS_MAX || new Set(l).size !== l.length || !l.every(x => typeof x === 'string' && LOGROS.has(x))) return { error: 'Podés mostrar hasta ' + LOGROS_MAX + ' logros' };
  return { v: d || n || l.length ? JSON.stringify({ d, c: c.map(x => x.toLowerCase()), n, l }) : null };
}
// Texto guardado → banner para mostrar, solo con los logros que la cuenta tiene desbloqueados (logros: salida de Logros.calcular).
function leer(texto, logros) {
  if (!texto) return null;
  let b; try { b = JSON.parse(texto); } catch (e) { return null; }
  if (!b || validar(b).error) return null;
  const ok = new Set((logros || []).filter(x => x.ok).map(x => x.id));
  return { d: b.d || '', c: b.c || [], n: b.n || '', l: (b.l || []).filter(x => ok.has(x)) };
}
module.exports = { DISENOS, INSIGNIAS, LOGROS_MAX, validar, leer };
