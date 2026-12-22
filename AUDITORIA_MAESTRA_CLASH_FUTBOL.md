# AUDITORÍA MAESTRA — CLASH FUTBOL

> Documento central del estado del proyecto. Consolida la primera auditoría técnica, la auditoría de posiciones, los informes de planteles del repositorio y los cambios posteriores. Es la base para trabajar por etapas hasta la publicación.
>
> - **Fecha:** 26/11/2026.
> - **Rama:** `ccr-5be3077b-nafczt` (HEAD `c6f6f7d`). **`main`:** `475fbf6`.
> - **Cómo se armó:** solo lectura. No se modificó código, datos ni tests, no se reimportó nada y no se hizo commit ni push.
> - **Estados:** cada uno se volvió a comprobar en el código o con tests el 26/11/2026, salvo donde se indica otra fecha.

## Actualización 22/12/2026: cierre de los críticos y altos

Se volvió a mirar el código después de los PR #176 a #206. Los arreglos de los críticos y altos de código siguen en su lugar: dueño del chat por id, IP real, topes de salas y de títulos, ranking por cuentas distintas, carreras en IndexedDB, estado de las salas, cierre en Web Worker, versiones por hash e importador. El tráfico online con el 2D del servidor activo es de 1,7 KB por envío (45 KB sin deltas).

| Ficha | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| SEG-09 | Media | El tope de acciones de SEG-08 se contaba solo por `pid`, que lo manda el navegador: cambiándolo en cada pedido no se frenaba nada y cada pedido guardaba la sala (300 pedidos, 300 escrituras). | **Resuelto.** Se suma un tope por IP real de 240 acciones cada 30 s, y una acción rechazada de alguien que no está en la sala no se guarda. |
| SEG-10 | Media (sin acceso en producción) | `/__cf/rooms/state` devolvía la sala entera, con los `pid` de los demás, sin pedir permiso. El Worker es privado y Pages no reenvía esa dirección, así que no se llegaba desde la web. | **Resuelto.** Se quitó de la entrada pública; los tests leen el estado del objeto de la sala. |
| SRV-11 | Baja | El Worker no limitaba el tamaño de los pedidos (`server.js` corta en 8 KB). | **Resuelto.** Tope de 16 KB, que se aplica mientras se lee. |
| REA-06 | Baja | `careerClose` modificaba la carrera que recibe: desordenaba las zonas y completaba los técnicos. Solo podía importar si fallaba el Web Worker y se cerraba en la página. | **Resuelto.** Trabaja sobre una copia. `test-cierre-worker` vuelve a pasar completo. |
| TST-11 | Baja | `test-ui` fallaba porque su navegador simulado no tenía `style.setProperty`. | **Resuelto.** |

**Quedan aceptados, sin tocar:** los puestos y las nacionalidades sin fuente de Primera C y la Promocional (PLA-05), los 29 choques de puesto que el dueño decidió dejar y REN-05 (después de la beta). Con esto no queda ningún crítico ni alto de código abierto.

## Actualización 15/12/2026: revisión prelanzamiento

Revisión del código que entró entre el 10 y el 15/12 (PR #166 a #174), con arreglos y tests en el mismo PR.

### Lo que entró en la tanda (todo publicado)

| Bloque | PR | Qué agrega |
|---|---|---|
| Sonido | #166 | Efectos y música por separado, tribuna argentina y 8 temas de house reales en el menú. Los cánticos están apagados (`CANTOS=false`) hasta tener grabaciones con licencia libre. |
| Premios | #167 | Gala al terminar cada torneo, Balón de Oro y palmarés de la carrera. |
| 2D y marcador | #168, #170 | El partido offline lo decide la cancha; pelota parada y saque del medio sin encimados. |
| Titulares | #169 | Titulares de la fecha e imagen para compartir el resultado. |
| Clásicos | #171, #172 | Clásico, pica y rivales con la lista del dueño, y el logro «Ganador de clásicos» (columna `clasicos_ganados`). |
| Directiva y Club | #173 | Objetivos de la directiva, hinchada y aprietes, calendario, camiseta propia, trofeos, historial contra rivales e ídolos. También corrige la fecha de clásicos (partidos repetidos e interzonal sin aclarar). |
| Mano a mano | #174 | Revancha, rival en el historial (`rival_id` y `rival_club`), racha, 2 logros y ranking propio. |

### Hallazgos nuevos

| Ficha | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| GUA-04 | **Alta** | `roomClone` (`public/engine.js`) descartaba **toda** clave llamada `res`, no solo la conexión del jugador. Cada vez que el Durable Object restauraba una sala (reinicio, desalojo) se perdían la resistencia de todos los jugadores (`at.res`: pasaban al valor por defecto, 60) y los resultados de la última fecha (`r.res`). | **Resuelto.** Ahora solo se descarta `res` cuando es un objeto no plano (la conexión). Test: `test-guardado-sala.js`, que falla con el código anterior. |
| REN-08 | Media | El estado guardado de una sala online incluía `sqc`, la caché de planteles: una liga de 20 a dos ruedas guardaba **674 KB** en cada escritura. | **Resuelto.** `saveRoom` no guarda la caché, que `sqOf` rearma idéntica (verificado plantel por plantel). La misma liga queda en **190 KB**. |
| SEG-08 | Media | `/act` no tenía límite por jugador dentro de la sala, y cada acción, aunque fuera inválida, guarda el estado. Un cliente que mandara pedidos sin parar gastaba escrituras del Durable Object. | **Resuelto.** Máximo 60 acciones cada 30 s por jugador (`actAllowed` en `src/worker.mjs`, sala privada y partida rápida). Por encima responde 429, sin tocar el motor ni guardar. Test en `tests/cloudflare-worker.test.mjs`. |
| REA-04 | Media | El mano a mano se podía inflar: con dos pestañas (una sola cuenta, o una cuenta contra un invitado) y revanchas seguidas se sumaban victorias para el ranking y los logros. | **Resuelto con la regla del dueño (15/12):** para el ranking, «Rey del mano a mano» e «Imparable» cuentan solo los partidos contra **otra cuenta**, y como mucho **3 victorias por día** (hora argentina) contra el mismo rival. Las victorias de más se ignoran: no suman ni cortan la racha. El perfil sigue mostrando todos los partidos. Está en `manoComputables` (`shared/logros.js`) y en `MANO_SQL_RANK` (`shared/ranking.js`), con el mismo criterio; el SQL se probó de solo lectura en Neon. Tests en `test-logros.js` y en el Worker. |
| REA-05 | Baja | Una carrera offline podía informar hasta 99 clásicos ganados en un torneo, lo que da el logro de clásicos con un solo registro. | **Resuelto.** El tope pasa a 6: un club tiene como mucho un clásico (rivales principales mutuos) y lo cruza a lo sumo en las dos ruedas, la fecha interzonal y los playoffs. |
| SRV-10 | Baja | En `server.js` (solo desarrollo), `/api/ranking-mano` registraba y respondía sus errores como si fueran del ranking de hinchas. | **Resuelto.** |
| TST-10 | Baja | `test-ui-uruguay-finales` fallaba en `main` desde el PR #167: la gala de premios tapaba los botones. | **Resuelto.** El test cierra la gala antes de tocar. `test-ui-paginas` falló una vez por tiempo de espera y pasó en las dos corridas siguientes (intermitente). |

### Revisado sin hallazgos
- Los nombres de usuario de los rivales y del ranking pasan por `esc()`; el usuario además cumple `^[A-Za-z0-9_.-]{3,16}$`.
- El perfil no expone `rival_id` (se usa solo para agrupar): devuelve el usuario público o «Cuenta borrada».
- El registro de carreras offline no puede declarar rival ni mano a mano: el Worker arma el registro con `offlineTitleRecord` (siempre `mod: 'offline'`).
- `rival_id` no tiene clave foránea a propósito: borrar una cuenta no rompe el historial del otro jugador.
- Todo uso de `localStorage` en `index.html` está dentro de try/catch.
- Rendimiento del motor: ~0,4 ms por tick en una liga de 30 sin espectadores. Las consultas nuevas usan `carreras_usuario_idx`, y la tabla todavía es chica.
- Las salas usan almacenamiento SQLite (límite de 2 MB por valor). Con REN-08 hay margen de sobra.

### Estado de los «12 abiertos» de los medios y bajos
- **10 resueltos** el 10/12 (ver más abajo).
- **REN-05:** aceptado para después de la beta.
- **PLA-05:** sigue bloqueado por falta de fuentes para Primera C y la Promocional.
- **29 choques de puesto sin segunda fuente:** el dueño decidió el 15/12 dejarlos como están (`planteles/fuentes/choques-para-el-duenio.md`).

### Pendientes del dueño (fuera de la auditoría, en `PENDIENTES.md`)
- Copas internacionales (Libertadores y Sudamericana).
- Mercado de pases.
- Selección de idioma (inglés y portugués).
- Clubes secundarios.
- Encender las salas oficiales y la partida aleatoria.

## Actualización 10/12/2026 (6): desafío del día y bienvenida
- **Desafío del día** (`public/desafio.js`, lo comparten el navegador, `server.js` y el Worker):
  - Cada día hay un torneo con nombre propio, el mismo para todos. Es determinista, sale de un ciclo fijo de 39 variantes y nunca repite competición dos días seguidos.
  - El día se cuenta en hora argentina (UTC−3).
  - Lo cumple quien sale campeón.
- **Servidor:**
  - Si la carrera informada coincide con el desafío de hoy o de ayer (misma competición, formato y cantidad de equipos), se guarda con `origen='desafio:AAAA-MM-DD'`. Si no coincide, queda como offline común.
  - No hace falta migrar la base, y el ranking no cambia.
- **Logros:** pasan de 25 a 28 con «Desafío cumplido», «Semana perfecta» (7 días seguidos) y «Coleccionista» (30 desafíos).
- **Inicio:**
  - La tarjeta muestra el desafío y la racha. Al cumplirlo pasa a «Cumplido hoy».
  - El cartel de campeón y la tarjeta para compartir dicen «Desafío del día cumplido».
  - La racha se guarda en el dispositivo, así que también la tienen los invitados.
- **Bienvenida y marcas guía:**
  - La bienvenida son 3 tarjetas que aparecen la primera vez.
  - Las marcas guía aparecen una sola vez cada una: menú de abajo, pausa, decisión de penal e «Ir a mi cruce».
  - En Ajustes, «Ver de nuevo» reabre la bienvenida.
- **Planteles parejos:**
  - El desafío se juega con el mismo equilibrio que el online: cada once queda cerca de 78, con rango de 70 a 85. Gana la táctica, no el plantel.
  - Los rivales salen al azar, sin pantalla para elegirlos.
  - El servidor solo lo cuenta como desafío si la carrera llega con `mix = 1`.
  - En offline, el encabezado de la elección ya no muestra la lista del lobby online.
- **Datos:**
  - El dueño decidió sacar a `estudiantessl` (sin ficha en `TM`) de la Copa de Cuyo, que queda con 9 clubes.
  - Cuyo entra al desafío desde el 13/12. El ciclo tiene fecha de inicio, así que los desafíos ya anunciados no cambian.
- **Racha por cuenta:**
  - `GET /api/auth/desafios` devuelve los desafíos cumplidos y validados de la cuenta.
  - El inicio los une con los del dispositivo, guardados aparte por cuenta (`desafios:<usuario>`), así que la racha se suma entre celulares.
  - Córdoba no ofrece mata-mata, así que en el desafío va en liga.
- **Tests nuevos:** `test-desafio.js` (rápido) y `test-ui-desafio.js` (largo). También se sumaron casos a `test-logros.js`, `test-servidor.js` y `tests/cloudflare-worker.test.mjs`.
- **Fallas que ya estaban en main:**
  - `test-ui-ajustes.js` («desde la partida se cambia la paleta…») también falla en main sin estos cambios.
  - `test-ui-campeon.js` falló una vez por tiempo de espera y después pasó dos veces seguidas.

## Actualización 10/12/2026 (5): pie al azar para quien no tiene dato

Decisión del dueño: el pie pesa poco en el juego, así que quien no tiene pie en las fuentes recibe uno al azar, con mayoría diestra, salvo por la banda izquierda, donde la mayoría es zurda. Es una regla del juego, `asegurarPies` en `public/player-regens.js`, y se aplica en los mismos lugares que la de laterales: al importar y en cada cierre de temporada (juveniles y regens incluidos). Los CSV no se tocan.
- **Proporciones:** LI, MI y EI son 80% zurdos, 17% diestros y 3% ambidiestros. LD, MD y ED son 92% diestros. El resto, 78% diestros, 19% zurdos y 3% ambidiestros.
- **Orden:** va después de la regla de laterales, así quien pasó a un lateral recibe el pie de esa banda.
- **Determinismo:** depende del club y el nombre, así que el mismo jugador recibe siempre el mismo pie.
- **Rótulo:** `footRule` y `footSource` «Regla del juego: pie al azar (sin dato en las fuentes)».
- **Resultado:** 1.382 jugadores reciben pie y ninguno queda sin dato. Esto cierra PLA-16 en el juego; el dato real sigue pendiente donde no hay fuente.

## Actualización 10/12/2026 (4): pares «mismo apellido», choques y lo que sigue bloqueado

- **Pares «mismo apellido» (23), con el criterio del dueño.** Si se conocen las dos fechas de nacimiento, mandan. Sin fecha nuestra, es la misma persona si la edad coincide con la de TM (±1 año) y la línea de TM cae en la nuestra. Sin edad, si la línea coincide y el nombre es compatible. Herramienta: `tools/vigencia-planteles.js --resolver-apellido`.
  - **11 son la misma persona.** Toman el nombre de las fuentes y conservan media, atributos y dorsal. Por ejemplo, «Sebastián Carruega» pasa a «Ignacio Carruega» (Comunicaciones) y «David Acuña» a «Enzo Acuña» (Sarmiento de Resistencia). Se completaron la fecha de nacimiento y el pie de TM, con la nota de procedencia en el CSV.
  - **12 son personas distintas.** El nuestro sale porque no figura en ninguna fuente, y entran 9 jugadores de TM confirmados por Promiedos en la misma línea, con la **media estimada** y rotulada. Las otras 3 altas no se aplicaron porque solo figuran en TM.
  - Güemes tenía dos pares mal rotulados: TM tiene dos «Alan González», cada uno con la misma fecha que uno de nuestros «Agustín González», así que son las mismas personas y no se tocan.
  - En Vélez sale Thiago Villalba, que figuraba en la web oficial del club al 05/11 pero no está hoy en TM ni en Promiedos, y entra el arquero Franco Villalba.
  - Reporte: `planteles/fuentes/mismo-apellido-2026-12-10.md`.
- **Choques de línea sin segunda fuente: 29, para que decida el dueño.** No se tocan. Son 23 de la revisión del 09/12 (otros 3 ya quedaron en la línea de TM por correcciones posteriores) y 6 en los que Promiedos coincide con nuestra línea y TM no. Lista: `planteles/fuentes/choques-para-el-duenio.md`.
- **PLA-03:** cerrado. Thiago Díaz ya no está en Villa Mitre.
- **E0:** no quedan PR abiertos.
- **Sigue bloqueado por fuentes (PLA-05):** puestos y pies de Primera C y la Promocional. De los 1.404 jugadores sin pie, 1.074 son de esas dos categorías: Promiedos no las cubre, TM no tiene el pie de esos jugadores, y FM, Mundoascenso y Ceroacero bloquean con anti-bots. Se puede retomar si el dueño consigue un export de FM.

## Actualización 10/12/2026 (3): regla de laterales, pies y fuentes de Football Manager

- **Regla del juego: 3 o 4 laterales por plantel.** A pedido del dueño, todo club tiene al menos 1 LD, al menos 1 LI y 3 laterales en total (2 + 2, 2 + 1 o 1 + 2), más allá de las fuentes. La regla solo **completa**: los clubes que según las fuentes tienen más laterales quedan como están, y al agregar nunca se pasa de 2 por lado. Vive en `asegurarLaterales` (`public/player-regens.js`) y se aplica en dos lugares: al importar (`import-squads.js`, así que los CSV siguen fieles a las fuentes) y en cada cierre de temporada de una carrera (al final de `ajustarTamano`). Orden para elegir a quién pasar a lateral: 1) LD/LI como puesto secundario con fuente; 2) central con el pie de ese lado; 3) volante o extremo de esa banda; 4) el central de menor media. Los pasos con centrales no dejan al club con menos de 3 mientras haya otra opción. El jugador cambiado lleva `roleRule`, conserva su puesto anterior en `roleOrig` y su `roleSource` dice «Regla del juego», nunca dato de fuente. Resultado: **141 jugadores en 73 clubes** pasan a LD/LI, y ahora los 200 clubes cumplen la regla. Test: `test-laterales.js` (casos de unidad, los 200 clubes publicados y una carrera que cierra temporada).
- **«Posible mismo jugador» con misma fecha de nacimiento (34 pares).** Se toman como la misma persona: siguen en el plantel con su nombre y se completó el pie de TM donde faltaba (6 jugadores, todos de Uruguay). Los pares que solo comparten apellido (25) quedan para revisión del dueño en `planteles/fuentes/vigencia-2026-12-10.md`.
- **Nombres con restos de Wikipedia.** Dos jugadores uruguayos publicados se llamaban «Fabricio Formiliano 15px|Capitán» y «Alejo Macelli 12px|Capitán». Se limpió el nombre en los CSV de origen (y en dos borradores sin publicar).
- **Fuentes de Football Manager: bloqueadas.** Se habilitaron `www.footballmanagerblog.org` y `sortitoutsi.net` en el entorno, pero los dos sitios responden 403 con un desafío anti-bots de Cloudflare («Just a moment»). No se intentó saltearlo, así que no se completaron pies ni puestos desde FM. Si el dueño exporta los datos de FM (por ejemplo, un CSV del juego), se pueden cruzar con el mismo criterio de dos fuentes.

