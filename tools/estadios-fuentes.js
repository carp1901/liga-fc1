// Estadio de cada club del juego, con dos fuentes (sorteo de sede del Mano a mano). Solo lee páginas públicas y escribe un relevamiento; no toca el juego.
//   · Fuente 1, Promiedos: ficha del club (__NEXT_DATA__ → «Estadio» y ciudad).
//   · Fuente 2, Wikipedia en español: ficha del club (campo «estadio»).
// Las direcciones de cada club salen de planteles/fuentes/tecnicos-2026.json y promiedos-clubes.json.
// Un pedido por vez a cada sitio, con pausa y caché local. Si un sitio limita la frecuencia, no se le insiste: el club queda pendiente y se retoma otro día.
//
// Uso: node tools/estadios-fuentes.js --cache DIR [--salida planteles/fuentes/estadios-2026.json]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFile } = require('child_process');
const ROOT = path.join(__dirname, '..'), D = require('../public/data');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const CACHE = arg('--cache'), SALIDA = arg('--salida') || path.join(ROOT, 'planteles/fuentes/estadios-2026.json');
if (!CACHE) { console.error('Falta --cache DIR'); process.exit(1); }
fs.mkdirSync(CACHE, { recursive: true });
const leer = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const DT = leer('planteles/fuentes/tecnicos-2026.json').clubes, PM = leer('planteles/fuentes/promiedos-clubes.json');
const UA = 'ClashFutbolDatos/1.0 (script de datos del juego; consulta puntual) curl';
const PR = 'https://www.promiedos.com.ar', WP = 'https://es.wikipedia.org', dormir = ms => new Promise(r => setTimeout(r, ms)), frenado = {};
async function bajar(url, pausa) {
  const f = path.join(CACHE, crypto.createHash('sha1').update(url).digest('hex') + '.html'), host = new URL(url).host;
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  if (frenado[host]) return null;
  const out = await new Promise(res => execFile('curl', ['-sS', '--max-time', '40', '-A', UA, '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 64 << 20 }, (e, so) => res(so || '\n000')));
  const i = out.lastIndexOf('\n'), code = out.slice(i + 1), body = out.slice(0, i);
  await dormir(pausa);
  if (code === '429' || code === '403') { frenado[host] = 'HTTP ' + code; console.error(host + ' limita la frecuencia (' + code + '): se corta acá'); return null; }
  if (code !== '200') return null;
  fs.writeFileSync(f, body); return body;
}
const limpio = s => String(s || '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>[\s\S]*$/i, '').replace(/\{\{[^{}]*\}\}/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function dePromiedos(h) {
  const g = n => { const m = new RegExp('"name":"' + n + '","value":"((?:[^"\\\\]|\\\\.)*)"').exec(h || ''); return m ? JSON.parse('"' + m[1] + '"').trim() : null; };
  return h ? { estadio: g('Estadio'), ciudad: g('Ciudad'), zona: g('Club de') } : null;
}
function deWikipedia(t) {
  const c = n => { const m = new RegExp('^\\s*\\|\\s*' + n + '\\s*=[ \\t]*(.*)$', 'im').exec(t || ''); return m ? limpio(m[1]) || null : null; };
  return t ? { estadio: c('estadio'), otro: c('otro_estadio') || c('otro estadio') || c('otro complejo'), ubicacion: c('ubicaci[oó]n') } : null;
}
(async () => {
  const ids = D.DIVS.flatMap(d => d.teams.map(t => t.id)), R = {};
  ids.forEach(id => { R[id] = { club: D.TM[id].name }; });
  await Promise.all([
    (async () => { for (const id of ids) { const u = PM[id] ? PR + PM[id] : (DT[id] && DT[id].pr && DT[id].pr.url); if (!u) continue; const x = dePromiedos(await bajar(u, 1500)); if (x) R[id].pr = { url: u, ...x }; } })(),
    (async () => { for (const id of ids) { const w = DT[id] && DT[id].wp; if (!w || !w.titulo) continue; const u = WP + '/w/index.php?action=raw&redirect=yes&title=' + encodeURIComponent(w.titulo.replace(/ /g, '_')); const x = deWikipedia(await bajar(u, 1500)); if (x) R[id].wp = { url: WP + '/wiki/' + encodeURI(w.titulo.replace(/ /g, '_')), ...x }; } })(),
  ]);
  fs.writeFileSync(SALIDA, JSON.stringify({ consultado: new Date().toISOString().slice(0, 10), fuentes: 'Promiedos (ficha del club) y Wikipedia en español (ficha del club)', clubes: R }, null, 1) + '\n');
  const v = Object.values(R); console.log('clubes ' + v.length + ' · Promiedos ' + v.filter(x => x.pr && x.pr.estadio).length + ' · Wikipedia ' + v.filter(x => x.wp && x.wp.estadio).length, frenado);
})();
