# Uruguay — Primera División 2026 (Liga AUF Uruguaya)

> Nota (22/12/2026): el +10 que se menciona en este documento se sacó con `tools/quitar-mas10.js`; las medias van en escala real y `ajuste_rating` vale 0.

Planteles de los 16 clubes de la Primera uruguaya 2026, en 4 tandas de 4 clubes (`tanda1.csv` … `tanda4.csv`) y unidos en `completo.csv`, que es el que publica `tools/regenerar-planteles.js` (con `--require-uy1-complete`).

Se regeneran con `node tools/uruguay-planteles.js --cache DIR`. `progreso.json` resume cada club: página consultada, jugadores, dorsales asignados y media promedio.

## Fuentes
- **Plantel, dorsal, puesto, nacionalidad y fecha de nacimiento**: sección «Plantel/Plantilla 2026» de la página de cada club en es.wikipedia.org, que a su vez cita la página oficial del club. Los jugadores cedidos a otros clubes no se incluyen. La edad se calcula a la referencia 06/11/2026.
- **Dorsales**: los publicados. Cuando la página no trae número (`--`) o se repite, se asigna uno libre y queda `dorsal_source = Asignado internamente`.
- **Goles y asistencias 2026**: FotMob, Liga AUF Uruguaya (liga 161, temporada 31239).

## Medias: todas son estimaciones propias identificadas
EA SPORTS FC no incluye la liga uruguaya y FotMob no publica valoraciones de esta liga; Transfermarkt, Sofascore, SoFIFA y FIFAIndex no se pudieron consultar (bloqueo antirobots). Por eso **ninguna media es oficial**: `rating_source` lo dice en cada fila.

La estimación (`rating_base`) parte del nivel del club y se ajusta por edad (juveniles abajo, pico entre 24 y 30 años), selección (Absoluta +5, juveniles +2, cuando la página lo informa), capitán (+1) y goles/asistencias de FotMob 2026 (hasta +4), con una variación individual chica y determinista. Límites: 45 a 82. Después se suma el **+10** de calibración global (`ajuste_rating = 10`), el mismo que se aplicó en Argentina, para que ambas ligas compartan la escala.

Escala (ajustada el 03/12/2026 a pedido del dueño): Nacional y Peñarol rondan 78 de promedio y 83 en su once (como Racing, Independiente, San Lorenzo o Estudiantes); los clubes de menor presupuesto, 68–70 (como la Primera Nacional argentina). Los refuerzos llegados del exterior suman +2. Cuando aparezcan fuentes individuales (carta EA o promedios con 10+ partidos), reemplazan a la estimación.
