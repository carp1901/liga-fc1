# Auditoría del motor 2D y plan de evolución gradual

Fecha: 01/12/2026 · base: `main` `40815753` · aprobada por el dueño.

**Objetivo:** partidos más realistas, inteligentes, variados y entretenidos, sin romper lo que funciona.
**Reglas de todo el plan:**
- No se tocan los parámetros de calibración: `CFG.shotN`, `S.atkCd`, `S.atkP` y `CFG.atkK`.
- Nada de reescrituras: cambios chicos, cada uno medido contra la línea de base.
- No se cambian el esquema de eventos ni el formato de guardado.

Herramientas de esta fase:
- `tools/banco-partidos.js` (el banco de medición);
- `tools/linea-base-motor-2026-12-01.json` (la línea de base);
- los tests `test-banco-partidos.js`, `test-determinismo-2d.js` y `test-sim.js`.

## 1. Cómo está armado

El «motor 2D» **no es autónomo**:
- **El 2D (`public/sim2d.js`):** mueve jugadores, pasa, gambetea y quita en juego libre, pero **nunca remata**.
- **El motor (`public/engine.js`):** decide cada remate, gol, atajada, offside y penal. El 2D los actúa.

Hay tres modelos de partido:

| Modelo | Código | Se usa en |
|---|---|---|
| **A. Minuto a minuto** | `simMin`, engine.js:145-171 | Todos los partidos online de hoy (`SERVER_2D=0`) y los partidos de la fecha offline que no son tuyos |
| **B. 2D como fuente de juego** | `hostAttach`/`hostedAdvance`/`hostHeadless`, engine.js:58-98 | Tu propio partido offline. Online, solo si `SERVER_2D=1`. El 2D decide cuándo hay ataque, falta y córner y la geometría del remate; el motor decide el desenlace |
| **Rápido** | `simGame`, engine.js:330 | Fechas simuladas de las carreras, playoffs, copas y los tests de balance |
| **Poisson** | `preZ`/`preGoals`, engine.js:622-624 | Las otras categorías de una carrera, al cerrar la temporada |

**Cómo decide el 2D:**
- **Formaciones y posiciones:** `GEO`/`RS`/`roleLayout` (sim2d.js:12-27). Anclas según la pelota, la táctica y el rol (537-552).
- **Fases de juego:** contraataque, salidas, desmarques y apoyos (554-592).
- **Offside:** tope duro (595).
- **Velocidad:** constante por rol, con cansancio `fq` (597, 50).
- **Portador:** gambeta, pique, quite y suelta (611-617); conduce siempre hacia el centro del arco (599-601).
- **Pases:** `pass0` (104-154) puntúa a cada compañero con unos 30 términos más ruido. El error depende de `pas` (99). La intercepción es solo física (627-634).
- **Ataques:** `attackCheck` (343) le pide al motor la jugada; la escena de ataque la arma `attSc`/`finish` (186-216). En el modo B, `rsv` (198-201) mide la geometría para `hostShot` (engine.js:72-74).
- **Defensa:** marcas zonales o al hombre (`assignMarks`, 276-290); presión de un solo hombre (581-586). En las escenas la defensa es decorativa (611, 629).
- **Arquero:** la colocación y la estirada son animación; la atajada la decide el motor.
- **Pelota parada:** córners (411-422, 510-514, duelo aéreo con probabilidades fijas), tiros libres (382-404), laterales y saques de arco.

## 2. Línea de base (120 partidos por modelo, semilla 1, determinista)

| Métrica | A (minuto a minuto) | B (2D alojado) | Rápido (`simGame`) |
|---|---:|---:|---:|
| Goles por partido | **3,04** | **2,46** | **1,77** |
| % local / empate / visitante | 36,7 / 29,2 / 34,2 | **50 / 27,5 / 22,5** | 38,3 / 31,7 / 30 |
| % 0-0 / % 5 goles o más | 2,5 / 18,3 | 4,2 / 6,7 | **17,5** / 2,5 |
| Remates / al arco | 23,6 / 16,4 | **12,8** / 9,2 | 18,7 / 12,2 |
| Conversión % / atajadas % | 12,9 / 81,4 | 19,2 / 73,2 | 9,4 / 85,6 |
| xG − goles | 0,24 | −0,08 | 0,34 |
| Posesión del local % | 52,2 | 52,7 | 52,8 |
| Córners / faltas / amarillas | 3,3 / 14,0 / 3,3 | **1,7 / 5,7 / 1,3** | 2,9 / 12,8 / 2,9 |
| Goles de tiro libre / penal / córner | 0,30 / 0,30 / 0,33 | **0,06 / 0,07** / 0,16 | — (`simGame` no guarda `gev`) |
| Pelotas paradas sin resolver | 0 | 0 | **6,28** |

**2D (modelo B), por partido:**
- **Pases y juego:** 121 toques de pelota (el contador `passes` suma pases, despejes, saques y remates), 50 retenciones sin pase, 4,7 centros, 1,3 filtrados (0,8 buenos), 2,4 paredes, 0,3 cambios de frente.
- **Duelos:** 5,5 gambetas intentadas (1,6 logradas), 11,3 quites, 4,3 intercepciones, 10,8 despejes, 1 contraataque.
- **Tiempo con la pelota:** 39% en el primer tercio, 42% en el del medio, 19% en el último.
- **Calidad técnica:** 0 NaN, 0,07 fichas fuera de la cancha por muestra.
- **Rendimiento:** 0,08 ms por paso, unos 7.900 pasos y 0,6 s de CPU por partido.

**Determinismo:** comprobado. La misma semilla da la misma traza, y dos partidos intercalados no se contaminan (`test-determinismo-2d.js`).

## 3. Hallazgos que confirma la medición
1. **Los tres modelos juegan fútbol distinto:** goles 3,04, 2,46 y 1,77 por partido, y el rápido con 17,5% de 0-0. Una carrera mezcla los tres.
2. **El modelo B tiene una ventaja local muy fuerte:** 50% contra 22,5%, frente a 37% contra 34% en el A. Es compatible con P0-2 (el final de escena por tiempo da la pelota al arquero del equipo 0, sim2d.js:468/490). Se confirma en la fase 1.
3. **El modelo B genera poco:**
   - faltas: 5,7, porque las barridas no informan al motor (P0-3) y la tasa automática es baja;
   - córners: 1,7;
   - remates: 12,8;
   - goles de tiro libre y de penal: casi ninguno.
4. **El rápido deja 6,28 pelotas paradas sin resolver por partido** (P0-1).
5. **El 2D es barato:** 0,6 s de CPU por partido, así que alojarlo en el servidor (`SERVER_2D=1`) es viable en CPU. Falta medir memoria y el tamaño del estado guardado.

## 4. Problemas priorizados
**P0 — errores con evidencia:**
- **P0-1:** `simGame` no resuelve pelotas paradas (engine.js:114, 128, 330). **Decide el dueño:** cambia los goles de las fechas rápidas.
- **P0-2:** sesgo local al cortar una escena por tiempo (sim2d.js:468, 490).
- **P0-3:** las barridas no informan con `onFact` (sim2d.js:614).
- **P0-4:** el worker de cierre no carga `sim2d.js` (index.html:941; engine.js:107).
- **P0-5:** error de signo (sim2d.js:611).
- **P0-6:** `sid()` borra las letras de los ids (sim2d.js:10).
- **P0-7:** atributos distintos entre el 2D del cliente y el del servidor (index.html:1830).
- **P0-8:** el reloj del partido offline depende de que el 2D avance (engine.js:93-95).

**P1 — coherencia entre modelos:**
- ritmo de ataques (`atkCd` 20 en el cliente contra 14 en el servidor);
- posesión;
- lógica duplicada: córner, xG del córner contado dos veces, tarjetas y cansancio;
- filosofía ignorada en el modo B.

**P2 — inteligencia y variedad:**
- atributos sin uso: `vel`, `ace`, `res`, `cab`, `fue`, `cen`, `pot` y los del arquero;
- conducción siempre al centro;
- defensa decorativa en las escenas;
- offside como tope, sin desmarque con timing;
- ataques pedidos desde el propio campo;
- presión de un solo hombre;
- decisiones al azar;
- revisar `sal`/`wing`.

**P3 — rendimiento y limpieza:**
- grabación de repetición y árbitros sin pantalla;
- costo de `pass0`;
- `strength()` recalculado;
- código muerto;
- índices fuera de rango que pueden dar NaN;
- `facts`/`fouls` que crecen sin límite.

## 5. Plan por fases
Cada fase es un PR chico, medido con el banco contra esta línea de base, con los tests en verde y la aprobación del dueño.

