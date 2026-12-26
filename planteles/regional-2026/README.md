# Torneo Regional Federal Amateur 2026: 244 clubes

`clubes.csv` tiene a los participantes por región y zona. Lista: https://es.wikipedia.org/wiki/Torneo_Regional_Federal_Amateur_2026 (consultado: 2026-12-26). `node tools/regional-a-data.js` lo pasa a `public/data.js`.

- La edición tuvo 245 clubes. Falta **Estrella del Sur** (Bonaerense Pampeana Norte, Zona 2): también está en la Primera C, y por pedido del dueño juega solo ahí.
- `zona`: la de la edición. Coinciden la lista de arriba y el fixture https://www.ascensodelinterior.com.ar/noticias/36626/

## Copa de cada club
Todos están además en la copa barrial o regional de su zona (`data.js`, después de `CUPS`): por provincia y, en el Gran Buenos Aires, por ciudad. La Pampa va con la Copa Bonaerense, como en la región Bonaerense Pampeana del torneo.

## Planteles
| `plantel` | Clubes | Qué es |
|---|---|---|
| ya en el juego | 14 | Tenían ficha y plantel propio |
| publicado | 9 | `planteles/borradores/regional-2026/completo.csv` |
| genérico | 221 | Sin plantel publicado: 18 jugadores inventados por el juego (`genRA` en `data.js`), con inicial y apellido, sin edad. La pantalla lo aclara al pie de la lista de clubes |

- **Los 9 publicados**: Escorpión y Paraná (SN), por crónicas de noviembre y diciembre de 2026; Talleres (Perico), Boxing Club, La Amistad, Ferro (GP), Central Argentino, Ben Hur y Guaraní A. Franco, por las planillas de Soloascenso de enero y febrero de 2026, que son de la edición anterior.
- Quien ya figura en un plantel más nuevo del juego (mismo nombre y edad) no se repite acá: Huichulef, Vallejo y Coria (Talleres); Kostelak y Quiroz (Boxing); Facundo Quiroga (Ferro); Astrada, López Alba y Jiménez (Ben Hur); Galván (Guaraní).
- Si un plantel publicado queda corto, el juego lo completa con genéricos hasta tener 16 jugadores, dos arqueros, cinco defensores, cinco volantes y tres delanteros.
- Medias: estimación propia. Publicados, titular 47, suplente 44, otra presencia 43. Genéricos, de 38 a 46.

## Dos clubes de la edición anterior
No jugaron la edición 2026: están en su copa regional y no en esta lista. Van en `completo.csv` y con la misma regla.
- **Estudiantes (San Luis)**, en la Copa de Cuyo: planillas del 1/2 y del 7/2/2026. No se repiten Caro, Rosales, Brayam, Ezequiel ni Alexis Sosa, que figuran en planteles más nuevos. Pidió un lugar en el Argentino del Interior 2027; todavía no está otorgado.
- **9 de Julio (Morteros)**, en la Copa Córdoba: la formación del 25/1/2026 (https://www.ascensodelinterior.com.ar/noticias/35707/). Torres (Sol de Mayo) y Blangetti (Argentino de Monte Maíz) coinciden solo en el nombre y se dejan en los dos.
- **Argentino del Interior 2027**: al 26/12/2026 hay 16 plazas aseguradas y son las 16 del juego. Fuente: https://www.ascensodelinterior.com.ar/noticias/37137/

## Escudos y colores
- `escudo` = propio: sale de la ficha del club en Soloascenso, y los dos colores salen del escudo.
- `escudo` = genérico: no se encontró. El juego dibuja uno y los colores son inventados.
