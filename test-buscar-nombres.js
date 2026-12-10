// PLA-13/16: comparación de nombres contra el plantel de una fuente (tools/puestos-fuente.js · buscar).
// Debe encontrar variantes reales del mismo jugador y no confundir a dos personas distintas. node test-buscar-nombres.js
'use strict';
const assert = require('assert');
const { buscar } = require('./tools/puestos-fuente.js');
const L = [{ nombre: 'Ramiro Funes Mori' }, { nombre: 'Juan Pablo Pérez' }, { nombre: 'Agustín Marchesín' }, { nombre: 'Nicolás Fernández Mercau' }, { nombre: 'Kevin Zenón' }, { nombre: 'Lucas Blondel' }, { nombre: 'Lautaro Blanco' }];
const igual = { 'José Ramiro Funes Mori': 'Ramiro Funes Mori', 'Agustin Marchesin': 'Agustín Marchesín', 'Nicolás Fernández': 'Nicolás Fernández Mercau', 'KEVIN ZENON': 'Kevin Zenón', 'Juan Pablo Pérez Gómez': 'Juan Pablo Pérez' };
for (const [n, esperado] of Object.entries(igual)) assert.equal((buscar(L, n) || {}).nombre, esperado, n);
for (const n of ['Juan Pablo López', 'Lucas Pérez', 'Luciano Blanco Ríos', 'Ramiro Mori Funes López']) assert.equal(buscar(L, n), null, n + ' no debe coincidir');
// Dos candidatos posibles → ninguno.
assert.equal(buscar([{ nombre: 'Lucas Gómez' }, { nombre: 'Lautaro Gómez' }], 'L. Gómez'), null);
console.log('OK: buscar encuentra variantes del mismo nombre y no confunde personas distintas');