## Actualización 10/12/2026 (2): lo que quedaba abierto, con dos fuentes

Criterio del dueño: **baja** si el jugador no figura ni en Transfermarkt (TM) ni en Promiedos; **alta** si figura en los dos y las dos fuentes coinciden en la línea. La **media de cada alta es una estimación propia**: mediana de su línea en el club, o percentil 25 si tiene 20 años o menos, rotulada así en `rating_source`. Uruguay entra con el mismo método.

| Hallazgo | Estado | Qué se hizo |
|---|---|---|
| PLA-13 | **Resuelto donde hay dos fuentes** | `tools/vigencia-planteles.js`: **454 bajas y 544 altas** en los clubes con plantel en TM y en Promiedos. Límites: mínimo 20 por club, 2 arqueros y máximo 32. Primera queda con 893 jugadores (antes 933), la Nacional con 1.032 (antes 1.026) y B Metro con 631 (antes 534). Quedan en el reporte: 59 posibles «mismo jugador con otro nombre» (apodos como «Chimy» Ávila o «Nacho» Fernández, misma fecha de nacimiento; no se tocan), 35 bajas que no se aplicaron por los mínimos y 246 altas que no se aplicaron (solo en TM, sin acuerdo de línea o plantel completo). 60 clubes no tienen plantel en las dos fuentes, sobre todo Primera C, la Promocional y la Segunda de Uruguay, y no se tocan. Reporte: `planteles/fuentes/vigencia-2026-12-10.md`. |
| PLA-02, PLA-07, PLA-08 | **Resuelto donde hay dos fuentes** | `tools/segunda-fuente.js`: si TM y Promiedos coinciden contra el CSV, se cambian **493 puestos específicos y 110 líneas**. Los cambios a arquero o desde arquero nunca se hacen solos. No se pisan los 117 puestos que vinieron del dueño, de una planilla oficial o de la web de un club. Quedan 6 choques sin acuerdo entre fuentes. Después, `--solo-aplanados` corrige 95 puestos aplanados más, incluido Uruguay. Reporte: `planteles/fuentes/reporte-segunda-fuente-2026-12-10.md`. |
| PLA-10 | **Avanzado** | 55 clubes sin LI o LD, antes 74. Ferro sigue sin LI: Sebastián Corda no figura en el plantel de Promiedos, así que no hay segunda fuente. El resto son sobre todo clubes de Primera C y de la Promocional, sin puestos en ninguna fuente. |
| PLA-16 | **Avanzado** | Sin pie quedan 1.410 de 5.639 jugadores, antes 2.052 de 5.549. |
| REN-05 | Aceptado: después de la beta | Sin cambios. |

**Error encontrado y corregido:** el lector del plantel de TM descartaba a los jugadores con un ícono junto al nombre (lesionado, capitán). Por eso Marchesín, Paredes y Alarcón aparecían como «no figuran» en Boca. El lector pasó a `tools/tm-plantel.js`, compartido por `plantel-tm.js`, `puestos-fuente.js` y `nacionalidades-tm.js`, y saca también el dorsal, la fecha de nacimiento y la nacionalidad.

**Otros cambios:**
- La comparación de nombres (`buscar` en `tools/puestos-fuente.js`) acepta apellido paterno solo, nombres de más o de menos y tildes. Siempre exige un candidato único y no confunde «Juan Pablo López» con «Juan Pablo Pérez» (`test-buscar-nombres.js`).
- Mapa de clubes de Promiedos: `planteles/fuentes/promiedos-clubes.json` (186 clubes, `tools/mapa-promiedos.js`).
- Mapa de TM: 197 clubes, con la Segunda de Uruguay.
- Tests ajustados a las cantidades nuevas: calibración, `test-squads`, B Metro y Primera C. Los tests de B Metro y Primera C aceptan dorsales publicados en TM o Promiedos. En B Metro, si el grupo de dorsales de una línea ya está completo en el club, se acepta otro número libre. `test-tamano-plantel` usa San Lorenzo en lugar de Tigre (que bajó a 30).

## Actualización 10/12/2026: los 12 abiertos de los medios y bajos

| Hallazgo | Estado al 10/12 | Qué se hizo |
|---|---|---|
| REN-04 | **Resuelto (medido)** | Banco de prueba sobre el motor: ~5,5 ms por tick sin espectadores y ~7,6 ms con 60; cada `view()` cuesta ~0,035 ms. No hace falta cambiar código. Se vuelve a mirar en la prueba real con 10–20 personas. |
| REN-05 | **Aceptado: después de la beta** | Pasar los 394 KB de JS en línea a un archivo con hash es un cambio grande. Cloudflare ya los sirve comprimidos. |
| REA-01 | **Resuelto** | `test-desarrollo-multitemporada.js` (rápido, 0,2 s): los 933 jugadores de Primera pasan por `developRound` durante 10 temporadas. La media no se desvía (76,52 → 76,10), los ≤21 años crecen (+0,59), los ≥32 bajan (−3,02) y la dispersión se mantiene (5,61 → 5,60). |
| TOR-02 | **Resuelto** | `test-ui-personalizado.js` (largo, Playwright en Pixel 5): recorre el modo personalizado en copa, liga + playoffs y grupos + playoffs hasta el campeón. Encontró un error: la cabecera decía «Mata-mata» al pasar a los playoffs y «jugadores» en el modo sin conexión. Corregido en `index.html` (usa `displayFmt` y dice «clubes»). |
| PLA-11 | **Resuelto** | Ituzaingó tiene segundo arquero: Axel Almirón (TM y Promiedos, nacido el 20/06/2005). Media 44 **estimada**, 3 por debajo del titular, y dorsal 12 estimado, ambos marcados así en el CSV. |
| PLA-19 | **Resuelto** | Son personas distintas, según el id de perfil en Soloascenso: Franco González 33849 (Barrancas) y 33448 (Everton); Franco Barraza 27846 (Juventud de Bernal) y 32195 (U. D. Provincial). |
| PLA-16 | **Avanzado** | `tools/plantel-tm.js` leyó el plantel 2026 de TM de 179 clubes y completó **1.514 pies** (columna `pie_source`), solo donde estaba vacío. Sin pie quedan 2.052 de 5.549: nombres que no coinciden con TM, Uruguay y dos clubes sin plantel en TM (Juventud de Bernal, Mandarinas). No impide simular. |
| PLA-02, PLA-07, PLA-08 | **Avanzado** | `puestos-fuente.js --solo-aplanados` sobre los 20 CSV: **466 puestos** que estaban en el puesto por defecto de su línea pasan al puesto de TM dentro de la misma línea (92 MCD, 71 MO, 52 ED, 43 EI, 40 LI, 38 LD…). Quedan en el reporte, sin tocar, 164 choques de línea, 339 puestos específicos distintos de TM y 74 genéricos. Reporte: `planteles/fuentes/reporte-puestos-tm-2026-12-10.md`. |
| PLA-10 | **Avanzado** | Ciudad de Bolívar y Patronato ya tienen LD. Ferro sigue sin LI: TM dice que Sebastián Corda es lateral izquierdo y nosotros lo tenemos como LD, así que hace falta una segunda fuente. En el ascenso quedan clubes sin LI o LD por falta de puestos (PLA-05). |
| PLA-13 | **Avanzado (cola de contraste)** | `planteles/fuentes/plantel-transfermarkt-2026-12-10.md` compara cada plantel con TM: 1.741 nuestros no figuran en TM y 1.421 de TM no figuran en nuestro CSV. Incluye nombres escritos distinto, así que **no se agregó ni se borró a nadie**. Cada alta o baja necesita confirmación. |

Mapa de clubes de TM: `planteles/fuentes/transfermarkt-clubes.json` pasa de 58 a 181 clubes, tomados de las páginas de cada competición. Los 19 nombres ambiguos se asignaron a mano.

## Actualización 09/12/2026: estado de los críticos y altos

Se volvió a comprobar cada hallazgo crítico o alto contra el código de producción, que ahora es el Worker de Cloudflare (`src/`) más `public/`. `server.js` queda solo para desarrollo local.

**Resueltos en código:**
- **SEG-01 y SEG-02:** el dueño se identifica por `CHAT_OWNER_ID`, con jerarquía de sanciones (`shared/chat-owner.js`).
- **SEG-03:** se usa `cf-connecting-ip`, que pone Cloudflare y no se puede falsificar.
- **SEG-04:** el ranking separa lo verificado online de lo informado offline (`shared/ranking.js`).
- **SEG-05:** los títulos offline exigen cuenta y tienen tope por cuenta y por IP.
- **SEG-06:** se cuentan cuentas distintas (`cuentasDe`).
- **SRV-01:** hay límite de creación de salas por IP.
- **SRV-02:** `body()` acumula Buffers y responde una sola vez.
- **GUA-01:** se guarda en IndexedDB, con compresión y una ranura por clave.
- **REN-01:** se mandan deltas: 1,7 KB por envío contra 39,7 KB (`tools/medir-sse.mjs`).
- **REN-02:** Cloudflare comprime.
- **REN-03:** el cierre de temporada corre en un Web Worker (`cierre-worker.js`).
- **UI-01:** confirmación propia, sin `confirm()`.
- **UI-02:** versiones de caché por hash (`tools/versionar-estaticos.js` y `test-versiones`).
- **IMP-01:** las secundarias son puestos específicos.
- **IMP-03:** las nacionalidades del CSV llegan al juego. Primera C tiene 537 de 839 y Promocional 354 de 518; las que faltan tampoco están en la fuente.
- **TST-01 y TST-06:** `npm test` corre 61 tests y el Worker tiene 73.

**PLA-01 (39 puestos):**
- 29 ya estaban corregidos en los CSV.
- 4 jugadores ya no están en el plantel: Bouhier, Marcos Ortiz, Matías Núñez y Miró.
- El 09/12 se corrigieron 4 con fuente:
  - Villoldo: LI (Promiedos).
  - Jara: LD (El Gráfico).
  - Motroni: LD (Promiedos).
  - Martín González: LD (Promiedos).
- Resueltos el 09/12 (segunda pasada):
  - Dinocco: ED → LI. Promiedos dice «Defensa Lateral Izquierdo» y la línea DEF viene de Goal y ESPN. Que sea diestro no lo contradice (lateral cambiado).
  - Rubén Villarreal: LI → MI. Promiedos dice «Volante Izquierdo» y la línea MED viene de Cancha Llena.

**PLA-03 (21 nombres):**
- 18 ya no están en esos clubes o ya fueron corregidos.
- El 09/12 se corrigieron 2:
  - «Facundo Fagúndez» pasa a Franco Fagúndez (ESPN y FotMob, goleador de Morón).
  - «Joaquín Zárate» pasa a Jonathan Zárate (La Capital MdP, ESPN y Cancha Llena).
- Queda 1 sin evidencia: Thiago Díaz (Villa Mitre).

**PLA-06 (Federal A, tanda 4): parcialmente resuelto el 09/12.**
- Script: `tools/puestos-fuente.js` (antes `puestos-promiedos.js`). Lee el plantel de Promiedos (`formation_position`) y solo asigna el puesto si cae dentro de la línea que el CSV ya tenía de Mundoascenso o FM27. Son dos fuentes coincidentes.
- «Mediocampista Central» no cuenta como evidencia, porque Promiedos también se lo pone a defensores y delanteros.
- Resultado sobre 199 jugadores:
  - **28 puestos nuevos**: 6 laterales, 6 MCD, 7 MO, 3 MD/MI y 6 extremos.
  - 37 confirmados sin cambio.
  - 24 sin evidencia.
  - 83 no figuran en Promiedos.
  - Defensores de Vilelas (25) no tiene plantel en Promiedos.
- 2 choques de línea, que no se tocaron:
  - Nicolás Germanier (Gimnasia CdU): MED para nosotros, «Delantero Izquierdo» en Promiedos.
  - Ivo Di Buo (Sarmiento R): MED, «Delantero Derecho».
- Fuera de la tanda, un choque más que tampoco se tocó: Ivo Cháves (Gimnasia y Tiro, Primera Nacional), MED para nosotros y «Defensa Lateral Derecho» en Promiedos.

**PLA-05 (Primera C y Promocional): sigue abierto por falta de fuente.** El 09/12 se probó:
- Promiedos tiene 4 de 28 equipos de Primera C, casi todos con puesto genérico, y ningún equipo de Promocional.
- Soloascenso tiene fichas por jugador, pero el campo «Puesto:» viene vacío.
- Mundoascenso bloquea con desafío de Cloudflare.
- FotMob no responde a pedidos automáticos.

Segunda búsqueda (09/12, con permiso del dueño, que no tiene FM27). Cada sitio se habilitó de a uno y se quitó si no servía:

| Fuente | Resultado |
|---|---|
| Sofascore (API) | 403 en todo, también desde un navegador headless |
| Ceroacero | Desafío anti-robots de Cloudflare, también con navegador |
| BeSoccer | 403/406 de su CDN, también con navegador |
| Transfermarkt | Al principio el servicio de entornos rechazó agregarlo. Después **lo agregó el dueño a mano y responde** (ver abajo) |
| ESPN | Responde, pero solo da la línea (A/D/M) |

**PLA-05: resuelto en gran parte con Transfermarkt (09/12).**
- Se usó `tools/puestos-fuente.js --fuente transfermarkt`, con la tabla de clubes en `planteles/fuentes/transfermarkt-clubes.json`. Cada club se revisó a mano con el buscador de TM y las coincidencias de plantel.
- Se toma el plantel de la temporada más reciente con datos.
- Criterio igual al #150:
  - el puesto de TM solo se asigna si cae dentro de la línea que el CSV ya tenía de otra fuente (Soloascenso, Soccerway, etc.);
  - «Defensa», «Centrocampista» y «Delantero» no cuentan como evidencia;
  - «Mediapunta» se carga como MO (D-4).
