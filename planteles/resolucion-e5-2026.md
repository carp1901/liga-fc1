# Resolución E5 — decisiones y casos de planteles (30/11/2026)

Cierra las decisiones pendientes de la auditoría maestra (`AUDITORIA_MAESTRA_CLASH_FUTBOL.md`) y resuelve con fuentes los casos de `planteles/auditoria-general-posiciones-2026.md`. Rama `e5-decisiones`.

**Criterio para cambiar un dato:**
- **Nombre:** se corrige si dos o más fuentes ubican al jugador en el club en 2026 y no hay otro candidato. En casi todos los casos la fecha de nacimiento del CSV coincide exactamente con la del jugador real.
- **Grupo o puesto:** se cambia con dos o más fuentes que coinciden y a lo sumo una en contra. Si no, queda como está y se anota como sin resolver.
- **Prioridad de fuentes:** oficiales primero; FM como referencia complementaria; ESPN, FotMob, Soccerway, La Nación, Transfermarkt y otras para contrastar.
- **Homónimos:** quedan separados si no hay evidencia de identidad compartida.

## 1. Decisiones del dueño

| # | Decisión | Aplicación |
|---|---|---|
| D-4 | MP → MO; LIB → DFC | 74 filas de los CSV del pipeline (73 MP y 1 LIB). El importador tiene alias y guarda el puesto normalizado; el motor (`normalizeRole`) aplica los mismos alias a las carreras guardadas. Ningún MP ni LIB queda en el juego |
| D-5 | El SD tiene valoración propia: 60 % perfil delantero y 40 % mediapunta | `SD_W` en `public/data.js`. `roleOvr` lo usa cuando el casillero es SD (en `autoXI`, `xiQuality`, `bestInitialXI` y `strength`) |
| D-6 | Se aceptan los 23 cambios de formación y los ajustes de Chacarita (−1) e Instituto (−0,67) | Ya estaban así desde P2; quedan aceptados (REA-02 y MOT-06 cerrados) |
| Planteles | Mínimo 20, objetivo 30, máximo 32 | Regla de carrera en cada cierre de temporada (`ajustarTamano` en `player-regens.js`). Los datos 2026 no se tocan, aunque 27 clubes tienen más de 32. **Más de 32:** se libera a los de menor media, sin bajar de 3 arqueros y sin juveniles. **Menos de 20:** se completa con juveniles hasta 30. El mínimo de los tests pasa de 18 a 20 |
| D-8 | Fuentes oficiales primero; FM complementaria; otras bases para contrastar | Es el criterio de este documento |
| Federal A | Se conserva la clasificación geográfica de `FA_REG`, verificando los 8 dudosos con fuentes oficiales | Ver la sección 4 |
| Homónimos | Separados sin evidencia de identidad compartida | Gonzalo Lucero (Cipolletti), Ignacio Rodríguez (Atlanta), Tomás Fernández (Aldosivi), Ezequiel Aguirre (Defensores de Belgrano y Colegiales) y Rodrigo Fernández (Godoy Cruz) quedan sin tocar |

## 2. Identidades (las 21 de PLA-03 y 4 hallazgos nuevos)

