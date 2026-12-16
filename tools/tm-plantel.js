// Lee las filas de la página de plantel de Transfermarkt (/kader/verein/ID/saison_id/AAAA/plus/1),
// incluido el valor de mercado en euros (`valor`, null si TM no lo publica).
// Compartido por plantel-tm.js, puestos-fuente.js, nacionalidades-tm.js y vigencia-planteles.js.
// El nombre puede venir seguido de íconos (lesión, capitán, préstamo) dentro del mismo <a>: se ignoran.
'use strict';
const ent = s => s.replace(/&amp;/g, '&').replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
const PIES = { derecho: 'Derecho', izquierdo: 'Izquierdo', ambidiestro: 'Ambidiestro' };

// Valor de mercado de TM en euros: «9,00 M€», «800 mil €» (o «9,00 mill. €»). Sin valor publicado: null.
function valorTM(t) {
  const m = String(t || '').replace(/\s+/g, ' ').match(/^([\d.]+(?:,\d+)?)\s*(M|mill\.|mil|k)?\s*€$/i);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, '').replace(',', '.'));
  const u = (m[2] || '').toLowerCase();
  return Math.round(n * (u === 'm' || u === 'mill.' ? 1e6 : u === 'mil' || u === 'k' ? 1e3 : 1));
}

function filasTM(h) {
  const out = [];
  for (const fila of String(h || '').split(/<tr class="(?:odd|even)[^"]*">/).slice(1)) {
    const n = fila.match(/<td class="hauptlink">\s*<a[^>]*href="(\/[^/"]+\/profil\/spieler\/\d+)"[^>]*>\s*([^<]+?)\s*(?:<span[^>]*>[^<]*<\/span>\s*)*<\/a>/);
    if (!n) continue;
    const puesto = (fila.match(/<tr>\s*<td>\s*([^<]+?)\s*<\/td>/) || [])[1] || '';
    const celdas = [...fila.matchAll(/<td class="zentriert">\s*([^<]*?)\s*<\/td>/g)].map(m => m[1].trim());
    const pie = PIES[(celdas.find(x => PIES[x.toLowerCase()]) || '').toLowerCase()] || '';
    const nac = celdas.map(x => x.match(/^(\d{2})\/(\d{2})\/(\d{4})\s*\((\d+)\)$/)).find(Boolean);
    const dorsal = (fila.match(/<div class=rn_nummer>\s*(\d+)\s*<\/div>/) || [])[1] || '';
    const nat = (fila.match(/<img[^>]*title="([^"]+)"[^>]*class="flaggenrahmen"/) || [])[1] || '';
    const mv = fila.match(/\/marktwertverlauf\/spieler\/\d+">\s*([^<]+?)\s*<\/a>/);
    out.push({
      nombre: ent(n[2]), puesto: ent(puesto), pie, perfil: n[1], dorsal,
      fecha: nac ? `${nac[3]}-${nac[2]}-${nac[1]}` : '', edad: nac ? Number(nac[4]) : null, nat: ent(nat),
      valor: mv ? valorTM(mv[1]) : null,
    });
  }
  return out;
}

module.exports = { filasTM, valorTM, ent, PIES };
