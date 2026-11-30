# CLASH FUTBOL — Traspaso de sesión (29/11/2026)

Punto de partida para la próxima sesión, que va a trabajar en **mejoras del motor 2D**.

**Notación:** [comprobado] es lo que se leyó o ejecutó; [inferido] es deducción. No contiene secretos ni cadenas de conexión.

## 0000. Limpieza de infraestructura (30/11/2026) [comprobado]
- **PR cerrados**, cada uno con un comentario del motivo; las ramas se conservan:
  - #79 y #86: la verificación en Solo Ascenso concluyó que no se aplican;
  - #77: Matías Arias ya está en `main`;
  - #5: los bloques de Primera Nacional ya están en `main`;
  - #90 y #91: la migración quedó integrada con los #92 a #94.
  - Sigue abierto el **#89** (SSE con gzip y deltas), como referencia para REN-01/REN-04 y el motor 2D.
- **Neon:**
  - se borró la rama `clash-worker-http-integration` (`br-shy-rice-bbmm6tte`, copia de producción del 20/11). Queda solo `production`, verificada intacta (2 usuarios);
  - **no se pudo proteger `production`:** el plan de Neon no incluye ramas protegidas (HTTP 422).
- **Ramas de GitHub: no se pudieron borrar desde la sesión.** El proxy rechaza la escritura de refs con HTTP 403, por la API y por git. Se pueden borrar a mano. Integradas en `main`, sin riesgo:
  - `e1-bloqueantes`, `e2-movil`, `e3-rankings`, `e4-pipeline`;
  - `e5-decisiones`, `e6-mantenimiento`, `e6-tramo2`, `e7-escudos-posiciones`;
  - `fix-otras-divisiones`, `motor-cache-fuerza`, `p1-worker` y `p3-datos`.
  - **Cómo borrarlas desde el teléfono:** github.com/carp1901/liga-fc1 → Branches (o Code → ramas) → ícono de tacho en cada una. Las ~100 ramas viejas sin integrar tienen historia propia: no borrarlas sin revisar.
- **Workflow «Neon Worker integration» (nivel 2), paso a paso para el dueño, desde la web:**
  1. github.com/carp1901/liga-fc1 → Settings → Environments → **New environment**, con el nombre `neon-integration`.
  2. En «Deployment branches and tags», elegir **Selected branches** y agregar `main`.
  3. En ese environment, **Add environment secret** `NEON_TEST_DATABASE_URL`, con el valor de una rama de prueba nueva cuando haya que correrlo. La actual apunta a una rama ya borrada.
  4. Settings → Secrets and variables → Actions → borrar el secreto de repositorio `NEON_TEST_DATABASE_URL`.
  5. Avisar a Claude. Recién entonces se agrega `environment: neon-integration` al workflow, en un PR aparte. El workflow sigue desactivado hasta una corrida controlada.

## 000. E6, tramo 2 — integrado, SIN publicar (30/11/2026) [comprobado]
- **PR #94** (`e6-tramo2`) integrado a `main` con un merge commit, que es el `40815753`. El árbol es idéntico al de la rama y el CI dio 7 de 7. Pruebas locales: rápidos 39 de 39, suite completa 50 de 50, Worker 63 de 63 y lint.
- **Contenido:**
  - TST-05: `test-random` maneja el reloj del motor;
  - REA-03: la Copa Argentina offline solo acepta clubes de divisiones argentinas, en el Worker y en Node;
  - SRV-08: `keepMix` restaura la mezcla de planteles al salir de cada punto de entrada del motor.
- **`main` está por delante de producción.** Producción sigue con E5: Worker `acf38357` y Pages `52013913`.
- **Publicación pendiente:** Worker (`wrangler deploy` desde `main`) y Pages (despliegue de producción a mano desde `main`). Hace falta un token nuevo de Cloudflare, porque el dueño revocó el anterior. Conviene hacerla junto con la próxima tanda, por ejemplo el motor 2D.

