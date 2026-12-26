# Videos previos al lanzamiento

Tres videos para TikTok y X (1080×1920, 30 cuadros por segundo). No llevan fecha, link ni dirección web.

## Video 1: «Algo se está armando»
- `video-1/clash-futbol-previa-1.mp4`: versión final, 43 s, −14 LUFS.
- `video-1/portada.png`: portada; el video arranca con la misma imagen.
- `video-1/video1.html`: montaje. Los cortes salen de `tiempos.json`.
- `video-1/frases.json` y `video-1/voz/`: frases elegidas y segundo en que entra cada una.

Guion: «Algo se está armando en el fútbol argentino. Clash Fútbol es un juego donde vas a poder encontrar torneos online y offline. Tenés formatos reales, formatos personalizados, torneos de barrio. También contamos con un modo mano a mano y un sistema de salas para competir contra gente de todo el país, o con tus amigos. Es sencillo: elegís tu equipo, tu identidad, tu táctica, y salís a buscar campeonatos. Estás invitado a ser parte. Viví el fútbol a tu manera. Muy pronto, en Android, iOS y computadoras.»

## Video 2: «Esto recién empieza»
- `video-2/clash-futbol-previa-2.mp4`: versión final, 66,5 s, −14 LUFS.
- `video-2/portada.png`: portada, con las tapas del diario del juego.
- `video-2/video2.html`, `tiempos.json`, `frases.json` y `voz/`: montaje, cortes y frases. El HTML lee los cortes de `tiempos8.js`, que genera `scripts/armar2.py`.
- Capturas de carrera y copas: `c7.js` (temporadas por club), `hist2.js` (historiales y tabla histórica, 3 temporadas simuladas), `cap2b.js` (sorteo), `camp.js` (Copa Argentina ganada por Vélez en una simulación). Las de copas internacionales salen de `test-ui-libertadores.js` y `test-ui-sudamericana.js` con `hd.js`. La carta de la barra sale de `test-ui-club.js`, que baja a mano la confianza de la hinchada.
- Capturas online: `amigos.js`, `chat.js`, `sala.js`, `menus.js` (salas oficiales y rankings), `perfil.js` y `previam2.js` (previa del mano a mano). Las pantallas son las del juego; los usuarios, mensajes, puntos y cantidades de gente son de ejemplo.
- Gol del mano a mano: `node gol2.js puerto 73 banfield lanus grabar 3.5 13 g73h`. Usa un reloj virtual para sacar 30 cuadros por segundo exactos.
- Música: `synth.py salida.wav 10 66.5`.

Guion: «Esto recién empieza. Arrancás con el club que quieras, y el diario te sigue fecha a fecha. En el modo carrera, contamos con mercado de pases. Armás el plantel a tu gusto. También tenemos detalles, como los historiales de cada club, y la tabla histórica de cada carrera. Y si no das resultados, la hinchada te lo hace sentir, y te hace una visita. Peleá el ascenso. Jugá una Copa Argentina, una Libertadores, o una Sudamericana, cada una con sus formatos reales. Y si querés variar, tenés la liga uruguaya. En el online, podés invitar a tus amigos, y jugar salas oficiales entre ustedes, o con otra gente. También está la posibilidad de desafiar a alguien en el chat global. Sala de a varios, o mano a mano. Decidís vos. Vas a poder personalizar tu perfil, y conseguir logros. Y competir en rankings de hinchas, de técnicos, y otros que se van a anunciar próximamente. Preparate para lo que viene. Estás invitado a ser parte. Clash Fútbol, muy pronto.»

## Video 3: «Las modalidades del juego»
- `video-3/clash-futbol-modalidades.mp4`: versión final, 45,5 s, −14 LUFS.
- `video-3/portada.jpg`: portada, con los 20 escudos de la liga ideal.
- `video-3/video3.html`, `tiempos.json`, `frases.json`, `tabla13.json` y `voz/`: montaje, cortes y frases. El HTML lee los cortes de `tiempos14.js`, que genera `scripts/armar14.py`.
- `video-3/capturas/`: menú, tabla final y pantalla de Huracán campeón. Se guardan porque salen de simulaciones que no se repiten con la misma semilla. Los cuadros del gol no se guardaron: quedan solo en el video.
- Capturas: `liga3.js` (sala armada a dedo), `liga5.js` (partido y gol de Ferro a Chacarita), `liga6.js` (ligas completas), `cant9.js` (selector de cantidad de equipos), `menu10.js` (menú de Torneo suelto) y `hist9.js` (modo historia). Grabadas del juego en local, commit `2324b8af`.
- La tabla y el gol son de dos ligas distintas con los mismos 20 clubes. La selección de los 20 es propia, no un ranking oficial.
- En 1973 y 2006 el encuadre empieza en el cuarto puesto. No se muestran Brown de Adrogué ni Claypole.
- Música: `synth.py salida.wav 14 45.5`. Voz: `guion12.py`.

Guion: «Les mostramos algunas de las modalidades del juego. Esta es la liga ideal de veinte equipos. Con los más históricos del fútbol argentino, elegidos a dedo. Y la podés armar de diez, de veinte, o hasta de treinta equipos. Si falta alguno, dejalo en los comentarios. También tenemos el modo historia. Cinco campeonatos, con los planteles de cada época. Elegís tu club y cambiás la historia. Clash Fútbol, muy pronto.»

## Cómo se hizo
- Pantallas y partido 2D reales, grabados del juego en local (commit `197a5b1e`) con los `cap*.js` y `p2d.js`. Las capturas y los cuadros no se guardan: hay que volver a generarlos en `cap/`, `menus/` y `esc/`.
- Música del video 1: `synth.py salida.wav 3 43`, sintetizada, sin material de terceros.
- Mezcla: `mezcla.py musica.wav video.mp4 salida.mp4 frases.json voz 43`.

## Al publicar
- Activar la etiqueta de contenido con IA y poner el crédito: «Voz generada con IA a partir de grabaciones de Google (OpenSLR)».
- La licencia de esas grabaciones está sin confirmar.