| Club | Cargado | Corregido | Evidencia |
|---|---|---|---|
| Temperley | Lautaro Monti Azpiazu | **Lorenzo Monti Azpiazu** | Wikipedia, ESPN 399705, Soccerway; nacimiento 02/03/1998 = CSV |
| Temperley | Omar Pacheco | **Oswaldo Pacheco** | ESPN 358113, Soccerway ED7j7u2a; 29/10/2002 = CSV |
| Güemes | Alan Bordón | **Axel Bordón** | ESPN 287653, fussballtransfers; 28/03/1996 = CSV |
| Güemes | Ramiro Arnay | **Rodrigo Arnay**, y pasa a DEF/LD | ESPN 419123 (defensor), FootyStats y FC26 (lateral derecho); 04/07/2005 = CSV |
| Bolívar | Franco Mucignat | **Facundo Mucignat** | ESPN 364837, La Nación, FotMob; 03/06/1999 = CSV |
| Bolívar | Nicolás Yeri | **Nahuel Yeri** | ESPN 200261, FotMob, Apwin; 25/09/1991 = CSV |
| Bolívar | Tomás Fernández | **Tobías Fernández** | La Nación, ESPN 343235; 15/03/2001 = CSV |
| Bolívar | Matías Gutiérrez | **Maximiliano Gutiérrez** | ESPN 208650, La Nación; 04/01/1997 = CSV |
| Colón | Cristian Ibarra | **Conrado Ibarra** | ESPN 309420, Soccerway, FotMob; 27/10/2003 = CSV; El Litoral (defensores 2026) |
| Colón | Zaid Ibarra *(nuevo)* | **Zahir Ibarra** | ESPN 400126, Soccerway; 18/07/2006 = CSV |
| Agropecuario | Ezequiel Aguirre | **Enzo Aguirre** | ESPN 400048, Soccerway; 03/08/2003 = CSV |
| Agropecuario | Ariel Aguirre *(nuevo)* | **Alan Aguirre** | ESPN 173176, Wikipedia, Soccerway; 13/08/1993 = CSV |
| Patronato | Julián Salas | **Juan Salas** | ESPN 290729, La Nación, Soccerway; 07/04/1999 = CSV |
| Patronato | Agustín Miró | **Alejo Agustín Miró** | ESPN 365051, StatsHub, Elonce; 18/02/2005 = CSV |
| Patronato | Bruno Bravo | **Benjamín Bravo** | ESPN 343828, Soccerway; 01/06/2003 = CSV |
| Patronato | Facundo Bravo *(nuevo)* | **Federico Bravo** | Fichajes, La Nación, Wikipedia; 05/10/1993 = CSV |
| Patronato | Matías Rueda | **Walter Rueda** | La Nación, ESPN 292021; 02/12/1997 = CSV |
| Alte. Brown | Rodrigo Fernández | **Ramiro Fernández**, y su puesto pasa de EI a LI | ESPN 292025, Wikipedia, FotMob (lateral izquierdo); 12/11/1995 = CSV |
| Quilmes | Agustín Batista | **Axel Batista** | ESPN 338689, FotMob, Soccerway; 09/05/2002 = CSV |
| Los Andes | Federico Villarreal | **Facundo Villarreal** | ESPN 399782, FotMob; 09/03/2005 = CSV |
| Chaco | Brian García *(PLA-02)* | **Bahiano García**, y pasa a MED/MC | ESPN 357924, LiveSoccerTV (mediocampista, a préstamo de Barracas); 10/12/2000 = CSV |
| Alte. Brown | Santiago Ariel Villalba (PLA-04) | **Se quita la fila** | Es el mismo jugador que Santiago Villalba de Chaco (misma fecha, Soccerway Kx3Dkw4r, ESPN 364831). En 2026 juega en Chaco For Ever, a préstamo de Barracas hasta el 31/12/2026 (Flashscore, Soccerway). Primera Nacional pasa de 1.039 a 1.038 |

**Sin resolver (3):**
- **Facundo Fagúndez (Morón):** el CSV dice 14/12/1998, pero el único Franco Fagúndez con fecha conocida nació el 19/07/2000 (Wikipedia, La Nación). No hay identidad confirmada.
- **Joaquín Zárate (Kimberley):** el candidato es Jonathan Gustavo Zárate (La Capital MdP, ESPN 309116), pero solo está confirmado en Kimberley hasta 2025 y el CSV no tiene fecha de nacimiento.
- **Thiago Díaz (Villa Mitre):** ninguna fuente lo menciona; el otro Thiago del club (Pérez Castillo) ya está cargado.

**Puesto exacto pendiente:** el nombre se corrigió, pero el puesto cargado es de otro grupo y ninguna fuente da el puesto exacto. Son Mucignat, Juan Salas y Enzo Aguirre (DEF/ED); Miró (MED/ED); Monti, Tobías Fernández, Benjamín Bravo y Walter Rueda (MED/LD); y Maximiliano Gutiérrez (MED/EI).

## 3. Los 42 cruces de línea (PLA-02) y los casos de PLA-01 y PLA-09

