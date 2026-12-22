// Ajuste de nivel por cambio de categoría (planteles/ajustes-2027.csv): puntos que se suman a la media de todo el plantel.
// Los CSV de planteles conservan la media original; import-squads.js aplica el ajuste al publicar.
'use strict';
const fs = require('fs'), path = require('path');
const [, ...filas] = fs.readFileSync(path.join(__dirname, '..', 'planteles', 'ajustes-2027.csv'), 'utf8').trim().split(/\r?\n/);
const MOVIDOS = filas.map(l => { const [id, desde, hasta, n] = l.split(','); if (!id || !Number.isInteger(Number(n))) throw Error('planteles/ajustes-2027.csv: fila inválida «' + l + '»'); return { id, desde, hasta, ajuste: Number(n) }; });
const AJUSTE = Object.fromEntries(MOVIDOS.map(m => [m.id, m.ajuste]));
const ajustar = (id, media, min = 1) => Math.max(min, Math.min(99, Math.round(media) + (AJUSTE[id] || 0)));
module.exports = { MOVIDOS, AJUSTE, ajustar };
