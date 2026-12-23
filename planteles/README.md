# Planteles reales 2026

La recopilación se hace por etapas y se guarda en el propio juego. No se consulta ninguna API durante los partidos.

## Primera División

- Planteles y dorsales: página oficial del club y Liga Profesional/AFA; Promiedos y Transfermarkt sirven como contraste.
- Medias: priorizar OVR de EA SPORTS FC 27; si el jugador no aparece en esa edición, usar EA SPORTS FC 26 como respaldo (FIFAIndex/FIFACM cuando no haya ficha EA) y dejar la edición identificada en `rating_source`. Contrastar con FCScoutDB y cartas oficiales de EA. Una página de club de FCScoutDB solo respalda la media si el jugador aparece en su tabla y coincide el OVR; no usar la valoración global del club como media individual.
- Cuando no existe carta, se usan promedios de rendimiento de Sofascore, Statz.ai, Sportlumy o FotMob si hay al menos 10 apariciones.
- Si dos fuentes discrepan, prevalece el club o la competición oficial y la diferencia queda pendiente de revisión.
- No copiar fotos.
- No inventar nombres, edades ni estadísticas.
- Si no aparece un dorsal oficial y el proyecto autoriza asignarlo, usar un número libre y dejar `dorsal_source` como `Asignado internamente`; nunca presentarlo como oficial.
- Si falta un dato verificable, dejarlo vacío. Si falta un jugador, el club queda pendiente.
- Las edades se calculan desde fecha de nacimiento usando la referencia 06/11/2026 cuando esa fecha está documentada.
- No se permite completar una media faltante con 60 por defecto. Una media puede ser 60 y estar verificada si EA publica ese OVR. Las estimaciones propias deben estar identificadas en `rating_source` y contarse separadas de las medias con fuente.
- Para juveniles sin OVR oficial ni muestra suficiente, se permite una **estimación propia identificada**: edad, posición, dorsal de plantel, experiencia juvenil verificable cuando exista y comparación con jugadores de nivel/edad similar. Las estimaciones no se etiquetan como EA ni como dato oficial; se revisan cuando aparezca una fuente mejor.
- Atributos estimados: se construyen desde el perfil posicional y la media provisional, con variación individual pequeña. POR conserva reflejos; los jugadores de campo no reciben atributos de arquero. Son valores de juego, no estadísticas reales.
- Evolución: el potencial individual oculto limita la progresión; minutos, valoraciones y edad determinan cuándo puede subir o bajar la media. El sistema se aplica a carreras guardadas, no altera el plantel base.
- Los atributos técnicos/físicos que no tienen observación individual se derivan en `public/data.js` por perfil de posición y media; no se presentan como estadísticas reales.

## Formato CSV

Una fila por jugador. `club_id` debe coincidir exactamente con el ID del club del juego.

Posiciones admitidas: `POR`, `DEF`, `MED`, `DEL`. El campo `rol` conserva el puesto publicado.

Campos principales:
- `club_id`, `nombre`, `posicion`, `rating`.
- `edad`, `fecha_nacimiento`, `fuente_edad`.
- `dorsal`, `dorsal_source`.
- `rol`, `rol_especifico`, `fuente_rol`.
- `nat`, `abreviatura`, `pie`, `posiciones_secundarias`, `id`.
- `pas`, `ctl`, `reg`, `rem`, `des`, `mar`, `ant`, `ref`: atributos manuales opcionales (15-99).
- `match_rating_2026`, `rating_apps_2026`, `rating_source`: respaldo de OVR EA FC 27 o promedio estadístico; `rating_source` identifica la fuente.

## Importación

Validar y publicar conjuntamente Primera y Primera Nacional se hace mediante GitHub Actions. El flujo une temporalmente `planteles/primera-2026.csv` con los seis bloques de `planteles/borradores/primera-nacional-2026/`, valida los 66 clubes y genera `public/squads.json`, `public/squads.js` y `public/squads-meta.json`. No modifica ni reemplaza los CSV originales.

Para una importación manual, primero se construye `/tmp/planteles-2026.csv` con la misma unión y se ejecuta:
```bash
node import-squads.js /tmp/planteles-2026.csv --dry-run --require-both-divisions
node import-squads.js /tmp/planteles-2026.csv --require-both-divisions
```

La importación conserva la combinación anterior y reemplaza sólo los clubes incluidos en el CSV. `--require-both-divisions` exige los 30 clubes de Primera y los 36 de Primera Nacional.


### Nacionalidades y pie dominante

La columna `nat` está completa para los 1.012 jugadores vigentes de Primera 2026. Las nacionalidades completadas durante la auditoría registran su fuente individual en `nat_source`; no se asignan nacionalidades por inferencia. El pie dominante (`pie`) se considera un dato complementario: permanece vacío cuando no se encontró una fuente individual fiable y no se fuerza un valor por defecto.

