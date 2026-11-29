# CLASH FUTBOL — Traspaso de sesión (29/11/2026)

Punto de partida para la próxima sesión, que va a trabajar en **mejoras del motor 2D**.

**Notación:** [comprobado] es lo que se leyó o ejecutó; [inferido] es deducción. No contiene secretos ni cadenas de conexión.

## 1. Estado de las ramas y del PR
| Rama | Punta | Estado |
|---|---|---|
| `main` | `475fbf6` | Sin cambios en esta etapa |
| `cloudflare-workers-backend` | `bfba562` | Producción. Sin cambios de código en esta etapa |
| `e3-rankings` (cabecera del **PR #92**, borrador) | `792e1a0b` | 18 commits lineales sobre `main`. Hasta `0f325a01`, 12 de 12 checks en verde; el CI sobre `792e1a0b` se revisa en la próxima sesión |
| `e7-escudos-posiciones` | `0f325a01` | Igual que la cabecera anterior del PR (no incluye el arreglo) |
| `fix-otras-divisiones` | `792e1a0b` | Arreglo de «Otras divisiones»; ya incorporado a `e3-rankings` en línea recta |
| `traspaso-2026-11-29` | este documento | Solo documentación |

- **PR #92:** sigue en **borrador**, sin merge. La descripción tiene el detalle completo: commits, pruebas, E2E, seguridad y la lista «Antes de hacer merge».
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
