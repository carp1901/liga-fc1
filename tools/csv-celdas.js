// Edita celdas sueltas de los CSV de planteles sin reescribir el resto: cada fila conserva sus comillas, orden y saltos de línea,
// así el diff muestra solo los valores que cambiaron. Lo usan las herramientas que corrigen datos en bloque.
'use strict';
const fs = require('fs');

// corta la línea en celdas crudas (con sus comillas): celdas.join(',') === línea
function celdas(linea) { const out = []; let v = '', q = false; for (const c of linea) { if (c === '"') q = !q; if (c === ',' && !q) { out.push(v); v = ''; } else v += c; } out.push(v); return out; }
const valor = c => { c = String(c || ''); return (/^".*"$/s.test(c) ? c.slice(1, -1).replace(/""/g, '"') : c).trim(); };
const crudo = v => { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

// fn(fila) recibe {get(col), set(col, valor), tiene(col)}; devuelve cuántas filas cambiaron. Los CSV no tienen saltos de línea dentro de una celda.
function editar(archivo, fn, { escribir = true } = {}) {
  const txt = fs.readFileSync(archivo, 'utf8'), partes = txt.split(/(\r?\n)/), col = Object.fromEntries(celdas(partes[0]).map((h, i) => [valor(h).toLowerCase(), i]));
  let n = 0;
  for (let i = 2; i < partes.length; i += 2) {
    if (!partes[i].trim()) continue;
    const c = celdas(partes[i]), antes = partes[i];
    fn({ tiene: k => col[k] != null, get: k => col[k] == null ? '' : valor(c[col[k]]), set: (k, v) => { if (col[k] == null) throw Error(archivo + ': no existe la columna ' + k); while (c.length <= col[k]) c.push(''); c[col[k]] = crudo(v); } });
    partes[i] = c.join(','); if (partes[i] !== antes) n++;
  }
  if (n && escribir) fs.writeFileSync(archivo, partes.join(''));
  return n;
}
module.exports = { editar, celdas, valor };