La auditoría vigente valida 30 clubes, 1.012 jugadores, 1.012 edades, 1.012 dorsales, 1.012 roles específicos, 1.012 nacionalidades y 21 atributos por jugador (146 con al menos un atributo manual y 866 con atributos derivados por rol, posición y media). Los dorsales están completos y sin duplicados; tres se mantienen señalados como asignados internamente. El pie dominante está cargado en 992 jugadores y permanece pendiente en 20, sin inferencias.

## Ajuste general de escala — 08/11/2026

> **Desde el 22/12/2026 las medias van en escala real, sin el +10** (pedido del dueño: los números no representaban a los jugadores). `tools/quitar-mas10.js` restó 10 a Primera, Primera Nacional, las dos divisiones uruguayas y los clubes extranjeros de copas (calibrados contra la Primera aumentada); B Metropolitana, Federal A, Primera C y Promocional nunca lo tuvieron. Queda anotado en `planteles/escala-medias.json`, `ajuste_rating` vale 0 y las carreras guardadas antes se convierten al abrirlas. Lo que sigue es historia.

Se aplicó el aumento acordado de **+10 puntos** a las 1.013 medias del corte de Primera del 08/11. En la revisión del 09/11 se retiró a Maximiliano Gutiérrez por su transferencia oficial al Dinamo Moscú; el corte vigente queda en 1.012 jugadores. Se conserva la valoración anterior en `rating_base` y el ajuste explícito en `ajuste_rating`; no se reemplazan ni se alteran las fuentes individuales. Resultado vigente: promedio 75,71; rango 60–92. La importación automática de GitHub Actions publicó esta versión de Primera en los archivos que consume el juego y la validación terminó correctamente.

El mismo ajuste se aplicó a los 1.026 registros de Primera Nacional: promedio 68,44; rango 56–78. En ambas divisiones se mantiene la diferencia original entre jugadores; el +10 es una calibración global de escala, no una nueva valoración individual.

## Integración Primera Nacional — 08/11/2026

Los seis bloques de Primera Nacional reúnen 36 clubes y 1.026 jugadores. Antes de la publicación se detectaron y resolvieron todos los dorsales duplicados: se conservaron los números respaldados por fuentes de partido/club y se reasignaron números internos únicos sólo a las fichas marcadas como provisionales. El plantel de Godoy Cruz se contrastó con la formación del 31/10/2026. El flujo de GitHub Actions valida y publica en conjunto los 66 clubes (1.013 de Primera + 1.026 de Primera Nacional), preservando la Primera existente y verificando nombres, dorsales, edades, roles y atributos.

## Uruguay — Primera 2026 (02/12/2026)

Clubes según la temporada real (Wikipedia, Liga AUF Uruguaya 2026): suben Central Español y Deportivo Maldonado; bajan River Plate y Plaza Colonia. En Segunda entran Cerrito, Colón, Huracán (Paso de la Arena), La Luz y Paysandú FC; Rampla Juniors, Artigas, Sud América, Villa Española y Canadian quedan ocultos (siguen existiendo para carreras guardadas).

Los 16 clubes de Primera tienen plantel real (468 jugadores) en `planteles/borradores/uruguay-primera-2026/`: nombres, dorsales, puestos, nacionalidades y fechas de nacimiento de Wikipedia. **Todas las medias son estimaciones propias identificadas** (EA FC no incluye la liga uruguaya) con el mismo +10 de calibración; el detalle está en el README de esa carpeta. La Segunda uruguaya sigue con planteles generados.

### Uruguay — Segunda 2026 (03/12/2026)

Plantel real para River Plate y Fénix (Wikipedia, plantel 2026) y Rentistas (canchallena/Opta): 96 jugadores, medias estimadas e identificadas. Los otros 11 clubes de la Segunda siguen generados: no hay plantel 2026 público y verificable (detalle de fuentes probadas en `planteles/borradores/uruguay-segunda-2026/README.md`). También se subió la escala de la Primera uruguaya: Nacional y Peñarol ~78 de promedio (como la segunda línea argentina).

Actualización 03/12/2026: los 14 clubes de la Segunda tienen plantel. Base: lista provista por el dueño (sin verificación individual), con los huecos tapados por el plantel 2025 de Wikipedia (Plaza Colonia, Paysandú) y juveniles de relleno identificados. Se corrigió además la lectura del puesto «VOL» (volante) de Wikipedia, que dejaba afuera a mediocampistas de River Plate, Cerro y Racing.

## Uruguay 2027 (22/12/2026)

