# Videos previos al lanzamiento

Dos videos para TikTok y X (1080×1920, 30 cuadros por segundo). No llevan fecha, link ni dirección web.

## Video 1: «Algo se está armando»
- `video-1/clash-futbol-previa-1.mp4`: versión final, 43 s, −14 LUFS.
- `video-1/portada.png`: portada; el video arranca con la misma imagen.
- `video-1/video1.html`: montaje. Los cortes salen de `tiempos.json`.
- `video-1/frases.json` y `video-1/voz/`: frases elegidas y segundo en que entra cada una.

Guion: «Algo se está armando en el fútbol argentino. Clash Fútbol es un juego donde vas a poder encontrar torneos online y offline. Tenés formatos reales, formatos personalizados, torneos de barrio. También contamos con un modo mano a mano y un sistema de salas para competir contra gente de todo el país, o con tus amigos. Es sencillo: elegís tu equipo, tu identidad, tu táctica, y salís a buscar campeonatos. Estás invitado a ser parte. Viví el fútbol a tu manera. Muy pronto, en Android, iOS y computadoras.»

## Cómo se hizo
- Pantallas y partido 2D reales, grabados del juego en local (commit `197a5b1e`) con los `cap*.js` y `p2d.js`. Las capturas y los cuadros no se guardan: hay que volver a generarlos en `cap/`, `menus/` y `esc/`.
- Música: `synth.py salida.wav 3 43`, sintetizada, sin material de terceros.
- Mezcla: `mezcla.py musica.wav video.mp4 salida.mp4 frases.json voz 43`.

## Al publicar
- Activar la etiqueta de contenido con IA y poner el crédito: «Voz generada con IA a partir de grabaciones de Google (OpenSLR)».
- La licencia de esas grabaciones está sin confirmar.
