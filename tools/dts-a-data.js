// Pasa los técnicos de planteles/fuentes/tecnicos-2026.json (campo dt, ver tools/dts-fuentes.js) a public/data.js,
// entre las marcas /*DTS*/…/*FIN DTS*/: el mapa compacto DTS = {club: 'Nombre'} que usa el ranking de técnicos.
// Uso: node tools/dts-a-data.js
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'planteles/fuentes/tecnicos-2026.json'), 'utf8')).clubes;
const m = Object.fromEntries(Object.entries(c).filter(([, r]) => r.dt).map(([id, r]) => [id, String(r.dt).replace(/\s+/g, ' ').trim()]).sort());
const lin = '/*DTS*/const DTS=' + JSON.stringify(m) + ';/*FIN DTS*/';
const f = path.join(ROOT, 'public/data.js'), s = fs.readFileSync(f, 'utf8');
const nuevo = /\/\*DTS\*\/.*?\/\*FIN DTS\*\//s.test(s) ? s.replace(/\/\*DTS\*\/.*?\/\*FIN DTS\*\//s, () => lin) : s.replace('const TM={};', () => '// Técnicos reales 2026 (tools/dts-a-data.js); sin entrada = club sin DT confirmado.\n' + lin + '\nconst TM={};');
fs.writeFileSync(f, nuevo);
console.log(Object.keys(m).length + ' técnicos');