## 00. Publicación de E5 (30/11/2026) [comprobado]
- **PR #93** (`e5-decisiones`) integrado a `main` con un merge commit, que es el `27383a04`. El árbol es idéntico al de la rama probada y el CI dio 10 de 10. Pruebas locales: rápidos 38 de 38, suite completa 49 de 49, Worker 62 de 62 y lint.
- **Contenido:**
  - D-4: MP → MO y LIB → DFC;
  - D-5: el SD tiene valoración propia, 60 % delantero y 40 % mediocampo;
  - planteles de 20 a 32 jugadores en carrera, aplicado en cada cierre de temporada;
  - 21 nombres corregidos, 6 posiciones con fuente, Villalba sin duplicar y Ciudad de Bolívar en la región Oeste del Federal A.
  - El detalle está en `planteles/resolucion-e5-2026.md`.
- **Worker** `acf38357` al 100 %, con la misma configuración (secretos `DATABASE_URL` y `CHAT_OWNER_ID`, `SERVER_2D=0`, migración `v4`). Se puede volver a `ba0b5f67`.
- **Pages:** despliegue de producción `52013913`, desde `27383a04`, lanzado a mano. Se puede volver a `f543d573`.
- **Comprobaciones de humo:**
  - el sitio y la API responden 200;
  - los scripts publicados son iguales a los de `main`;
  - el chat marca al dueño por id;
  - los datos de E5 están publicados (Lorenzo Monti Azpiazu, Bahiano García, ningún MP).
- **Cierre:** se quitó otra vez el host temporal. El token de Cloudflare nuevo sigue cargado: hay que revocarlo y borrar el network secret de `api.cloudflare.com`.

## 0. Publicación en producción (30/11/2026) [comprobado]
Esta sección manda sobre lo que digan las secciones 1, 2 y 5 escritas antes de publicar.

- **Merge:** el PR #92 se integró a `main` con un merge commit, que es el `ab600296`. Antes, ese mismo árbol (`main` `c5ffe555` + `e3-rankings` `792e1a0b`) se probó en local:
  - lint sin errores;
  - `test:cloudflare` 62 de 62;
  - `wrangler deploy --dry-run` OK;
  - `npm test` 36 de 36 en 10 corridas seguidas.
- **Worker `clash-futbol-edge`:**
  - versión `ba0b5f67`, al 100 %, desde `main`;
  - variables `FRONTEND_ORIGINS=""` y `SERVER_2D="0"`;
  - `CHAT_OWNER_USERNAME` eliminado;
  - secretos `DATABASE_URL` y `CHAT_OWNER_ID` (= `usuarios.id` 3, «Burzaco», leído desde la rama `production` de Neon);
  - migración de Durable Objects en `v4`, sin cambios.
- **Pages `clash-futbol`:**
  - la rama de producción pasó a `main`;
  - despliegue de producción `f543d573` (`ab600296`), lanzado a mano;
  - los despliegues automáticos de producción siguen apagados: cada publicación futura se lanza a mano;
  - `CLASH_API` → `clash-futbol-edge`, sin cambios.
- **Comprobaciones de humo, por HTTP sobre `clash-futbol.pages.dev`:**
  - `/` responde 200, con `index.html` sin caché y los scripts versionados iguales a `main`;
  - el arreglo de «Otras divisiones» está presente;
  - `/teams.json` responde;
  - `/api/db/health` responde `connected`;
  - salas, rankings online y offline, hinchas y títulos responden;
  - el chat marca `es_owner = true` solo en los mensajes de Burzaco, ahora por id;
  - el registro de `BURZACO` y `burzaco ` se rechaza.
- **Antes de publicar:** no había salas online en curso.
- **Vuelta atrás, si hiciera falta:**
  - Worker: `wrangler rollback` a `77d0bbeb` (el código viejo con `CHAT_OWNER_ID`) o a `d01f32a8`;
  - Pages: volver al despliegue `d3c6d767` (`bfba5629`) y poner la rama de producción en `cloudflare-workers-backend`, que queda congelada como respaldo;
  - Neon no cambió de esquema.
- **Pendiente del dueño, en el teléfono:**
  - entrar como Burzaco y ver los permisos de dueño del chat;
  - «Otras divisiones» en un torneo personalizado;
  - una carrera guardada sigue cargando.
- **Riesgo anotado:** antes de publicar, una corrida local de `npm test` dio 1 falla de 36 que no quedó identificada, porque solo se vio el resumen. Las 10 corridas siguientes pasaron. Si vuelve a aparecer, hay que mirar el detalle (probables candidatos: los tests con tiempos o aleatoriedad).
- **Entorno de esta sesión:** se volvió a permitir el host `clash-futbol.pages.dev` para las comprobaciones de humo y después se quitó.

