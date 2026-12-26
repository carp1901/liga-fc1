# Torneo Regional Federal Amateur 2026: los 245 clubes

`clubes.csv` tiene a todos los participantes por región. Lista: https://es.wikipedia.org/wiki/Torneo_Regional_Federal_Amateur_2026 (consultado: 2026-12-26). `node tools/regional-a-data.js` lo pasa a `public/data.js`.

## Planteles
| `plantel` | Clubes | Qué es |
|---|---|---|
| ya en el juego | 15 | Tenían ficha y plantel propio |
| publicado | 9 | `planteles/borradores/regional-2026/completo.csv` |
| genérico | 221 | Sin plantel publicado: 18 jugadores inventados por el juego (`genRA` en `data.js`), con inicial y apellido, sin edad. La pantalla lo aclara al pie de la lista de clubes |

- **Los 9 publicados**: Escorpión y Paraná (SN), por crónicas de noviembre y diciembre de 2026; Talleres (Perico), Boxing Club, La Amistad, Ferro (GP), Central Argentino, Ben Hur y Guaraní A. Franco, por las planillas de Soloascenso de enero y febrero de 2026, que son de la edición anterior.
- Quien ya figura en un plantel más nuevo del juego (mismo nombre y edad) no se repite acá: Huichulef, Vallejo y Coria (Talleres); Kostelak y Quiroz (Boxing); Facundo Quiroga (Ferro); Astrada, López Alba y Jiménez (Ben Hur); Galván (Guaraní).
- Si un plantel publicado queda corto, el juego lo completa con genéricos hasta tener dos arqueros y 16 jugadores: Escorpión, Paraná (SN), Talleres y Ben Hur.
- Medias: estimación propia. Publicados, titular 47, suplente 44, otra presencia 43. Genéricos, de 38 a 46.

## Escudos y colores
- `escudo` = propio: sale de la ficha del club en Soloascenso, y los dos colores salen del escudo.
- `escudo` = genérico: no se encontró. El juego dibuja uno y los colores son inventados.
