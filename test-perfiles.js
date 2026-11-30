// E5 · D-4 y D-5: MP/LIB como MO/DFC en el motor y valoración propia del segundo delantero. node test-perfiles.js
'use strict';
const D = require('./public/data.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
const jug = (rol, base) => { const x = { n: rol, p: 'MED', r: base, specificRole: rol, at: {} }; D.ATTRS.forEach((a, i) => x.at[a] = base - 10 + (i * 7) % 21); return x; };

console.log('== D-4: MP = MO y LIB = DFC (carreras guardadas con los puestos viejos)');
ok(D.roleFit(jug('MP', 60), 'MO') === 2.5, 'un MP encaja como MO exacto (+2,5)');
ok(D.roleFit({ ...jug('LIB', 60), p: 'DEF' }, 'DFC') === 2.5, 'un LIB encaja como DFC exacto (+2,5)');

console.log('\n== D-5: SD = 60 % delantero + 40 % mediapunta');
for (const base of [45, 60, 78]) {
  const x = jug('SD', base), del = D.roleOvr(x, 'DEL'), med = D.roleOvr(x, 'MED'), sd = D.roleOvr(x, 'DEL', 'SD');
  ok(Math.abs(sd - (0.6 * del + 0.4 * med)) < 1e-9, `media ${base}: SD ${sd.toFixed(2)} = 0,6×${del.toFixed(2)} + 0,4×${med.toFixed(2)}`);
}
const w = Object.values(D.PROFILES.DEL.w).reduce((a, b) => a + b, 0) * 0.6 + Object.values(D.PROFILES.MED.w).reduce((a, b) => a + b, 0) * 0.4;
ok(Math.abs(D.roleOvr({ r: 70 }, 'DEL', 'SD') - 70 * w) < 1e-9, 'sin atributos usa la media con los mismos pesos');
ok(D.roleOvr(jug('DC', 60), 'DEL', 'DC') === D.roleOvr(jug('DC', 60), 'DEL'), 'los demás casilleros no cambian (DC usa el perfil de delantero)');
ok(D.roleOvr(jug('MO', 60), 'MED', 'SD') === D.roleOvr(jug('MO', 60), 'MED'), 'el perfil SD solo aplica a un casillero del grupo DEL');

console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
