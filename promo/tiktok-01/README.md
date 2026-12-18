# TikTok 01 — «Las tier lists no se discuten. Se demuestran»

Video promocional vertical (1080×1920, 30 fps, 25 s, audio −14 LUFS) de CLASH FUTBOL.
Arranca como tráiler de fútbol del ascenso y termina revelando el juego con gameplay real.

## Montaje

| Tiempo | Escena | Texto en pantalla |
|---|---|---|
| 0–4 s | Gancho: humo, luces de estadio, papelitos y una tier list «MALA» desenfocada | ¿CANSADO DE VER / TIER LISTS MALAS / DEL ASCENSO? |
| 4–10 s | Tier list de la Copa «Capo del Sur» (copa real del juego). Caen los 9 rivales y en el último golpe **San Martín de Burzaco** sube al tope | DEMOSTRÁ QUIÉN ES EL VERDADERO / CAPO DEL SUR |
| 10–12,5 s | Pantalla partida: Norte (azul) arriba y zona sur (rojo) abajo, con San Martín de Burzaco destacado; escudos de las copas «Capo del Sur» y «Capo del Norte» | ¿SUR O NORTE? |
| 12,5–15 s | Mosaico acelerado de escudos de copas regionales y del Promocional Amateur | ¿BARRIO O REGIONAL? |
| 15–21 s | **Gameplay real**: elección de San Martín (B) · plantel nuevo cambiando de formación (4-3-3 → 3-5-2 → 4-2-3-1) · decisión de tiro libre · «JUGADA PREPARADA» · **¡GOOOL! de tiro libre** de Braian Chávez (48', xG 0,04) en el clásico Claypole 0-1 San Martín (B) | ELEGÍ TU CLUB. / CONVERTILO EN EL MÁS GRANDE. |
| 21–25 s | Logo oficial (sin modificar) y cierre | LAS DISCUSIONES SIGUEN. / TU HISTORIA EMPIEZA ACÁ. → ¿A QUIÉN PONÉS PRIMERO? + los 10 escudos de la copa |

Reglas cumplidas: San Martín de Burzaco como club de referencia y nunca perdiendo en pantalla (el partido usado lo ganó 1-0 sin ir nunca abajo); Claypole y Brown de Adrogué aparecen solo como rivales; todos los escudos son los del juego (`public/crests/`) y todas las copas existen en `public/data.js` (`DATA.CUPS`).

## Material y derechos

- **Gameplay**: grabado del juego real (`node server.js` + Playwright). No hay pantallas simuladas: las únicas marcas agregadas son el círculo del toque y los textos.
- **Logo**: `public/brand/og-clash-futbol.png`, usado tal cual (solo se funden los bordes con el fondo del mismo color).
- **Escudos**: `public/crests/`. En el cierre se aclara «Juego de fantasía no oficial. Los nombres y escudos pertenecen a sus dueños.», igual que en el inicio del juego.
- **Tipografías**: Barlow Condensed y Lilita One (Google Fonts, licencia SIL Open Font License 1.1), las mismas del juego.
- **Audio**: 100 % sintetizado por `scripts/synth.py` (bombo murguero, redoblante, platillos, chapa, silbato, hinchada, canto, riser y metales). No usa música ni samples de terceros.

## Cómo regenerarlo

En una carpeta de trabajo con `assets/` (escudos y logo copiados de `public/`), `fonts/` y estos scripts:

1. `node scripts/record4.js 39600 recA 40` graba partidos y solo se queda con victorias de San Martín contra Brown o Claypole en las que nunca fue abajo. `scripts/record5.js` hace lo mismo y además cambia la formación en el plantel.
2. `node scripts/uiclip.js` captura nítida (1080×1920) de la elección del club y del plantel cambiando de formación.
3. `node scripts/frames.js mgall --all 30 0 25` renderiza la capa de motion graphics (`promo.html`) cuadro a cuadro con alfa.
4. `python3 scripts/synth.py audio.wav 20.4` genera la banda sonora; el segundo argumento es el segundo del gol.
5. `python3 scripts/compose.py scripts/cfg-v1.json salida.mp4` arma el master; después se normaliza a −14 LUFS con `loudnorm`.

`scripts/partido-claypole-log.json` guarda el registro del partido usado (rival, tiempos y datos del gol).

## Proyecto editable en Canva
Diseño «CLASH FUTBOL - Lienzo TikTok 9:16», en la carpeta «CLASH FUTBOL – TikTok 01». Tiene 6 páginas, una por escena. Cada página lleva de fondo un clip sin textos (render con `NOTEXT=1`) y encima los textos como capas editables en Barlow Condensed.
