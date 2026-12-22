# Uruguay — Segunda División Profesional 2026

> Nota (22/12/2026): el +10 que se menciona en este documento se sacó con `tools/quitar-mas10.js`; las medias van en escala real y `ajuste_rating` vale 0.

Los 14 clubes tienen plantel. Origen de cada jugador (columna `rating_source` y `fuente`):

1. **Con fuente pública 2026**: River Plate y Fénix (Wikipedia) y Rentistas (canchallena), ver tabla abajo.
2. **Lista del dueño** (`lista-duenio.txt`, 03/12/2026, generada con ChatGPT y **sin verificación individual**): base de los otros 11 clubes; en River Plate, Fénix y Rentistas solo se suman los nombres que faltaban. Si el jugador figura en un plantel de Wikipedia del club (aunque sea viejo), se toman de ahí fecha de nacimiento y nacionalidad.
3. **Plantel 2025 de Wikipedia** (sin confirmar en 2026): solo para tapar huecos en Plaza Colonia y Paysandú.
4. **Juveniles de relleno** («Juvenil (ARQ) 1», «Juvenil (DEF) 2»…): sin nombre real, para llegar a un plantel jugable (3 arqueros, 6 defensores, 6 mediocampistas, 4 delanteros, 22 en total). Quedan al fondo del plantel y se reemplazan cuando aparezca un plantel verificado. El conteo por club está en `progreso.json`.

Se regenera con `node tools/uruguay-planteles.js --cache DIR --div uy2`.

| Club | Fuente del plantel |
|---|---|
| River Plate | es.wikipedia.org, sección «Plantel 2026» del club |
| Fénix | es.wikipedia.org, sección «Plantel 2026» del club |
| Rentistas | canchallena.lanacion.com.ar (datos Opta): tabla «Plantel» del equipo y ficha de cada jugador. Solo entran los que la ficha muestra en Rentistas con temporada que termina en 2026. Nombre de uso = primer nombre de la ficha + apellido de la tabla. Canchallena no publica dorsales: todos son «Asignado internamente». |

Fuentes probadas para completar los demás clubes (03/12/2026), sin resultado: Wikipedia (planteles 2018-2025 o ninguno), FotMob y Soccerway (no tienen planteles de la Segunda), canchallena (fichas de 2024-2025 o sin tabla). Sortitoutsi, FM Inside, Starting11, footballtransfers, ESPN y national-football-teams frenan a los robots (Cloudflare/Anubis) y no se intentó saltear esa protección; FM Scout no muestra jugadores sin iniciar sesión.

**Medias**: estimaciones propias identificadas, con el mismo método y el +10 de la Primera (README de `uruguay-primera-2026`). En Rentistas, en lugar de goles de FotMob se usan los partidos, minutos y goles de canchallena: +2 a quien promedia 1200 minutos o más por temporada en el club, −2 a quien no jugó.
