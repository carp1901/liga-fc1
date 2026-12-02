# Uruguay — Segunda División Profesional 2026 (parcial)

Solo 3 de los 14 clubes tienen plantel real: los únicos con un plantel **2026** en una fuente pública y verificable. Los otros 11 siguen con planteles generados por el juego hasta que aparezca una fuente.

Se regenera con `node tools/uruguay-planteles.js --cache DIR --div uy2`.

| Club | Fuente del plantel |
|---|---|
| River Plate | es.wikipedia.org, sección «Plantel 2026» del club |
| Fénix | es.wikipedia.org, sección «Plantel 2026» del club |
| Rentistas | canchallena.lanacion.com.ar (datos Opta): tabla «Plantel» del equipo y ficha de cada jugador. Solo entran los que la ficha muestra en Rentistas con temporada que termina en 2026. Nombre de uso = primer nombre de la ficha + apellido de la tabla. Canchallena no publica dorsales: todos son «Asignado internamente». |

Fuentes probadas para los demás clubes (03/12/2026), sin resultado: Wikipedia (planteles 2018-2025 o ninguno), FotMob y Soccerway (no tienen planteles de la Segunda), canchallena (fichas de 2024-2025 o sin tabla). Sortitoutsi, FM Inside, Starting11, footballtransfers, ESPN y national-football-teams frenan a los robots (Cloudflare/Anubis) y no se intentó saltear esa protección; FM Scout no muestra jugadores sin iniciar sesión.

**Medias**: estimaciones propias identificadas, con el mismo método y el +10 de la Primera (README de `uruguay-primera-2026`). En Rentistas, en lugar de goles de FotMob se usan los partidos, minutos y goles de canchallena: +2 a quien promedia 1200 minutos o más por temporada en el club, −2 a quien no jugó.