**Aplicados (6):**
- Rodrigo Arnay DEF/LD (ver la sección 2).
- Ramiro Fernández LI (ver la sección 2).
- **Nicolás Colazo (Quilmes) ED → LI:** defensor según La Nación y Corriere dello Sport, lateral izquierdo según Ground News, carrilero según FootballTransfers, zurdo. Ninguna fuente lo da como extremo derecho.
- **Bahiano García MED/MC** (ver la sección 2).
- **Santiago Villalba (Chaco) MED → DEL/SD:** delantero según Soccerway y LiveSoccerTV; mediocampista según ESPN.
- **Gabriel Compagnucci (Atlético Tucumán, caso 9) MED → DEF/LD:** defensor según Wikipedia, Cancha Llena, ESPN, Fichajes y Footmercato; lateral derecho según FotMob.

**Grupo ya correcto, sin cambio de puesto:**
- Cortés (Belgrano).
- Teo Cohen: ESPN, FotMob y Fichajes lo dan como MED.
- Leandro Ortiz.
- Escalante.
- Cainelli.
- Yegros.

**Sin resolver: las fuentes siguen en conflicto (24).**

| Jugador | Club | Cargado | Fuentes |
|---|---|---|---|
| Ignacio Rodríguez | Racing | DEF/MC | FotMob: LI/carrilero; ESPN: MED |
| Lorenzo Brun | Chacarita | MED/DC | ESPN y Fichajes: DEL; Soccerway y LiveSoccerTV: MED |
| Ezequiel Pacheco | Chaco | MED/DC | FotMob: DEL; ESPN y Fichajes: MED |
| Fernando Duré | Estudiantes (BA) | MED/LD | FotMob: LD; ESPN: MED |
| Julián Vitale | Almagro | MED/DFC | ESPN: MED; FotMob: DFC |
| Martín Vázquez | Mitre | DEF/MC | ESPN: defensor en el perfil, volante en una alineación |
| Gonzalo Lucero | San Martín (SJ) | MED/LI | EA FC: LI; Soccerway: DEF; ESPN, La Nación y Fichajes: MED |
| Walter Juárez | Güemes | DEF/MC | ESPN: MED; FootyStats: DFC; Soccerway: DEF |
| Catriel Peña | Racing (Cba.) | DEF/ED | Solo FootyStats (MC) |
| Agustín Paredes | Bolívar | MED/LD | FotMob: LD; Soccerway: DEF; La Nación y ESPN: MED |
| Federico Pérez | Agropecuario | MED/LD | FotMob: LD; ESPN: MED |
| Facundo Díaz | Patronato | MED/DFC | ESPN: MED; FotMob: DFC |
| Santiago Piccioni | Patronato | MED/DFC | ESPN y La Nación: MED; FotMob y Soccerway: DFC; StatsCrew: ambos |
| Pedro Velurtas | Alte. Brown | MED/LD | ESPN: MED; Soccerway: DEF |
| Tiago Marghetich | Quilmes | DEF/MCD | Fichajes y ESPN AR: DEF; Soccerway y ESPN global: MED |
| Agustín Lavezzi | Quilmes | MED/DC | FotMob y Soccerway: DEL; ESPN, Cancha Llena y Wikipedia: MED |
| Misael Sosa | Godoy Cruz | MED/DC | Los Andes, El Universo y FootyStats: DEL; ESPN, Fichajes y FootMercato: MED |
| Lázaro Romero | Acassuso | MED/DC | Wikipedia, FotMob y Soccerway: DEL; ESPN y Cancha Llena: MED |
| Oswaldo Pacheco | Temperley | DEL/DFC | ESPN: atacante; Soccerway: defensor |
| Axel Bordón | Güemes | MED/LD | Solo ESPN (defensor) |
| Nahuel Yeri | Bolívar | DEF/MC | ESPN y La Nación: DEF; FotMob y Soccerway: MED |
| Juan Salas | Patronato | DEF/ED | ESPN y Soccerway: DEF; FotMob: MED |
| Axel Batista | Quilmes | DEL/MC | FotMob: MC; ESPN: DEL |
| Facundo Villarreal | Los Andes | MED/ED | FotMob: DEL; ESPN: MED |

**Casos de PLA-01 confirmados a medias (24, 25, 26, 29, 30 y 31):** la línea está confirmada, pero el puesto exacto no. Quedan sin cambios.
- **Tomás Villoldo:** defensor según ESPN y La Nación; central o lateral, sin precisar.
- **Leonardo Jara:** defensor según ESPN y La Nación; MCD según FotMob; LD según El Gráfico, en su momento.
- **Rubén Villarreal:** MED según ESPN y Soccerway.
- **Motroni, Martín González y Dinocco (San Telmo):** defensores según ESPN y Soccerway, sin lado ni puesto.