- Resultado:
  - **263 puestos nuevos.** Primera C: 249 en los 28 clubes. Federal A: 4 en Defensores de Vilelas. Promocional: 10, ya que TM casi no la cubre (1 a 5 jugadores por club).
  - Por puesto: 30 POR, 38 DFC, 20 LD, 16 LI, 13 MCD, 31 MC, 5 MD, 7 MI, 32 MO, 12 ED, 10 EI y 49 DC.
  - 12 confirmados sin cambio.
  - 46 jugadores con puesto genérico en TM.
  - 41 choques de línea que no se tocaron (por ejemplo, volantes que TM da como lateral o delantero centro). Merecen revisión individual.
  - 867 jugadores no figuran en TM.
- Sin plantel en TM: SAT, Juventud de Bernal, Las Mandarinas, Belgrano (Zárate) y U. D. Provincial.
- El reporte completo está en `planteles/fuentes/reporte-transfermarkt-2026-12-09.md`.

**Nacionalidades (09/12).**
- **Problema de formato.** El juego guardaba la nacionalidad de dos maneras:
  - con código de 3 letras («ARG», «URU», «PAR»…): unos 4.250 jugadores;
  - con el nombre del país («Argentina», «Uruguay»).

  La ficha busca la bandera por nombre, así que los jugadores con código mostraban 🏳️ y la sigla. Ahora la ficha (`natNombre` en `public/index.html`) convierte el código o la minúscula al nombre del país, y se agregaron las banderas que faltaban. Las 37 nacionalidades presentes tienen bandera.
- **Faltantes.** Había 696 jugadores sin nacionalidad:
  - Primera C y Promocional: 453;
  - Segunda uruguaya: 242;
  - Cipolletti: 1.

  `tools/nacionalidades-tm.js` completó **187** con la bandera del plantel del club en Transfermarkt: 127 de Uruguay y 60 de Argentina. Solo asigna cuando el nombre coincide y no pisa datos ya cargados. Reporte: `planteles/fuentes/reporte-nacionalidades-2026-12-09.md`.
- **Quedan 509 sin dato**, que la ficha muestra como «Nacionalidad sin confirmar»:
  - 58 «Juvenil» de relleno de los planteles uruguayos: no son jugadores reales.
  - 31 jugadores uruguayos que TM no lista.
  - Unos 420 del ascenso argentino, sobre todo de la Promocional: TM no los lista, y las fichas de Soloascenso no traen la nacionalidad. Belgrano (Zárate), SAT y U. D. Provincial no tienen página en TM.
- **Otras fuentes probadas después del #153 (09/12), sin resultado:**
  - Promiedos: no tiene los planteles de la C. En el único plantel revisado (Almirante Brown), todos figuran como Argentina, así que no está claro que sea un dato real.
  - Búsqueda global en TM: en una muestra de 8, ninguno apareció en nuestro club; solo homónimos.
  - FotMob: no tiene planteles de la C ni de la Segunda uruguaya.
  - Mundoascenso: pide la verificación anti-bots de Cloudflare.
- **Decisión del dueño (09/12):** los 451 que quedan sin dato (sin contar los «Juvenil» de relleno) se dejan como «Nacionalidad sin confirmar» hasta que aparezca una fuente firme, por ejemplo la lista de buena fe de un club. No se asume «Argentina» por defecto.
- **Ojo con la Segunda uruguaya:** si se vuelve a generar el CSV con `tools/uruguay-planteles.js`, hay que volver a correr `tools/nacionalidades-tm.js`.

**Revisión de choques de línea (09/12).** Se revisaron 44 casos: los 41 de TM más los 3 de Promiedos (Germanier, Di Buo e Ivo Cháves). El script `tools/revisar-choques.js` lee la ficha de cada jugador en TM, con su puesto principal y los secundarios, y decide en este orden:
1. Si el principal de TM cae en la línea del CSV, se asigna ese puesto.
2. Si el principal de TM y Promiedos coinciden en otra línea, son dos fuentes contra una y se cambia la línea.
3. Si algún secundario de TM cae en la línea del CSV, se asigna ese puesto.

Resultado:
- **17 asignados sin cambiar la línea.** Ejemplos: Acevedo (Leones) pasa a MD, Germanier a MI, Di Buo a MD y Campuzano a EI.
- **1 cambio de línea:** Ivo Cháves (Gimnasia y Tiro) pasa de MED a DEF, como LD. TM y Promiedos lo dan como lateral derecho.
- **26 pendientes.** TM los ubica en otra línea, pero no hay una segunda fuente que lo confirme; dos de ellos ni siquiera tienen ficha en TM.

Reporte: `planteles/fuentes/reporte-choques-2026-12-09.md`.

Sigue pendiente:
- los jugadores sin dato en TM, sobre todo de la Promocional;
- los 26 choques sin segunda fuente.

## Actualización 09/12/2026: revisión de los 53 medios y bajos

Cada ficha media o baja se volvió a comprobar contra el código actual (Worker en `src/`, `public/`, tests y workflows) y contra los planteles publicados (`public/squads.json`).

| Estado | Cantidad | Fichas |
|---|---:|---|
| **Resuelto** | 36 | REN-06, REN-07, SRV-03, SRV-04, SRV-05, SRV-06, SRV-07, SRV-08, SRV-09, SEG-07, IMP-02, IMP-04, IMP-05, MOT-03, MOT-04, MOT-07, REA-03, TOR-01, SOC-01, UI-03, UI-04, GUA-02, GUA-03, TST-02, TST-03, TST-04, TST-05, TST-07, TST-08, TST-09, PLA-04, PLA-09, PLA-12, PLA-17, PLA-18, PLA-20 |
| **Aceptado / decisión tomada** | 5 | PLA-14, PLA-15, MOT-05, MOT-06, REA-02 |
| **Abierto** | 12 | REN-04, REN-05, REA-01, TOR-02, PLA-02, PLA-07, PLA-08, PLA-10, PLA-11, PLA-13, PLA-16, PLA-19 |

**Resueltos (evidencia):**
- REN-06: caché corto del ranking y del perfil (`src/careers.mjs`, `shared/ranking.js`, `test-ranking`).
- REN-07: el caché de sesiones del Worker (`src/auth.mjs`) purga las vencidas y tiene tope de 5.000 (test en `tests/cloudflare-worker.test.mjs`). Corregido el 09/12.
- SRV-03, SRV-05, SRV-06: espectadores sin conectar vencen (`SPEC_TTL`), las salas terminadas se liberan y un reloj que falla se aísla (`test-servidor`). En producción, además, cada sala es su propio Durable Object.
- SRV-04: tope de 1.000 conexiones al chat (`src/chat-hub.mjs`) y `onerror` en el cliente con aviso y vuelta al menú.
- SRV-07: URI mal formada da 400, no se sirven directorios hermanos de `public` y `.json` tiene su tipo MIME (`server.js`, solo desarrollo local; en producción sirve Pages). Corregido el 09/12, con test.
- SRV-08: cada punto de entrada restaura la mezcla (`test-mezcla`).
- SRV-09: la migración a Cloudflare + Neon está hecha y en producción. Los PR #89–#91 se cerraron.
- SEG-07: el límite de login es por IP real + usuario.
- IMP-02 e IMP-04: `tools/regenerar-planteles.js` regenera todo desde los CSV y `test-planteles-sync` falla si el juego no coincide con los CSV.
- IMP-05: el importador valida el vocabulario (`test-importador`). El CSV de Primera C sigue usando ARQ, pero el importador lo normaliza.
- MOT-03: no queda ningún jugador MP ni LIB en el juego (decisión D-4: MP → MO).
- MOT-04: el SD tiene su propio perfil de valoración (`SD_W` en `public/data.js`).
- MOT-07: el árbitro busca un lugar despejado en los córners (`public/sim2d.js`, `test-corner-2d`).
- REA-03: la Copa Argentina solo acepta clubes argentinos (test en el Worker).
- TOR-01: `test-custom-tournaments` pasa y está en `npm test`.
- SOC-01: la descripción del perfil se edita (`src/social.mjs`).
- UI-03: el cierre de temporada corre en un Web Worker (REN-03, `test-cierre-worker`). No se probó en un Android real.
- UI-04: se guarda al ocultar la página (`test-ui-movil`).
- GUA-02: los abandonos se guardan en el almacenamiento del Durable Object del lobby.
- GUA-03: producción es Cloudflare Pages + Worker + Neon, y el dueño se identifica por `CHAT_OWNER_ID`.
- TST-02 a TST-05: todos los tests corren y pasan (`npm test` 61, `test:completo` 78). No queda ninguno en «pendientes».
- TST-07: ningún workflow hace commit ni push.
- TST-08: `ci.yml` corre en cada PR.
- TST-09: ESLint con `no-undef` (`tools/lint.js`).
- PLA-04: Santiago Villalba ya está solo en Chaco For Ever. El de Defensores de Glew es otro jugador, arquero.
- PLA-09: las 9 secundarias con fuente están cargadas (`test-importador`).
- PLA-12: `test-federal-a-tanda3` y `test-federal-a-runtime` pasan.
- PLA-17: ningún plantel pasa de 32 (`test-tope-planteles`).
- PLA-18: Juan Pablo López queda solo en Puerto Nuevo y Simón Martínez aparece una sola vez. El PR #79 se cerró y el trabajo se hizo por otra vía.
- PLA-20: Lozada Echenique está en el juego y `test-plantel-calibration` pasa.

**Aceptados:**
- PLA-14 y PLA-15: dorsales y medias estimados. Están documentados como tales y se reemplazan solo con fuente oficial.
- MOT-05, MOT-06 y REA-02: comportamiento del motor que se dejó como está. Las auditorías de equilibrio no muestran anomalías.

**Abiertos:**

| Ficha | Estado hoy | Próximo paso |
|---|---|---|
| PLA-10 | **Primera resuelta el 09/12** (ver abajo). En la Primera Nacional, Ferro no tiene LI, Ciudad de Bolívar no tiene LD y Patronato no tiene LD: TM no permite resolverlo sin pisar un puesto ya cargado. En el ascenso hay muchos casos más, por la falta de puestos (PLA-05). | Los 16 puestos que TM contradice necesitan una segunda fuente. |
| PLA-11 | Ituzaingó sigue con un solo arquero. | Buscar el plantel en TM. |
| PLA-07 | 178 casos: 144 extremos con línea MED y 34 MO con línea DEL. | Revisar contra TM, como los choques. |
| PLA-02, PLA-08 | Cruces de línea dudosos y jugadores sin verificación individual. | Mismo método TM. |
| PLA-13 | Vigencia de Primera Nacional: altas y bajas del 08/11 sin contrastar. | Contrastar con TM (planteles 2026). |
| PLA-19 | Homónimos de la Promocional: «Franco González» en Barrancas y en Everton, «Franco Barraza» en Juventud de Bernal y en U. D. Provincial. | Confirmar con fuente si son personas distintas. |
| PLA-16 | 3.566 de 5.548 jugadores sin pie hábil. | Solo con fuente. No impide simular. |
| REN-04 | `view()` se calcula por jugador en cada tick. Con una sala por Durable Object, el riesgo es menor. | Medirlo en la prueba real con 10–20 personas (12 y 13/12). |
| REN-05 | `index.html` lleva 394 KB de JS en línea, que se bajan en cada visita (comprimidos por Cloudflare). `squads.json` no lo baja el navegador. | Pasar el JS a un archivo con hash. Es un cambio grande: después de la beta. |
| REA-01 | La auditoría de 60 temporadas sigue sin pasar por `developRound`. Las carreras con desarrollo sí tienen tests. | Agregar el desarrollo a la auditoría larga. |
| TOR-02 | Falta un recorrido funcional completo del modo personalizado. | Recorrido con Playwright. |

**PLA-10, laterales (09/12).** Los 6 clubes de Primera y Primera Nacional sin LI o sin LD tenían a sus jugadores aplanados en el puesto por defecto de su línea: DFC, MC o DC. Se corrió `tools/puestos-fuente.js --fuente transfermarkt --solo-aplanados`:
- **Criterio:** solo se completa un puesto aplanado, y solo si el principal de TM cae dentro de la línea que el CSV ya tiene de otra fuente (TyC o la web del club).
- **No se tocaron:**
  - 16 jugadores que ya tenían otro puesto específico cargado.
  - 13 choques de línea.

  Todos quedan en el reporte.
- **32 puestos completados:**
  - Defensa y Justicia: 13. Ahora tiene 2 LI y 2 LD (Domínguez, Rodríguez, Portillo, Souto).
  - Tigre: 7.
  - Banfield: 8.
  - Ferro: 1.
  - Ciudad de Bolívar: 1.
  - Patronato: 2.
- **Enlaces de TM equivocados en el CSV.** El `fuente_rol` de Defensa citaba el club 1244 de TM, que es otro equipo (el plantel de Luca Zidane). El de Tigre citaba el 1188, que tampoco es Tigre. Los correctos son el 2402 y el 11831. Los jugadores sin cambio conservan esa cita vieja.
- **Reporte:** `planteles/fuentes/reporte-laterales-2026-12-09.md`.
- **Efecto secundario:** con los planteles nuevos, `test-banco-partidos` mostró un caso borde del motor que ya existía. En el modo con 2D, si el 2D cobraba un córner en el mismo tick en que se cumplía el tope de descuento, el partido terminaba con el córner colgado. Ahora `hostedAdvance` no cierra el tiempo mientras haya una pelota parada pendiente. Esa espera ya tiene su propio plazo en `advanceMatch`. En 60 partidos con 10 semillas no quedó ninguna sin resolver.

---

## 1. Resumen general del estado del juego

**Qué funciona y está comprobado (tests ejecutados el 26/11/2026):**
- Motor de partidos.
- 2D sin valores NaN y con orientación correcta.
- Sustituciones en pleno partido (corregidas en esta rama).
- Formaciones SD+DC (corregidas en esta rama).
- Abandonos y reemplazos online.
- Carrera, desarrollo y regens con guardado y carga a nivel motor.
- Copa real, penales, clásicos y pelotas paradas del motor.
- Integridad de los CSV de B Metro, Primera C, Promocional y Federal A (tandas 1, 2 y 4).
- Auditorías de equilibrio de 60 temporadas (última corrida tras `c6f6f7d`, sin errores).

**Qué impide publicar con tranquilidad:**
1. **Seguridad del chat y de los rankings.** El dueño del chat se identifica por un nombre que cualquiera podría registrar. Los moderadores pueden sancionar al dueño. Los rankings se pueden inflar con datos inventados y los límites por IP se esquivan con un encabezado.
2. **Pérdida de carreras.** Una carrera realista argentina ocupa ~3,6 M de caracteres y no entran dos en el almacenamiento del navegador.
3. **Estabilidad del servidor.** Con 60 pedidos sin cuenta se llena el servidor. El lector de pedidos responde mal ante errores y rompe los acentos.
4. **Rendimiento en móvil.** La carga inicial es de 3,2 MB sin compresión (16,8 s en un Android emulado con red lenta). El online envía ~55 KB por segundo y por jugador, y el cierre de temporada congela la pantalla ~11 s.
5. **Calidad de datos de planteles:**
   - El importador descarta las posiciones secundarias.
   - 1.357 jugadores de Primera C y Promocional no tienen puesto específico.
   - 199 jugadores de Federal A tienen puestos aplanados.
   - Hay 39 errores de posición confirmados y 21 nombres sospechosos.
6. **Tests y CI.** `npm test` está roto desde la primera línea. Fallan 8 tests rápidos y el servidor y la base de datos no tienen ningún test.
7. **Trabajo divergente.** 7 PR abiertos sin integrar tocan estos mismos problemas: tráfico SSE, migración a Cloudflare/Neon, Primera C y Promocional. Las 2 correcciones verificadas de esta rama tampoco están en `main`.