| Fase | Contenido |
|---|---|
| **0. Medición** (hecha) | Banco, línea de base, determinismo y aserciones en `test-sim` |
| **1. Errores P0** | Primero P0-2, P0-3, P0-5, P0-6 y P0-8; después P0-4 y P0-7. P0-1, aparte y con decisión del dueño |
| **2. Coherencia entre modelos** | Acercar goles, remates, córners, faltas y localía entre A y B sin tocar los parámetros protegidos; unificar duplicados |
| **3. Atributos** | Velocidad y cansancio, juego aéreo, centros y arquero |
| **4. Inteligencia del juego libre** | Conducción por espacio, desmarques y offside real, presión coordinada, elaboración, defensa activa |
| **5. Variedad** | Tipos de jugada por táctica; decisiones por contexto |
| **6. Rendimiento y limpieza** | Evaluar `SERVER_2D=1` online (REN-04, PR #89) |

**Comparar una fase contra la base:**
```
node tools/banco-partidos.js --modelo todos --n 120 --semilla 1
```
Y comparar con `tools/linea-base-motor-2026-12-01.json`.

## 6. Fase 1: resultados (01/12/2026)

**Arreglos en `public/sim2d.js`:** no tocan la calibración, el esquema de eventos ni el formato de guardado.
- **P0-2:** al cortar una escena por tiempo, la pelota va al jugador activo más cercano (`cerca()`), y no siempre al arquero del equipo 0.
- **P0-3:** la falta de una barrida pasa por `duelFoul`: zona, penal o tiro libre, `onFact` al motor y tarjetas cuando no hay motor.
- **P0-5:** el defensor gambeteado queda desplazado al lado contrario de la gambeta, en x e y, dentro de la cancha.
- **P0-6:** la semilla de cada jugada sale de un hash del id completo.
- **Defecto que destapó P0-6:** un tiro libre directo atajado con el lado decidido podía cruzar al otro lado por la curva al azar. Ahora va recto a la estirada.
- **P0-8 no se aplicó:** es una inferencia sin evidencia. En segundo plano también se frena el reloj del motor, así que el partido se pausa.

**Medición del modelo B** (120 partidos por semilla; la base es `main` antes de la fase 1):

| Semilla | Base: local / empate / visitante | Fase 1: local / empate / visitante | Goles base → fase 1 |
|---|---|---|---|
| 1 | 50 / 27,5 / 22,5 | 36,7 / 28,3 / 35 | 2,46 → 2,17 |
| 2 | 40,8 / 32,5 / 26,7 | 42,5 / 28,3 / 29,2 | 2,45 → 2,33 |
| 3 | 40,8 / 28,3 / 30,8 | 51,7 / 24,2 / 24,2 | 2,36 → 2,34 |
| 4 | 39,2 / 33,3 / 27,5 | 44,2 / 33,3 / 22,5 | 2,16 → 2,25 |
| **Promedio (480)** | **42,7 / 30,4 / 26,9** | **43,8 / 28,5 / 27,7** | **2,36 → 2,27** |

**Conclusión:** P0-2 es un error real de código y queda corregido, pero **no explica la ventaja local del modelo B**. Con una semilla parecía que sí; con 480 partidos la diferencia está dentro del ruido (±2,2 puntos aproximadamente).

En el modelo B el local gana unos 43% y el visitante unos 27%, contra 36,7% y 34,2% en el modelo A. La causa se investiga en la fase 2 (coherencia entre modelos). Candidatos:
- quién saca en cada tiempo;
- `simHome`;
- el uso de `atkMul`;
- algún otro caso de lado fijo.

**Otros efectos:**
- córners 1,7 → 1,9 por partido;
- faltas sin cambio significativo (las barridas son pocas, unas 0,3 por partido);
- fichas fuera de `test-sim` 649 → 530.

**Lección para las fases siguientes:** una sola semilla de 120 partidos no alcanza para conclusiones sobre tasas de victoria. Para métricas de resultado se usan al menos 4 semillas (480 partidos).

### Fase 1, segunda parte: P0-4 y P0-7
- **P0-4:** el worker de cierre de temporada carga `sim2d.js` (`CXSCR` en `index.html`).
  - Antes usaba roles genéricos en `exactSlots`, y `wideOf` fallaba en cada ataque, así que no había centros: el cierre en el worker simulaba distinto que la página.
  - `test-cierre-worker` (en Chromium) comprueba ahora que el worker carga `sim2d.js`. El test de Node no podía detectarlo, porque en Node `sim2d` siempre está disponible por `require`.
- **P0-7:** el 2D de la página usa los mismos atributos que el motor.
  - **Offline:** los toma de `ENG.squadOf(sala, equipo)`, el mismo `sqOf` del motor, que incluye la evolución de la carrera realista (antes el 2D no la veía).
  - **Online:** usa la misma regla que el servidor: planteles normalizados (`squadN`) sin comprimir. Antes comprimía los planteles crudos.
  - Lo cubre `test-atributos-2d.js`.
  - **Efecto:** en una carrera realista offline, tu partido (modelo B) ahora juega con los atributos evolucionados de los jugadores. Online cambia solo la animación del cliente.

## 7. Fase 2a: causa real de la ventaja local del modelo B (01/12/2026)

**Diagnóstico con el banco** (480 partidos por prueba):
1. El local (lado 0 del 2D) pedía 21% más ataques: 15,2 contra 12,5 por partido.
2. **No era `atkMul`:** con ataques neutros el sesgo seguía igual (43,3 / 28,8 / 27,9).
3. **Inversión de lados** (local en el lado 1, sobre una copia del código): ganaba el visitante, 45,2% contra 27,7%. **El sesgo seguía al lado 0 del 2D, no al local.**
4. Con el 2D aislado y equipos idénticos casi no había sesgo. Sin escenas de ataque ni faltas, pero con el motor, sí: posesión 52,7% y 1,31 veces más tiempo en zona de ataque.

**Dos causas, las dos corregidas:**
1. **`hostHeadless` decidía el tiempo con `clock>45`.** Al empezar el segundo tiempo el reloj está en 45, así que el 2D se creaba como primer tiempo y volvía a sacar el lado 0: **el lado 0 sacaba los dos tiempos** (comprobado: 120 de 120 instancias). Ahora usa la fase del partido (`r.phase=='m2'`), como `hostAttach`. `setHalf` también.
2. **Pelota dividida** (sim2d.js, contacto con la pelota libre): ganaba el primer jugador del arreglo `P` que la alcanzaba, que siempre es del lado 0. Ahora gana el más cercano, descontando su alcance por anticipación.

**Resultado del modelo B (480 partidos):**

| | Antes | Después | Modelo A (referencia) |
|---|---:|---:|---:|
| % local / empate / visitante | 43,8 / 28,5 / 27,7 | **35,6 / 27,5 / 36,9** | 36,7 / 29,2 / 34,2 |
| Remates local / visitante | 7,39 / 5,61 | 6,56 / 6,34 | |
| Posesión del local | 52,3% | 50,0% | 52,2% |
| Goles por partido | 2,27 | 2,27 | 3,04 |

Con el local en el lado 1 da 33,3 / 25,8 / 40,8. El efecto de lado que queda (unos 3 puntos) está dentro del ruido.

**Test:** `test-lado-2d.js` falla en `main` (pelota dividida y saques) y pasa con los arreglos.

## 8. Unificación online/offline: reinicio y rendimiento (01/12/2026)

**Objetivo del dueño:** que el online use el mismo motor que el offline. Hoy tu partido offline lo decide el 2D (modelo B) y online lo decide el motor minuto a minuto (modelo A), porque `SERVER_2D` está en `"0"`. Con la ventaja local corregida (sección 7), faltaban dos cosas antes de encenderlo.

**1. Reinicio del servidor** (`advanceMatch` en `engine.js`):
- **Problema:** el 2D alojado no se guarda (`m.sim` no es enumerable), pero `m.hosted`, `m.headless` y `m.srvTried` sí. Después de un reinicio del Durable Object (por ejemplo, una publicación), el partido quedaba marcado como alojado sin 2D y seguía con el motor minuto a minuto hasta el final.
- **Arreglo:** si el partido figura alojado y no tiene 2D, se limpian las marcas y el 2D se vuelve a crear desde el minuto en que estaba.
- **Test:** `test-reinicio-2d.js` guarda y recarga la sala a mitad del primer tiempo, igual que el Worker. Falla sin el arreglo y pasa con él.

**2. `test-2d-servidor.js` robusto:**
- Antes usaba relojes reales y a veces agotaba el tiempo dentro de la suite.
- Ahora usa el reloj del test (`externalClock` + `tickRoom`, como el Worker) y juega dos partidos completos.
- Tarda unos 3 s, así que pasó a la lista rápida, junto con `test-reinicio-2d`, y corre en el CI.

**3. Costo medido** (sala online de 4 personas con 2 partidos, solo ticks con partido en juego):

| | Sin 2D en el servidor | Con 2D en el servidor |
|---|---:|---:|
| ms por tick, promedio | 0,36 | 20,1 |
| ms por tick, p95 | 0,81 | 40,1 |
| ms por tick, máximo | 3,1 | 50,3 |

- El 2D da 80 pasos por minuto de partido (`CFG.spm`), a unos 0,135 ms cada uno: unos 11 ms por partido y por tick. Es casi todo el costo.
- **Límite de Cloudflare:** cada alarma de una sala es una invocación con el límite de CPU del plan de Workers. En el plan pago es de 30 s y alcanza de sobra; en el gratuito es de 10 ms, y una sala con dos partidos lo superaría en cada tick.
- Las partidas aleatorias comparten un único Durable Object (`RandomCoordinator`), así que su costo se suma.
- **Antes de encender `SERVER_2D`:** abaratar el paso del 2D sin cambiar resultados (fase 6, verificable con el banco: misma semilla, mismos números) y confirmar el plan de la cuenta.

## 9. Fase 6, adelantada: rendimiento del 2D sin cambiar resultados (01/12/2026)

**Por qué ahora:** el costo del 2D en el servidor (sección 8) es lo que falta resolver para encender `SERVER_2D`.

**Causa:** V8 optimiza el acceso a propiedades suponiendo que los objetos tienen pocas «formas» (el conjunto y el orden de sus propiedades). En el 2D, jugadores, pelota y `Sim` se creaban con pocas propiedades y sumaban el resto durante el partido, en órdenes distintos:
- un jugador llegaba a 130 formas;
- cada `Sim` sumaba unas 90 propiedades, así que, con varios partidos a la vez en el servidor, cada partido tenía su propia forma;
- con tantas formas, cada `p.x` o `S.sc` del paso pasaba por la búsqueda genérica (lenta).

**Arreglo** (solo `sim2d.js`):
- jugadores, pelota y `Sim` se crean con todas sus propiedades;
- las que antes no existían valen `U` (`undefined`), el mismo valor que se leía antes de asignarlas;
- no cambia ninguna lectura: no hay `in`, `Object.keys` ni serialización de esos objetos (comprobado en `sim2d.js`, `engine.js` e `index.html`), y ningún nombre choca con un método del prototipo.

**Verificación de que no cambia nada:**
- Banco del modelo B, 72 partidos (semilla 1 con 48 y semilla 2 con 24): **todas las métricas idénticas** antes y después. Solo cambian los tiempos.
- `test-sim` (fichas fuera, 530), `test-determinismo-2d`, `test-pelotas-paradas-2d` y `test-2d-nan`, sin cambios.

**Rendimiento:**

| | Antes | Después |
|---|---:|---:|
| Banco B, 48 partidos | 37,5 s | 14 a 16 s |
| ms por paso del 2D (régimen estable) | 0,09 | 0,03 a 0,04 |
| Sala con 2 partidos en el servidor, ms por tick, fecha 1 (JIT en frío) | 25,5 | 14,8 |
| Ídem, fecha 3 (régimen estable) | 15,6 (p95 29,1) | **4,5 (p95 7,8)** |

**`test-formas-2d.js`** (nuevo, rápido): falla si un jugador o la pelota suma una propiedad durante el partido y dice cuál hay que declarar. Sin el arreglo marca 32 propiedades de jugador y 3 de pelota.

**El navegador también gana:** el mismo 2D anima tu partido. La página agrega 5 propiedades propias (cambios y final del partido), que también quedaron declaradas.


## 10. Unificación online/offline, paso 4: el interruptor (01/12/2026)

**Qué cambia:**
- `wrangler.jsonc`: `SERVER_2D` pasa a `"1"`. Al publicar, los partidos online con al menos un humano los decide el 2D del servidor, el mismo motor que tu partido offline. Los partidos entre CPU siguen con el motor minuto a minuto, igual que offline.
- `server.js` (servidor local) tiene el mismo interruptor: con `SERVER_2D=1` el 2D decide los partidos online, igual que en Cloudflare. Antes no podía usarlo nunca.

**Vuelta atrás:** `SERVER_2D` en `"0"` (en `wrangler.jsonc` o en el panel de Cloudflare) y publicar. Las salas en curso siguen con el motor minuto a minuto desde ese momento.

**Pruebas nuevas:**
- Prueba de punta a punta en el Worker (`tests/cloudflare-worker.test.mjs`): con `SERVER_2D="1"`, una sala de 4 personas juega por las alarmas del Durable Object. A los 20 minutos el Durable Object se reinicia desde lo guardado, el 2D se vuelve a crear y el partido termina.
- `test-servidor.js` comprueba que el servidor local enciende el 2D con `SERVER_2D=1`.

**Requisito:** el plan pago de Workers, o en el gratuito el tope `SERVER_2D_MAX` (sección 11). En el gratuito (10 ms de CPU por alarma), una sala con dos partidos promedia 4,5 ms por tick en régimen estable, pero 14,8 ms en la primera fecha (JIT en frío). Además, el costo crece con la cantidad de partidos de la sala.
## 11. Plan gratuito de Cloudflare: que cada alarma entre en 10 ms de CPU (01/12/2026)

El dueño no puede pagar hoy el plan pago, así que el 2D del servidor tiene que entrar en el tope del plan gratuito: 10 ms de CPU por alarma.

**Cambios:**
1. **2D:** en choques entre jugadores y separación entre compañeros, si están lejos se saltea la raíz cuadrada. Banco B idéntico; 14-16 s → 11 s.
2. **Worker:** con el 2D encendido, un tick por alarma (antes hasta 8).
3. **Tope:** `CFG.srvMax` limita los partidos con 2D por alarma. El Worker lo toma de `SERVER_2D_MAX`, por defecto 2. Los que sobran juegan todo el partido con el motor minuto a minuto. Lo cubre `test-tope-2d.js`.

**Peor caso medido** (sala de 4 personas, 2 partidos, ms por tick; en este contenedor, la CPU de Cloudflare puede ser algo distinta):

| Tope | Fecha 1 (en frío) | Fecha 2 | Régimen estable (p95) |
|---|---:|---:|---:|
| 2 | 9,8 | 5,2 | 4,4 (7,8) |
| 1 | 6,5 | 4,5 | 3,6 (8,7) |

**Lectura:**
- Con tope 2, la primera fecha queda justo en el límite. Cloudflare tolera excesos ocasionales, pero no seguidos.
- Con tope 1 hay margen, pero en una sala con dos partidos de personas solo uno usa el 2D.
- Propuesta: publicar con `SERVER_2D_MAX=1`, mirar en el panel el tiempo de CPU por invocación y los errores `exceededCpu`, y subir a 2 si sobra margen.
- **04/12/2026:** se sube a `SERVER_2D_MAX=2` a pedido del dueño, para probar online con unos 6 amigos (3 partidos por sala: 2 con 2D y 1 minuto a minuto). Si aparecen errores `exceededCpu` o partidos trabados, se vuelve a 1.

## 12. Fase 3: atributos en la cancha (09/12/2026)

En el modelo B el motor decide el resultado de cada jugada (`hostAttack`, `hostShot`) con los jugadores y la táctica. En las pelotas paradas ya usa cabezazo, centros, potencia y reflejos. El 2D decide cómo se mueven los jugadores, y hasta ahora no usaba velocidad, aceleración, resistencia, cabezazo, fuerza ni salidas del arquero.

**Cambios en `public/sim2d.js`:** todos dependen de `setSk`; sin atributos, el 2D se comporta igual que antes.
- **Velocidad (`vel`):** el tope de carrera de cada jugador de campo va de −12% a +12% respecto de la media de Primera (76). Dentro de una misma línea, la carrera rápida (p95) de los de velocidad 80 o más es ~10% mayor que la de los de 74 o menos. Antes era igual para todos.
- **Resistencia (`res`):** escala el cansancio de los últimos 35 minutos de 0,5× (resistencia alta) a 1,5× (baja).
- **Aceleración (`ace`):** cambia la inercia de ±10%, o sea qué tan rápido cambia de ritmo y de dirección.
- **Cabezazo y fuerza (`cab`, `fue`):** en el córner, el centro va al mejor cabeceador entre los que llegan a la zona. En el primer palo pesa menos que en el segundo.
- **Salidas del arquero (`sal`):** el que sale bien se adelanta más para achicar, entre 0,8× y 1,25×. Se probó también que saliera antes a cortar pelotas sueltas, pero bajaba los goles ~5% (0,15 por partido, en 8 semillas) y se descartó para no tocar la calibración.

**Medición del modelo B** (8 semillas × 120 partidos):

| Semillas | Goles antes → después | Local / empate / visitante |
|---|---|---|
| 1 a 4 | 2,23 → 2,23 | 33,5 / 32,9 / 33,5 → 33,5 / 33,1 / 33,3 |
| 5 a 8 | 2,31 → 2,24 | dentro del ruido |

Darle a un equipo +10 de velocidad, resistencia y aceleración no cambia sus resultados. Es lo esperable: el resultado lo pondera el motor con la media de cada jugador, y el 2D lo hace visible. Remates, córners y faltas no cambian.

## 13. Auditoría de errores reportados por el dueño (10/12/2026)

Seis errores vistos jugando. Para cada uno: causa en el código, evidencia y estado.

### 13.1 Las estadísticas «se inventan» — causa de fondo, sin corregir (decide el dueño)
Lo que ves en el 2D y lo que produce las estadísticas no es la misma simulación:
- **Online, el 2D de tu pantalla es una animación aparte.** El partido lo decide el 2D sin pantalla del servidor (`hostHeadless`, engine.js) o, si no entra, el motor minuto a minuto. Tu navegador corre otro 2D, con otra semilla (`index.html`: hash con base 7; servidor: base 0) y sin recibir las posiciones del servidor. Solo recibe eventos («ataque», «córner», «falta») y los actúa. Por eso las estadísticas no coinciden con lo que ves.
- **Online, muchos partidos ni siquiera usan el 2D:** los partidos entre CPU y los que superan `SERVER_2D_MAX=2` por alarma juegan con el motor minuto a minuto (modelo A), que tira dados cada minuto. En las salas aleatorias el tope es **global**, porque todas comparten un solo Durable Object (`srvCount`).
- **Aun con el 2D alojado (offline o servidor), el desenlace de cada ataque lo tira el motor:** cuando el 2D llega a zona de ataque, `hostAttack` llama a `simMin`, que decide al azar el fuera de juego (`offP`), la pérdida (`lostP`) y el resultado del remate. El 2D solo aporta la geometría. Los offsides de las estadísticas (`m.of`) no salen de una línea real.

### 13.2 Penal sin panel para decidir — **corregido**
- **Causa (engine.js, `advanceMatch`):**
  - el penal no esperaba a que tu 2D llegara a la jugada (la espera exigía `pd.kind`, y el penal no lo tiene);
  - el tope duro era de 6 s desde el cobro;
  - agotado el presupuesto de espera del tiempo (`waitMaxS`=5 s por tiempo), el plazo bajaba a 1 s.
  - Si tu 2D tardaba en mostrar la jugada (falta, caminata, repetición de un gol), el servidor decidía solo y el panel nunca se abría. Lo mismo podía pasar con tiros libres y córners.
- **Arreglo:**
  - penales y pelotas paradas esperan a que tu 2D avise que el pateador está en posición: hasta 12 s (`CFG.spReach`), o 6 s si ya se agotó el presupuesto del tiempo;
  - una vez abierto el panel, el plazo para decidir es siempre completo (5 s);
  - si tu 2D dejó de avisar (pestaña cerrada), no se espera.
- **Test:** `test-espera-decision.js` (falla en `main`, pasa con el arreglo). `test-duracion-liga` sigue en ≤ 15 min en el peor caso (14,8).

### 13.3 Córners y tiros libres «al azar» — misma causa que 13.1, sin corregir
- **Online:** tu 2D recibe el córner del 2D del servidor, o del motor minuto a minuto, y lo actúa aunque en tu pantalla la pelota no haya salido. Para eso reubica la pelota en el lugar de la jugada (sim2d.js:509, «jugada pedida desde afuera»).
- **Offline, con tu partido alojado:** los córners y las faltas sí salen del 2D (`hostFact`).
- **En las faltas:** el tipo (penal, tiro libre directo o lateral) lo sortea `foul()` por zona.

### 13.4 El minuto del gol no coincide (38' en el marcador para un gol a los 45') — **corregido**
- **Causa:** con el 2D alojado, el motor decide el ataque cuando el 2D lo pide (`hostAttack` → `simMin(min)`), y el remate ocurre minutos después. `hostShot` corregía `ev.m` al minuto real, pero `scoreG`/`scoreOG` anotaban el gol con el `min` viejo de la clausura. El marcador (`m.gl`) mostraba el minuto del pedido.
- **Arreglo:** el gol se anota con `ev.m` (engine.js, `fin` dentro de `simMin`).
- **Test:** `test-minuto-gol-2d.js`. En `main` encuentra, por ejemplo, remate 17' → marcador 14' y remate 84' → marcador 82'.

### 13.5 La pelota «con guante»: control, conducción y pases poco realistas — corregido en juego libre (15 y 18.16)
La posesión es cinemática, no física:
- **Pelota fijada al portador:** mientras un jugador «la tiene» (`B.own`), cada paso se fija la posición de la pelota hacia un punto delante de él (sim2d.js:671-673). Se mueve hasta 3,2-4,4 px por paso aunque esté atrás o al costado, y la velocidad de la pelota se pone en 0.
- **Recepción:** al recibir, la pelota se frena en un solo paso: 94 de 621 recepciones fuertes (más de 4 px por paso) en 6 partidos medidos. No hay primer toque.
- **En las jugadas armadas, la pelota se entrega:** `B.own=st` cuando está a menos de 2,6 radios o tras 360 pasos (sim2d.js:233-235), y se reubica (sim2d.js:509).
- **Quites:** traspasan la pelota al instante (`won`).

**Arreglo propuesto:**
- la pelota siempre física;
- el portador la empuja con toques (impulsos) cuya distancia y precisión dependen de `ctl`, de la velocidad y de la presión;
- primer toque orientado según `ctl` y el ángulo de llegada, que puede fallar;
- el quite disputa la pelota en lugar de teletransportarla.

Cambia el núcleo del 2D y la regla «nada de reescrituras» de la sección 1.

### 13.6 Movimientos sin propósito / jugadores que se van a la banda — sin reproducir
- **Medido sin pantalla** (6 partidos de juego libre más 320 jugadas armadas): jugadores de campo a menos de 22 px de la banda, 0,1% del tiempo en juego libre y 0,4-1,4% en jugadas. Con la pelota en la otra mitad del ancho, 0,0-0,4%. **No se reproduce.**
- **Sospecha:** es propio del 2D de la página. Ese 2D se re-sincroniza con eventos que no coinciden con su estado (13.1/13.3):
  - reubicación de la pelota;
  - cadenas de pase (`ch`) que el motor elige sin mirar las posiciones, con jugadores que corren a la ruta del guion;
  - defensa decorativa en las escenas (P2 de la sección 4).
- **Falta:** partido, minuto y modo (online u offline), o un video.

### Propuesta: el 2D como única fuente del partido
13.1, 13.3, parte de 13.5 y probablemente 13.6 tienen una sola causa: hay dos simulaciones (o una simulación más dados). La solución de fondo:
1. **Online, una sola simulación.** Dos caminos:
   - **(a) Lockstep:** tu navegador corre el mismo 2D determinista que el servidor (la matemática ya es determinista, cabecera de sim2d.js), con la misma semilla, y recibe solo las entradas (táctica, cambios, decisiones) con el paso en que se aplican.
   - **(b) Instantáneas:** el servidor manda posiciones unas 10 veces por segundo y la página interpola.
2. **El 2D decide los desenlaces:** offside por la línea real, pérdidas por quites reales y remates con física más atributos. Esto quita el dado de `simMin` del modo alojado y **cambia la calibración** (`CFG.shotN`, `atkK`, `atkP`, `atkCd`, hoy protegidos), así que se mide con el banco contra la línea de base.
3. **Posesión física** (13.5).

## 14. Fase C1: el 2D decide remates, atajadas, goles y córners (modo libre)

Con el 2D alojado (offline, la página: `hostAttach`; online con `SERVER_2D=1`: `hostHeadless`), el 2D pasa a jugar el partido de verdad, detrás de `CFG.free2d`. Viene encendido por defecto; en la página se apaga con `?free2d=0`, que vuelve a las jugadas armadas.

### Qué cambia
- **Sin dados de ataque.** `attackCheck` ya no le pide la jugada al motor (`onAttack`/`simMin`). Solo marca una «fase de ataque» del equipo que llega, que acelera el juego (pases verticales, desmarques, menos pausa).
- **Remate físico** (`shotQ`, `shootNow`, `shoot` en `sim2d.js`):
  - **Calidad:** distancia, ángulo entre palos, rivales en la línea, presión y arquero adelantado.
  - **Ejecución:** apunta al palo con más espacio, con error según `rem`, presión y distancia, y a veces va por arriba del travesaño.
  - **Primera:** cabezazos y voleas en el área tras un centro o un pase (`firstT`).
  - **Media distancia:** el que se queda sin pase con espacio también puede probar.
- **Arquero físico** (`gkRead`, `gkSave`): lee el remate tras su reacción (`ref`) y se estira. Al contacto la retiene o da rebote; parte de los rebotes sale al córner.
- **Bloqueos:** el defensor en la línea desvía la pelota o la devuelve.
- **Centro tapado:** el marcador puede tapar el centro y mandarla al córner.
- **Despeje de cabeza:** el central despeja de cabeza el centro que llega al área, a veces al córner.
- **Gol real:** la pelota que cruza la boca del arco es gol (antes el arco era una pared en juego libre). El gol con desvío es del que remató; el gol en contra sale del último toque.
- **Córner real:** pelota que sale por el fondo con último toque del defensor → `onFact({k:'cor'})`. Cuenta en las estadísticas y abre el panel de decisión. Se quitó el córner por dado de `endSc`.
- **Motor** (`engine.js`): `hostShotFree` suma remates, remates al arco, xG, puntajes y goles (con el minuto del 2D) a partir de lo que avisa el 2D (`onShot2`).
- **Correcciones encontradas al probar:**
  - **Gol doble en el marcador de la página (0-1 → 0-2 → 0-1).** El gol del 2D y el del motor tenían distinto id, y la página lo sumaba dos veces. Ahora comparten el id.
  - **Minuto 1 con dados en el servidor.** El 2D del servidor se enganchaba recién con `clock>=1`, así que el minuto 1 lo jugaba `simMin` con dados (córners y remates inventados). Ahora se engancha desde el minuto 0.
  - **Exceso de faltas.** Las faltas por forcejeo en modo libre bajaron (`foulBase` .0045): el marcador presiona pegado todo el tiempo y la probabilidad por paso las multiplicaba.

### Medición (banco, modelo B, 120 partidos, semilla 2)

| métrica | antes (dados) | modo libre |
|---|---|---|
| goles | 1,92 | 1,37–1,5 |
| remates | 9,4 | 8,9–9,3 |
| al arco | — | 5,1–5,3 |
| atajadas | — | 72% |
| córners | 1,25 (dado) | 0,4–0,5 (reales) |
| faltas | 6,4 | 7,5–7,9 |

- Goles por tipo: de jugada ~1,1, de tiro libre ~0,25, de córner y penal ~0,05 cada uno.
- La conversión es realista (~12%), pero el volumen es bajo: un partido son ~7.600 pasos, ~93 pases por partido. El límite es el ritmo del 2D (90 minutos comprimidos), no el remate.
- Subir el volumen (más goles y córners) va junto con la fase B (posesión física y recepciones más rápidas) y la fase D (movimientos con propósito, más apoyos para el portador: hoy se queda sin pase ~450 veces por partido).

### Tests nuevos
- `test-libre-2d.js`:
  - todo 2D alojado está en modo libre y nunca llama a `onAttack`;
  - los remates de jugada del motor son los del 2D;
  - cada gol de jugada es una pelota que entró en el 2D;
  - cada córner del motor salió por el fondo en el 2D.
- `test-arquero-2d.js`: un remate al cuerpo se ataja (20/20); uno fuerte al ángulo lejano con el arquero en el otro palo es gol (20/20).
- **Prueba en Chromium:** partido offline real en la página.
  - Se ven «¡ATAJÓ!» y «¡GOOOL!» con autor y minuto correctos.
  - Las estadísticas salen de la cancha y el marcador queda estable.
  - El panel de decisión se abre en córners y tiros libres.
  - Sin errores de JavaScript.

## 15. Remates fantasmas en las estadísticas y fase B (primera parte: sin «guante»)

### Remates fantasmas
Se midió en Chromium un partido offline real: cada vez que subían los remates en la estadística, qué estaba mostrando el 2D. Había tres fuentes de remates que no se veían:

1. **Jugadas de ataque con dados (versión anterior al modo libre).** El motor sumaba el remate al tirar el dado y el 2D lo actuaba después, o no lo actuaba si la escena se perdía. Con el modo libre (sección 14) eso ya no existe: el remate de jugada lo cuenta el 2D cuando patea.
2. **Pelotas paradas (tiro libre, centro de tiro libre, córner y penal).** El motor sumaba el remate (y el remate al arco) al resolverlas, antes de que el 2D mostrara la jugada. Si la escena no llegaba a verse, el remate quedaba igual. Ahora, con el 2D en modo libre, el remate atajado o afuera queda pendiente (`spShot`) y se suma cuando el 2D lo patea en pantalla (`markShot` → `onSpShot` → `hostSpShot`). Los goles y los remates a la barrera siguen sumándose al resolverse.
3. **Remates después del pitazo.** El partido se cerraba (`m.finished`) pero el 2D seguía en juego hasta terminar la escena y podía rematar: se veía un remate que no contaba. Ahora el 2D no inicia remates nuevos con el tiempo cumplido (`isOver`).

El test `test-libre-2d.js` ahora exige que cada remate del motor sea un remate del 2D: los de jugada, más los de pelota parada pateados en pantalla, más goles y barreras. Pasó 8 corridas de 8.

### Fase B, primera parte: la pelota no se pega a distancia
Se midió cada vez que la pelota pasaba al pie de un jugador que estaba lejos («guante»):
- **Antes:** 5 por partido en juego (hasta 48 px) y unas 6 por partido en pelotas paradas (hasta 79 px).
- **Ahora:** 3 por partido en juego, todas dentro del alcance normal (28 px), y casi ninguna en pelotas paradas.

Cambios:
- **Quite (`won`):** si el que roba no está pegado a la pelota, la toca y la deja dividida hacia él (sale rodando y la va a buscar). La entrada de frente, pegada a la pelota, se la queda.
- **Jugadas armadas** (centro de córner, lateral, saque y destrabe): el receptor va a buscar la pelota. La entrega por tiempo quedó como último recurso, a los 200 pasos.
- **Primer control:** la pelota que llega fuerte ya no se clava en el pie: sigue un poco y se amortigua en 2 o 3 pasos, menos cuanto mejor el control (`ctl`).

## 16. Fase D: movimientos con propósito

### Qué se midió
- **Partido offline en Chromium:** fichas a menos de 30 px de la banda con la pelota lejos (a más de 170 px) y fichas lejos de su ancla.
- **Partidos sin pantalla:** largo del bloque, jugadores descolgados, vaivenes (cambios bruscos de dirección sin pelota), situaciones sin pase y offsides.

### Hallazgos y cambios
1. **Banda pegada a la raya.**
   - Con su equipo atacando, el ancla del lateral y del volante o extremo de banda podía quedar a 24 px de la línea, aunque la pelota estuviera del otro lado. El lateral que pasa al ataque subía a 28 px y la contra abría a los extremos a 40 px.
   - Ahora depende del lado de la pelota. Si está de su lado, da amplitud a ~36-40 px de la raya. Si está del otro lado, se cierra a ~64-80 px.
   - En la página, los extremos quedan a 30-36 px de la raya con la pelota de su lado. Los casos «en el borde» del segundo tiempo eran jugadores volviendo a entrar a la cancha.
2. **Conducir al banderín.** El que iba ganando lo hacía desde el 70' cada vez que pasaba la mitad de cancha. Ahora solo desde el 85', ganando, en campo rival y sin un rival a menos de 70 px.
3. **Offside real** (antes, en modo libre, no existía: salía del dado de `simMin`).
   - Al patear se registra quién está adelantado (`offMark`): en campo rival, delante de la pelota y del penúltimo rival (el arquero cuenta), con 4 px de tolerancia.
   - Si el primero de ese equipo que toca la pelota estaba adelantado, se cobra (`offCall`). También se cobra si el pase iba dirigido a él y disputa la pelota que corta un defensor (participa en la jugada).
   - Se cobra con tiro libre en el lugar, el cartel «FUERA DE JUEGO» y `onFact({k:'off'})`, que suma `m.of` y el relato.
   - El pasador ve o no al adelantado según su `pas`.
4. **El 9 fija a la defensa.** En ataque, los delanteros quedaban 50-200 px detrás del último defensor, en su ancla de formación. Ahora el 9 vive en la línea (sin despegarse más de 260 px de la pelota). A veces queda pasado unos píxeles, según su `ant`. El desmarque usa la línea real (antes se frenaba 8 px antes del penúltimo defensor de campo).
5. **Sin pase bajo presión.**
   - El portador presionado descartaba opciones con puntaje menor a 30 y retenía hasta 7 veces. Ahora, presionado, acepta una opción aceptable, y el pase atrás seguro a un compañero libre vale.
   - Las situaciones «sin pase» bajaron de ~345 a ~150 por partido y los pases subieron de 95 a 103.

### Lo que ya estaba bien (medido)
- **Bloque defensivo:** 256 px de largo en la mediana (~39 m) y 361 px en el 10% más estirado.
- **Vaivenes:** 0,03 por jugador y por minuto.
- **Portador pegado a la raya:** 0,1-0,5% del tiempo.

### Banco (modelo B, 120 partidos, semilla 2)

| métrica | valor |
|---|---|
| goles | 1,28-1,33 |
| remates | 7,7-7,9 (al arco 4,1-4,2) |
| córners | ~0,46 |
| faltas | ~7 |
| offsides | 0,1-0,2 |
| pases | ~103 |

- **Remates:** bajaron respecto de la sección 14 (8,8) porque los remates de pelota parada que el 2D no muestra ya no se cuentan (sección 15).
- **Offsides:** el número es proporcional al volumen comprimido del 2D (~100 pases por partido, contra ~900 en un partido real). Forzar más offsides apagaba los ataques: el pasador evita al adelantado y la jugada muere.
- **Test:** `test-libre-2d.js` también exige que cada offside del motor lo haya cobrado el 2D.

## 17. Más volumen de remates y goles (modo libre)

Cambios en `public/sim2d.js` (solo con `S.free`, salvo la curva de xG):
- Pases más rápidos (`psK` 1,25): menos intercepciones en el medio (21 → 14 por partido).
- Umbral de remate más bajo (`shK` 0,25).
- Curva de xG más generosa a media distancia: `.85/(1+q²·√q)` con `q=dm/8`.
- El equipo que recupera arranca antes: espera de 12-22 pasos (antes 30-44) y 16-28 tras un quite (antes 36-58).
- Faltas en el área más probables (`pbK` 3): penales ≈ 0,2 por partido.
- Perillas probadas y apagadas porque empeoraban: re-espera tras pase fallido (`npH`), premio al pase al vacío (`thB`), conducción más rápida (`cvV`/`cvD`).
- `tools/banco-partidos.js` acepta `BANCO_2D='{"perilla":valor}'` para probar perillas sin tocar el código.

Banco modelo B, 120 partidos:

| | antes | semilla 1 | semilla 2 |
|---|---|---|---|
| goles | 1,28-1,33 | 1,62 | 1,53 |
| remates | ~7,7 | 10,2 | 9,8 |
| al arco | ~4,2 | 5,3 | 4,9 |
| córners | ~0,46 | 0,98 | 0,91 |
| penales (goles) | 0,03 | 0,22 | 0,19 |

Límite honesto: el volumen lo frena el ritmo comprimido del partido (≈100 pases y ~14 llegadas al último tercio por partido; 38% termina en remate). Para llegar a 20+ remates hay que acelerar el tiempo de juego (menos escenas y esperas), no solo bajar umbrales.

## 18. Errores de prueba, auditoría de tácticas y jugadas de estilo (2026-12-12)

### Errores corregidos
- **Lateral como pared:** el centro de córner en vivo quedaba encerrado por el límite de la cancha. Ahora sale de verdad (lateral o saque de arco).
- **Pelota parada sin panel:** todo córner automático pasa por `autoCor` → `onFact`, así que siempre abre la decisión. El tiro libre lejano ahora también le pide decisión al que defiende: *Cerrar el área* frena el centro, *Presionar* frena la jugada preparada pero da más rebotes.
- **Estadísticas que adelantaban el remate:** los remates de pelota parada se suman cuando el 2D los muestra (`hostSpShot`). El minuto del gol de pelota parada es el de la definición, no el de la falta.
- **Gol → saque del medio:** repetición más corta. De gol a saque pasan 340 pasos en vez de 440 (unos 5,7 s en vez de 7,3 s).
- **Goles en contra del arquero:** el rechazo hacia la línea de fondo que caía dentro de la boca ahora sale hacia adelante. Si entra igual tras un rechazo, el gol es del rematador. Los goles en contra del arquero sin remate bajaron de 0,175 a 0,025 por partido.

### Auditoría (`node tools/auditoria-tacticas.js --n 60`, contra un 4-4-2 equilibrado, modelo B)
| config | goles a favor-en contra | remates | G/E/P | rasgo propio |
|---|---|---|---|---|
| base | 1,15-1,35 | 8,1-8,5 | 15/22/23 | — |
| defensivo | 0,40-1,03 | 4,5-11,2 | 5/24/31 | 60% de remates y 45% de goles de contra; más goles de pelota parada que de jugada armada |
| ofensivo | 1,85-1,17 | 12,7-7,7 | 31/22/7 | 44% de remates de lejos; 18% de sus goles de afuera |
| al hombre | 1,02-0,80 | 9,3-5,5 | 21/25/14 | antes ganaba 39/19/2: corregido |
| presión alta / baja | — | — | 19/24/17 y 14/23/23 | — |

Pendiente: el ofensivo todavía gana de más y el defensivo hace pocos goles. La rústica, la lírica y la filosofía ofensiva cambian el tipo de goles pero casi no cambian el resultado.

### Jugadas nuevas (modo libre)
- **Defensivo:** sus delanteros quedan arriba como salida y contragolpea más seguido. Con bloque bajo, el rival remata peor y hay más bloqueos. El córner pesa 1,4 en la fórmula del córner y el tiro libre 1,3.
- **Lírica:** pared (pase, devolución de primera al espacio) y triangulación, que se cuentan con `parN`.
- **Ofensiva:** remates desde afuera, más fuertes, y el arquero lee peor (`lgG`).
- **4-3-3 (también 3-4-3 y 5-2-3):** el extremo a pie cambiado engancha hacia el medio y remata (`engN`).
- **Origen del remate:** cada remate se etiqueta como `cnt` (contra), `par` (pared), `eng` (enganche), `lej` (de lejos) o `pos` (posicional). La auditoría lo muestra.

### 18.1 Equilibrio de estilos (2026-12-14)
- **Contras que nacían muertas:** el 72% de las contras arrancaba con la pelota dividida tras el quite, y el rival la recuperaba en menos de 15 pasos. Ahora la contra sale cuando un compañero controla la pelota (`cPend`). El defensivo pasó de 0 a 1,3 contras con remate por partido (2D solo).
- **El defensivo salía lento al recuperar:** en la transición su velocidad era la menor (2,5). Ahora es la mayor (3,1): vive de la contra.
- **Ventaja acumulada del ofensivo:** al anular por separado cada pieza que depende del estilo, ninguna sola explicaba la ventaja; al anularlas todas, el partido quedaba parejo. Se moderaron:
  - avance en ataque 1,15 → 1,05;
  - empuje de línea 0,035 → 0,015;
  - presionantes tras pérdida 3 → 2, a velocidad 2,9 (antes 3,2);
  - desmarques 0,9 → 0,82;
  - piques 1,4 → 1,2;
  - velocidad de pase 1,08 → 1,04;
  - peso del pase hacia adelante 0,7 → 0,65.
- **El defensivo:**
  - piques 0,7 → 0,9; pase 0,9 → 0,96; desmarques 0,55 → 0,65;
  - piensa menos cuando va ganando (1,6/2,1 → 1,25/1,7);
  - avance 0,88 → 1,05;
  - contra su bloque bajo el rival decide peor (`lbK` 0,55) y, si remata con un defensor encima, lo hace con más error (`lbE` 1,25);
  - radio de bloqueo +5 px (más grande se veía como imán).
- **Contra un ofensivo:** los delanteros del rival quedan arriba como salida (`olO`).

Auditoría con 4 semillas × 40 partidos (G/E/P):
- base: 62/55/43;
- ofensivo: antes 89/46/25, ahora 56/58/46 (11,1 remates contra 8,7, recibe más que el base);
- defensivo: antes 22/55/83, ahora 26/58/76 con la primera parte, y 10/28/22 en la corrida final con 60 partidos.

### 18.2 Enganche del extremo y remates de contra
- **Enganche:**
  - el extremo remataba desde unos 27 m apenas empezaba a moverse hacia adentro;
  - ahora remata al llegar a 15-19 m, con la línea libre, al segundo palo con rosca;
  - arranca más cerca (u > 0,58, antes 0,5) y conduce más rápido (2,35);
  - recibe algo menos de falta (×0,6), porque antes el 40% de los enganches terminaba en falta;
  - resultado: de 3 a 11 remates por cada ~45 enganches, la mitad al arco, unos 0,05 de gol esperado por remate (lo normal para ese tiro).
- **Contra:** no se patea de más de 18 m salvo que el tiro sea claro (`gtV`). El umbral rebajado solo vale con la línea libre. Los remates de contra pasaron de 0,04 a ~0,11 de gol esperado por remate.
- **Auditoría con 4 semillas × 40 partidos** (goles a favor-en contra, G/E/P):
  - base: 1,09-1,17, 43/62/55;
  - ofensivo: 1,48-1,35, 57/51/52;
  - defensivo: 0,63-1,10, 23/65/72;
  - 4-3-3: 1,18-1,07, 59/57/44.
- **Remates por partido:** unos 14 (antes 16). Desaparecen remates malos de lejos; los goles quedan iguales (alrededor de 2,25 por partido).

### 18.3 Goles del defensivo (contraataque) y paredes de la lírica
- **Pase filtrado en la contra:**
  - con espacio detrás de la última línea y el delantero habilitado, el delantero pica y le tiran la pelota al hueco;
  - la fuerza del pase se calcula con el roce real de la cancha para que frene en el espacio;
  - solo se tira si el delantero gana la carrera: el defensor que mira a su arco tarda en girar (unos 10 pasos);
  - antes el delantero corría a un punto fijo y la pelota se pasaba de largo: llegaban el 0-15% de los pases, ahora entre el 30 y el 40%.
- **Mano a mano:**
  - el que recibe encara hacia el área a velocidad de contragolpe y no la pasa con el camino libre;
  - define a 10-12 m, o antes si lo alcanzan cerca del arco, pegado al palo; el arquero no llega a acomodarse;
  - si el arquero sale encima, a veces lo elude según su gambeta.
- **Resultado del defensivo** (4 semillas × 40 partidos): goles de contra en el 2D solo de 0 a 0,13 por partido; en las dos corridas con el motor, 0,77-0,87 a favor, 0,97-1,14 en contra, 32-43 ganados de 160 (antes 23). Más de la mitad de sus goles son de pelota parada, y entre el 35 y el 41% de los de jugada, de contra.
- **Paredes de la lírica:**
  - la pared devuelve solo con la línea libre; si está tapada y no la aprietan, espera un momento a que el que picó se desmarque;
  - el marcador del que toca se queda mirando la pelota;
  - el que recibe la devolución cerca del área encara y define;
  - remates de pared: 6% de los de jugada de la lírica contra 3% del equilibrado; en el 2D solo, 0,47 por partido contra 0,07.
- **Pendiente:** la lírica pierde algo más que el equilibrado. Viene de sus atributos en el motor (`data.js`: menos marca, anticipación y fuerza atrás a cambio de pase y control), que en el 2D pesan más del lado defensivo. **Resuelto el 22/12/2026: 18.27.**

### 18.4 Volumen de llegadas y juego por las bandas
- **Agregado:**
  - con «por las bandas», el extremo mantiene la amplitud en campo rival en vez de cerrarse (`bwE`);
  - el de banda con el carril libre conduce hasta tres cuartos (`wdP`), y con un solo rival adelante lo encara uno contra uno (gambeta contra marca). Si le gana, sigue por la banda y después centra o pasa;
  - perillas nuevas sin cambio por defecto: `bwK` (premio al pase abierto) y `eqW` (verticalidad del equilibrado).
- **Medición** (`band*.js`, `fin3.js`, `tiempo.js`):
  - el 45% de las llegadas al último tercio ya termina en remate (en el fútbol real, 25-30%);
  - lo que falta son llegadas, y su cantidad está atada al tiempo físico del partido: con las velocidades actuales hay aproximadamente una recepción cada 60 pasos, y el partido tiene 90 × 120 = 10.800 pasos;
  - ninguna perilla de decisión (umbral de remate, centros, ritmo de pase, verticalidad) movió el total de remates (~15 por partido con el motor);
  - más volumen sin acelerar el juego requiere más pasos por minuto (`CFG.spm`), es decir, partidos algo más largos en tiempo real.
- **Nota de medición:** sin motor, el 2D espera la decisión del panel (penal, córner) con el reloj detenido. En el juego no se pierde tiempo de partido, pero las simulaciones de pasos fijos sin motor subestiman el volumen. Para volumen hay que medir con el motor (`tools/auditoria-tacticas.js`).

### 18.5 Pase atrás desde el fondo (cutback)
- **Criterio del dueño:** no se busca igualar los números de un partido real (los partidos duran 2-3 minutos y se quedan en 120 pasos por minuto). El realismo se busca en los movimientos y en la física.
- **Agregado:**
  - el de banda que conduce desde tres cuartos (`u0>.6`) sigue hasta el fondo (`wdT` 80). Mientras tanto, un volante central llega desde atrás al punto penal (`cuX` 82 px del arco; contador `arN`);
  - ya en el fondo (`uo>cuU` .82), sin un rival a menos de `cuC` 20 px y con un compañero libre en la zona del punto penal, el de banda la tira atrás, por abajo y firme (contador `cuN`). Ese compañero puede estar parado en la zona o llegando lanzado: en ese caso el pase va adonde va a estar;
  - el carril se mide desde la pelota (`cuL` 16), y el receptor tiene que quedar libre (`cuF` 22) y a menos de `cuD` 165 px;
  - el de banda llega al fondo frenando y con el cuerpo abierto. Antes, el giro de unos 9 pasos para pasar hacia atrás le daba tiempo al defensor a cortar;
  - el receptor usa la lógica normal de recepción: va al encuentro de la pelota.
  - Velocidad del pase: `clamp(d/cuS, 5, 6.4)`, con `cuS` 14.
- **Medición** (`cb*.js`, 4 semillas × 30 partidos):
  - unos 0,18 pases atrás por partido (aproximadamente un 10-15% de las llegadas al fondo);
  - cerca del 60% termina en remate.
- **Por qué no más:** llegan al fondo aproximadamente 1,5 por partido, y en ese momento casi nunca hay un compañero en la zona del punto penal: el 55% de los candidatos todavía está a más de 27 m del arco.

### 18.6 Pelota por el aire y peinada del 9
- **Física de vuelo:**
  - **Antes:** la altura de la pelota era solo dibujo. Un pelotazo, un despeje o un cambio de frente se podían cortar con el pie en pleno vuelo, y la mayoría de los pelotazos los cortaba el que presionaba, a 20-40 px del pateador.
  - **Ahora:** en juego libre, mientras `air()` supera el alcance de un cabezazo (`ahR` 3, alrededor de un cuarto de la altura de un pelotazo), nadie la toca. El arquero en su área llega más alto (`ahG` 6).
  - Cada tipo de envío fija su altura: al hueco y lateral 4 (`thH`, casi rasante), centro 9 (`crH`), cambio de frente 9 (`swH`), pelotazo y saque de arco 11, despeje 12. Antes heredaban la del envío anterior.
- **Duelo aéreo en la caída del pelotazo** (`aerial`, zona de segunda pelota `S.sb`):
  - el primero que llega disputa de cabeza con el rival más cercano (`aeD` 28 px). El resultado sale de cabezazo y fuerza (`aeK` 60), con una leve ventaja para el que defiende;
  - si gana el atacante, prolonga de cabeza (peinada) para el compañero habilitado que pica a espaldas de la defensa (`fkP` .65, `fkL` 150 px). Si no hay nadie, la baja para el volante que llega, o la deja muerta;
  - si gana el defensor, la rechaza de cabeza hacia adelante y la segunda pelota se mueve al nuevo punto de caída;
  - contadores: `aeN` (duelos), `aeW` (ganados por el atacante), `fkN` (peinadas), `kdN` (bajadas), `aeL` (rechazos).
- **Medición sin motor, con salida directa:**
  - 8,6 pelotazos y 1,1 duelos por partido;
  - en las peinadas y las bajadas, el atacante se queda con la pelota en 5 de cada 6 casos.
- **Medición con el motor** (40 partidos, semillas 1 y 2):
  - **Salida directa:** gana 17/12/11 y 18/10/12, con 1,40-1,57 goles a favor y 1,15-1,40 en contra.
  - **Base:** 1,18-1,30 goles por equipo.
  - **Defensivo:** 0,80-0,95 a favor y 1,07-1,30 en contra, como antes.
  - **Remates:** bajan a unos 12 por partido, porque los envíos largos ya no se cortan en el aire. Es la física correcta; por criterio del dueño, los números no tienen que igualar al fútbol real.

### 18.7 Robo alto, enganche del 4-2-3-1 y cuidar la ventaja
- **Robo alto:**
  - **Antes:** el que recuperaba en el último 40% de la cancha (`rgU` .6) se tomaba la misma pausa de reorganización que el que recupera en su área (12-22 pasos).
  - **Ahora:** juega en 3-6 pasos (`rgH` 3).
  - Con presión alta ya se roba arriba unas 4 veces por partido (3,4 sin ella), y cerca del 40% de esos robos termina en remate. El cambio es de movimiento: el que roba ya no se frena.
- **Enganche (rol `O`, el MO del 4-2-3-1):**
  - en el ataque armado, entre `e10A` .42 y `e10B` .8 de la cancha, puede tirar el pase filtrado de la contra: el que pica está habilitado, gana la carrera, y la velocidad del pase sale de la física;
  - la probabilidad es `e10P` .45, escalada por su pase; el carril mínimo es `e10L` 16; contador `e10N`;
  - también lo intenta presionado, con menos precisión.
  - **Medición:** alrededor de 0,5-1 por partido (con `e10L` 14 era ~1,1, con 18 ~0,4). Con 14, cerca del 40% terminaba cortado.
  - **Motor, semillas 2 y 3:** el 4-2-3-1 queda 14/12/14 y 17/9/14 (antes era de las formaciones flojas), contra 11/14/15 y 8/20/12 de la base.
- **Cuidar la ventaja:** no se tocó. El que gana tiene desde el 70' el 68% de la posesión, con la pelota en su campo (u media .28), y el que pierde remata cinco veces más (1,9 contra 0,4). Desde el 85' conduce al banderín si no tiene a nadie encima.

### 18.8 5-3-2 y «por el medio»
- **5-3-2:**
  - **Causa:** la contra solo se activaba si el equipo tenía jugadores abiertos (extremos o volantes por banda). El 5-3-2 no tiene, así que salía de contra solo con estilo defensivo.
  - **Arreglo:** en juego libre también sale de contra el equipo con dos delanteros o más.
  - **Medición con el motor** (semillas 2 y 3): la contra pasa del 9-12% al 16-20% de sus remates de jugada. Resultados 13/11/16 y 9/17/14 (antes 7/22/11 y 13/14/13), con más goles a favor.
- **«Por el medio»:** ya se diferencia del juego por las bandas. Hace el doble de paredes (6-7% de los remates contra 3%) y rinde bien (16/12/12 y 17/12/11), así que no se tocó.

### 18.9 Revisión de partido completo: saltos, giros y teletransportes
- **Detector paso a paso** (`rev/det.js` en el scratchpad): compara cada paso con el anterior y anota todo movimiento físicamente imposible. Separa el juego en movimiento de las reanudaciones.
- **Medición:** 8 partidos, en eventos por partido, antes → después.

| Anomalía | Antes | Después | Causa y arreglo (todo en juego libre) |
|---|---|---|---|
| Jugador salta >6,5 px en un paso, en juego | 16 | 0,25 | **Causa:** el defensor gambeteado se teletransportaba 10 px; el portador se reacomodaba (`mvT`) hasta 4 px además del paso que ya daba; y se sumaban choques. **Arreglo:** el gambeteado trastabilla con impulso de velocidad; el reacomodo usa solo lo que le queda de velocidad; red de seguridad en `step()` (envoltorio de `step0`) que no deja moverse más de `mvC` 4,6 (+0,6) px por paso, salvo barridas y estiradas. |
| Giro brusco (>120°) a velocidad | 14 | 3 | **Causa:** el portador orbitaba la pelota a 4,4 px por paso al perfilarse, y volvía de golpe a buscar la pelota que le quedó atrás. **Arreglo:** perfilarse va a `pdV` 2,6 y volver a buscarla a `bdV` 2 px por paso. Los que quedan son choques. |
| Jugador fuera de la cancha en juego | 2 | 0 | **Causa:** la separación en una pelota parada lo empujaba detrás de la línea de fondo. **Arreglo:** la separación no saca afuera al que está adentro. |
| Pelota salta >16 px en juego | 3 | 0,25-0,5 | **Causa:** el centro tapado ponía la pelota del otro lado del marcador (hasta 60 px). **Arreglo:** se desvía desde donde está. Lo que queda son rebotes de pelota rápida contra una ficha. |
| Pelota salta en reanudaciones | 8-10 | 1,6 | **Arreglo:** saque de arco, córner desde afuera y penal: la pelota rueda hasta su lugar (`sc.rt`, libre de la pared mientras rueda). |
| Jugador salta en reanudaciones | 4 | 0,5-0,75 | **Arreglo:** la barrera solo se acomoda de golpe a menos de 6 px (antes 30); `reach` hace trotar al que no llega (teletransporte solo pasado 3 veces el plazo); al reiniciar tras un gol se borra la estirada del arquero, que lo volvía a pegar a ese punto. |

- **Espacio entre compañeros:** en juego libre solo se corrige la superposición física (2 fichas, con tope `spC` 1,6 px). La distancia de comodidad (hasta 38 px) pasa a ser un empujón suave en la velocidad (`spK` .22).
- **Modo sin `free`** (el modelo viejo, que usan algunos tests): se mantiene igual. El empujón del gambeteado como impulso solo aplica en juego libre.
- **Motor** (semillas 1 y 2): base 1,13-1,23 goles; defensivo 0,78-0,93 a favor; ofensivo 1,63-1,65 a favor. En el rango habitual.

**Test de regresión (18.9):** `test-movimiento-2d.js` (en `npm test`) juega 4 partidos en modo libre y cuenta saltos de jugador (>6,5 px por paso), saltos de pelota (>16 px), jugadores fuera de la cancha, giros bruscos y pelota que aparece de golpe en reanudaciones. Con el motor actual da 0 / 0,25 / 0 / 2,75 / 0 por partido; con el motor anterior a los arreglos daba 15,5 / 3 / 0 / 17 / 6 (falla 4 de 5 aserciones).

### 18.10 Pruebas del dueño en carrera offline realista (San Martín de Burzaco)

Reportado: remates en la pizarra sin remate en el 2D, tiros libres desordenados (amontonamiento en el área, sin barrera), comba «serpiente», arquero muy lejos del arco, saque del medio tosco.

- **Remates fantasma:** en esta rama, con el 2D en modo libre, el 2D nunca le pide jugadas al motor (`attackCheck` no llama a `onAttack`). Los remates solo se suman por `hostShotFree`, `hostSpShot` y, al cerrar el tiempo, el gol de pelota parada que no llegó a verse (`hostDetach`). Detector en la página (carrera realista, 5 partidos): 69 remates del 2D, 63 sumas en la pizarra, **0** sumas sin un remate del 2D en el segundo y medio anterior. El demorado más largo entre el disparo y la suma es de 45 pasos. `main` (producción) todavía no tiene el modo libre (`hostShotFree` no existe ahí): con el motor viejo los remates salen de dados y el 2D actúa un guion, así que la pizarra puede sumar remates que no se ven. Las vistas previas de esta rama en Cloudflare Pages figuran sin construir.
- **Tiro libre directo (modo libre):**
  - **Barrera:** a 9 m.
  - **Línea de atacantes y marcadores:** entre la barrera y el arco, a una profundidad de 8 a 16 m que depende de dónde quede la barrera, dentro del ancho del área. Separados cada 44 px y fuera del carril del tiro. La marca va del lado del arco y un poco hacia adentro.
  - **Defensor libre:** completa la línea; si no hay lugar, va al borde del área (antes podía terminar en la esquina del arco).
  - **Atacante sin puesto:** afuera del área.
  - **Lugares asignados:** se comparan ya ajustados a la cancha.
  - **Mientras se arma la jugada:** el que todavía va camino a su lugar no choca, porque en las escenas dos compañeros a menos de 38 px se separaban de golpe y se trababan de a dos.
  - **Ejecución:** la pelota parada (tiro libre y córner) espera a que todos estén en su lugar, con un tope de 220 pasos (`asT`).
  - **Resultado:** al esperar la decisión hay 0 jugadores lejos de su lugar (antes 31 en 12 tiros libres) y 0 hombres corridos de la barrera (antes 7).
- **Comba:** en modo libre, el giro total del tiro es de 20-35° (`curl` 0,007-0,013 rad por paso). Antes llegaba a ~70°, como un boomerang. En la página, la pelota dibujada se corría para no quedar tapada por los jugadores aun en vuelo, y al pasar junto a la barrera zigzagueaba («serpiente»). Ahora se corre solo con la pelota en el pie o casi quieta.
- **Saque del medio:** después del gol vuelven al trote (`koV` 2,6 px por paso; antes 4,2-5,2, una estampida). El saque espera a que el que patea llegue al centro (antes aparecía ahí de golpe), y el tope de desplazamiento por paso también rige durante el saque.
- **Arquero:** en juego libre nunca pasa los ~8,5 m de su línea, ni con los atributos reales de San Martín. Donde sí se lo veía lejos era al empezar el 2.º tiempo: la página sacaba con «vuelta caminando» desde donde terminó el 1.º, y por el cambio de lado cada arquero cruzaba media cancha. En modo libre, el 2.º tiempo arranca con cada uno en su puesto.
- **Motor** (40 partidos, semillas 1 y 2): base 1,13-1,23 y 1,05-1,02; defensivo 0,97-1,05 y 0,75-1,35; ofensivo 1,30-1,00 y 1,40-1,18 (el ofensivo gana 16/15/9 y 18/11/11). Un poco menos de goles en total que antes, dentro del rango.
- **Test nuevo:** `test-pelota-parada-libre-2d.js` (en `npm test`). Mide la preparación del tiro libre, la barrera, los encimados, el giro de la comba y la velocidad y los saltos en el saque del medio. Con el código anterior falla 4 de 7 comprobaciones.

### 18.11 Marcador y 2D de la mano (segunda prueba del dueño, ya publicado)

Errores reportados en un tiempo: un jugador empujando al compañero en el saque del medio, un córner en contra sin el cartel para defenderlo, un gol en contra sumado de la nada (sin animación ni repetición) después de sacar del medio, y unos 8 segundos perdidos entre ese gol y el saque de arco.

- **Gol fantasma de pelota parada (causa de los dos últimos):** con el 2D libre, el motor todavía sortea el resultado de penales, tiros libres y córners (`resSp`/`resPen0`), y sumaba el gol al marcador en el momento del sorteo, antes de que el 2D pateara. La prueba nueva midió un adelanto de 45 a 1644 pasos (hasta unos 14 minutos de partido, en tiros libres laterales). Si la jugada se cortaba en pantalla, el gol quedaba sumado sin verse, el reloj esperaba un festejo que no llegaba y el 2D seguía con un saque de arco.
  - Ahora el resultado viaja al 2D (`spDefer`) y el gol se suma cuando la pelota cruza la línea (`onSpGoal` → `hostSpGoal`), con el minuto en que entra.
  - Si la jugada se corta o se descarta (`spgCheck`), no hay gol y el relato la cuenta como remate afuera.
  - El fin del tiempo espera a un gol de pelota parada en camino (hasta 3 veces el margen normal). Si el 2D se desconecta a mitad de tiempo (nadie mira), el gol pendiente se anota.
- **Córner sin cartel:** con el presupuesto de espera del tiempo gastado (goles y repeticiones), la decisión del humano tenía 6 s para que el 2D armara la jugada (1 s al final del tiempo); si no, decidía la IA sin cartel. Ahora, mientras el 2D está mostrando esa jugada, siempre se espera al cartel (tope `spReach`, 12 s).
- **Saque del medio:** el 9 de varias formaciones tiene su puesto en el centro, a 7 px del punto de saque, y se superponía con el que saca durante toda la espera (se empujaban paso a paso). Ahora el compañero que queda a menos de 42 px del punto se para al costado (24 px atrás y 44 px al lado).
- **Tests:**
  - `test-marcador-2d.js` (nuevo, en `npm test`): cada gol del marcador tiene su festejo en el 2D y al revés, y el marcador nunca se adelanta. Con el código anterior falla: 5 adelantados y 2 sin pareja.
  - `test-pelota-parada-libre-2d.js` suma la revisión del compañero encimado al que saca del medio. Con el código anterior: 2 de 28.

### 18.12 Todas las velocidades: relato, marcador, estadísticas y pelotas paradas

Reporte del dueño, a x5:
- el relato no iba con el 2D («Ataque, pierde la pelota» varias veces);
- un gol de penal anotado a los 6' que en pantalla fue a los 20';
- en otro partido, 5-2 en el primer tiempo y 5-1 al entretiempo.

- **Herramienta nueva:** `tools/verificar-velocidades.js` (Playwright). Juega la carrera realista en la página a la velocidad real del partido. Simula al humano: responde el cartel algunas veces y otras lo deja vencer. Controla:
  - que el 2D aloje el partido en modo libre;
  - que el relato no tenga dados y que sus minutos no retrocedan;
  - que el marcador de arriba sea el del motor y nunca baje;
  - el minuto de cada gol;
  - las estadísticas contra lo que avisó el 2D;
  - el cartel de **toda** pelota parada (a favor y en contra) y que se respete la elección;
  - el minuto de arriba contra el del 2D;
  - las pausas del reloj, el cierre de cada tiempo y el saque del 2.º tiempo.
  - Se puede apuntar a producción (`node tools/verificar-velocidades.js 5 1 https://clash-futbol.pages.dev/`).
- **«Ataque, pierde la pelota» solo sale de los dados** (`simMin`). Con el 2D al mando no aparece nunca: medido en todas las velocidades. Los interruptores `?free2d=0`/`?auth2d=0` quedaban guardados para siempre en el dispositivo; con uno en '0', el partido seguía con dados aunque el 2D se viera igual. Eso explica el relato y el penal anotado al sortearse. Ahora valen solo para esa carga de la página y se borra lo guardado.
- **Marcador de arriba:** la página sumaba por su cuenta cada gol que veía en el 2D (`SH`) y en el entretiempo lo pisaba con el del motor. Con el 2D al mando, ahora copia el del motor, que anota en el mismo paso en que entra la pelota.
- **Cierre del tiempo:** `hostDetach` apagaba el modo libre del 2D, pero el 2D seguía hasta la fase 'ht' y podía reproducir de su cola una jugada vieja (por ejemplo, un gol de pelota parada que el motor ya no contaba). Ahora, con el tiempo cerrado, se vacía la cola del 2D y no se remata más. El tiempo no se cierra mientras haya un gol de pelota parada en pantalla (tope 12 veces el margen).
- **Minuto de las pelotas paradas:** el resultado de penal, tiro libre o córner llevaba el minuto de la falta. El cartel puede llevar un par de minutos, y el relato mostraba la jugada «en el pasado». Ahora lleva el minuto en que se patea.
- **Elección del que defiende:** el motor la espeja a propósito (arquero y pateador se miran de frente). La herramienta lo tiene en cuenta.
- **Tests:** `test-marcador-2d.js` corre las salas a x1, x5, x0,5 y x3. Suma que no haya dados y que los minutos del relato no retrocedan, y empareja también el gol que entra justo al cierre (30 semillas sin goles sin pareja).
- **Penal con tarjeta:** si el resultado del penal llegaba mientras el árbitro mostraba la tarjeta, `penRes` pisaba la duración de la tarjeta (`sc.sd`) con el lado del pateador. La tarjeta no terminaba nunca, la escena vencía a los 520 pasos y el penal no se pateaba en pantalla: el gol se descartaba, el relato quedaba con minutos atrasados y un tiro libre con tarjeta se resolvía sin cartel. Ahora la duración de la tarjeta va en su propio campo (`sc.cdu`) y el resultado solo se copia a la escena del penal. Test nuevo: `test-tarjeta-penal-2d.js` (en `npm test`); con el código anterior, 0 de 8.
- **Espera de pelota parada en pantalla, por velocidad:** el plazo para que el 2D arme la jugada (`CFG.spReach`, `CFG.spDl`) se mide en tiempo real, y a x0,25 el 2D tarda cuatro veces más en llegar. Ahora, solo cuando la escena está en pantalla (`spLive`), se multiplica por 1/velocidad del humano (`spK`, nunca menos de 1). Sin la escena en pantalla no cambia nada, para no alargar las ligas simuladas.

- **Guardar la sala con un gol de pelota parada en camino:** la entrada de `m.spg` (de 18.11) guardaba la sala misma, y el guardado nuevo de salas (`roomClone`, PR #175) la recorría sin fin («Maximum call stack size exceeded», `test-reinicio-2d` intermitente). En el servidor, una sala con un gol de pelota parada en el aire no se podía guardar. Ahora la sala va oculta (no enumerable) y, si se restauró, se busca de nuevo al cerrar. `test-marcador-2d.js` guarda la sala cada vez que hay un gol en camino; con el código anterior, 12 fallas.

### 18.13 Tarjeta de arriba, volumen de llegadas y carteles de pelota parada (tercera prueba del dueño)

**Tarjeta de arriba descentrada.** `#hd{padding-right:100px}` (190 px desde 1280 px) dejaba lugar para los botones flotantes en toda la tarjeta. El escudo, con `margin-left:auto`, quedaba a mitad de camino y la ficha del próximo rival se cortaba. Ahora el margen va solo en la primera fila (`#hd>.row:first-child`: 90 px, y 180 px desde 1280 px). Revisado a 360, 412 y 1366 px.

**Partido pobre en Primera (3 remates al 85').**
- *Diagnóstico:*
  - En la página, el juego abierto ocupaba ~55 % del reloj. Armar un córner gastaba de 1 a 2,6 minutos de partido.
  - Banco, modelo B, Primera: 11,2 remates por partido, ~0,8 córners y 11,6 % del tiempo en el último tercio.
  - Embudo de posesión: unas 29 llegadas al último tercio; 53 de cada 58 pérdidas fueron pases cortados, sobre todo a 25–40 m.
  - Subir el umbral de remate (`shK`) no movía nada: faltaban llegadas, no ganas de patear.
- *Arreglos:*
  - **Reloj de pelota parada:** con la pelota parada (fuera, tarjeta, falta o armado de la jugada), el reloj avanza al 40 % (`dbK`, constante `DBP` en `clockStep`). Así el armado no se come los minutos de juego. No aplica a penales del desempate.
  - **Remate bajo presión** (`pressShot`): si el jugador iba a dar un pase dentro de los 24 m (`psD`), con una calidad de remate mínima (`psV`), patea con probabilidad `psP` (0,5). Contador `psN` en el banco.
- *Resultados:*

  | | Remates | Goles | Córners | 0-0 | Pasos por partido |
  |---|---|---|---|---|---|
  | Antes | 11,2 | 2,1 | 0,83 | 15 % | 11.672 |
  | Reloj al 40 % | 14,2 | 2,6 | 1,48 | 3,3 % | 13.704 |
  | + remate bajo presión | ~14,0 | 2,6–2,8 | | | |

  - En la página (River, x5): de ~10,7 a ~12 remates, con mucha variación entre partidos.
  - Costo: el partido dura ~17 % más de tiempo real. La velocidad de las fichas no cambió.

**Auditoría de carteles.**
- *Eficacia en los dados:* ninguna elección es decoración.

  | Jugada | Efecto de la elección |
  |---|---|
  | Penal | adivinar el lado → ~58 % atajado; no adivinar → ~3 % |
  | Tiro libre directo | adivinar → gol ×0,05; no adivinar → ×0,40 |
  | Tiro libre lateral | `dk` 0,7 contra 1,2 |
  | Córner | misma zona 0,75 · presionar 1,05 · otra zona 1,2 · corto contra presión 0,8 |

- *Lo que no se veía en la cancha, y ahora sí:*
  - **Tiro libre lateral, defensa:**
    - «Cerrar el área» mete en el área a los defensores que estaban afuera (8,0 contra 5,0 en el área).
    - «Presionar» manda a los 2 más cercanos encima de la pelota o de la opción corta, y adelanta 14 px la línea.
  - **Córner, defensa:**
    - «1.º palo» y «2.º palo» llevan 2 defensores al palo real elegido (antes, 1 a una zona vaga).
    - «Presionar» manda 2 al pateador o a la opción corta (1,7 contra 0,1).
  - **Llegan antes del saque:** el saque espera a los que se movieron (`sc.mv`, hasta 110 pasos; llegan entre 88 y 100 %). El plazo de la escena suma 90 pasos.
  - **Receptor del corto:** el cartel no aparece hasta que el receptor está en su lugar. Antes, a veces aparecía mientras cruzaba el área.
  - **Tiro libre «directo» desde el banderín:** antes se cobraba con la barrera sobre la línea de fondo. Ahora el directo exige ángulo de remate (`dy<=dg*1.05+34`, y de cerca `dy<=min(48,dg*1.3)`); si no, es lateral.
- *Diseño:*
  - Panel de vidrio oscuro, sin amarillo, con un círculo de cuenta regresiva que se pone rojo al final.
  - Botones blancos translúcidos con una ayuda corta («al área», «jugada corta», «cerrás ahí»…).
  - Textos claros: «¿A qué palo le pegás?» / «¿Hacia dónde se tira el arquero?».
  - El panel sube arriba si la jugada es en la mitad de abajo, para no tapar al pateador.
  - El letrero de la cancha va en blanco, sobre una cápsula oscura.
- *Test nuevo:* `test-carteles-2d.js` verifica cada una de estas posiciones.
- *Ajuste:* `test-pelotas-paradas-2d` cuenta al pateador en la secuencia del corto (antes medía mal).

**Relato mezclando tiempos.** El primer tiempo puede terminar en 45+3 (eventos en el minuto 48) y el segundo arranca en 45. El relato ordenaba solo por minuto, así que podía meter una jugada del 45' del 2.º tiempo antes que el descuento del 1.º. Ahora cada evento lleva su tiempo (`e.h`, puesto en la vista del motor) y el relato ordena por tiempo y minuto. El descuento se muestra como «45+3'» y «90+2'». `test-marcador-2d` compara los minutos dentro de cada tiempo.

### 18.14 Anuncio de gol, red, nombres, sombras y cancha

**Anuncio de gol.** Antes: una caja fija en el centro con «¡GOOOL!», el escudo y el goleador entre paréntesis, sin minuto ni resultado, que tapaba el festejo.
- **Ahora:** una banda tipo TV de lado a lado (93 % del ancho, para no tapar los arcos):
  - bordes y franjas diagonales con los colores de la camiseta del que hizo el gol;
  - escudo, «¡GOOOL!», goleador con el minuto (el descuento se muestra como «45+3'»);
  - tipo de gol: de penal, de tiro libre, tras córner o en contra;
  - el resultado nuevo con los dos escudos, con el número que cambió resaltado.
- **Animación:** entra 0,3 s después del gol, desde el lado del arco, con un rebote y un brillo que la cruza; se va con un fundido. Respeta `prefers-reduced-motion`.
- **Datos:** `gotGoal(side,name,e)` guarda el evento y el resultado del momento (cola `GBQ` incluida). El gol que llega sin animarse (`flushGoals`) también lleva su resultado.

**Red que se sacude.** `NETF` marca el momento y el lugar en que entra la pelota (`SIM.onGoal`). Durante ~0,5 s, la red de ese arco se ondula desde el punto del impacto (franjas de 2 px desplazadas por una onda amortiguada) y tiene un brillo breve.

**Nombres sin encimarse.**
- Los nombres se juntan (`NML`) y se dibujan al final, arriba de las fichas, en este orden: primero el que tiene la pelota, después los más cercanos a ella.
- Un nombre no se dibuja si pisa a otro nombre o a la ficha de otro jugador; el dorsal sigue visible. El que tiene la pelota siempre muestra su nombre.
- El ancho de cada texto se cachea (`NMW`).

**Mini-sombra de las fichas.** Una sombra de contacto en 2 capas (halo suave y núcleo), apenas corrida hacia abajo. Al saltar se achica y se aclara: reemplaza la sombra de salto aparte que había antes.

**REPETICIÓN.** Blanco sobre cápsula oscura, como el letrero de pelota parada, sin amarillo.

**Cancha.** Se mantiene el sistema de pasto por estadio, con estos retoques:
- verde más profundo (−4 de luz, +8 de saturación);
- luz de estadio apenas más fuerte en el centro;
- viñeta de 0,26 a 0,34;
- líneas de cal al 60 % y 1,8 px (antes 67 % y 2 px), para que la vista vaya a las fichas.

### 18.15 Lateral en ataque, decisiones opcionales, entretiempo/final y Copa Libertadores

- **Lateral en ataque (prueba del dueño: los rivales «congelados» contra el fondo).**
  - Causa: `latSc` mandaba a los 10 rivales a solo 3 puntos, 70–140 px adelante del que saca. Con el lateral cerca del área quedaban amontonados en la línea de fondo y se abría el gol.
  - Ahora:
    - un defensor marca a cada una de las 3 opciones del pase;
    - el resto mantiene su formación corrida hacia la pelota;
    - la línea no se mete más allá del área chica (58 px).
  - `test-carteles-2d` sección 3: antes había hasta 5 juntos en el fondo, ahora 2 como máximo; nadie queda sin destino.
- **Decisiones en pelota parada opcionales.**
  - Ajustes → «Decisiones en pelota parada: Decido yo / Solo simulación». Offline se cambia en cualquier momento, también a mitad de partido; las jugadas en espera se resuelven solas.
  - Online se elige en el formulario de crear torneo (`cfg.nodec`). Después de arrancar, el motor lo rechaza («Las decisiones se eligen antes de arrancar el torneo»).
  - El motor usa `decH(r,p)` en `spStart`/`penStart`. Lo cubre `test-decisiones`.
- **«45+47».**
  - Causa: el evento de gol del 2D (`m.gl`) no tenía el tiempo (`h`), así que un gol en el 92' se mostraba como descuento del 1.º tiempo.
  - Arreglo: `view` etiqueta también `m.gl`, `gotGoal` guarda el tiempo y `mxMin` deduce el tiempo por la fase si falta. El 92' ahora se ve «90+2'».
- **Entretiempo y final con el estilo nuevo (tarjeta `.ht`).**
  - Contenido: franja con los colores de las camisetas, resultado con escudos, goleadores con minuto y barras de posesión, remates, al arco y córners.
  - Final: resultado como VICTORIA/DERROTA/EMPATE, sin amarillo.
  - Equipo de la fecha, campeón y tanda de penales usan la misma tarjeta.
  - En el teléfono se compacta y va arriba para no tapar «Saltar entretiempo».
- **Copa Libertadores.**
  - Sorteo:
    - la sede mostraba código (`<svg…>`) porque el ícono iba dentro de un texto escapado;
    - con «Saltar animaciones» o el movimiento reducido del teléfono el sorteo se resolvía al instante y quedaba el bombo vacío («Equipos 0»). Ahora siempre arranca en pausa y tiene su propio «Saltar».
  - Cuadro: las tarjetas de ida y vuelta eran más altas que la fila de la grilla y se encimaban. Con ida y vuelta la fila pasa a 44 px (`.kobl`). Verificado a 412 px: 31 tarjetas sin superposición.
- **`test-pelotas-paradas-2d`.**
  - Se cambió el control del centro de tiro libre lateral: exigía que el centro saliera a más de 150 px del arco. El que patea puede conducir unos metros antes de tirarlo, y el lugar depende del sorteo.
  - Ahora exige que el centro salga de afuera del área (más de 115 px) y caiga al menos 40 px más cerca del arco, adentro del área.

### 18.16 Fase B, segunda parte: conducción con toques físicos (nivel «Equilibrado»)

- **Antes:** mientras un jugador tenía la pelota, cada paso se la acomodaba delante del pie con velocidad 0. Los «toques» eran solo dibujo y un rival no podía meter el pie entre toque y toque: los quites eran por dado.
- **Ahora, en juego libre** (las pelotas paradas, las escenas, la repetición y la tanda no cambian):
  - **Toques (`tqStep`):** el que corre con la pelota la empuja y la pelota rueda sola con su roce (`B.tq`). Él la alcanza y vuelve a tocarla.
    - El toque es más largo corriendo o en pique, y más corto con buen control (`ctl`) o con un rival a menos de 80 px.
    - Cerca de la raya la lleva pegada, para no tirarla afuera.
    - Mientras la pelota rueda no pasa ni remata. Si ya quería pasar, corta el toque al tenerla cerca.
  - **Duelo entre toques (`tqDuel`):** si un rival llega a la pelota antes que el que conduce:
    - si el que conduce está encima de la pelota, puede protegerla con el cuerpo (`ctl`+`pot` contra `mar`+`pot`);
    - si no, el rival la corta limpia (`mar`+`ant` contra `ctl`+`reg`) o la toca y queda dividida, y la gana el que llegue primero.
    - Los dados de quite por presión y de barrida quedan como estaban. Como no corren mientras la pelota rueda, se usan menos: los reemplaza el duelo real.
  - **Se la llevó larga:** si cambia de dirección y la pelota queda a más de 34 px, queda suelta y la va a buscar.

**Medición: 60 partidos de juego libre por lado, el mismo banco.**

| Medida (por partido) | Sin toques | Con toques |
|---|---|---|
| Goles | 3,00 | 3,03 |
| Remates | 13,8 | 14,2 |
| Al arco | 7,8 | 7,8 |
| \|posesión − 50\| | 5,1 | 4,4 |
| Pases | 163 | 150 |
| Conducción con toque real | 0% | 64% |
| Toques | 0 | 195 |
| Cortes entre toques | — | 7,7 |
| Divididas | — | 8,4 |
| Pelota protegida | — | 16,9 |
| Larga | — | 3,7 |

- Hay unos 8% menos de pases porque se conduce más. Goles, remates y posesión quedan dentro de la tolerancia (±8% y ±3 pts).
- Perillas: `tqK` (largo del toque), `tqP` (corte limpio contra dividida), `tqOff` (apaga los toques).
- **Test:** `test-posesion-fisica-2d` (6 partidos). Pide:
  - más del 50% de la conducción con toque;
  - la pelota rueda durante el toque;
  - nunca a más de 34 px del portador en más del 3% de los pasos;
  - sin saltos de «guante»;
  - que haya cortes, divididas y protección;
  - sin NaN;
  - determinismo.

### 18.17 Perfilado antes de patear y carrera en pelota parada (pruebas del dueño)

- **Pelota «teletransportada» al costado o para atrás.**
  - **Causa:** el que iba a pasar giraba sobre la pelota (`S.pend`), pero el rumbo de conducción lo tironeaba de vuelta hacia el arco cada paso. Además, a los 15 pasos pateaba igual, todavía sin estar detrás de la pelota. Los remates no tenían perfilado.
  - **Cambios:**
    - mientras se perfila, el rumbo lo maneja `S.pend`;
    - gira al ritmo en que puede rodear la pelota y patea recién con la pelota adelante y el cuerpo hacia el destino (diferencia menor a 0,5 rad);
    - si a los 28 pasos no llegó a acomodarse, no patea de costado: la protege y vuelve a elegir;
    - el remate (`shootT`) sale directo si el arco está a menos de unos 60° de su frente (remate cruzado) y, si no, primero se acomoda.
  - **Resultado:** las patadas de costado o para atrás sin perfilarse pasan de unas 9 a 2 por partido (`test-perfilado-2d`).
- **Córner y centro de tiro libre («hacía un giro y tiraba el centro»).**
  - **Causa:** se paraba al lado de la pelota, caminaba hacia atrás y después corría hasta la pelota frenando, porque el destino era la pelota misma. Le pegaba casi parado y con otro ángulo.
  - **Ahora:**
    - se para en diagonal detrás de la pelota, del lado de su pie hábil (`rup`);
    - hace una pausa;
    - arranca con un primer paso hacia la pelota y entra en la línea del centro, pasando por la pelota sin frenar (al menos 6 pasos de carrera).
  - En el córner, el juez de línea de ese lado se corre por la raya para no tapar la carrera.
- **Tiro libre directo:** lugar en diagonal y carrera que pasa por la pelota.
- **Medición** (`test-perfilado-2d`, 12 casos de cada uno):

| Jugada | Ángulo medio entre carrera y salida | Antes |
|---|---|---|
| Córner | 16°, siempre corriendo | llegaba casi parado |
| Centro de tiro libre | 19° | |
| Tiro libre directo | 6° | |

- **Calibración:** se comparó contra la versión publicada (420 partidos de juego libre con la publicada, 480 con esta).
  - Goles: 2,82 → 2,64 (−6%).
  - Remates: 14,3 → 14,0 (−2%).
  - Al arco: 8,0 → 7,6.
  - Pases: 150 → 145.
  - Queda dentro de la tolerancia: perfilarse lleva un instante y a veces el rival llega a cerrar.

### 18.18 Tanda de penales, ceremonia y festejo de campeón (pruebas del dueño)
- **Fila de pateadores.**
  - **Antes:** dos columnas a ±22 px de la mitad; se leía como «un equipo detrás del otro».
  - **Ahora:** una sola columna sobre la línea de mitad (`psoLine`).
    - Un equipo va arriba y el otro abajo, con 20 px entre fichas: quedan un poco superpuestos.
    - En la página se dibujan los brazos sobre los hombros del vecino, con el color de la camiseta.
    - Cada uno tiene su lugar fijo en la fila y vuelve a él después de patear.
    - Los de la fila no se empujan entre sí (`p.pl`) y miran al arco de la tanda.
- **Festejos de la tanda («salen corriendo rápido y no se ve nada»).**
  - **Causa:** la página avanza el 2D a la velocidad elegida (hasta x5), y además el festejo corría a 2,6–5,2 px por paso.
  - **Ahora:**
    - durante el festejo de un penal la página avanza a x1 como máximo; el resto de la tanda sigue a la velocidad elegida;
    - gol no definitorio: trota hasta 1,7 px por paso hacia la tribuna cercana y salta (`pcel`);
    - penal que define: los compañeros salen de la fila escalonados, a 2,8 px por paso como máximo, rodean al que convirtió o al arquero y saltan (`fcel`);
    - los que perdieron dejan la fila de a uno (el arquero primero) y se van caminando al vestuario, por la salida debajo de la mitad; el festejo termina cuando ya salieron (con tope).
- **Cartel de la tanda (arriba de la cancha):**
  - **Rediseño:** franja con el color de cada club, el próximo penal marcado con un aro dorado que late, resultado en un recuadro, etiqueta de «Muerte súbita» y, al final, el ganador resaltado en dorado y el que perdió atenuado.
  - **Bug:** una regla `.psr` de la sala de espera online se le aplicaba al cartel y lo desarmaba. Ahora el cartel tiene sus propios estilos.
- **Prueba de punta a punta (Chromium, x5):** copa offline con el partido empatado al final y tanda real del motor (8 penales). El 2D mostró cada penal a la par del motor, sin cola, y el cartel «GANA POR PENALES» salió después del último. Sin errores de JavaScript.
- **Bug de paso:** con la cola del 2D llena (7 o más jugadas), los penales errados de la tanda se descartaban, y podía perderse incluso la patada que define. Ahora no se descartan nunca.
- **Ceremonia (misma duración, 8,5 s).**
  - Salen de a pares, el arquero adelante, y el que va más lejos sale primero. Todos llegan juntos a la fila; antes cruzaban la cancha a casi 500 px por segundo.
  - Los que esperan se balancean, dan saltitos y saludan a la tribuna.
  - El visitante frena un instante frente a cada local al darle la mano.
- **Festejo de campeón (de 11 a 16 s, por fases):**
  1. llegada con los brazos abiertos;
  2. abrazos en tres grupos, saltos y dos palomitas con marca en el césped;
  3. el capitán en el escenario: cuenta regresiva con el resto agachado, levanta la copa, saltan todos y hay fuegos artificiales;
  4. vuelta olímpica de a pares detrás del capitán con la copa;
  5. foto final con escudo y placa.
  - «Saltar» y «movimiento reducido» van directo al cuadro final, como antes.
- **Test:** `test-tanda-2d` comprueba que:
  - la fila es una sola columna, sin equipos mezclados y sin huecos;
  - el festejo final reúne a los compañeros, los que perdieron llegan al vestuario y el festejo termina;
  - los goles del 2D coinciden con los del motor;
  - no se pierden penales;
  - el festejo de un gol va a 2 px por paso como máximo.

### 18.19 Reloj un poco más rápido y falso fallo de `test-marcador-2d`
- **Reloj («quedó un poco lento»).**
  - **Medición** (juego libre, 6 partidos): los armados más largos de córners, tiros libres y laterales (perfilado y carrera) alargaron el partido un 4% en pasos del 2D.
  - **Cambio:** en el partido alojado, el 2D avanza un 10% más rápido a cada velocidad (`HSPD=1.1`). El reloj del motor sigue al minuto del 2D, así que los minutos pasan antes sin cambiar cuánto juego entra en cada uno: mismas llegadas, goles y estadísticas.
  - Se descartó bajar los pasos por minuto o acelerar el reloj en los armados, porque los dos sacan juego a cada minuto (era el problema del «partido pobre»).
  - El festejo de la tanda sigue a x1 real.
- **`test-marcador-2d` fallaba 1 de cada 20 corridas** con «festejo del 2D sin gol en el marcador».
  - **Causa:** una pelota parada que se resuelve en el mismo tick del pitazo final. El motor suma el gol, pero el test cortaba el bucle sin leer ese último gol.
  - El azar venía de los plazos de reloj real de la pelota parada.
  - **Corrección:** el test hace una última pasada después del final. Antes fallaba 2 de 40 corridas; ahora pasa 40 de 40.
  - El marcador del juego estaba bien.

### 18.20 Menos pelotas afuera (pruebas del dueño: «muchas pelotas se van por la línea»)
- **Medición** (motor real con el 2D alojado, Primera y B Metro): unas 15 salidas por partido.
  - Unos 4 son saques de arco por remates desviados, lo esperable.
  - La mayoría de los laterales venían de despejes.
  - No era por atributos: Primera y B Metro daban casi igual.
- **Causa 1 (bug viejo, del 2/12):** la patada que espera el perfilado guardaba la velocidad pedida y, al soltarla, la dividía por `S.vs` antes de que `kick` la multiplicara: salía un 11% más fuerte.
  - Desde el perfilado (18.17) casi todos los despejes, pases largos y centros pasan por ahí, así que más pelotas se pasaban de largo.
  - **Ahora** sale con la velocidad pedida.
- **Causa 2:** el despeje elegía un destino lateral que podía caer sobre la línea o afuera (y de 12 a 428). **Ahora** apunta al menos 38 px dentro de la cancha.
- **Resultado** (120 partidos por caso, antes → ahora):
  - salidas: Primera 14,9 → 12,2 y B Metro 14,5 → 10,6;
  - laterales: Primera 8,1 → 5,9 y B Metro 7,2 → 4,6;
  - goles: Primera 2,67 → 2,83 y B Metro 2,77 → 2,79;
  - remates y pases: suben apenas.
- **Se dejan como están:** los saques de arco por remates desviados, el defensor apretado contra la raya que la tira al lateral, y las jugadas que el motor ya decidió que terminan en lateral.

### 18.21 Saque del medio trabado y tiros libres (pruebas del dueño y bug de un amigo)
- **Bug del amigo (Tigre–Boca):** del 60' al 90' un jugador llevó la pelota muy despacio hacia adelante, sin quite ni jugadas, y la posesión terminó 73–27.
  - **Causa:**
    - el «toque largo» (`B.tq`) del que tenía la pelota antes del gol no se borraba en el saque del medio;
    - si ese mismo jugador sacaba, la rama del toque largo nunca le dejaba tomar la decisión de pasarla;
    - el saque (`koP`) mantiene a los rivales a 88 px y hace avanzar al que saca a 0,05 px por paso.
  - **Frecuencia:** se reprodujo en 4 de cada 900 saques del medio.
  - **Arreglo:**
    - `kickoff()` borra `B.tq`, y el toque largo se corta si el dueño es el que saca;
    - red de seguridad: un saque que no sale en 360 pasos deja de ser saque;
    - resultado: 0 trabados de 900.
- **Centros de tiro libre que eran gol y no se veían:** de los goles que decidía el motor, casi 4 de cada 10 se perdían en el 2D.
  - **Falta pegada a la línea:** `deepFk` no armaba el centro y quedaba una falta común. Ahora la pelota se acomoda un metro adentro y el centro se patea.
  - **El centro que es gol se pasaba del cabeceador:** salía por la línea y terminaba en saque de arco. Ahora no sale; el cabeceador la va a buscar.
- **Centro de tiro libre (motor):** sube la chance base de gol de .032 a .07 (tope .16); la preparada sube de .018 a .04. Goles de centro: 3% → ~7,5%.
- **Directo:**
  - **Motor:**
    - la barrera baja de .08–.18 a .05–.11, y los remates afuera de ×.78 a ×.5;
    - el tiro al arco que no es gol lo ataja el arquero (antes, si no adivinaba, se iba afuera).
  - **2D:** la pelota sale por el aire por arriba de la barrera (antes iba al ras y parecía atravesarla).
  - **Resultado:** al arco, 40% → ~75%; a la barrera, 17% → ~10%; goles parecidos (~11%).
- **Test:** `test-saque-medio-2d.js` (saque del medio con toque largo colgado, centro pegado a la línea, centro que es gol se ve, directo por el aire).

### 18.22 Online, una sola simulación (fase E)
- **Problema:** online, el servidor juega el 2D de cada partido con personas, pero cada navegador armaba el suyo con los eventos: cada jugador veía otra jugada, otras posiciones y, a veces, el gol en otro momento.
- **Ahora el servidor graba su 2D y cada navegador lo reproduce:**
  - **Grabación (`sjRecord`, `sim2d.js`):** envuelve el 2D del servidor y anota todo lo que entra desde afuera:
    - llamadas, valores que se le asignan y pasos;
    - lo que devuelve cada aviso al motor (remates, ataques, pelotas paradas), con los cambios que el motor hace sobre los objetos compartidos;
    - una huella de posiciones por minuto.
  - **Reproductor (`SimReplay`):** aplica la grabación sobre un 2D propio, paso a paso, y compara cada huella.
  - **Transporte (`engine.js`):**
    - la vista de cada jugador trae `sj:{ep,i0,ops}`: solo lo nuevo desde la vista anterior y solo para su propio partido;
    - una grabación por tiempo (`ep`);
    - al conectarse, o con `a:'sj'` si le faltó un pedazo, la vista siguiente trae la grabación completa.
  - **Página (`index.html`):**
    - el 2D de la página sigue la grabación (`rpIn`, `rpStep`), alrededor de 1 s detrás del servidor;
    - el ritmo sale de la velocidad con que llega la grabación, sin tirones entre minuto y minuto;
    - tras una recarga o con la pestaña oculta, se pone al día en silencio.
    - **Mientras reproduce, la página no toca el 2D:** no le pasa eventos, saques, tácticas, cambios, atributos ni clima, porque todo viene grabado.
    - **Reloj, marcador y fin de tiempo:** el reloj sigue al 2D que se ve, y el entretiempo y el final esperan a que la reproducción termine.
  - **Orientación:** online el 2D se dibuja como lo juega el servidor, con el local a la izquierda (igual que el marcador y que ve un espectador). Al visitante se le invierten solo los sonidos.
- **Medido:**
  - motor, 4 divisiones con 6 salas cada una y cambios de táctica humanos: 0 desvíos en más de 5.000 huellas;
  - navegador, local y visitante en la misma sala: los dos 2D iguales paso a paso, sin errores;
  - la grabación ocupa unos 40–60 KB por tiempo.
- **Se mantiene:**
  - offline, el 2D sigue siendo el origen del partido (modo anfitrión);
  - la tanda de penales no se graba: la conduce cada página con pasos idénticos (18.25);
  - el servidor no juega las repeticiones de gol; las arma cada página (ver 18.23).
- **Test:** `test-una-simulacion-2d.js`:
  - dos partidos completos con cambios de táctica y de jugadores;
  - un jugador pierde vistas y otro recarga;
  - todas las huellas iguales y cada jugador recibe solo la grabación de su partido.

### 18.23 Repetición del gol online
- **Problema:** con la fase E la repetición del gol dejó de verse online, porque el servidor no la juega y la página solo reproduce lo grabado.
- **Ahora** la arma cada página con los cuadros que ya guardó su 2D (`rpView`, `sim2d.js`):
  - es solo visual: no avanza el 2D, no usa el azar y al terminar deja jugadores y pelota exactamente como estaban;
  - respeta la preferencia de cada uno (larga, corta o apagada) y el botón «Omitir repetición»; no cambia lo que ve el rival;
  - mientras se ve, la grabación espera; después se recupera el atraso a no más de un 35% por encima del ritmo normal (casi todo cae en la vuelta al medio);
  - dura al menos 1,6 s la larga y 1,1 s la corta, y espera a que se vaya el cartel de gol (a x3–x5 la tapaba);
  - si el atraso ya es grande, no se muestra.
- **Arreglos de paso:**
  - cambiar los ajustes en pleno partido online escribía la preferencia de repetición sobre el 2D reproducido y podía desviarlo del servidor;
  - al terminar el partido online, el 2D siguiente (penales, offline, otro partido) heredaba valores de la grabación (por ejemplo, quedaba sin repeticiones);
  - si el partido va a penales, la última jugada se termina de ver antes de pasar a la tanda.
- **Test:** `test-una-simulacion-2d.js`: cuatro jugadores con repetición entera, corta, salteada y apagada; mismas huellas y mismo estado al terminar.

### 18.24 Mirar el partido de otro con el 2D del servidor
- **Problema:** al tocar «Espectar» en un partido ajeno de la sala, el 2D lo inventaba el navegador: no era la jugada que veían los que lo estaban jugando.
- **Ahora** el que mira reproduce la misma grabación que los que juegan:
  - la página avisa qué partido mira (`a:'sj'` con `w:'club|club'`) y la vista trae la grabación completa de ese partido;
  - cada persona recibe una sola grabación a la vez; de los demás partidos con 2D solo llega el identificador (`sj:{ep}`), así no aumentan los datos;
  - al entrar con el partido empezado se pone al día en silencio y sin volver a contar los goles viejos; al volver al propio pasa lo mismo;
  - la grabación que llega de golpe no cuenta para calcular el ritmo (dejaba el 2D lento un instante tras ponerse al día).
- **Se mantiene:** los partidos sin 2D en el servidor (los de dos IA y los que superan `SERVER_2D_MAX`) siguen con el 2D propio de la página. El que entra a una sala pública solo a mirar ve resultados y tabla, sin 2D, como antes.
- **Test:** `test-una-simulacion-2d.js`: un jugador mira el otro partido y vuelve al suyo.

### 18.25 Tanda de penales online: los mismos movimientos para todos
- **Problema:** el servidor decide cada penal (quién patea, adónde y qué pasa), pero cada navegador lo animaba desde su propio estado y a destiempo: el resultado era el mismo y los movimientos no.
- **Solución (`PsoRun`, `sim2d.js`), sin 2D en el servidor ni más datos:**
  - la tanda arranca en un 2D nuevo, con la semilla del partido;
  - lo que llega en distinto momento a cada página (el aviso, la decisión) nunca cambia cuántos pasos se dan: la cancha se detiene en puntos fijos (24 pasos después de cada penal; con el pateador listo y la fila acomodada) y sigue cuando llega el dato;
  - el que vuelve a la fila lo hace al trote, para que la espera no se note;
  - el que entra tarde, recarga o vuelve a la pestaña juega los penales viejos en silencio y apura el último hasta alcanzar a los demás.
- **Vale para todas las tandas online,** también las de partidos por encima de `SERVER_2D_MAX`. Offline no cambia.
- **Test:** `test-tanda-online.js`: avisos y decisiones a destiempo, y uno que entra con la tanda empezada; huella igual en cada paso.

### 18.26 Preparado para el plan pago: servidor más liviano y velocidad máxima por sala
- **Grabación más liviana:** el grabador revisaba los objetos compartidos antes de cada paso (120 por minuto de partido), un tercio de la CPU del servidor. Entre paso y paso el motor no interviene, así que ahora revisa una vez por tanda (`Sim.steps`). La reproducción sigue idéntica (`test-una-simulacion-2d.js`).
- **ms por tick** (todos los partidos con 2D, en este contenedor; incluye la fecha 1, con el JIT en frío):

| Partidos con 2D | Promedio | p95 | Velocidad máxima |
|---|---:|---:|---|
| 2 | 74 | 130 | x5 |
| 6 | 174 | 348 | x3 |
| 8 | 191 | 455 | x2 |
| 10 (liga de 20) | 230 | 542 | x2 |
| 16 (copa de 32) | 316 | 889 | x1 |

- **Velocidad máxima (`spdMax`, `engine.js`):** hasta 3 partidos con 2D, x5; hasta 6, x3; hasta 10, x2; más, x1. `r.spdW` guarda la que eligió el anfitrión y `r.spd` la que corre: en un mata-mata sube sola a medida que quedan menos partidos. El selector solo ofrece las posibles y avisa el máximo.
- **Con el tope actual (`SERVER_2D_MAX=2`) no cambia nada:** el máximo es x5 en todas las salas.
- **Al pagar el plan:** poner `SERVER_2D_MAX` en `"16"` en `wrangler.jsonc` y publicar el Worker. Las salas aleatorias comparten un reloj: entre todas quedan en 8 (`srvMaxR`).
- **23/12/2026:** plan pago activo; `SERVER_2D_MAX` pasa a `"16"` y se agrega `limits.cpu_ms` (30 s).
- **Medido en producción (23/12/2026), salas de 6 personas con 3 partidos:** 3 de 3 en 2D, 0 errores `exceededCpu`, unos 160 ms de CPU por segundo de sala (89,7 s de CPU en unos 554 s de sala, con el lobby incluido). Con dos salas a la vez, el mayor hueco entre mensajes fue de 1,3 s. Las esperas largas del minuto (hasta 18 s) son las decisiones de pelota parada sin contestar (6 s cada una) y el cierre del tiempo, que espera la última jugada y a los otros partidos.
- **Pendiente de confirmar:** la CPU real de Cloudflare; si rinde menos que este contenedor, ajustar los cortes de `spdMax`.

### 18.27 Las filosofías online, parejas (lírica y ofensiva)
- **Pedido del dueño:** la lírica perdía más que las demás; «que pierda menos la pelota y haga menos faltas», y ajustar también la ofensiva. Las filosofías solo se eligen online: offline todos juegan `equilibrada`.
- **Un error que encontró la medición:** `kick()` le da comba por el aire a cualquier pelota larga, también a un remate raso. Desde más de 28 m pasaba por encima del arquero sin que pudiera tocarla: esos remates eran gol casi siempre que iban al arco, y la ofensiva es la que más remata de lejos. Ahora el remate raso va por el piso. **Este arreglo vale para todos los partidos, online y offline.**
- **Lírica:** al jugador con la pelota le ganan el duelo con ×0,8 de probabilidad (`lrK`, en los tres lugares donde se decide un quite) y comete ×0,8 de faltas (`lrF`).
- **Ofensiva:** los remates de más de 16 m salen con más fuerza (`lgV`, +1,3 de velocidad) y más puntería (`lgA`, ×0,7 de desvío).
- **Puntos por partido contra las otras (partidos completos con el 2D del servidor; objetivo: diferencia de 0,12 o menos):**

| Valores | Salas | Rústica | Lírica | Ofensiva | Diferencia |
|---|---:|---:|---:|---:|---:|
| L2 (`lrK` 0,85 · `lgA` 0,6 · `lgV` 1,5), 1.ª muestra | 264 | 1,34 | 1,36 | 1,36 | 0,02 |
| L2, partidos nuevos | 611 | 1,22 | 1,31 | 1,46 | 0,24 |
| **Elegidos** (`lrK` 0,8 · `lgA` 0,7 · `lgV` 1,3) | 580 | 1,36 | 1,34 | 1,33 | 0,03 |
| **Elegidos**, partidos nuevos y medias en escala real | 490 | 1,34 | 1,32 | 1,36 | 0,04 |

- **Por qué dos muestras:** el margen es de ±0,04 a ±0,06. La primera muestra de L2 parecía pareja por azar y la segunda la desmintió; por eso los valores elegidos se confirmaron con partidos nuevos. La `equilibrada` queda en 1,28-1,30: es la de quien no elige, algo por debajo de las otras tres y dentro del margen de casi todas.
- **Test:** `test-filosofias-2d.js` fija las reglas (remate raso por el piso, menos quites y menos faltas de la lírica). Los puntos no se miden en los tests: harían falta unos 10 minutos.

### 18.28 Plantel: cambios automáticos, energía, evolución y potencial
- **Pedido del dueño (24/12/2026):** que «Cambios automáticos» sea inteligente, revisar si la media sube en la temporada, mostrar un potencial aproximado y revisar energía, tácticas y opciones de Plantel.
- **Cambios automáticos (`autoSub`, `elegirCambio`, `VENT`):** antes, solo desde el minuto 60, hasta 3 y solo por nota menor a 5,7 o amarilla. Ahora hasta 5 en tres ventanas (56-60, 68-72 y 79-82): primero el de peor nota y el más cansado; después manda el resultado (perdiendo, delanteros; ganando, defensores). La IA usa las mismas reglas.
- **Expulsión (`cubrirRoja`):** a los 2 minutos entra un suplente del puesto del expulsado y sale uno de más arriba; sin cambios, lo cubre el que mejor se adapta. El expulsado ocupa en `tac.xi` el lugar que quedó vacío. Con línea de 5 no hace falta; un volante se cubre si quedan menos de 3.
- **Energía (`energia`, `gasto90`, `ftK`):** antes el titular fijo llegaba a 0 % cerca de la fecha 12 y el número no se usaba en ningún cálculo. Ahora gasta 28 puntos por partido (según resistencia para su nivel, edad, puesto y presión), recupera la mitad entre fechas y se estabiliza cerca de 78 %. Pesa alrededor de ±2 % en la fuerza y en la velocidad del 2D. El servidor también pasa desde qué minuto juega cada uno (online, los que entraban corrían cansados).
- **Once de la IA:** los cambios de un partido le quedaban para siempre; ahora recupera su once y lo arma teniendo en cuenta el cansancio.
- **Evolución (`player-development.js`, `evoSync`, `evoCierre`):** en Primera subían 2 de 36 juveniles por temporada. Ahora crece quien juega con buen nivel, y en el cierre cambian todos los clubes por edad. Se corrigió: edades sumadas dos veces, evolución de Uruguay perdida al cerrar, y copas y mercado con la media vieja.
- **Nivel por categoría a 20 temporadas (16 mejores por club):** Primera 71,1 → 68,9; Nacional 60,8 → 60,2; B Metro 54,4 → 55,1; Primera C 45,3 → 50,1; Promocional 42,7 → 47,9; Uruguay 63,8 → 64,4. Los juveniles nacen según el nivel de su club (`juvR`, `juvPt`).
- **Potencial (`rango`):** rango que se achica con la edad; desde los 30 (arqueros 33) o al llegar al techo, «posiblemente alcanzó su punto máximo».
- **Media en Plantel:** sin mezclar divisiones se veía la media interna del motor (68,5 por un 75). Ahora se ve la real (`ro`), igual que en el mercado.
- **Tácticas (4-4-2 media contra cada opción, 2.400 partidos por fila; ±0,03 puntos):** todas tienen efecto y van de 1,27 (presión baja, salida directa) a 1,41 (presión alta). Formaciones: de 1,17 (5-2-3) a 1,44 (4-1-4-1).
- **Test:** `test-plantel-motor.js`.

### 18.29 «La sala tuvo un error» al continuar una carrera
- **Reporte del dueño (24/12/2026):** al empezar el partido de una carrera salió «El partido se detuvo por un error del servidor».
- **Causa:** «Continuar» no cargaba los planteles propios de la carrera (`car.rosters`) y se usaban los originales del juego. Con pases, juveniles o planteles actualizados, `tac.xi` señalaba a jugadores que ya no estaban y `strength` fallaba en `startRound`. Venía de antes; la actualización de planteles de Uruguay del 23/12 lo hizo frecuente, porque esas carreras viejas ni siquiera guardaban su plantel.
- **Arreglo:** `careerOpen` carga los planteles antes que la sala y los crea si la carrera no los tenía; `sanaXI` rearma un once que no coincide con el plantel, al cargar y antes de cada fecha. El cartel de error ahora muestra el detalle y, offline, avisa que la carrera quedó guardada.
- **Test:** `test-continuar-carrera.js` (abre las carreras en otro proceso, como una página recién cargada).

### 18.30 Movimiento por puesto, pelota y centros de pelota parada
- **Pedido del dueño (24/12/2026):** movimiento inteligente por puesto y jugador, arqueros con cualidades propias, contras y regalos de la defensa, pelota sin errores y pelota parada lógica («los tiros libres lejanos casi nunca son gol y siempre despeja un defensor»). Goles: que suban un poco.
- **Centros (córner y tiro libre lejano):**
  - **Causa:** el resultado era un dado fijo (45 % despeje) y el remate atajado o desviado nunca se mostraba. Además, el contador de pelota trabada llegaba lleno desde el armado y el receptor la bajaba en pleno vuelo, a unos 170 px del arco.
  - **Ahora (`spDuel`, `air0`, `gkClaim`):** el centro se define en la cancha con cabezazo real, peinada, despeje con segunda pelota o salida del arquero según `sal`. Suben los mejores cabeceadores (hasta dos centrales) y uno o dos rematadores esperan el rebote (`spBox`). El que defiende arma la línea al borde del área.
  - **Distancia:** el rival que quedó junto a la pelota se corre a 9,15 m antes del saque. En 80 tiros libres quedaban 16 encima; ahora 1.
- **Arquero:** juega adelantado con la pelota lejos, achica en el mano a mano y sale a cortar según `sal`. Estirado puede tocarla y no llegar (`slK`). El piso del alcance bajó de 16 a 11 px: online casi todos los arqueros quedaban en el mismo valor.
- **Bloque:** repliegue ante la contra, línea coherente, carriles de contra sin quedar en offside y salida rápida ante un regalo (`S.gift`).
- **Pelota:** comba según el pie y casi nula por el piso; tope de desplazamiento por paso en juego libre. Saltos por partido: 1,8 → 0,5; cambios de dueño a distancia: 1,8 → 0,04.
- **Marca al hombre:** ganaba de más (también antes); el marcador persigue menos lejos (`mkF` 0,65).
- **Árbitro en el córner:** si un jugador le tapa el paso, busca otro lugar.
- **Goles por partido:** offline 1,85 → 2,03 (224 partidos); online 1,95 → 2,15 (`gkO` 9, `shOV` 1,65, `shOC` 0,1; 240 partidos). El margen es de ±0,1.
- **Test:** `test-centros-2d.js`.

### 18.31 Espacios, distancias reglamentarias, offside y jueces

Medido con `tools/auditoria-movimiento.js` (partidos completos; `AUD_2D='{"perilla":valor}'` prueba una perilla sin tocar el código).

- **Ofrecerse (`offers`)**: hasta cinco compañeros eligen un lugar libre cerca de su zona (línea de pase limpia, lejos de rivales, sin pisarse, habilitados); dos quedan como apoyo corto. `ofK:0` lo apaga.
- **Conducir (`runTo`)**: sin pase limpio, el que la tiene la lleva hacia el espacio más abierto.
- **Segunda pelota (`sbM`)**: solo los más cercanos van a disputarla. Racimos de 5 o más cerca de la pelota: 15 % → 12 %.
- **Distancias (`a915`, `fkC`, `gkClear`, `foulWalk`)**: 9,15 m en faltas, tiros libres y córners hasta que se patea; rivales afuera del área en el saque de arco; cada equipo en su campo en el saque del medio. En la falta común las fichas ya no quedan congeladas.
- **Offside**: tolerancia 4 → 2 px, picadas a destiempo según el desmarque (`offE`), prolongaciones de cabeza incluidas. De ~0,25 a ~0,8-1 por partido. Los no cobrados con margen grande son toques previos de un rival o de un habilitado.
- **Jueces (`stepRefs`, `refArm`)**: los líneas reaccionan, aceleran y frenan; el banderín va bajo y se levanta solo en el offside, el del lado que corresponde (`fl`). El árbitro marca con el brazo hacia dónde sale la falta.
- **Ajustes de balance**: `ofF` .32, `ofB` .6, `shK` .16, `psP` .7, `slK` .24; bloque bajo `lbK` .64 y `lbE` 1.1 (el defensivo había quedado fuerte).
- Prueba: `test-saques-2d.js`.

### 18.32 Online y offline, el mismo 2D

- **Pedido del dueño (26/12/2026):** que los dos modos se vean igual, sin velocidades ni físicas distintas.
- **Qué había distinto:** con el reloj corto online (75 pasos por minuto) el remate salía más fuerte y preciso, el arquero llegaba menos, la pelota parada se armaba 1,8 veces más rápido y las llegadas se buscaban más seguido.
- **Ahora:** `spmO` 105, `deadV` 1, `srvAtkCd` 20 y ningún retoque de remate ni de arquero por modo.
- **Reloj (`clkC`):** online va al 40% en córners, tiros libres y penales, y no se detiene mientras se decide; en laterales y saques de arco corre normal.
- **Efecto:** goles online de ~1,95 a 2,08 ±0,05 (600 partidos). El partido a x1 pasa de ~102 a ~168 s de juego. Con `spmO` 120 eran 190 s y 2,37 goles (el dueño lo pidió más corto); con 100, 160 s y 1,85. El costo por segundo del servidor no cambia (66 pasos por segundo).
- **Saltos:** en el saque de arco los rivales salen del área caminando, el offside se cobra donde está la pelota y en la barrera ya nadie queda trabado.
- **Prueba:** `test-paridad-2d.js` compara los ajustes de los dos modos y 6000 pasos con el mismo sorteo.

### 18.33 Final de los tiempos, carteles y conexión de la sala

- **Última jugada (`pitazo`, `engine.js`):** con el tiempo cumplido no se pita con una pelota parada, un remate, una repetición o un ataque en marcha. Se pita cuando la pelota sale al lateral o al arco, cambia de dueño lejos del área o vuelve a campo propio. Topes: 20 s de juego abierto, 75 s en total.
- **Carteles:** ENTRETIEMPO y FINAL salen cuando los equipos se metieron al vestuario. La caminata va siempre al mismo ritmo, sin importar la velocidad.
- **Entretiempo:** 10 s fijos desde el servidor (unos 7 s de cartel). Final: 8 s y equipo de la fecha 3 s.
- **Gol, relato y silbato online:** el aviso del servidor llega ~1 s antes que la imagen; ahora se muestran cuando la jugada se ve.
- **Sala congelada:** si la conexión quedaba abierta pero muda (celular que durmió la pestaña), la pantalla no se actualizaba hasta refrescar. El servidor manda un latido visible (`event: ping`) y la página se reconecta sola a los 8 s, o al volver a la pestaña.
- **Pruebas:** `test-final-partido-2d.js` y `test-ui-final-online.js`.
- **Duración:** una liga de 8 en el peor caso pasa de 14,7 a 16 min (11 s más por fecha). El tope de `test-duracion-liga.js` queda en 17.