## 1. Estado de las ramas y del PR
| Rama | Punta | Estado |
|---|---|---|
| `main` | `40815753` | Merge de los PR #92, #93 y #94 (30/11). Publicado hasta el #93; el #94 está pendiente de publicar (sección 000) |
| `cloudflare-workers-backend` | `bfba562` | Producción. Sin cambios de código en esta etapa |
| `e3-rankings` (cabecera del **PR #92**, ya integrado) | `792e1a0b` | 18 commits lineales sobre `main`. CI del PR sobre `792e1a0b`: 12 de 12 checks en verde [comprobado] |
| `e7-escudos-posiciones` | `0f325a01` | Igual que la cabecera anterior del PR (no incluye el arreglo) |
| `fix-otras-divisiones` | `792e1a0b` | Arreglo de «Otras divisiones»; ya incorporado a `e3-rankings` en línea recta |
| `traspaso-2026-11-29` | este documento | Solo documentación |

- **PR #92:** **integrado a `main` el 30/11** (ver la sección 0). La descripción tiene el detalle completo: commits, pruebas, E2E, seguridad y la lista «Antes de hacer merge».
- **Reglas de trabajo vigentes:**
  - no hacer merge, despliegues, commits ni push sin autorización explícita;
  - no modificar datos fuera del pipeline;
  - diferenciar lo comprobado de lo inferido.

## 2. Producción [comprobado]
- **Worker `clash-futbol-edge`:**
  - código `db365484`, que es el de `cloudflare-workers-backend`;
  - versión activa `d01f32a8`, con `DATABASE_URL` rotado el 29/11 y el mismo código;
  - todavía usa el dueño del chat por nombre y `SERVER_2D` encendido. Eso cambia recién al publicar el PR #92.
- **Pages `clash-futbol`:**
  - rama de producción `cloudflare-workers-backend`;
  - dominio `clash-futbol.pages.dev`;
  - `CLASH_API` apunta a `clash-futbol-edge` en Production y en Preview.
- **Neon `clash-futbol-db`** (`falling-mountain-37997500`):
  - rama `production` con la contraseña del rol `neondb_owner` rotada el 29/11;
  - el esquema coincide con el código del PR y no requiere migración;
  - la rama no está protegida en Neon.
- **Rama vieja `clash-worker-http-integration`:** contraseña invalidada y sin uso. Se puede borrar; falta la decisión del dueño.

## 3. Credenciales y entorno al cierre
| Ítem | Estado | Acción pendiente |
|---|---|---|
| Token de Cloudflare (credencial de red del entorno «Default», host `api.cloudflare.com`) | Activo, sin vencimiento | **Revocarlo** en Cloudflare → My Profile → API Tokens, y borrar la entrada en Network secrets |
| API key de Neon de la rotación | Revocada; la entrada ya se quitó | — |
| Hosts permitidos del entorno | Ninguno | — |
| Workflow «Neon Worker integration» | **Desactivado a mano** en GitHub | Activarlo solo para corridas controladas desde `e3-rankings`. Propuesta: guardar el secreto en un Environment de GitHub restringido a las ramas con guard |
| `NEON_TEST_DATABASE_URL` / `NEON_TEST_BRANCH_ID` | Apuntan a ramas de prueba ya borradas | Actualizarlos al crear una rama de prueba nueva |

**Recursos de ensayo E2E:** todos borrados (Worker, Pages y rama de Neon).

## 4. Prueba de extremo a extremo (resumen)
**Entorno:** aislado, con su propio Worker, su propio proyecto de Pages y una rama de Neon solo de esquema, sin datos reales.

**En verde:**
- dueño, moderación y jerarquía de sanciones;
- silencio;
- impostor;
- títulos y carreras offline;
- rankings separados;
- sala pública con 8 cuentas que suma, y con 7 + IA que no suma;
- abandono, que pasa el club a la IA.

**Android real:** carga, uso, guardado y vuelta a la app en ✅. **Cierre de temporada en Android:** prueba manual informada como realizada por el dueño; pendiente de validación técnica independiente si corresponde. En navegador simulado lo cubre `test-cierre-worker`.

## 4 bis. Arreglo de «Otras divisiones» (`792e1a0b`)
- **Problema [comprobado]:** en la carrera personalizada, con el club fuera de Primera, la pantalla «Otras divisiones» fallaba al mostrar Primera («Cannot read properties of undefined (reading 'length')»). `ovHtml` suponía Apertura y Clausura en toda Primera, pero la personalizada guarda una sola tabla (`pre = {z}`). El error también existe en `main` y en `cloudflare-workers-backend` (producción).
- **Arreglo:** una línea en `public/index.html` (`pr=c.div=='ar1'&&!!(P&&P.a)`). La carrera realista no cambia.
- **Pruebas [comprobado, en local]:** `test-otras-divisiones.js` falla antes y pasa 3 de 3 después; `npm test` 36/36, `npm run test:completo` 47/47, `npm run test:cloudflare` 62/62 y lint sin errores.
- **No comprobado:** todavía no se probó en un teléfono real.

## 5. Pendientes antes del merge (decisiones del dueño)
1. **`CHAT_OWNER_ID` de producción:** confirmar con una lectura el `usuarios.id` de la cuenta dueña y cargarlo en el Worker. En la copia era 3 [inferido para producción].
2. **Rama de producción de Pages** (`main` o seguir con `cloudflare-workers-backend`), el dominio y el **orden de publicación** (Worker y Pages), con plan de vuelta atrás.
3. **Cierre de temporada en un Android real:** informado como realizado por el dueño; validación técnica independiente solo si corresponde.
4. **Nivel 2 de protección del workflow de integración** (Environment de GitHub).
5. Borrar **`clash-worker-http-integration`**.
6. **Federal A:** región de los 8 clubes dudosos (`FA_REG`).
7. **E5:** decisiones D-4, D-5, D-6 y D-8, y fuentes para los puestos y las identidades pendientes. El detalle está en la descripción del PR.

## 6. Próxima sesión: motor 2D (contexto útil)
- **Archivos principales:**
  - `public/sim2d.js` (640 líneas): simulación y dibujo del 2D, con `Sim`, `stepRefs` (árbitro y jueces de línea) y las pelotas paradas;
  - `public/engine.js`: el motor del partido. Funciones `hostable`, `hostableSrv` y `advanceMatch`, y las pausas para decisiones (`pend`, `dl`: 12 s en pelotas paradas, 60 s en penales).
- **2D autoritativo del servidor:** se activa con la variable `SERVER_2D` del Worker (`src/worker.mjs` → `CFG.auth2dServer`).
  - En el PR #92 queda **apagado** (`"0"`); en producción, hoy, está encendido.
  - Cualquier mejora tiene que funcionar en los dos modos.
- **Tests del 2D:**
  - `test-sim2d-orientation`;
  - `test-2d-nan`;
  - `test-pelotas-paradas-2d`, que exige 0 casos del árbitro metido en el racimo;
  - `test-pelotas-paradas`;
  - `test-penales`;
  - `test-2d-servidor`, que una vez agotó el tiempo dentro de la suite.

  Correr `npm run test:completo` antes y después de cada cambio.
- **Ya corregido:** MOT-07, el árbitro atrapado en los córners (E6, `c4dad291`). Ahora elige un lugar estable y despejado, y si queda trabado se abre paso.
- **Ítems relacionados de la auditoría maestra** (rama `ccr-5be3077b-nafczt`, `AUDITORIA_MAESTRA_CLASH_FUTBOL.md`):
  - REN-01: el online envía el estado completo en cada tick. En E2E se midieron ~100–250 MB por cliente en un torneo de 9 minutos sin deltas (`v=2`);
  - REN-04: `view()` por jugador y por espectador;
  - SRV-08: `setMix()` es estado global.
- **Observación del E2E:** en un torneo online, cada decisión humana de penal o pelota parada que no se responde frena el partido hasta 12 o 60 s. Con jugadores reales conviene revisar esos plazos y la experiencia de espera.

## 7. Cómo verificar antes de empezar
1. `git fetch` y confirmar que `e3-rankings` = `792e1a0b` y que el PR #92 sigue en borrador.
2. `npm install` y `npm test`: 35 de 35. `npm run test:completo`: 46 de 46.
3. Trabajar en una **rama nueva**, desde `e3-rankings` si la mejora 2D debe ir arriba del PR #92, o desde `main` si va aparte. Esa decisión es del dueño.