### Problemas abiertos por área y gravedad

> **Foto del 26/11.** El estado al 09/12 está en las dos secciones «Actualización 09/12/2026» al principio del documento. De los 75: los críticos y altos están resueltos, salvo datos de planteles sin fuente (PLA-03, PLA-05 y PLA-06, parciales). De los 53 medios y bajos, 36 están resueltos, 5 aceptados y 12 abiertos.

| # | Área | Crítica | Alta | Media | Baja | Total |
|---|---|---:|---:|---:|---:|---:|
| 1 | Rendimiento y optimización (REN) | 0 | 3 | 2 | 2 | 7 |
| 2 | Servidor y online (SRV) | 0 | 2 | 5 | 2 | 9 |
| 3 | Seguridad y anti-trampas (SEG) | 2 | 4 | 1 | 0 | 7 |
| 4 | Planteles (PLA) | 0 | 4 | 12 | 4 | 20 |
| 5 | Importadores y sincronización (IMP) | 0 | 2 | 2 | 1 | 5 |
| 6 | Motor, formaciones, valoración e IA (MOT) | 0 | 0 | 3 | 2 | 5 |
| 7 | Modo realista y temporadas (REA) | 0 | 0 | 1 | 2 | 3 |
| 8 | Personalizado y torneos (TOR) | 0 | 0 | 2 | 0 | 2 |
| 9 | Rankings, perfiles, chat (SOC) | 0 | 0 | 0 | 1 | 1 |
| 10 | Interfaz y Android (UI) | 0 | 2 | 1 | 1 | 4 |
| 11 | Guardados y base de datos (GUA) | 1 | 0 | 2 | 0 | 3 |
| 12 | Tests, CI y mantenimiento (TST) | 0 | 2 | 4 | 3 | 9 |
| | **Total abiertos** | **3** | **19** | **35** | **18** | **75** |

Además: **2 resueltos** (sección 5) y **2 descartados** (sección 6.2).

Por estado:
- **57 confirmados.**
- **15 pendientes de verificar.**
- **3 en curso:** trabajo en PR sin integrar. Otros 3 confirmados tienen una solución parcial en un PR abierto, indicada en cada ficha.

> Varios problemas de seguridad y social (chat, rankings) se cuentan una sola vez en el área donde está la causa. En el área 9 solo se cuenta lo exclusivo de esa área y se remite a SEG/REN.

---

## 2. Fuentes recuperadas y método

| Fuente | Ubicación | Estado |
|---|---|---|
| Primera auditoría técnica general (A1–A5, B1–B10, C1–C15, D) | **No está en el repositorio.** Se escribió en el archivo de plan de la sesión, que luego fue sobrescrito por otros planes. Se reconstruyó desde el registro de la sesión. | Recuperada y reverificada en código y tests (sección 4) |
| Auditoría general de posiciones | `planteles/auditoria-general-posiciones-2026.md` (sin commit) | Incorporada completa (PLA, IMP, MOT) |
| Investigación 155/156 de calibración | Informe de la sesión del 26/11 | Incorporada (PLA-20) |
| Auditoría Federal A | `planteles/auditoria-federal-a-2026-11-11.md` | Incorporada (PLA-14, PLA-15) |
| Auditoría Primera C | `planteles/auditoria-general-primera-c-2026.md` y `planteles/borradores/primera-c-2026/*.md` | Incorporada (PLA-14, PLA-18) |
| Resumen de equilibrio de 60 temporadas | `planteles/auditoria-resumen-60-temporadas.md` y JSON de auditoría | Incorporada (PLA-15/16/17, REA-01) |
| Vigencia de Primera Nacional | `planteles/borradores/primera-nacional-2026/auditoria-vigencia-2026-11-08.md` | Incorporada (PLA-13) |
| Promocional: auditoría ampliada y homónimos | `planteles/borradores/promocional-amateur-2026/*.md` | Incorporada (PLA-19) |
| Historial Git, ramas y PR | `git log`, `git ls-remote` y PR de GitHub #1–#91 | Revisado (sección 6.3) |

**Cómo se verificó cada estado (26/11/2026):**
- Búsquedas en el código actual de la rama.
- 22 tests rápidos ejecutados hoy.
- Para los tests largos, la última corrida en la sesión, con su commit.
- Lectura de los PR abiertos.

**Límites:**
- No se consultó la base de datos de producción ni las variables de entorno del servidor.
- No se probó en un Android real (solo Chromium emulando un Pixel 5).
- Football Manager no es accesible desde este entorno: el proxy responde 403 para FMInside, sortitoutsi, Transfermarkt, BDFA y Sofascore.
- Los PR abiertos no se ejecutaron: su estado es el que declaran.

---

## 3. Problemas críticos y prioritarios (top 12)

| Prioridad | ID | Problema | Por qué primero |
|---:|---|---|---|
| 1 | SEG-01 | Dueño del chat identificado por un nombre que se puede registrar | Toma total de la moderación con un registro; se arregla con poco riesgo |
| 2 | SEG-02 | Moderadores pueden silenciar al dueño y levantar sus sanciones | Mismo código que SEG-01; conviene hacerlos juntos |
| 3 | GUA-01 | Las carreras realistas no entran en `localStorage` | Pérdida de progreso del jugador |
| 4 | SRV-02 | `body()` responde dos veces y rompe el UTF-8 | Respuestas falsas y texto corrupto; base de cualquier otra corrección del servidor |
| 5 | SRV-01 | Saturación de salas sin autenticación | Cualquiera tira el online con 60 pedidos |
| 6 | SEG-03 | `X-Forwarded-For` falsificable | Anula todos los límites por IP; lo necesitan SRV-01 y SEG-05 |
| 7 | TST-01 / TST-06 | `npm test` roto; servidor sin tests | Sin red de seguridad, cada corrección es riesgosa |
| 8 | UI-02 | Versiones de caché desfasadas (se agravó en esta rama) | Los jugadores pueden correr un motor viejo con una interfaz nueva |
| 9 | REN-02 / REN-01 | Sin compresión; online de ~55 KB por segundo y por jugador | Carga lenta y consumo de datos en móviles; el PR #89 ya avanza en esto |
| 10 | REN-03 | Cierre de temporada bloqueante (~11 s) | Riesgo de que el jugador cierre la app durante el cierre |
| 11 | IMP-01 | El importador descarta las posiciones secundarias | Bloquea toda la corrección de secundarias |
| 12 | PLA-03 / PLA-01 | 21 identidades dudosas; 39 errores de posición confirmados | Lo más visible de los datos; las identidades primero |

---

## 4. Listado completo de hallazgos

Formato de cada ficha:
- **Gravedad** y **estado**.
- **Impacto** en el juego.
- **Solución** posible.
- **Dependencias** («depende de» y «bloquea»).
- **Archivos** involucrados.
- **Evidencia** (informe original o comprobación).

### 4.1 Rendimiento y optimización