- **Categorías:** suben a Primera Plaza Colonia, Rentistas y Colón; bajan Danubio, Progreso y Cerro Largo. En Segunda entran Bella Vista y Bella Italia (Divisional C) y salen Cerrito y Uruguay Montevideo, que quedan ocultos (`archivo-2027.md`).
- **Herramienta:** `tools/uruguay-2027.js`, de una sola aplicación. Lista de cambios, jugador por jugador: `fuentes/uruguay-actualizacion-2026-12-22.md`.
- **Primera:** bajas, pases y altas confirmados por El Observador y Wikipedia (`fuentes/uruguay-mercado-2027.csv`). Un contrato que termina no cuenta como baja hasta que se confirme.
- **Segunda:** los 12 clubes que siguen de 2026 se compararon con su plantel de Transfermarkt (`fuentes/uruguay-segunda-tm-2026-12-22.json`). Entran los que faltaban; salen los «Juvenil» de relleno y los que no están en Transfermarkt ni en la lista del dueño. Los de la lista del dueño se respetan.
- **Bella Vista y Bella Italia** (`borradores/uruguay-2027-ascensos/`): nombres y puestos de Sofascore (consultado mediante un buscador, sin fecha de actualización) y El Observador; la mayoría sin edad. Transfermarkt no tiene plantel de Bella Italia. Es el dato más flojo de Uruguay: revisarlo cuando presenten los planteles 2027.
- **Medias:** estimaciones propias identificadas, con el método de `tools/uruguay-planteles.js`.
- **Equilibrio** (`ajustes-2027.csv`): los que siguen en su categoría se acercan a mitad de camino de lo que hicieron en la Tabla Anual 2026, hasta 3 puntos; Nacional y Peñarol no se tocan (escala acordada con el dueño el 03/12/2026). Los que cambiaron usan el mismo criterio que en Argentina.

**Formato 2027 (23/12/2026).** El Torneo Inicial reemplaza al Intermedio: se juega antes del Apertura, con dos grupos de 8 según la Tabla Anual anterior (`UY_ANUAL_PREV` y `UY_ASC_PREV` en `public/data.js`; coinciden con los grupos oficiales). El descenso arrastra los puntos de 2026 (`UY_PROM_PREV`) y los ascendidos promedian solo la temporada en juego. Las temporadas ya empezadas terminan con el formato anterior (`cfg.uy=1`). Fuentes: El Observador (formato y grupos) y Wikipedia (tabla del descenso 2026), consultadas el 23/12/2026.

## Tope de 32 jugadores por plantel (03/12/2026)

A pedido del dueño, ningún plantel cargado supera los 32 jugadores (el mismo máximo que el juego ya aplica entre temporadas). `tools/recortar-planteles.js` recortó 91 jugadores de 27 clubes argentinos (Tigre 46→32, San Lorenzo 40→32, Estudiantes y Rosario Central 38→32, etc.) y `tools/uruguay-planteles.js` aplica el mismo tope (River Plate uruguayo 43→32, Central Español 37→32, Peñarol, Rentistas y Fénix 35→32, Juventud 33→32). Criterio (`tools/recorte-32.js`): sale primero quien tiene menor media y menos partidos registrados (los juveniles de relleno y los «plantel 2025» antes que nadie), respetando 3-4 arqueros y mínimos de 9 defensores, 9 mediocampistas y 6 delanteros. Los recortados argentinos quedan archivados en `planteles/recortados-2026.csv` con su CSV de origen; los uruguayos, en `progreso.json` de cada carpeta.

## Regla de laterales (10/12/2026)

Regla del juego, más allá de las fuentes: todo plantel tiene al menos 1 LD, 1 LI y 3 laterales en total (2 + 2, 2 + 1 o 1 + 2). La aplica `asegurarLaterales` (`public/player-regens.js`) al importar y en cada cierre de temporada; **los CSV no se tocan**. Solo completa (no le quita laterales a nadie) y elige en este orden: LD/LI como secundaria con fuente → central con el pie de ese lado → volante o extremo de esa banda → central de menor media, sin dejar menos de 3 centrales mientras haya otra opción. El jugador cambiado lleva `roleRule: true`, `roleOrig` con su puesto anterior y un `roleSource` que empieza con «Regla del juego». Al comparar el juego con el CSV, los tests usan `roleOrig` para estos jugadores.

## Regla del pie (10/12/2026)

Quien no tiene pie en las fuentes recibe uno al azar, determinista por club y nombre (`asegurarPies` en `public/player-regens.js`, al importar y en cada cierre de temporada). La mayoría es diestra, salvo LI, MI y EI, que son mayormente zurdos. Va rotulado con `footRule` y un `footSource` «Regla del juego»; los CSV no se tocan.

## Ajuste por cambio de categoría — 22/12/2026

Los clubes que cambiaron de categoría en 2027 (21 argentinos y 8 uruguayos) suman o restan los mismos puntos a todo el plantel (`planteles/ajustes-2027.csv`), para quedar acordes a la nueva: los que suben, cerca del percentil 10 de los clubes que siguen en ella; los que bajan, cerca del percentil 90 (promedio de los 11 mejores). Siete se corrigieron 1 o 2 puntos después de simular partidos contra su categoría, para que nadie quede siempre último o primero. Las medias originales no cambian en los CSV: `import-squads.js` aplica el ajuste al publicar y lo anota en `ratingSource`. Es una calibración de escala, no una nueva valoración individual.

Los puntos se calcularon cuando Primera y la Primera Nacional tenían el +10. Al pasar a la escala real, los 8 clubes que cruzaron entre la Nacional y las categorías de abajo se corrigieron en 10 (Arsenal, +14 → +4; Acassuso, −15 → −5): la diferencia con su nueva categoría es la misma.