**Caso 36 (Miró):** se corrigió el nombre; el puesto exacto sigue pendiente.

**Secundarias restantes de PLA-09:** no se aplican, porque cada una tiene una sola fuente.

| Jugador | Secundaria | Fuente única |
|---|---|---|
| Darío Sarmiento | MO | FotMob; La Nación y Fichajes lo dan como delantero |
| Joel González | ED | FotMob |
| Hernán López Muñoz | ED; MC | FotMob para ED; ESPN y Fichajes lo dan como MED genérico |
| Gonzalo Lucero | MI | EA FC |
| Ignacio Rodríguez | LI | FotMob |

## 4. Federal A: los 8 dudosos

| Club | Antes | Después | Fuente |
|---|---|---|---|
| Ciudad de Bolívar | Centro / Sur | **Oeste / Centro** | En el Federal A 2023 y 2024 jugó la zona 2 con Atenas (Río Cuarto), Argentino (Monte Maíz), Huracán Las Heras, San Martín (Mendoza), los dos de San Luis, Ferro (General Pico) y Peñarol (San Juan): todos de la región Oeste del motor. Fuentes: Wikipedia 2023 y 2024, Diario Uno y Los Andes |
| Racing (Cba.) | Oeste | sin cambios | Una tabla (sin fecha confirmada) lo ubica con Huracán Las Heras, Dep. Maipú, Estudiantes (RC) y Desamparados, consistente con Oeste. En 2022 hubo solo dos zonas |
| Belgrano, Talleres, Instituto | Oeste | sin cambios | Belgrano e Instituto nunca jugaron el Federal A. Talleres lo jugó en 2014, con otro formato de zonas no comparable |
| Estudiantes (LP), Gimnasia (LP) | Centro | sin cambios | Nunca jugaron el Federal A |
| Patronato | Centro | sin cambios | No hay una temporada del Federal A con cuatro zonas comparable |

## 5. Primera Nacional: las 62 altas y 22 bajas (PLA-13)

**El conteo no era inconsistente en sí:** el informe del 08/11 lista exactamente 62 altas y 22 bajas. La discrepancia venía de usarlo como cifra vigente. Era una lista de candidatos que las pasadas siguientes del mismo informe fueron resolviendo, y la base pasó de 1.006 a 1.039 jugadores.

**Recuento contra los CSV actuales:**
- **Altas:**
  - 54 de las 62 ya están en el CSV. Entre ellas, Quattrocchi figura con doble «t».
  - 4 descartadas con fuente: Dramisino, cedido a Riestra; Burgoa, transferido a Orense; Sandrone, en la reserva; Bevilacqua, en Juventud Unida.
  - Villalba en Almirante Brown queda resuelta (ver la sección 2).
  - Tiago Ferreyra ya está en Maipú.
  - **Pendientes: Milton Ríos (San Martín de Tucumán), confirmado en el plantel 2026, y Patricio Vidal (Central Norte), llegado el 10/07/2026.** No se agregan: falta un puesto exacto con fuente y una ficha para estimar la valoración, y no se completan datos por inferencia.
- **Bajas:**
  - Las confirmadas ya se aplicaron: Alan Pérez, Dellarossa y Espósito. Mateo Acosta y Nicolás Molina se trasladaron de club.
  - 10 se conservan con evidencia de que siguen en el club.
  - Cuevas, Nouet, Mellado y Werro se conservan sin confirmación documental de salida.
  - Alonso, Riveros y Müller no tienen confirmación de salida.
  - Ninguna baja nueva para aplicar.

## 6. Efecto en el juego

- `public/squads.*` regenerado. Cambian exactamente estos jugadores:
  - los 74 de D-4;
  - los 24 corregidos de las secciones 2 y 3;
  - la fila duplicada de Villalba, que sale.
- **`test-balance`:** 28 campeones distintos de Primera en 60 temporadas (antes 29) y un rango de fuerza de 4,60 (antes 4,57). Sigue pasando.
- **`test-promotion-balance`:** da idéntico.