**REN-01 — El online envía el estado completo en cada tick (~55 KB por jugador)**
- Gravedad: alta · Estado: confirmado. Solución en curso en el PR #89 (borrador, sin integrar y sin pruebas de carga).
- Impacto: ≥3 MB/min por jugador; ~190 MB/h de datos móviles (estimación); parseo y re-render completos cada segundo en Android.
- Solución: deltas por fase y gzip del SSE (es lo que implementa el PR #89; falta validarlo).
- Dependencias: relacionada con REN-04. Bloquea la experiencia móvil online.
- Archivos: `public/engine.js` (`view`, `push`), `server.js` (`/ev`), `public/index.html`.
- Evidencia: primera auditoría B10; medición en memoria (23 KB en `pick`, 53–57 KB en partidos); un cliente recibió 1,87 GB en la prueba de carga; PR #89.

**REN-02 — El servidor no comprime; la carga inicial pesa 3,2 MB**
- Gravedad: alta · Estado: confirmado (comprobado hoy: no hay zlib/gzip en `server.js`).
- Impacto: 16,8 s de carga en Pixel 5 emulado (1,6 Mbps y CPU 4× más lenta). `squads.js` pesa 2,63 MB (161 KB con gzip).
- Solución: gzip/brotli (precomprimido), caché larga con hash; cargar `squads` por división.
- Dependencias: se hace junto con UI-02 y REN-05.
- Archivos: `server.js`, `public/index.html`, `public/squads.js`.
- Evidencia: primera auditoría B6; medición con Playwright.

**REN-03 — El cierre de temporada realista bloquea el hilo principal ~11 s**
- Gravedad: alta · Estado: confirmado en el servidor (11,2 s; 11,7 y 12,6 s en `test-realista`). En Android la cifra de 30–60 s es una **estimación no verificada**.
- Impacto: pantalla congelada y riesgo de que el jugador cierre durante el cierre de temporada.
- Solución: Web Worker o procesamiento en tramos; guardar antes y después.
- Dependencias: bloquea UI-03; relacionado con GUA-01.
- Archivos: `public/engine.js` (`careerClose`), `public/index.html` (`cxLoading`).
- Evidencia: primera auditoría B5.

**REN-04 — `view()` se recalcula por jugador y por espectador en cada tick**
- Gravedad: media · Estado: pendiente de verificar (riesgo de CPU con 60 salas × 60 espectadores; la prueba de carga no terminó).
- Solución: cachear la parte común de la vista por tick.
- Dependencias: va junto con REN-01.
- Archivos: `public/engine.js`.
- Evidencia: primera auditoría C2.

**REN-05 — `squads.js` y `squads.json` duplicados; 237 KB de JS en línea sin caché**
- Gravedad: baja · Estado: confirmado.
- Solución: servir una sola copia y extraer el JS de `index.html`.
- Dependencias: va junto con REN-02.
- Archivos: `public/squads.*`, `public/index.html`.
- Evidencia: primera auditoría D.

**REN-06 — El ranking de técnicos y el perfil público recorren todas las carreras en cada pedido**
- Gravedad: media · Estado: confirmado en código.
- Impacto: crece con los usuarios.
- Solución: caché de corta duración o consultas agregadas.
- Archivos: `store.js` (`rankingTecnicos`, `perfilPublico`).
- Evidencia: primera auditoría C9.

**REN-07 — `UCACHE` de sesiones nunca se purga**
- Gravedad: baja · Estado: confirmado en código.
- Solución: purga periódica y tope de tamaño.
- Archivos: `store.js`.
- Evidencia: primera auditoría C10.

### 4.2 Servidor, conexiones y online

**SRV-01 — `/act` permite crear salas sin límite; 60 pedidos dejan el servidor «lleno»**
- Gravedad: alta · Estado: confirmado (reproducido en un servidor local; hoy no hay `rlOk` en `/act`).
- Impacto: denegación del online con un script trivial.
- Solución: límite por IP real o uid; expirar las salas en `pick` sin SSE a los ~5 min; cupo por creador.
- Dependencias: depende de SEG-03 (IP real).
- Archivos: `server.js`, `public/engine.js` (`act` create).
- Evidencia: primera auditoría B1.

**SRV-02 — `body()` vuelve a llamar al callback ante excepciones y rompe el UTF-8**
- Gravedad: alta · Estado: confirmado (sigue `try{cb(JSON.parse(s))}catch(e){cb(null)}` y `s+=d`).
- Impacto: respuestas «Pedido inválido» falsas; una «ñ» partida entre fragmentos llega como «��».
- Solución: acumular los Buffer, separar el parseo del callback.
- Dependencias: conviene antes de cualquier otro cambio en `server.js`.
- Archivos: `server.js:25`.
- Evidencia: primera auditoría B2 (reproducido con un socket).

**SRV-03 — Espectadores fantasma llenan el cupo de 60 por sala**
- Gravedad: media · Estado: confirmado en código.
- Solución: crear al espectador al conectar el SSE, o expirarlo si no se conecta.
- Archivos: `public/engine.js` (`pubApi0` watch).
- Evidencia: primera auditoría C1.

**SRV-04 — SSE del chat sin límite de conexiones; el cliente de `/ev` no tiene `onerror`**
- Gravedad: media · Estado: confirmado en código.
- Impacto: consumo de memoria; si la sala desaparece, la pantalla queda congelada sin aviso.
- Solución: tope por IP; `onerror` con aviso y vuelta al menú.
- Archivos: `server.js`, `public/index.html`.
- Evidencia: primera auditoría C3.

**SRV-05 — Una sala terminada con alguien conectado nunca se limpia**
- Gravedad: media · Estado: confirmado en código.
- Impacto: ocupa lugar en el tope de 60.
- Solución: expiración por fase `end`.
- Archivos: `server.js` (intervalo de limpieza).
- Evidencia: primera auditoría C8.

**SRV-06 — `uncaughtException` traga todos los errores**
- Gravedad: media · Estado: confirmado en código.
- Impacto: el proceso sigue con salas en estado inconsistente.
- Solución: registrar y aislar el error por sala.
- Archivos: `server.js`.
- Evidencia: primera auditoría C7.

**SRV-07 — URI mal formada da 500; `startsWith(PUB)` acepta directorios hermanos; `.json` sin MIME**
- Gravedad: baja · Estado: confirmado (reproducido; sigue igual hoy).
- Solución: `decodeURIComponent` con try, comprobar `PUB + sep` y agregar el MIME de `.json`.
- Archivos: `server.js:24,110-112`.
- Evidencia: primera auditoría C5 y C6.

**SRV-08 — `setMix()` es estado global modificado por sala**
- Gravedad: baja · Estado: confirmado en código (hoy sin efecto en el servidor).
- Solución: pasar la mezcla por parámetro.
- Archivos: `public/data.js`.
- Evidencia: primera auditoría C14.

**SRV-09 — Migración del backend a Cloudflare Workers/Neon en paralelo**
- Gravedad: media · Estado: en curso (PR #90 y #91 en borrador, sin desplegar).
- Impacto: el PR #91 reimplementa auth, chat, rankings, salas públicas y abandonos. Si avanza, varias fichas de este documento (SEG-01/02/04, GUA-02, SRV-01/03) habrá que verificarlas también en el Worker. Riesgo de doble mantenimiento.
- Pendientes declarados en el PR: prueba de extremo a extremo con `DATABASE_URL`, confirmar `CHAT_OWNER_USERNAME`, varias salas, Android real y pruebas de carga.
- Solución: decidir si la migración es el camino; si lo es, corregir los problemas una sola vez en la arquitectura destino.
- Evidencia: PR #90 y #91.

### 4.3 Seguridad, autenticación y anti-trampas

**SEG-01 — El dueño del chat es quien tenga el usuario `CHAT_OWNER_USERNAME||'Burzaco'`**
- Gravedad: crítica · Estado: confirmado en código (hoy 7 apariciones de `'Burzaco'`). **No se verificó si existe la cuenta en producción.**
- Impacto: si la variable no está definida y la cuenta no existe (base nueva o migración a Neon), cualquiera la registra y obtiene todos los permisos de moderación.
- Solución: identificar al dueño por id; exigir la variable; reservar el nombre.
- Dependencias: va junto con SEG-02. Relacionado con SRV-09 (el PR #91 deja `CHAT_OWNER_USERNAME` pendiente).
- Archivos: `server.js:79-93`, `store.js:290,297`.
- Evidencia: primera auditoría A3.

**SEG-02 — Los moderadores pueden silenciar al dueño y levantar sanciones**
- Gravedad: crítica · Estado: confirmado en código.
- Detalle: `/api/chat/moderar` compara con `CHAT_OWNER_USERNAME||''`, mientras el resto del código usa `'Burzaco'`. «Silenciar» reemplaza una suspensión y «reactivar» borra cualquier sanción.
- Impacto: los moderadores pueden silenciar al dueño y deshacer sus sanciones.
- Solución: un único helper `isOwner`; jerarquía de sanciones.
- Dependencias: va junto con SEG-01.
- Archivos: `server.js:93`, `store.js` (`chatModeracion`).
- Evidencia: primera auditoría A4.

**SEG-03 — Los límites por IP confían en `X-Forwarded-For` tal como llega**
- Gravedad: alta · Estado: confirmado (reproducido: un 429 se esquiva cambiando el encabezado).
- Impacto: anula todos los límites por IP (títulos, registro, login, salas).
- Solución: tomar solo el salto que agrega el proxy conocido (Render/Railway).
- Dependencias: bloquea SRV-01, SEG-05 y SEG-07.
- Archivos: `server.js:14` (`ipOf`).
- Evidencia: primera auditoría A5.

**SEG-04 — Ranking de técnicos falsificable con carreras offline informadas por el cliente**
- Gravedad: alta · Estado: confirmado en código. El PR #91 dice aceptar «únicamente registros offline validados» en el Worker, sin verificar.
- Impacto: hasta 40 puntos por registro y 120 registros por hora.
- Solución: tope diario; separar los rankings «verificados» de los «informados»; peso reducido para el offline.
- Dependencias: depende de una decisión tuya (D-3).
- Archivos: `server.js:67-73`, `store.js` (`rankingTecnicos`).
- Evidencia: primera auditoría A5.

**SEG-05 — Títulos offline sin cuenta, con límite esquivable**
- Gravedad: alta · Estado: confirmado.
- Impacto: el ranking offline de clubes se puede inflar.
- Solución: exigir cuenta; IP real; tope por cuenta.
- Dependencias: depende de SEG-03. También cubre los títulos de torneos personalizados (antes TOR).
- Archivos: `server.js:41-44`, `store.js` (`insert`).
- Evidencia: primera auditoría A5.

**SEG-06 — La elegibilidad de torneos online cuenta `pid` y no cuentas**
- Gravedad: alta · Estado: confirmado en código. El PR #91 cambia el mínimo a 8 participantes, pero no consta que cuente por uid.
- Impacto: un script con 10 `pid` completa un torneo «competitivo».
- Solución: contar uid distintos.
- Archivos: `public/engine.js` (`rankInfo`).
- Evidencia: primera auditoría A5.

**SEG-07 — Límite de login por usuario (20/h) permite bloquear cuentas ajenas**
- Gravedad: media · Estado: confirmado en código.
- Solución: límite por la combinación IP real + usuario, con backoff.
- Dependencias: depende de SEG-03.
- Archivos: `server.js:61`.
- Evidencia: primera auditoría C4.

### 4.4 Planteles (posiciones, nacionalidades, dorsales, nombres, datos)

> Base: `planteles/auditoria-general-posiciones-2026.md`. Se separa lo **confirmado con fuentes**, lo **sospechado** y lo **no verificado**. Las estimaciones se marcan como tales.

**PLA-01 — 39 errores de posición principal confirmados**
- Gravedad: alta · Estado: confirmado. Criterio: el puesto cargado lo contradicen al menos dos fuentes coincidentes.
- Impacto: alineaciones automáticas y perfiles de atributos incorrectos (por ejemplo, Braida cargado como LI cuando es extremo izquierdo).
- Solución: cambio en el CSV y reimportación, con tu autorización.
- Dependencias: depende de IMP-02 (reimportar limpio) y conviene después de PLA-03.
- Archivos: CSV de Primera y de Primera Nacional.
- Evidencia: informe de posiciones, sección D; lista en el Anexo A.

**PLA-02 — 42 cruces de línea dudosos**
- Gravedad: media · Estado: pendiente de verificar. Hay fuentes en conflicto; 19 de estos casos son además de identidad (ver PLA-03).
- Solución: verificar con la ficha FM o la planilla del club.
- Dependencias: depende de PLA-03.
- Evidencia: informe de posiciones, sección F; Anexo B.

**PLA-03 — 21 nombres o identidades sospechosos**
- Gravedad: alta · Estado: pendiente de verificar.
- Detalle: 19 nombres cargados no aparecen en ninguna fuente pero sí uno parecido en el mismo club (por ejemplo, «Alan Bordón» y Axel Bordón, «Facundo Fagúndez» y Franco Fagúndez). A eso se suma «Agustín Miró» (las fuentes lo nombran Alejo Agustín Miró) y el duplicado de Villalba (PLA-04). 18 de los 21 son de Primera Nacional y tienen a `pelotita.com.ar` como fuente.
- Impacto: datos reales de plantel posiblemente erróneos.
- Solución: confirmar la identidad antes de tocar posiciones o nombres.
- Dependencias: bloquea PLA-01 y PLA-02 para esos jugadores.
- Evidencia: informe de posiciones F.1 y D6; Anexo C.

**PLA-04 — Posible jugador duplicado: Santiago Villalba (Chaco For Ever) y Santiago Ariel Villalba (Almirante Brown)**
- Gravedad: media · Estado: pendiente de verificar.
- Detalle: mismo perfil de Soccerway (`Kx3Dkw4r`) y de ESPN (`364831`), los dos con 22 años; estuvo a préstamo en Almirante Brown hasta el 31/12/2025.
- Solución: dejarlo en un solo club tras confirmarlo.
- Archivos: `primera-nacional-2026/bloque2.csv` y `bloque4.csv`.
- Evidencia: informe de posiciones D7.

**PLA-05 — Primera C (839) y Promocional (518) sin puesto específico: 1.357 jugadores**
- Gravedad: alta · Estado: confirmado.
- Impacto: `autoXI` reparte a estos jugadores en LI, ED o MCD sin ningún criterio de puesto.
- Solución: asignar puestos por tandas de clubes, solo con fuente.
- Dependencias: depende de IMP-01, IMP-03 y de tu decisión D-8. Conviene después de integrar o descartar los PR #79 y #86 (PLA-18, PLA-19).
- Archivos: `primera-c-2026/tanda*-inicial.csv`, `promocional-amateur-2026/tanda*-inicial.csv` (Promocional no tiene la columna `rol_especifico`).
- Evidencia: informe de posiciones D2; Anexo 2 de ese informe.

**PLA-06 — Federal A, tanda 4: 199 jugadores de 7 clubes aplanados a DFC, MC o DC**
- Gravedad: alta · Estado: confirmado. Clubes: Gimnasia (CdU), Las Parejas, Vilelas, Argentino de Monte Maíz, Kimberley, Villa Mitre y Sarmiento (R).
- Impacto: ningún lateral, extremo, MCD ni MO; afecta la alineación automática.
- Solución: reasignar el puesto exacto desde la ficha FM27 (la fuente ya citada en el CSV).
- Dependencias: depende de tu decisión D-8 (acceso a FM).
- Archivos: `federal-a-2026-tanda-4/completo.csv`.
- Evidencia: informe de posiciones D3 y Anexo 3; muestra de 10 sin errores de grupo, con 2 nombres dudosos y 1 jugador sin datos.

**PLA-07 — 164 casos de «convención» de grupo: 139 extremos con grupo MED y 25 MO/MP con grupo DEL**
- Gravedad: media · Estado: confirmado (la incoherencia técnica); la posición real de cada jugador está pendiente de verificar.
- Impacto: penalización ×0,8 y atributos de volante en un casillero de delantero (MOT-05).
- Resultado de la muestra de 10: 4 errores confirmados, 5 dudosos (2 de ellos por nombre), 1 posible duplicado y **ningún caso confirmado como bien cargado**. Proyectar a los 154 restantes es solo una **estimación** (entre 49 y 98 errores), no un resultado.
- Solución: revisar uno por uno.
- Dependencias: relacionado con MOT-05 y PLA-08.
- Evidencia: informe de posiciones D4 y Anexo 4.

**PLA-08 — Jugadores marcados para verificación individual que no se verificaron**
- Gravedad: media · Estado: pendiente de verificar.
- **Corrección de cifra:** los «436» que figuran en el informe de posiciones salen de 237 jugadores con grupo incoherente **presentes en el juego** + 199 de la tanda 4. Contando sobre los CSV son 241 + 199 = 440 (4 de los 241 están en el CSV y no en el juego).
- **Se verificaron 97:** los 77 cruces de línea y dos muestras de 10.
- **Quedan 343 sin verificar individualmente** (sobre los CSV): 154 casos de convención y 189 de la tanda 4. No son 436.
- Además, ningún otro jugador de la base (4.811 en total) tiene verificación externa de posición en esta auditoría.
- Solución: completar con fichas FM por club (D-8).
- Evidencia: informe de posiciones, metodología.

**PLA-09 — No hay posiciones secundarias en casi ningún jugador**
- Gravedad: media · Estado: confirmado (solo 3 de 4.811 tienen alguna en el juego, todas «MED»).
- Impacto: el motor no puede usar secundarias.
- Hay 9 secundarias con evidencia listas (informe de posiciones, sección E): Alan Ruiz ED; Jorge Juárez MD y LD; Marcelino Moreno MI; Hernán López Muñoz ED, MC y MO; Darío Sarmiento MO; Joel González ED; Nicolás Herranz MCD; Gonzalo Lucero MI; Ignacio Rodríguez LI.
- Solución: cargar solo las que tengan fuente.
- Dependencias: **depende de IMP-01.** No tiene sentido cargarlas antes de corregir el importador.
- Evidencia: informe de posiciones E y D1.

**PLA-10 — 20 clubes sin lateral izquierdo o sin lateral derecho**
- Gravedad: media · Estado: pendiente de verificar.
- Detalle: Defensa y Justicia (Primera) tiene 0 LI y 0 LD. Tigre y Banfield no tienen LD. Los 7 de la tanda 4 se explican por PLA-06.
- Solución: revisar con el plantel real.
- Evidencia: informe de posiciones F.3.

**PLA-11 — Ituzaingó (B Metro) tiene un solo arquero**
- Gravedad: media · Estado: pendiente de verificar (dato real del plantel).
- Impacto: sin suplente natural para el arco.
- Evidencia: informe de posiciones F.3.

**PLA-12 — Nacionalidades de Federal A inválidas o distintas entre CSV y juego**
- Gravedad: media · Estado: confirmado (hoy fallan `test-federal-a-tanda3` y `test-federal-a-runtime`).
- Detalle: casos en Antoniana, Linqueño, Independiente de Chivilcoy, Escobar y otros; también 8, 20 y 36 diferencias por tanda.
- Solución: corregir con fuente y reimportar.
- Dependencias: depende de IMP-03 y IMP-04.
- Evidencia: primera auditoría (B3/B4); tests ejecutados hoy.

**PLA-13 — Vigencia de Primera Nacional: 22 bajas siguen en el CSV y faltan 62 altas**
- Gravedad: media · Estado: pendiente de verificar (el informe es una cola de contraste, no una depuración cerrada; datos del 08/11).
- Solución: verificar cada caso con fuente oficial y luego reimportar.
- Dependencias: relacionado con PLA-03 y PLA-04.
- Evidencia: `auditoria-vigencia-2026-11-08.md`.

**PLA-14 — Dorsales provisionales o estimados en casi todas las divisiones**
- Gravedad: baja · Estado: confirmado (documentados como estimados, no presentados como oficiales).
- Detalle:
  - Primera Nacional: 1.001 de 1.006 internos.
  - Federal A: 873 estimados.
  - B Metro: 527 estimados.
  - Primera C: estimados.
  - Promocional: secuenciales (el PR #86 los retira).
- Solución: reemplazar solo con planilla o nómina oficial.
- Evidencia: informes de Federal A, vigencia de Primera Nacional, `test-bmetro-draft` y PR #86.

**PLA-15 — Medias mayormente estimadas fuera de Primera**
- Gravedad: media · Estado: confirmado.
- Detalle: Primera Nacional tiene 4,4 % de medias verificadas. Promocional queda reducida a 41, 42 y 43. Primera C y Federal A usan estimaciones propias.
- Impacto: equilibrio dentro de las divisiones de ascenso.
- Solución: calibrar con rendimiento, sin inventar fuentes. No se toca la calibración del motor.
- Evidencia: `auditoria-resumen-60-temporadas.md`, `auditoria-ampliada.md` (Promocional, punto 7).

**PLA-16 — Falta el pie hábil en 2.008 jugadores (Primera y Primera Nacional)**
- Gravedad: baja · Estado: confirmado (no impide simular).
- Evidencia: `auditoria-resumen-60-temporadas.md`.

**PLA-17 — Tamaños de plantel atípicos: Tigre 46, San Lorenzo 40; seis clubes de Primera Nacional con 22–23**
- Gravedad: baja · Estado: pendiente de verificar.
- Evidencia: `auditoria-resumen-60-temporadas.md`.

**PLA-18 — Primera C: `main` tiene 839 jugadores; el PR #79 corrige a 824 (duplicados y nombres)**
- Gravedad: media · Estado: en curso (PR #79 en borrador, con workflow OK según el PR; sin integrar).
- Detalle: en `main` siguen los duplicados Juan Pablo López (Lamadrid y Puerto Nuevo) y Simón Martínez, y los nombres de Lugano sin corregir.
- Solución: revisar e integrar el PR #79.
- Dependencias: bloquea PLA-05 (Primera C).
- Evidencia: PR #79; `auditoria-general-primera-c-2026.md`.

**PLA-19 — Promocional: `main` tiene 518 jugadores; el PR #86 corrige a 509 y la auditoría deportiva no está cerrada**
- Gravedad: media · Estado: en curso (PR #86 en borrador).
- Detalle: homónimos pendientes (Franco González, Franco Barraza); Metalúrgico con la nómina de la temporada correcta; Glew, Everton y Juventud de Bernal.
- Solución: cerrar el PR #86 y la auditoría (puntos 1–8 de `auditoria-ampliada.md`).
- Dependencias: bloquea PLA-05 (Promocional).
- Evidencia: PR #86; `homonimos-pendientes.md`.

**PLA-20 — Calibración 156 contra 155: Cristo Lozada Echenique (All Boys) está en el CSV pero no en el juego**
- Gravedad: baja · Estado: pendiente de verificar (es una decisión tuya: D-7).
- Detalle: es la última fila de `bloque1.csv`, consultada el 16/11, con formato válido. Explica 156 contra 155 y su ausencia en el juego (IMP-04).
- Evidencia: investigación del 26/11; también en IMP-02.

### 4.5 Importadores y sincronización CSV → JSON → motor

**IMP-01 — El importador descarta las posiciones secundarias específicas**
- Gravedad: alta (bloqueante) · Estado: confirmado (hoy sigue `POS[x.trim().toUpperCase()]`).
- Detalle: el mapa `POS` es de grupos, así que LI, ED, SD, DFC, MI y MP se pierden y MC se convierte en MED. Solo separa por `;` o `|`, no por `,`. `roleFit` compara las secundarias contra el puesto exacto, así que nunca coinciden.
- Solución: mapear los puestos específicos del motor, aceptar «,» y validar contra el vocabulario.
- Dependencias: bloquea PLA-09 y el uso de secundarias en PLA-05 y PLA-06.
- Archivos: `import-squads.js`, `public/data.js` (`roleFit`).
- Evidencia: informe de posiciones D1.

**IMP-02 — CSV distinto del juego: Primera Nacional (21/8 + 1) y Federal A (1/1)**
- Gravedad: media · Estado: confirmado.
- Detalle: 21 filas de Primera Nacional no están en el juego (8 de Godoy Cruz, Lozada Echenique…). 8 nombres corregidos en el CSV nunca se reimportaron (Gimnasia y Tiro, Quilmes, Tristán Suárez). Thomas Ortega figura MC en el CSV y LD en el juego. En Federal A, Máximo y Maximiliano Ramos.
- Solución: reimportar desde los CSV (con tu autorización) y agregar un test de sincronización.
- Dependencias: depende de IMP-04.
- Evidencia: informe de posiciones D5.

**IMP-03 — Las nacionalidades de Primera C y Promocional nunca llegan al juego**
- Gravedad: alta · Estado: confirmado.
- Detalle: en Primera C ~537 de 839 y en Promocional ~354 de 518 tienen nacionalidad en el CSV y `undefined` en el juego. Los commits «Completa nacionalidades…» solo tocaron los CSV.
- Solución: un único workflow que regenere todo de forma determinista, más un control que falle ante divergencias.
- Dependencias: depende de IMP-04; relacionado con los PR #79 y #86.
- Archivos: `.github/workflows/validar-planteles.yml`, `test-promocional-amateur-draft.yml`.
- Evidencia: primera auditoría B4.

**IMP-04 — El workflow de publicación queda bloqueado por un test de datos y no regenera el juego**
- Gravedad: media · Estado: confirmado.
- Detalle: `validar-planteles.yml` corre `test-plantel-calibration`, que falla (PLA-20) antes de importar. Tampoco importa Promocional.
- Solución: separar la validación de la publicación y resolver PLA-20.
- Dependencias: bloquea IMP-02 e IMP-03.
- Evidencia: primera auditoría B3/B4; investigación 155/156.

**IMP-05 — Vocabulario de roles inconsistente**
- Gravedad: baja · Estado: confirmado.
- Detalle: ARQ y POR conviven; la columna `rol` mezcla etiquetas genéricas y específicas; aparece MCO; hay tres separadores distintos.
- Solución: normalizar en el importador y documentar el vocabulario.
- Evidencia: informe de posiciones D8.

### 4.6 Motor, formaciones, atributos, valoración e IA

**MOT-03 — Los puestos MP (73 jugadores) y LIB (1) no existen en ninguna formación**
- Gravedad: media · Estado: confirmado.
- Impacto: `roleFit` les da −5 siempre; un mediapunta cargado como MP queda subvalorado frente a un MO (+2,5).
- Solución: tratar MP como MO (o como alternativa) y decidir qué hacer con LIB.
- Dependencias: depende de tu decisión D-4.
- Archivos: `public/data.js` (`roleFit`), `public/sim2d.js` (`RS`).
- Evidencia: informe de posiciones D9.

**MOT-04 — Todos los delanteros se valoran con un único perfil, orientado al DC**
- Gravedad: media · Estado: confirmado en código.
- Impacto: un SD creativo queda subvalorado (caso Alan Ruiz).
- Solución: perfil específico de SD.
- Dependencias: depende de D-5; toca el modelo de valoración.
- Archivos: `public/data.js` (`roleOvr`, `PROFILES`).
- Evidencia: informe de la corrección SD+DC.

**MOT-05 — El grupo del jugador penaliza ×0,8 fuera de su línea y define el perfil de atributos**
- Gravedad: media · Estado: confirmado en código.
- Impacto: amplifica PLA-07 y PLA-01.
- Solución: no requiere cambiar el motor si se corrigen los datos; opcionalmente, derivar el grupo del puesto específico.
- Archivos: `public/data.js` (`autoXI`, `mkAt`).
- Evidencia: informe de posiciones D4.

**MOT-06 — La nivelación online usa el XI en 4-4-2**
- Gravedad: baja · Estado: confirmado (tras SD+DC cambió en Chacarita, −1, e Instituto, −0,67).
- Solución: aceptar el cambio o fijar la referencia.
- Dependencias: depende de D-6.
- Archivos: `public/data.js` (`xiQuality`, `squadN`).
- Evidencia: informe de la corrección SD+DC.

**MOT-07 — El árbitro queda dentro del grupo de jugadores en ~5–7 % de los córners**
- Gravedad: baja · Estado: confirmado.
- Detalle: 5,3 % antes y 6,7 % después de SD+DC, sobre 300 córners; la diferencia está dentro del ruido. Es cosmético.
- Dependencias: relacionado con TST-04.
- Archivos: `public/sim2d.js`.
- Evidencia: informe de la corrección SD+DC.

### 4.7 Modo realista, temporadas, ascensos, descensos y evolución

**REA-01 — El desarrollo individual de jugadores no está validado en las simulaciones de 60 temporadas**
- Gravedad: media · Estado: pendiente de verificar.
- Detalle: el test de 60 temporadas usa `simGame` y no pasa por `developRound`.
- Solución: test multitemporada con desarrollo.
- Evidencia: `auditoria-resumen-60-temporadas.md`, «Límites».

**REA-02 — Tras SD+DC, 23 clubes cambiaron su formación inicial**
- Gravedad: baja · Estado: confirmado (requiere decisión D-6).
- Detalle: el 4-4-2 bajó de 12 a 3 clubes y el 5-3-2 de 38 a 25; subieron el 5-4-1 (de 6 a 17) y el 4-3-1-2 (de 8 a 13). La auditoría de equilibrio posterior no mostró anomalías, aunque es una simulación con azar.
- Evidencia: informe de la corrección SD+DC.

**REA-03 — `copaarg` acepta clubes uruguayos en los títulos informados**
- Gravedad: baja · Estado: confirmado en código.
- Archivos: `server.js` (`offlineRec`).
- Evidencia: primera auditoría C11.

> El cierre de temporada lento está en REN-03 y la pérdida de carreras en GUA-01.

### 4.8 Modo personalizado y torneos

**TOR-01 — Los torneos personalizados no tienen cobertura efectiva de tests**
- Gravedad: media · Estado: confirmado.
- Detalle: `test-custom-tournaments` falla porque intenta compilar el bloque `ld+json` de `index.html`, así que lo que sí prueba (tamaños, byes, carrera Mixta) nunca termina en CI.
- Solución: arreglar el test (filtrar por `type`).
- Dependencias: relacionado con TST-02.
- Evidencia: test ejecutado hoy.

**TOR-02 — No se hizo una auditoría funcional específica del modo personalizado**
- Gravedad: media · Estado: pendiente de verificar.
- Detalle: solo se revisó de forma indirecta: validación de `act create` custom, títulos (SEG-05) y el PR #6 integrado.
- Solución: recorrido funcional y tests de extremo a extremo.

### 4.9 Rankings, perfiles, chat y funciones sociales

**SOC-01 — `perfiles.descripcion` existe pero no hay forma de editarla**
- Gravedad: baja · Estado: confirmado en código.
- Solución: endpoint e interfaz, u ocultar el campo.
- Archivos: `store.js`, `server.js`.
- Evidencia: primera auditoría C12.

> También afectan a esta área: SEG-01 y SEG-02 (moderación), SEG-04, SEG-05 y SEG-06 (integridad de rankings), REN-06 (rendimiento de rankings) y SRV-04 (SSE del chat). Los arreglos de interfaz de rankings y chat de los PR #7–#35 están integrados y son anteriores a la primera auditoría.

### 4.10 Interfaz, experiencia móvil y Android

**UI-01 — Ocho `confirm()` en flujos clave que los WebView pueden bloquear**
- Gravedad: alta · Estado: pendiente de verificar (depende de cómo se distribuye en Android: D-9; el propio código reconoce el problema).
- Flujos afectados: salir del torneo, unirse a una sala pública o vacante, cerrar sala, eliminar comentario, quitar amigo.
- Solución: modal propio o patrón de doble toque (ya usado en el borrado de ranuras).
- Archivos: `public/index.html`.
- Evidencia: primera auditoría B8.

**UI-02 — Las versiones de caché de los scripts no cambian con el código (agravado)**
- Gravedad: alta · Estado: confirmado.
- Detalle: `index.html` se sirve sin caché, pero `engine.js?v=20261111…` y `sim2d.js?v=20261111…` no cambiaron tras los commits 77ccd2d y c6f6f7d, y `data.js` no tiene `?v`.
- Impacto: un jugador puede combinar la interfaz nueva con un motor viejo.
- Solución: hash de contenido generado al publicar.
- Dependencias: va junto con REN-02.
- Evidencia: primera auditoría B7; comprobación de hoy.

**UI-03 — Cierre de temporada sin respuesta en móvil**
- Gravedad: media · Estado: pendiente de verificar en Android real.
- Dependencias: depende de REN-03.

**UI-04 — No se guarda en `pagehide`; el offline solo guarda en `pre`, `lobby` y `end`**
- Gravedad: baja · Estado: confirmado en código.
- Dependencias: relacionado con GUA-01.
- Archivos: `public/index.html`.
- Evidencia: primera auditoría C15.

> Comprobado sin problemas: el menú en Pixel 5 emulado no tiene scroll horizontal ni errores de consola.

### 4.11 Guardados, persistencia y bases de datos

**GUA-01 — Una carrera realista argentina ocupa ~3,6 M de caracteres y no entran dos en `localStorage`**
- Gravedad: crítica · Estado: confirmado.
- Detalle: medido en Chromium; la cuota está entre 4,9 y 5,3 M de caracteres. Las 3 ranuras van en una sola clave.
- Impacto: con una segunda carrera realista, los guardados fallan y el progreso se pierde al cerrar.
- Solución: una clave por ranura, sin los planteles base (solo el diff), IndexedDB, compresión y respaldo.
- Dependencias: relacionado con REN-03 y UI-04.
- Archivos: `public/index.html` (`careerSave`, `careerPut`), `public/engine.js` (`snapshot`).
- Evidencia: primera auditoría A2.

**GUA-02 — Los bloqueos por abandono no se guardan en la base: `store.abandono` no existe**
- Gravedad: media · Estado: confirmado (hoy 0 apariciones en `store.js`). En curso en el PR #91, en el Worker.
- Impacto: se pierden en cada reinicio o despliegue.
- Solución: tabla `abandonos` y `store.abandono`.
- Archivos: `server.js:7`, `store.js`.
- Evidencia: primera auditoría B9.

**GUA-03 — Estado de producción desconocido**
- Gravedad: media · Estado: pendiente de verificar.
- Detalle: no se consultó qué base usa el servicio público (Railway, según `store.js`; Neon, según el PR #91), si existe la cuenta del dueño, si `CHAT_OWNER_USERNAME` está definida, ni su versión desplegada (el PR #79 menciona Render).
- Solución: inventario de producción con tu acceso.
- Dependencias: condiciona la gravedad real de SEG-01.

### 4.12 Tests, GitHub Actions, workflows y mantenimiento

**TST-01 — `npm test` falla en la primera línea**
- Gravedad: alta · Estado: confirmado hoy.
- Detalle: `test.js` tiene saltos de línea literales dentro de un string y además necesita un servidor levantado.
- Solución: arreglar el string y separar la prueba de carga de `npm test`.

**TST-02 — Tests desactualizados o con errores propios**
- Gravedad: media · Estado: confirmado hoy.
- Detalle:
  - `test-custom-tournaments`: compila el bloque `ld+json`.
  - `test-ui`: el DOM simulado no tiene `classList.toggle`.
  - `test-pre`: supone una estructura vieja.
  - `test-copa`: incluye clubes uruguayos.
  - `test-offline`: no envía la acción `rivals`.
  - `test-realista`: espera Federal A con 38 clubes y 171 en total. **El 37 está decidido; hay que corregir el test**, no los datos. Última corrida antes de c6f6f7d.
- Solución: corregir cada test sin tocar el comportamiento del motor.

**TST-03 — Tests que fallan por datos**
- Gravedad: media · Estado: confirmado hoy.
- Detalle: `test-plantel-calibration` (156 contra 155, decisión D-7), `test-federal-a-tanda3` y `test-federal-a-runtime` (nacionalidades, PLA-12).
- Solución: resolver PLA-12 y PLA-20.
- Dependencias: depende de PLA-12 y PLA-20; bloquea IMP-04.

**TST-04 — `test-pelotas-paradas-2d` falla en 1 de 24 córners tras SD+DC**
- Gravedad: baja · Estado: confirmado.
- Detalle: el umbral ya estaba al límite antes (45,9 contra 45). No es una regresión estadística (MOT-07).
- Solución: criterio estadístico en el test, o ajustar la ubicación del árbitro.

**TST-05 — `test-random` es inestable**
- Gravedad: baja · Estado: confirmado.
- Detalle: falló 1 vez en paralelo y pasó 2 de 2 en secuencia; depende de tiempos.
- Solución: no depender del tiempo real.

**TST-06 — `server.js` y `store.js` no tienen ningún test**
- Gravedad: alta · Estado: confirmado.
- Detalle: sin cobertura de auth, chat, moderación, rankings, títulos, límites ni `body()`.
- Solución: tests HTTP con base simulada (`store.init({pool})` ya lo permite).
- Dependencias: necesario antes de E1 y E3.

**TST-07 — Workflows que hacen push solos**
- Gravedad: media · Estado: confirmado en código.
- Detalle: `balance.yml` y `validar-planteles.yml` hacen commit directo a `main`. `descargar-escudos-uruguay.yml` corre en cualquier rama y hace `pull --rebase origin main`. Varios tienen `contents: write` en PR.
- Solución: CI de solo lectura y publicación por PR.
- Dependencias: depende de D-10.

**TST-08 — Los tests nuevos no están en CI**
- Gravedad: media · Estado: confirmado.
- Detalle: `test-sustituciones`, abandonos, random, realista, penales, clásico y pelotas paradas no corren en ningún workflow.
- Solución: un workflow de CI rápido en cada PR.

**TST-09 — No hay linter**
- Gravedad: baja · Estado: confirmado.
- Detalle: `eslint` con `no-undef` habría detectado el error de las sustituciones.
- Solución: agregarlo en CI.

---

## 5. Problemas ya resueltos

| ID | Problema | Commit | Comprobación | Advertencia |
|---|---|---|---|---|
| MOT-01 | Sustituciones en pleno partido: `ReferenceError` (`m.subIn`), contador sin sumar, se superaba el límite de 5 y el HTTP respondía «Pedido inválido» | `77ccd2d` | `test-sustituciones.js`: 31/31 OK, también hoy; antes de la corrección fallaba en 6 puntos | **Solo en la rama `ccr-5be3077b-nafczt`, no en `main`.** No está en CI (TST-08). En el navegador también pesa UI-02 (caché) |
| MOT-02 | Formaciones de dos puntas: dos DC en lugar de SD + DC (4-4-2, 3-5-2, 5-3-2, 4-2-2-2, 4-3-1-2) | `c6f6f7d` | `test-auto-xi` OK hoy; ninguna formación con dos DC | **Solo en la rama.** Efectos laterales documentados: REA-02, MOT-06, TST-04 |

Resueltos antes de la primera auditoría e integrados en `main`: correcciones de rankings, chat, navegación y caché (PR #7–#35); nacionalidad opcional en planteles (PR #61); error de sintaxis en `store.js` (PR #22). La primera auditoría ya partió de ese estado.

---

## 6. Pendientes de verificar, descartados y trabajo en curso

### 6.1 Pendientes de verificar (15)
- **Rendimiento e interfaz:** REN-04 (CPU de `view`), UI-01 (WebView), UI-03 (Android real).
- **Planteles:** PLA-02 (42 dudosos), PLA-03 (21 identidades), PLA-04 (Villalba), PLA-08 (343 sin verificar), PLA-10 (laterales), PLA-11 (Ituzaingó), PLA-13 (altas y bajas de Primera Nacional), PLA-17 (tamaños), PLA-20 (decisión 155/156).
- **Otros:** REA-01 (desarrollo), TOR-02 (modo personalizado), GUA-03 (producción).

### 6.2 Descartados (2)
- **«Federal A debe tener 38 clubes»:** descartado por tu decisión (37; Estudiantes de San Luis queda fuera). El problema real es el test (TST-02).
- **«El `pid` de otros jugadores se filtra en el estado enviado»:** descartado. Se revisó `view()` y no se envían `pid` ajenos (el chat usa `me`/`my`, no el `pid`).

### 6.3 Trabajo en curso fuera de `main` (PR abiertos, sin integrar)

| PR | Tema | Relación con este documento | Estado declarado |
|---|---|---|---|
| #89 | SSE con gzip y deltas | REN-01 | Borrador; faltan pruebas de carga y online completas |
| #90 → #91 | Migración a Cloudflare Pages/Workers + Neon (auth, chat, rankings, salas, abandonos) | SRV-09, SEG-01/02/04/06, GUA-02 | Borrador; faltan prueba de extremo a extremo, `CHAT_OWNER_USERNAME`, Android y carga |
| #79 | Primera C: 824 jugadores, duplicados y nombres corregidos | PLA-18, PLA-05 | Borrador; workflow OK según el PR |
| #86 | Promocional: 509 jugadores, estructura y dorsales | PLA-19, PLA-14 | Borrador |
| #77 | Sacachispas: incorpora a Matías Arias | PLA-18 | Abierto (podría estar superado por el PR #79) |
| #5 | Primera Nacional en seis bloques | PLA-13 | Borrador desde el 07/11 (posiblemente superado) |
| Esta rama | 2 correcciones (MOT-01, MOT-02) e informe de posiciones sin commit | MOT-01/02, PLA-* | Sin PR |

---

## 7. Dependencias entre tareas

```
SEG-03 (IP real) ──► SRV-01 (saturación de salas), SEG-05 (títulos), SEG-07 (login)
SEG-01 ◄──► SEG-02 (mismo código, hacerlos juntos)  ··· GUA-03 condiciona la urgencia real
SRV-02 (body) ──► cualquier otro cambio en server.js
TST-06 (tests del servidor) ──► E1 y E3 con red de seguridad
REN-03 (Worker para el cierre) ──► UI-03 ;  GUA-01 ◄─ REN-03 / UI-04 (guardar en tramos)
REN-02 ◄──► UI-02 ◄──► REN-05 (pipeline de publicación de estáticos)
E0 (decidir PR #89/#91/#79/#86) ──► REN-01, SRV-09, PLA-18, PLA-19
PLA-20 + PLA-12 ──► TST-03 ──► IMP-04 (desbloquear publicación) ──► IMP-02, IMP-03 (reimportar)
IMP-01 (importador de secundarias) ──► PLA-09 (cargar secundarias), secundarias en PLA-05/06
PLA-18 / PLA-19 ──► PLA-05 (Primera C / Promocional)
PLA-03 (identidad) ──► PLA-01, PLA-02 ;  PLA-04 ⊂ PLA-03
D-8 (acceso a FM) ──► PLA-05, PLA-06, PLA-07, PLA-08
D-4 / D-5 ──► MOT-03 / MOT-04 ;  MOT-05 se resuelve en gran parte con PLA-01/07
TST-02 ──► TOR-01 ;  TST-08 + TST-09 ──► mantenimiento
```

---

## 8. Hoja de ruta recomendada por etapas

| Etapa | Objetivo | Incluye | Por qué en este orden | Riesgo |
|---|---|---|---|---|
| **E0. Ordenar la base** | Una sola línea de trabajo | Decidir los PR #89, #90/#91, #79, #86, #77 y #5; integrar las 2 correcciones de esta rama; definir si se migra a Cloudflare (SRV-09) | Sin esto, cada corrección se hace dos veces o sobre datos que van a cambiar | Bajo (decisión) |
| **E1. Bloqueantes de publicación** | Juego seguro y estable | TST-01 + una base mínima de TST-06 → SRV-02 → SEG-03 → SEG-01 + SEG-02 → SRV-01 → GUA-01 → UI-02 | Seguridad y pérdida de datos; cambios acotados y con tests | Medio (GUA-01 requiere migrar los guardados) |
| **E2. Rendimiento y móvil** | Carga y online razonables en Android | REN-02 + REN-05, REN-01 (validar el PR #89), REN-03 + UI-03, UI-01, UI-04, SRV-04 | Lo que más se nota en el teléfono | Medio |
| **E3. Integridad de rankings** | Rankings confiables | SEG-04/05/06/07, GUA-02, REN-06, SRV-03, SRV-05, SRV-06 | Depende de E1 (IP real y tests) y de D-3 | Medio |
| **E4. Pipeline de datos** | CSV = JSON = juego | PLA-20 + PLA-12 → TST-03 → IMP-04 → IMP-02 + IMP-03 → IMP-01 → IMP-05; PLA-04 | **Antes de cualquier corrección masiva de planteles** | Bajo-medio (reimportación controlada) |
| **E5. Planteles** | Posiciones correctas y completas | PLA-03 → PLA-01 → PLA-02 → PLA-06 / PLA-07 / PLA-08 → PLA-05 → PLA-09, con MOT-03/04 según D-4/D-5; luego PLA-10/11/13/15/16/17/14 | Primero identidad, luego lo confirmado, luego lo masivo con fuente | Bajo por cambio, alto volumen |
| **E6. Mantenimiento** | Proyecto sostenible | TST-02/04/05/07/08/09, TOR-01/02, REA-01/02/03, MOT-06/07, SRV-07/08, REN-04/07, SOC-01 | Deuda técnica y cobertura | Bajo |

**Mínimo para publicar:** E0 y E1 completos; de E2, REN-02, UI-02 y REN-03; de E3, SEG-04/05 o, en su lugar, ocultar los rankings informados.

---

## 9. Decisiones que te corresponden

| # | Decisión | Afecta a |
|---|---|---|
| D-1 | Qué hacer con cada PR abierto (#89, #90/#91, #79, #86, #77, #5) y con las 2 correcciones de esta rama | E0, SRV-09, REN-01, PLA-18/19 |
| D-2 | Cómo se identifica al dueño del chat (id de usuario o variable obligatoria) y confirmar el estado de la cuenta en producción | SEG-01, SEG-02, GUA-03 |
| D-3 | Política de rankings: separar los verificados de los informados, tope de carreras offline, contar por uid y mínimo de participantes (el PR #91 usa 8) | SEG-04/05/06 |
| D-4 | MP: tratarlo como MO o como alternativa; qué hacer con el único LIB | MOT-03 |
| D-5 | Crear o no un perfil de valoración propio para el SD | MOT-04 |
| D-6 | Aceptar los 23 cambios de formación inicial y la nivelación de Chacarita e Instituto tras SD+DC | REA-02, MOT-06 |
| D-7 | Calibración: 156 (incluir a Lozada Echenique) o 155 | PLA-20, TST-03, IMP-04 |
| D-8 | Fuente para puestos y secundarias de ascenso: acceso a FM (sortitoutsi/FMInside está bloqueado aquí) u otra fuente aceptada | PLA-05/06/07/08/09 |
| D-9 | Cómo se distribuye en Android: navegador, PWA o WebView propio | UI-01 (gravedad real) |
| D-10 | Si los workflows pueden seguir haciendo push a `main` | TST-07, IMP-04 |
| D-11 | Confirmar los 21 casos de identidad: corregir nombres solo con evidencia | PLA-03 |

---

## 10. Anexo de trazabilidad (ID maestro → origen)

| ID maestro | Origen |
|---|---|
| SEG-01, SEG-02, GUA-01 | Primera auditoría A3, A4, A2 |
| SEG-03/04/05/06 | Primera auditoría A5 |
| SRV-01, SRV-02 | Primera auditoría B1, B2 |
| TST-01, TST-02, TST-03 | Primera auditoría B3 (actualizado hoy) |
| IMP-03 | Primera auditoría B4 |
| REN-03, REN-02, UI-02, UI-01, GUA-02, REN-01 | Primera auditoría B5, B6, B7, B8, B9, B10 |
| SRV-03, SRV-04, SEG-07, SRV-07, SRV-06, SRV-05, REN-06, REN-07, REA-03, SOC-01, TST-07, SRV-08, UI-04 | Primera auditoría C1, C3, C4, C5/C6, C7, C8, C9, C10, C11, C12, C13, C14, C15 |
| REN-04 | Primera auditoría C2 |
| REN-05, TST-09 | Primera auditoría D |
| MOT-01 | Primera auditoría A1 (resuelto) |
| MOT-02, MOT-04, MOT-06, MOT-07, REA-02, TST-04 | Corrección SD+DC y su informe |
| PLA-20 | Investigación 155/156 |
| IMP-01, PLA-05, PLA-06, PLA-07, IMP-02, PLA-03, PLA-04, IMP-05, MOT-03, PLA-10, PLA-11 | Auditoría de posiciones D1–D9 y F.3 |
| PLA-01, PLA-02, PLA-09, PLA-08 | Auditoría de posiciones D, F, E y metodología |
| PLA-12 | Tests de Federal A (primera auditoría y hoy) |
| PLA-13 | `auditoria-vigencia-2026-11-08.md` |
| PLA-14, PLA-15, PLA-16, PLA-17, REA-01 | Informes de Federal A, Primera C, 60 temporadas y Promocional |
| PLA-18, PLA-19, SRV-09 | PR #79, #86, #90/#91 |
| TOR-01, TOR-02, TST-05, TST-06, TST-08, GUA-03 | Primera auditoría (cobertura) y revisión de hoy |

---

## Anexo A — Los 39 errores de posición principal confirmados (PLA-01)

Grupo / puesto según el CSV (en el juego es igual salvo Thomas Ortega, que figura LD). Detalle y motivo en `planteles/auditoria-general-posiciones-2026.md`, sección D.

| # | División | Club | Jugador | Actual | Propuesta | Fuente principal |
|---:|---|---|---|---|---|---|
| 1 | Primera | Boca Juniors | Malcom Braida | MED / LI | DEL / EI | [en.wikipedia.org](https://en.wikipedia.org/wiki/Malcom_Braida) |
| 2 | Primera | Rosario Central | Alan Rodríguez | MED / LI | MED / MCD | [cadena3.com](https://www.cadena3.com/noticia/futbol/alan-rodriguez-ya-es-refuerzo-de-rosario-central-el-volante-uruguayo-fue-presentado-oficialmente_580086) |
| 3 | Primera | Huracán | Thiago Pérez | DEF / MCD | MED / MCD | [fotmob.com](https://www.fotmob.com/es/players/1914685/thiago-perez) |
| 4 | Primera | Gimnasia (LP) | Nicolás Barros Schelotto | MED / LD | MED / MCD | [en.wikipedia.org](https://en.wikipedia.org/wiki/Nicol%C3%A1s_Barros_Schelotto) |
| 5 | Primera | Gimnasia (LP) | Facundo Di Biasi | MED / DFC | MED / MCD | [espn.com](https://www.espn.com/soccer/player/_/id/397601/facundo-di-biasi) |
| 6 | Primera | Argentinos Jrs. | Gastón Bouhier | MED / DC | DEL / DC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/408142/gaston-bouhier) |
| 7 | Primera | Argentinos Jrs. | Joaquín Gho | DEL / MC | MED / MD | [en.wikipedia.org](https://en.wikipedia.org/wiki/Joaqu%C3%ADn_Gho) |
| 8 | Primera | Belgrano | Marcos Ortiz | MED / DFC | MED / MC | [us.soccerway.com](https://us.soccerway.com/player/ortiz-marcos/Cv8t2ZD8/) |
| 9 | Primera | Atl. Tucumán | Gabriel Compagnucci | MED / LD | DEF / LD (lado a confirmar: Tuttosport lo da como defensor izquierdo) | [espn.com](https://www.espn.com/soccer/player/bio/_/id/207650/gabriel-compagnucci) |
| 10 | Primera Nacional | Nueva Chicago | Alan Ruiz | MED / SD | MED / MO; secundaria ED | [fotmob.com](https://www.fotmob.com/es/players/263707/alan-ruiz) |
| 11 | Primera Nacional | Chaco For Ever | Agustín Ojeda | MED / LI | DEF / LI | [airedesantafe.com.ar](https://www.airedesantafe.com.ar/deportes/debuto-colon-no-se-asento-y-es-nuevo-refuerzo-un-rival-directo-la-primera-nacional-n640981) |
| 12 | Primera Nacional | Dep. Morón | Mariano Bíttolo | DEF / EI | DEF / LI | [en.wikipedia.org](https://en.wikipedia.org/wiki/Mariano_B%C3%ADttolo) |
| 13 | Primera Nacional | Estudiantes (BA) | Matías Núñez | MED / DC | MED / MC | [fichajes.com](https://www.fichajes.com/jugador/matias-ezequiel-nunez/) |
| 14 | Primera Nacional | Gimnasia (J) | Juan Franzoni | DEL / MC | DEL / DC | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/juan-franzoni-t2guyfg10wiv8b9cavmezg4q/) |
| 15 | Primera Nacional | San Martín (T) | Jorge Juárez | MED / LD | MED / MC; secundarias MD y LD | [lagaceta.com.ar](https://www.lagaceta.com.ar/nota/1135227/deportes/mientras-intenta-consolidarse-san-martin-encontro-juarez-herramienta-puede-crecer.html) |
| 16 | Primera Nacional | Güemes | Lucas Guiñazú Fernández | DEF / MC | MED / MC | [fichajes.com](https://www.fichajes.com/jugador/lucas-guinazu/) |
| 17 | Primera Nacional | Racing (Cba.) | Santiago Rinaudo | DEF / ED | DEF / LD | [statscrew.com](https://www.statscrew.com/worldfootball/stats/p-rinausan001) |
| 18 | Primera Nacional | Racing (Cba.) | Tomás Kummer | DEF / MCD | DEF / DFC | [fotmob.com](https://www.fotmob.com/es/players/1435860/tomas-kummer) |
| 19 | Primera Nacional | Racing (Cba.) | Lautaro Ávila | MED / DFC | MED / MC | [global.espn.com](https://global.espn.com/football/player/_/id/411476/lautaro-avila) |
| 20 | Primera Nacional | Colón | Matías Córdoba | MED / DC | DEL / DC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/402917/matias-cordoba) |
| 21 | Primera Nacional | Colón | Darío Sarmiento | DEL / MC | DEL / DC; secundaria MO a confirmar | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/dario-sarmiento-a1m7f0ewof5suc4pvivuaudm2/) |
| 22 | Primera Nacional | Tristán Suárez | Kevin Colli | MED / DC | MED / MC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/388341/kevin-colli) |
| 23 | Primera Nacional | Patronato | Facundo Heredia | DEL / LI | DEL / DC | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/facundo-heredia-b63ojekhiod69slyg0laqc844/) |
| 24 | Primera Nacional | Alte. Brown | Tomás Villoldo | DEF / EI | DEF (puesto de defensa a confirmar) | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/tomas-villoldo-4cmr3wt7wfwprmcvgnev6ohk9/) |
| 25 | Primera Nacional | Alte. Brown | Leonardo Jara | DEF / ED | DEF (puesto a confirmar; FotMob lo da como MCD) | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/leonardo-jara-1qyx65ku5j6sesp9wsp8psrth/) |
| 26 | Primera Nacional | Gimnasia y Tiro | Rubén Villarreal | MED / LI | MED (MC o MI, a precisar) | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/ruben-villarreal-c72shs2lndvv2081i93svjp3p/) |
| 27 | Primera Nacional | Quilmes | Thomas Ortega | DEF / MC en el CSV; DEF / LD en el juego | DEF / LI | [en.wikipedia.org](https://en.wikipedia.org/wiki/Thomas_Ortega) |
| 28 | Primera Nacional | Godoy Cruz | Santiago Martínez | MED / DC | MED / MC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/392255/santiago-martinez) |
| 29 | Primera Nacional | San Telmo | Juan Ignacio Motroni | DEF / ED | DEF (puesto de defensa a confirmar) | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/399733/juan-motroni) |
| 30 | Primera Nacional | San Telmo | Martín González | DEF / MC | DEF (puesto de defensa a confirmar) | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/336487/martin-gonzalez) |
| 31 | Primera Nacional | San Telmo | Rodrigo Dinocco | DEF / ED | DEF (puesto de defensa a confirmar) | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/418910/rodrigo-dinocco) |
| 32 | Primera Nacional | San Telmo | Joel González | MED / DC | DEL / DC; secundaria ED a confirmar | [fichajes.com](https://www.fichajes.com/jugador/joel-gonzalez-3/) |
| 33 | Primera Nacional | Acassuso | David de Estéfano | DEL / MC | DEL / DC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/418913/david-de-estefano) |
| 34 | Primera Nacional | Acassuso | Kevin Dubini | DEL / MC | DEL / DC | [canchallena.lanacion.com.ar](https://canchallena.lanacion.com.ar/jugador/kevin-dubini-f3x0isdvhu7qee9pvnul9w8o9/) |
| 35 | Primera Nacional | Atl. Rafaela | Joel Bonifacio | MED / DC | MED / MC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/421300/joel-bonifacio) |
| 36 | Primera Nacional | Patronato | Agustín Miró | MED / ED | MED / MC | [espndeportes.espn.com](https://espndeportes.espn.com/futbol/jugador/_/id/365051/alejo-miro) |
| 37 | Primera Nacional | Chacarita Jrs. | Francisco Cristaldo | DEL / MO | DEL / DC | [us.soccerway.com](https://us.soccerway.com/player/cristaldo-francisco/n5K9shy0) |
| 38 | Primera | Lanús | Marcelino Moreno | DEL / MO | MED / MO; secundaria MI | [en.wikipedia.org](https://en.wikipedia.org/wiki/Marcelino_Moreno) |
| 39 | Primera Nacional | San Telmo | Gabriel Paredes | MED / EI | DEF / LI | [fotmob.com](https://www.fotmob.com/es-419/players/1373702) |

## Anexo B — Los 42 cruces de línea dudosos (PLA-02)

Fuentes en conflicto o insuficientes. Los marcados con ⚠ son además casos de identidad (PLA-03).

| # | División | Club | Jugador | Actual | Conflicto |
|---:|---|---|---|---|---|
| 1 | Primera | Racing Club | Ignacio Rodríguez | DEF / MC | ESPN y Sofascore: mediocampista; FotMob: carrilero izquierdo. El grupo DEF no coincide con el rol MC |
| 2 | Primera | Belgrano | Thiago Cortes | MED / LD | La única ficha encontrada (Cancha Llena) lo da como mediocampista; no hay fuente para LD |
| 3 | Primera Nacional | Chacarita Jrs. | Lorenzo Brun | MED / DC | ESPN y Fichajes: delantero; Soccerway y LiveSoccerTV: mediocampista |
| 4 | Primera Nacional | Chaco For Ever | Brian García | DEF / MC | No se encontró ninguna ficha de un Brian García en Chaco For Ever (solo Brian Guerra, otro jugador). Revisar si el nombre es correcto |
| 5 | Primera Nacional | Chaco For Ever | Ezequiel Pacheco | MED / DC | FotMob: delantero, con 3 goles en 2026; ESPN y Fichajes: mediocampista |
| 6 | Primera Nacional | Chaco For Ever | Santiago Villalba | MED / SD | LiveSoccerTV: delantero; ESPN: mediocampista |
| 7 | Primera Nacional | Dep. Morón | ⚠ Facundo Fagúndez | MED / DC | No aparece ningún Facundo Fagúndez en Morón; sí Franco Fagúndez (FotMob: delantero o extremo izquierdo; ESPN: mediocampista). Posible error de nombre |
| 8 | Primera Nacional | Estudiantes (BA) | Fernando Duré | MED / LD | FotMob: lateral derecho; ESPN: mediocampista |
| 9 | Primera Nacional | Estudiantes (BA) | Teo Cohen | MED / DC | ESPN, FotMob y Fichajes: mediocampista; Sofascore y Statshub: delantero |
| 10 | Primera Nacional | Almagro | Julián Vitale | MED / DFC | ESPN, Wikipedia y Cancha Llena: mediocampista; FotMob: defensor central |
| 11 | Primera Nacional | Mitre (SdE) | Martín Vázquez | DEF / MC | ESPN: defensor; figura entre los máximos asistidores del club, lo que sugiere un rol más ofensivo |
| 12 | Primera Nacional | San Martín (SJ) | Gonzalo Lucero | MED / LI | EA FC 26: LI con MI de alternativa; Soccerway: defensor; ESPN y La Nación: mediocampista |
| 13 | Primera Nacional | Temperley | ⚠ Lautaro Monti Azpiazu | MED / LD | Las fuentes lo nombran Lorenzo Monti Azpiazu. Mayoría mediocampista (ESPN AR, Soccerway); ESPN global y un perfil viejo de Sofascore: defensor |
| 14 | Primera Nacional | Temperley | ⚠ Omar Pacheco | DEL / DFC | Solo aparece Oswaldo Pacheco (colombiano): Soccerway lo da como defensor y ESPN como delantero |
| 15 | Primera Nacional | Güemes | ⚠ Alan Bordón | MED / LD | Solo aparece Axel Bordón (ESPN: defensor de Güemes); no se confirma el lado |
| 16 | Primera Nacional | Güemes | ⚠ Ramiro Arnay | MED / LI | Solo aparece Rodrigo Arnay: ESPN lo da como defensor y FootyStats como lateral derecho, no izquierdo |
| 17 | Primera Nacional | Güemes | Walter Juárez | DEF / MC | ESPN, LiveSoccerTV y Fussballtransfers: mediocampista; Worldfootball y Soccerway: defensor |
| 18 | Primera Nacional | Racing (Cba.) | Catriel Peña | DEF / ED | Una sola fuente (FootyStats: Central Midfield). Ni el grupo DEF ni el rol ED tienen respaldo |
| 19 | Primera Nacional | C. de Bolívar | ⚠ Franco Mucignat | DEF / ED | Solo aparece Facundo Mucignat, defensor según ESPN, La Nación y FotMob. Si es el mismo jugador, el rol ED es incorrecto |
| 20 | Primera Nacional | C. de Bolívar | ⚠ Nicolás Yeri | DEF / MC | Solo aparece Nahuel Yeri: ESPN y La Nación lo dan como defensor; Soccerway, como mediocampista |
| 21 | Primera Nacional | C. de Bolívar | Agustín Paredes | MED / LD | FotMob: lateral derecho; ESPN y Cancha Llena: mediocampista |
| 22 | Primera Nacional | C. de Bolívar | ⚠ Tomás Fernández | MED / LD | Solo aparece Tobías Fernández, mediocampista según La Nación y ESPN |
| 23 | Primera Nacional | Colón | ⚠ Cristian Ibarra | DEF / MC | En Colón solo aparecen Conrado Ibarra (defensor) y Zahir Ibarra; Cristian Ibarra es mediocampista de Olimpo |
| 24 | Primera Nacional | Agropecuario | ⚠ Ezequiel Aguirre | DEF / ED | En Agropecuario figuran Alan y Enzo Aguirre (defensores). Ezequiel Aguirre es un extremo de Defensores de Belgrano |
| 25 | Primera Nacional | Agropecuario | Federico Pérez | MED / LD | FotMob: lateral derecho; ESPN: mediocampista |
| 26 | Primera Nacional | Patronato | ⚠ Julián Salas | DEF / ED | Solo aparece Juan Salas: ESPN y Soccerway lo dan como defensor; FotMob, como volante derecho |
| 27 | Primera Nacional | Patronato | ⚠ Bruno Bravo | MED / LD | No aparece ningún Bruno Bravo en Patronato (sí Benjamín Bravo, mediocampista, y Federico Bravo, volante defensivo) |
| 28 | Primera Nacional | Patronato | Facundo Díaz | MED / DFC | ESPN: mediocampista; FotMob: defensor central |
| 29 | Primera Nacional | Patronato | ⚠ Matías Rueda | MED / LD | No aparece ningún Matías Rueda en Patronato (sí Walter Rueda, mediocampista, y Matías Ruiz Díaz, defensor) |
| 30 | Primera Nacional | Patronato | Santiago Piccioni | MED / DFC | Cancha Llena y ESPN: mediocampista; FotMob y Soccerway: defensor; Statscrew: central y mediocentro |
| 31 | Primera Nacional | Alte. Brown | ⚠ Rodrigo Fernández | DEF / EI | No aparece ningún Rodrigo Fernández; en Almirante Brown está Ramiro Fernández, lateral izquierdo según Wikipedia |
| 32 | Primera Nacional | Alte. Brown | Pedro Velurtas | MED / LD | ESPN: mediocampista; Soccerway: defensor |
| 33 | Primera Nacional | Quilmes | Nicolás Colazo | DEF / ED | La mayoría lo da como defensor (Cancha Llena, Statshub) y carrilero (FootballTransfers); Wikipedia: extremo; Crónica: volante |
| 34 | Primera Nacional | Quilmes | Tiago Marghetich | DEF / MCD | Fichajes y ESPN Argentina: defensor; Soccerway: mediocampista |
| 35 | Primera Nacional | Quilmes | Agustín Lavezzi | MED / DC | Cancha Llena, Wikipedia y ESPN: mediocampista; Soccerway y FotMob: delantero centro |
| 36 | Primera Nacional | Quilmes | ⚠ Agustín Batista | DEL / MC | No aparece ningún Agustín Batista en Quilmes; sí Axel Batista (ESPN: delantero; FotMob: mediocentro) |
| 37 | Primera Nacional | Godoy Cruz | Misael Sosa | MED / DC | ESPN y Fichajes: mediocampista; FootyStats: segundo delantero; Godoy Cruz lo presentó como delantero; en Perú jugó de extremo |
| 38 | Primera Nacional | San Miguel | Leandro Ortiz | MED / DFC | ESPN 2026: mediocampista; Soccerway: defensa |
| 39 | Primera Nacional | Acassuso | David Escalante | MED / DC | Fuentes recientes (Cancha Llena, ESPN, FotMob 2026): mediocampista; Wikipedia y un FotMob anterior (15 goles en la B Metro 2025): delantero |
| 40 | Primera Nacional | Acassuso | Lázaro Romero | MED / DC | Wikipedia, Soccerway y FotMob: delantero; Cancha Llena y ESPN: mediocampista |
| 41 | Primera Nacional | Atl. Rafaela | Nahuel Cainelli | MED / LD | La Nación, ESPN y Footmercato: mediocampista; FotMob: lateral derecho; Soccerway: delantero |
| 42 | Primera Nacional | Atl. Rafaela | Ulises Yegros | MED / DFC | Fichajes, ESPN y Globalsportsarchive: mediocampista; AiScore y Soccerway (datos de su etapa en Almagro): defensor central |

## Anexo C — Los 21 nombres o identidades sospechosos (PLA-03, PLA-04)

| # | División | Club | Nombre cargado | Lo que muestran las fuentes | Categoría |
|---:|---|---|---|---|---|
| 1 | Primera Nacional | Dep. Morón | Facundo Fagúndez | No aparece ningún Facundo Fagúndez en Morón; sí Franco Fagúndez (FotMob: delantero o extremo izquierdo; ESPN: mediocampista). Posible error de nombre | C |
| 2 | Primera Nacional | Temperley | Lautaro Monti Azpiazu | Las fuentes lo nombran Lorenzo Monti Azpiazu. Mayoría mediocampista (ESPN AR, Soccerway); ESPN global y un perfil viejo de Sofascore: defensor | C |
| 3 | Primera Nacional | Temperley | Omar Pacheco | Solo aparece Oswaldo Pacheco (colombiano): Soccerway lo da como defensor y ESPN como delantero | C |
| 4 | Primera Nacional | Güemes | Alan Bordón | Solo aparece Axel Bordón (ESPN: defensor de Güemes); no se confirma el lado | C |
| 5 | Primera Nacional | Güemes | Ramiro Arnay | Solo aparece Rodrigo Arnay: ESPN lo da como defensor y FootyStats como lateral derecho, no izquierdo | C |
| 6 | Primera Nacional | C. de Bolívar | Franco Mucignat | Solo aparece Facundo Mucignat, defensor según ESPN, La Nación y FotMob. Si es el mismo jugador, el rol ED es incorrecto | C |
| 7 | Primera Nacional | C. de Bolívar | Nicolás Yeri | Solo aparece Nahuel Yeri: ESPN y La Nación lo dan como defensor; Soccerway, como mediocampista | C |
| 8 | Primera Nacional | C. de Bolívar | Tomás Fernández | Solo aparece Tobías Fernández, mediocampista según La Nación y ESPN | C |
| 9 | Primera Nacional | Colón | Cristian Ibarra | En Colón solo aparecen Conrado Ibarra (defensor) y Zahir Ibarra; Cristian Ibarra es mediocampista de Olimpo | C |
| 10 | Primera Nacional | Agropecuario | Ezequiel Aguirre | En Agropecuario figuran Alan y Enzo Aguirre (defensores). Ezequiel Aguirre es un extremo de Defensores de Belgrano | C |
| 11 | Primera Nacional | Patronato | Julián Salas | Solo aparece Juan Salas: ESPN y Soccerway lo dan como defensor; FotMob, como volante derecho | C |
| 12 | Primera Nacional | Patronato | Bruno Bravo | No aparece ningún Bruno Bravo en Patronato (sí Benjamín Bravo, mediocampista, y Federico Bravo, volante defensivo) | C |
| 13 | Primera Nacional | Patronato | Matías Rueda | No aparece ningún Matías Rueda en Patronato (sí Walter Rueda, mediocampista, y Matías Ruiz Díaz, defensor) | C |
| 14 | Primera Nacional | Alte. Brown | Rodrigo Fernández | No aparece ningún Rodrigo Fernández; en Almirante Brown está Ramiro Fernández, lateral izquierdo según Wikipedia | C |
| 15 | Primera Nacional | Quilmes | Agustín Batista | No aparece ningún Agustín Batista en Quilmes; sí Axel Batista (ESPN: delantero; FotMob: mediocentro) | C |
| 16 | Primera Nacional | Patronato | Agustín Miró | Las fuentes lo nombran Alejo Agustín Miró: mediocampista según ESPN, StatsHub y Elonce; ninguna fuente lo da como extremo | A |
| 17 | Primera Nacional | C. de Bolívar | Matías Gutiérrez | En Ciudad de Bolívar solo aparece Maximiliano Gutiérrez (mediocampista) | C |
| 18 | Primera Nacional | Alte. Brown | Santiago Ariel Villalba | El mismo perfil de Soccerway (Kx3Dkw4r) y de ESPN (364831) aparece en Almirante Brown (préstamo de Barracas hasta el 31/12/2025) y en Chaco For Ever (préstamo hasta el 31/12/2026). Puede estar cargado en dos clubes. Posición: ESPN mediocampista; Soccerway delantero | D |
| 19 | Primera Nacional | Los Andes | Federico Villarreal | En Los Andes solo aparece Facundo Villarreal (ESPN y Soccerway: mediocampista; FotMob: delantero) | C |
| 20 | Federal A | Kimberley | Joaquín Zárate | Las fuentes lo nombran Jonathan Gustavo Zárate, volante interno de Kimberley (La Capital MdP). El puesto coincide | C |
| 21 | Federal A | Villa Mitre | Thiago Díaz | No aparece ningún Thiago Díaz en Villa Mitre; sí Thiago Pérez (centrocampista) | C |

## Anexo D — Resultado de la verificación de posiciones (resumen)

- Cruces de línea verificados: 77. Confirmados (A): 35; dudosos (C): 42.
- Muestra de casos de convención: 10. A: 4; C: 5; posible duplicado: 1.
- Muestra de la tanda 4 de Federal A: 10. Sin cambios: 5; secundaria con evidencia (B): 1; dudosos (C): 4.
- **Sin verificar individualmente:** 154 casos de convención + 189 de la tanda 4 = 343 (ver PLA-08). El resto de la base (4.811 jugadores) no tuvo verificación externa de posición en esta auditoría.

