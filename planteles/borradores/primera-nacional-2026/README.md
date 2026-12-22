# Primera Nacional 2026 — fuente de planteles integrada

> Nota (22/12/2026): el +10 que se menciona en este documento se sacó con `tools/quitar-mas10.js`; las medias van en escala real y `ajuste_rating` vale 0.

Los seis CSV y `progreso.json` se conservan como fuente editable y registro de auditoría. **Los 36 clubes y 1.026 jugadores ya están integrados en el runtime** mediante `public/squads.json`, `public/squads.js` y `public/squads-meta.json`, junto con los 30 clubes y 1.013 jugadores de Primera División.

La importación es automática y conjunta: GitHub Actions une los siete CSV de origen, valida las dos divisiones y publica los archivos que carga `index.html`. No importar los seis bloques por separado ni sobrescribir `public/squads.json` manualmente.

## Estado de esta versión
- 36 clubes distribuidos en seis bloques.
- 1.026 registros de jugadores en la base de trabajo (actualizado al 08/11/2026).
- 1.026/1.026 roles específicos cargados (100%); las asignaciones orientativas siguen identificadas para revisión en la auditoría.
- Cuatro dorsales de Midland contrastados en varias planillas de partidos 2026; el resto sigue asignado internamente. No se presentan como numeración oficial de plantel.
- Los 44 subroles que faltaban se completaron con estimaciones orientativas a pedido del usuario; están identificados en `fuente_rol` y deben revisarse en la auditoría.
- Medias: hay estimaciones identificadas; deben continuar contrastándose con referencias individuales.
- Ningún club se considera completo bajo el criterio integral.
- Revisión adicional publicada: correcciones de nombres y posiciones, además de asignaciones de subroles respaldadas por perfiles y estadísticas de la temporada 2026.

## Auditoría en curso — primera pasada
- Validación estructural: 36 clubes, 1.006 jugadores y ningún campo obligatorio vacío.
- Dorsales: 1.002 números son asignaciones internas; sólo cuatro están contrastados en planillas de partidos. No equivalen a dorsales oficiales de plantel.
- Auditoría de duplicados: se corrigieron los tres conflictos internos de Midland. Tomás Muia pasó al 34, Facundo Marín al 35 y Gonzalo Gómez al 36; los cuatro dorsales respaldados por planillas se preservaron. No hay duplicados en la base tras la corrección, pero la numeración de plantel sigue sin estar oficialmente verificada para la mayoría.
- Medias: 1.006 valores cargados, rango 48–66 y promedio 58,46; 68 jugadores tienen media 60 (6,8%). No se buscan OVR individuales EA FC para esta división porque EA FC no cubre estos planteles. Las medias son estimaciones y se revisarán por coherencia competitiva; el ajuste general de +10 para Primera y Primera Nacional queda reservado para después de la auditoría.

- Revisión general de medias: promedio 58,46 (rango 48–66); los promedios por club van de 57,00 a 62,08. Godoy Cruz (62,08) y Defensores de Belgrano (60,00) son los únicos promedios de club en 60 o más. Se hicieron cinco correcciones individuales moderadas; el aumento general de +10 para Primera y Primera Nacional queda para después de cerrar la auditoría.
- Revisión individual de medias: ajustes moderados para Thiago Ocampo (58), Joel Orlando (58), Ezequiel Cardozo (57), Juan Pablo De La Reta (57), Enzo Wattier (57), Ignacio Rodríguez (58), Mirko Bonfigli (61) y Mario Sanabria (59), respaldados por participación y estadísticas 2026. También se corrigieron los nombres Joaquín Orlando → Joel Orlando y Enzo Wuattier → Enzo Wattier. El promedio general actualizado es 58,46.
- Nueva ronda: Mirko Bonfigli subió de 56 a 61 (36 partidos, 24 titularidades, 2.830 minutos, 7 goles y 2 asistencias); Mario Sanabria de 56 a 59 (35 partidos, 22 titularidades, 2.057 minutos, 1 gol y 5 asistencias). Se corrigieron también roles mal clasificados: Elías Ocampo a MD, Facundo Montiel a MO, Luciano Viano a LI/DEF, Iñaki Larthirigoyen a EI y Mario Sanabria a EI. Los casos con apariciones altas pero pocos minutos siguen sin recibir aumentos automáticos.
- Hay 391 jugadores con presencias 2026 cargadas y ningún rating de partido individual en los CSV; no se deben confundir las medias propias con valoraciones oficiales de EA FC.
- No se buscan OVR EA FC individuales para Primera Nacional porque el juego no cubre esta categoría. Los ocho campos técnicos de atributos (`pas`, `ctl`, `reg`, `rem`, `des`, `mar`, `ant`, `ref`) estaban vacíos en los 1.006 registros; se completaron el 08/11/2026 mediante perfiles por posición, subrol y media.

## Próximas tareas
1. Roles específicos cargados para los 1.006 jugadores; 44 estimaciones orientativas quedan señaladas para validar o corregir en auditoría.
2. Contrastar dorsales oficiales cuando existan nóminas completas; los números restantes siguen siendo provisionales.
3. Revisar medias y atributos individuales; separar OVR documentado de estimaciones.
4. Depurar planteles y comprobar nóminas de Primera Nacional 2026.
5. Ejecutar validaciones estructurales e integradas contra la división `ar2`.
6. Recién entonces preparar la integración al juego.

La Primera División no forma parte de este trabajo ni debe modificarse durante esta etapa.

- Nueva revisión cualitativa: Dylan Argüello (Atlanta) 54→56 (27 partidos, 1.742 minutos); Román Zalazar (Nueva Chicago) 54→56 (23 partidos, 20 titularidades, 1.360 minutos); Alan Cisnero (San Martín Tucumán) 55→56 (24 presencias, 18 titularidades, 2 goles); Luca Arfaras (San Martín Tucumán) 52→56 (21 partidos, 16 titularidades, 1.171 minutos, 3 goles y 1 asistencia); Leonel Pollacchi (San Telmo) 56→59 (33 partidos, 31 titularidades, 2.688 minutos). Las fuentes individuales quedaron registradas en `rating_source` de cada CSV.

- Revisión adicional: Francisco Monticelli (Racing de Córdoba) pasa de EI a MI (interior izquierdo) según FotMob; con 25 partidos, 10 titularidades, 1.079 minutos y 4 asistencias, su media pasa de 56 a 58. Se actualizaron también los conteos de presencias de Alan Cisnero (24) y Luca Arfaras (21) según las fuentes citadas.

- Recuento integral actualizado tras recalcular los seis CSV: promedio exacto 58,4563 (58,46 redondeado); 391 jugadores tienen presencias 2026 cargadas. La auditoría continúa: faltan contrastes de roles estimados, vigencia de planteles, dorsales oficiales y atributos.


## Cierre de auditoría diagnóstica — 07/11/2026

La revisión estructural y de consistencia de los seis bloques queda cerrada. Resultado: 36 clubes, 1.006 jugadores, cero campos obligatorios vacíos, 1.006 roles específicos cargados, 51 roles marcados explícitamente como estimados, 1.006 medias cargadas (promedio 58,46; rango 48–66) y 14 ajustes individuales respaldados por estadísticas de temporada. No hay dorsales duplicados.

**Dorsales:** 1.001 siguen siendo asignaciones internas provisionales; cinco tienen respaldo de planilla (cuatro de Midland y uno de Atlético Rafaela). Se corrigió Enzo Wattier al dorsal 3, confirmado en la planilla del 02/11/2026, y se reparó la mezcla de fuente en Ignacio Rodríguez.

**Pendientes:** verificar los 1.001 dorsales provisionales; revalidar la pertenencia actual de los planteles; profundizar la calibración de las medias sin ajuste individual documentado y validar cualitativamente los atributos derivados. No se aplicó el +10 general de medias acordado para Primera y Primera Nacional.

Esta auditoría cierra el control de calidad del material disponible, no significa que los CSV estén integrados al juego ni que todos los datos estimados estén confirmados oficialmente.

## Ajuste general de escala — 08/11/2026

Tras cerrar la auditoría diagnóstica se aplicó el aumento acordado de **+10 puntos** a los 1.006 ratings de los seis bloques. Se agregaron `rating_base` (valor anterior) y `ajuste_rating` (+10) para conservar trazabilidad. Resultado conjunto: promedio 68,46; rango 58–76. Los valores siguen siendo estimaciones propias; el ajuste no las convierte en OVR oficiales ni modifica sus fuentes.

Los seis CSV siguen siendo borradores de investigación: **no están integrados en el juego**. La automatización del repositorio publica únicamente el CSV de Primera División en los archivos de runtime.

## Perfiles de atributos por subrol — 08/11/2026

Se revisó la cobertura de perfiles del motor contra los 1.006 jugadores de Primera Nacional. Se encontraron 60 jugadores cuyos subroles no tenían un ajuste específico: MI, MD, MP y LIB. Se añadieron perfiles diferenciados para esos cuatro códigos en `public/data.js`; los 1.006 subroles ya tienen un perfil aplicable (POR usa su perfil base de arquero).

Los ocho atributos técnicos siguen sin cargarse manualmente en estos CSV. El motor los deriva por posición, subrol y media; por eso este cambio mejora la diferenciación de los valores generados, pero **no equivale a estadísticas individuales verificadas**. Se incorporó `test-plantel-calibration.js` al flujo de validación para comprobar que los siete CSV mantengan el +10 trazable y que todos los subroles tengan perfil.


## Atributos técnicos cargados — 08/11/2026

Se completaron los ocho atributos técnicos en los seis CSV: **1.006/1.006 jugadores** con pas, ctl, reg, rem, des, mar, ant y ref cargados (8.048 valores). Los valores se derivaron con el mismo generador determinista del motor (public/data.js): perfil de posición general, ajuste por subrol y media individual como referencia; se mantuvo el centrado ponderado de la valoración y los límites del motor. Los atributos son estimaciones coherentes y reproducibles, no estadísticas observadas ni datos oficiales.

La semilla usa club, orden del registro, nombre y posición, por lo que cada perfil es estable mientras esos datos no cambien. Los arqueros reciben un perfil específico y los jugadores de campo conservan valores de arquero mínimos según la regla del motor. No se modificaron ratings, edades, dorsales, roles ni fuentes. Los CSV siguen como borradores y no se importaron al runtime.

**Próximo control:** validar distribuciones por posición/subrol, detectar valores extremos o perfiles incoherentes y después seguir con dorsales oficiales y vigencia de los 36 planteles.


### Control de carga y distribución — 08/11/2026

Se revalidaron los seis archivos después de completar los atributos: 1.006 jugadores, 8.048/8.048 valores presentes y ningún campo técnico vacío. Rango global observado: 15–87. La distribución media por posición conserva la lógica del motor: arqueros con mayor peso en anticipación/reflejos; defensores en marca/anticipación; mediocampistas en pase/control; delanteros en remate/desmarque. Los 15 en atributos de arquero de jugadores de campo son el mínimo deliberado del motor, no datos faltantes. Esta comprobación es estructural y de coherencia por perfil, no una validación estadística individual.


## Auditoría de vigencia — 08/11/2026

Se cruzaron los seis CSV (36 clubes, 1.006 jugadores; corte interno 07/11) con el mercado de pases publicado por Mundo Ascenso. Se detectaron 22 coincidencias de nombres que figuran como bajas pero aún permanecen en el CSV del mismo club, y 62 altas publicadas que no aparecen en el CSV del club de destino. Son candidatos de revisión, no bajas/altas aplicadas automáticamente: falta confirmar cada caso con comunicados oficiales, AFA o fichas actuales. No se modificaron jugadores ni dorsales en esta pasada. La revisión está documentada en [auditoria-vigencia-2026-11-08.md](auditoria-vigencia-2026-11-08.md).

Dorsales: 1.001 asignaciones internas provisionales; cinco con respaldo de planillas de partidos (cuatro de Midland y uno de Atlético de Rafaela). Ninguno se considera todavía parte de una numeración oficial completa de plantel.


### Segunda pasada de vigencia — 08/11/2026
Se contrastaron candidatos de Chacarita, Temperley y Ferro con nóminas actuales y registros de partidos. Juan Cuevas se conserva: aparece en la nómina oficial actual de Chacarita y registra participación 2026. Miguel Mellado y Mateo Acosta siguen como posibles bajas sin confirmación formal. Valentino Werro y Nicolás Molina permanecen en conflicto entre mercado y nómina actual de Temperley. Alejandro Melo es un alta candidata de Temperley con participación documentada el 25/10, pendiente de completar ficha y confirmar continuidad. No se modificaron CSV ni dorsales. Detalle y fuentes: [auditoría de vigencia](auditoria-vigencia-2026-11-08.md).

- **All Boys:** nueva evidencia oficial del 08/11: Matías Nouet, pese a haber sido apartado en junio, integró el banco y entró ante Estudiantes el 02/11; se conserva. Gabriel Ramírez firmó contrato con el club hasta 31/12/2027 según comunicado oficial del 27/06; alta confirmada, pendiente de completar ficha antes de editar el CSV. Detalle en la auditoría de vigencia.


### Cuarta pasada de vigencia — Almagro, Almirante Brown, Atlanta y Atlético de Rafaela
Almagro: Matías Laba y Claudio Salto están respaldados por nóminas 2026 y registros de altas; Facundo De La Vega también aparece en la plantilla y como goleador. El CSV tiene nombres potencialmente confundidos (Cristian Salto / Franco de la Vega), que no se cambian hasta cotejar identidad. Almirante: Joaquín Ibáñez, Santiago Villalba, Julián López y Gonzalo Flores aparecen en nómina actual y/o estadísticas; Luciano/Lucas Pascual y Mariano/Matías Santiago quedan con identidad pendiente. Atlanta: Alejo Dramisino figura oficialmente cedido a Deportivo Riestra, por lo que no se incorpora a Atlanta; Francisco Romero y Franco Cáceres siguen pendientes. Atlético Rafaela: Gabriel Esparza y Matías Morello aparecen en la nómina actual consultada; Juan Ignacio Cavallaro ya está cargado como Juan Cavallaro. No se modificaron CSV ni dorsales. Fuentes y detalle: [auditoría de vigencia](auditoria-vigencia-2026-11-08.md).


### Quinta pasada ampliada — 12 clubes
Se amplió la revisión a Chaco For Ever, Colegiales, Defensores de Belgrano, Deportivo Madryn, Deportivo Morón, Midland, Gimnasia de Jujuy, Güemes, Racing de Córdoba, San Martín SJ, San Miguel y Central Norte. Se confirmaron tres bajas para limpiar posteriormente: Alan Pérez y Jonathan Dellarossa (Defensores), Gastón Espósito (Güemes). Se descartaron varias alertas de baja porque los jugadores siguen en nóminas actuales: Santiago Villalba, Jorge Zules Caicedo, Gonzalo Baglivo, Pío Bonacci, Facundo Ospitaleche, Tomás Ramírez, Matteo Cucinotta, Gonzalo Gómez, Ricardo Centurión y Leandro Córdoba. Altas respaldadas pendientes de ficha: Nicolás Morro, Leonardo Marinucci, Nahuel Sandrone y Cristian Vega. También aparecieron conflictos de nombres/identidad que deben resolverse antes de duplicar o renombrar jugadores. No se editaron CSV en esta pasada. Detalle y fuentes: [auditoría de vigencia](auditoria-vigencia-2026-11-08.md).


### Sexta pasada ampliada — 11 clubes
Se revisaron Acassuso, Agropecuario, Ciudad de Bolívar, Colón, Godoy Cruz, Los Andes, Nueva Chicago, Patronato, San Martín de Tucumán, San Telmo y Tristán Suárez. Se respaldaron diez altas ausentes del CSV y un candidato adicional (Fabricio Oviedo) sigue pendiente de identidad; se detectaron siete conflictos de identidad/nombre que no deben producir duplicados. Milton Ríos pertenece al plantel 2026, aunque su salida para 2027 fue anunciada. No se modificaron CSV ni dorsales. Detalle y fuentes: [auditoría de vigencia](auditoria-vigencia-2026-11-08.md).


## Actualización — cobertura completa y primera depuración (08/11/2026)

- Auditoría de vigencia: **36/36 clubes revisados**. Los hallazgos y fuentes están documentados en auditoria-vigencia-2026-11-08.md.
- Primera depuración aplicada sólo sobre salidas confirmadas: Alan Pérez y Jonathan Dellarossa (Defensores de Belgrano), Gastón Espósito (Güemes).
- Base actual: **1.003 jugadores** en seis CSV. Se preservaron ratings, trazabilidad rating_base / ajuste_rating, atributos técnicos y dorsales.
- Las altas respaldadas siguen pendientes de ficha individual; los conflictos de nombres y dorsales no se resuelven por coincidencia de iniciales ni se crean duplicados.
- Los borradores continúan sin integración al runtime.


## Segunda tanda de depuración — 08/11/2026

- Seis altas con ficha individual incorporadas: Valentín Serrano, Manuel Mónaco y Juan Ignacio Quattrocchi (Acassuso); Enzo Roldán, Facundo Castro e Iván Antúnez (Nueva Chicago).
- Dos identidades corregidas sin duplicar: Agustín González → Alexis González (Los Andes; DOB coincidente) y Facundo García → Franco García (Colón; DOB coincidente).
- Base actual: **1.009 jugadores**. Se mantienen ratings/atributos estimados y documentados; no se modificó runtime.
- Valentín Burgoa descartado como alta de Godoy Cruz por salida a Orense; Nicolás Ortiz de San Telmo sigue pendiente por conflicto de identidad.
- Ver detalle y fuentes en auditoria-vigencia-2026-11-08.md.


### Tercera tanda de depuración — 08/11/2026
Se incorporó a Leonardo Fabián Marinucci en Deportivo Madryn tras completar ficha individual y cotejar su pertenencia al club y participación 2026. Rating y atributos técnicos son estimaciones internas explícitas; dorsal provisional interno. Se dejó pendiente Nicolás Morro por conflicto de pertenencia/participaciones y se descartaron como altas de Racing de Córdoba a Nahuel Sandrone (Racing II) y Cristian Vega (Ciudad de Bolívar). Base: **1.010 jugadores**. Fuentes y criterio en la auditoría de vigencia.


### Cuarta tanda de depuración — Deportivo Maipú — 08/11/2026
Se agregaron siete fichas: Brian Orosco, Diego Agustín Yavante Gaitán, Matías Agustín Leiva, Mateo Ortale, Juan Cruz Arno, Luca Landriel y Agustín Pavón. Se completaron identidad, fecha de nacimiento, posición, rating y ocho atributos; ratings/atributos son estimaciones internas. Dorsales 99 internos provisionales, sin afirmar numeración oficial. Se corrigió el escapado CSV de siete filas anteriores del bloque 5 y se validó que todas las filas de ese bloque tengan 33 columnas. Base general: **1.017 jugadores**. Detalle y fuentes: auditoria-vigencia-2026-11-08.md.


### Quinta tanda de depuración — Gimnasia y Tiro — 08/11/2026
Se incorporaron Valentín Yampa y Franco Lautaro Gordillo; se corrigieron diez identidades a partir de fechas de nacimiento y se actualizó la posición de Felipe Karabulut. Se normalizaron además filas CSV defectuosas de los bloques 4, 5 y 6; todas las filas de esos tres archivos quedaron con 33 columnas. Las medias y atributos de las nuevas fichas son estimaciones internas y sus dorsales 99 son provisionales. Detalle y fuentes en la auditoría de vigencia.


### Sexta tanda de depuración — Almirante Brown — 08/11/2026
Se agregaron Santiago Ariel Villalba, Gonzalo Nahuel Flores y Julián Ignacio López Pérez. Se corrigieron 15 identidades por coincidencia de fecha de nacimiento, sin duplicar jugadores. Se resolvieron candidatos de otros clubes: Dante Campisi salió de Estudiantes en julio; Iván Antunes ya está en Nueva Chicago tras su salida de Mitre; Gustavo Fernández ya está en San Miguel. Joaquín Ibáñez, Federico Batule y Joaquín Céliz siguen pendientes por conflictos o falta de ficha completa. Detalle y fuentes en la auditoría.


### Séptima tanda de depuración — 08/11/2026
- **All Boys:** se corrigió Gustavo Ramírez a Gabriel Omar Ramírez y se verificó dorsal 5 con la síntesis oficial del partido ante Ferro del 24/08/2026. La fecha de nacimiento mantiene una discrepancia entre fuentes (29/06 y 29/07/1995), documentada en auditoría.
- **Temperley:** Agustín Melo se corrigió a Alejandro Melo; se actualizó su posición a DEL/ED.
- **Almagro:** se incorporó Matías Alejandro Laba (11/12/1991), 24 presencias registradas en 2026; rating/atributos estimados y dorsal 99 provisional.
- Total actualizado: 1.023 jugadores; 20 altas acumuladas; 29 identidades corregidas; tres bajas confirmadas retiradas.
- Los cambios siguen en borradores y no se integraron al runtime.


### Octava tanda — Almagro — 08/11/2026
Se resolvieron dos identidades sin duplicar: Cristian Salto pasó a Claudio Gabriel Salto (dorsal 10 respaldado por Sofascore) y Franco de la Vega pasó a Facundo Sebastián De La Vega (16 presencias y cinco goles en 2026). Total: 1.023 jugadores; 20 altas y 31 identidades corregidas. Los cambios permanecen en borradores.


### Novena tanda — 08/11/2026
- **Almirante Brown:** se incorporó Joaquín Noé Ibáñez Aro (23/06/2004), extremo de 22 años cedido por Independiente Rivadavia; una aparición en Primera y 16 en Reserva. Dorsal 16 confirmado en planilla de partido. Comparte fecha de nacimiento con Luciano Pascual, pero la planilla muestra a ambos en el mismo encuentro.
- **Defensores de Belgrano:** se incorporó Nicolás Morro (29/08/1997), central zurdo, una aparición con Defensores en 2026; dorsal 14 confirmado por Sofascore. Su fractura del 10/07 explica la ausencia posterior.
- Total: 1.025 jugadores; 22 altas acumuladas; 31 identidades corregidas; tres bajas retiradas. Sin integración al runtime.


### Décima tanda — 08/11/2026
- **Central Norte:** Emanuel Bodencer corregido a Érik Maximiliano Bodencer (dorsal 24); Santiago Quiroga corregido a Sergio Alejandro Quiroga Gabutti (MED/MP, dorsal 32).
- **Atlético de Rafaela:** incorporados Matías Morello (10 presencias) y Cristian Gabriel Esparza (debut y lesión en julio; dorsal 11). Morello queda con dorsal 99 provisional.
- Total: 1.027 jugadores; 24 altas acumuladas; 33 identidades corregidas; tres bajas retiradas. Sin integración al runtime.


### Undécima tanda — 08/11/2026
- **Deportivo Madryn:** Carlos Corvalán corregido a Gastón Claudio Corvalán (dorsal 3); Facundo Bersano corregido a Fernando Luis Bersano.
- **Deportivo Morón:** Ezequiel Iñiguez corregido a Emanuel Iñíguez (dorsal 21); Ezequiel Franco a Emiliano Gabriel Franco Pola (dorsal 29); Matías Levato a Mateo Levato (dorsal 70). Se documentan discrepancias de fechas de nacimiento en Levato.
- **Gimnasia de Jujuy:** Agustín Alonso corregido a DEL/EI y dorsal 16.
- Total: 1.027 jugadores; 24 altas acumuladas; 38 identidades corregidas; tres bajas retiradas. Sin integración al runtime.


### Duodécima tanda — 08/11/2026
- **Almagro:** Matías Laba ya estaba cargado; se corrigieron dorsal 16 y estadísticas de 2026 (14 partidos, 598 minutos).
- **Nicolás Molina:** se eliminó la ficha duplicada de Temperley; queda una sola en San Telmo (DOB 28/01/1999, dorsal 9, 30 partidos, 2 goles, 5 asistencias según FootyStats).
- **All Boys:** Gabriel Ramírez ya estaba cargado correctamente; se verificó DOB 29/07/1995 y dorsal 5.
- **Mitre:** Batule y Céliz continúan pendientes; juveniles 2008 sin participación confirmada en Primera Nacional.
- Total: 1.026 jugadores; 24 altas acumuladas; 38 identidades corregidas; cuatro bajas/duplicados retirados (tres bajas confirmadas y un duplicado interclub).
- Sin integración al runtime.


### Decimotercera tanda — 08/11/2026
- Se eliminaron tres duplicados interclub: Mateo Acosta (queda en Estudiantes BA, sale de Ferro), Pío Bonacci (queda en Quilmes, sale de Madryn) y Abel Bustos (queda en Racing Córdoba, sale de Madryn).
- Total: 1.023 jugadores; 24 altas acumuladas; 38 identidades corregidas; siete bajas/duplicados retirados (tres bajas confirmadas y cuatro duplicados interclub).
- Sin integración al runtime.


### Decimocuarta tanda — 08/11/2026
- **Atlanta:** incorporados Abel Francisco Romero (8 partidos, 463 minutos, dorsal 11) y Franco David Cáceres (5 partidos, 100 minutos, dorsal 16), ambos llegados en septiembre para el tramo final de 2026.
- Total: 1.025 jugadores; 26 altas acumuladas; 38 identidades corregidas; cuatro duplicados interclub eliminados y tres bajas confirmadas retiradas.
- Sin integración al runtime.


## Estado actual — decimoquinta tanda — 08/11/2026

La depuración de vigencia alcanza **1026 jugadores** en los 36 clubes. Se agregaron dos jugadores nuevos, se trasladó a Mateo Benegas de Almagro a Ferro, se retiró una ficha duplicada de Gonzalo Emanuel Rodríguez y se corrigieron doce identidades/datos.

- Bloques: 1: 155; 2: 171; 3: 182; 4: 194; 5: 164; 6: 160.
- Altas nuevas: Fabrizio Oviedo y Cristian Nicolás Ortíz.
- Correcciones/traslado: Mateo Benegas, Leandro Fernández, Federico Moreno, Ricardo Garay Lima, Andrés Lioi, Gonzalo Emanuel Rodríguez, Ciro Leineker, Axel Pinto, Sebastián Ramírez, Felipe Cairus Arabeity, Benjamín Facundo Schamine, Diego Francisco Viera Ruiz Díaz y Mateo Gridel.
- Seis CSV con 33 columnas por fila; sin nombres duplicados dentro de un club y fórmula rating_base + ajuste_rating verificada.
- Las medias/atributos nuevos son estimaciones internas; los dorsales sin evidencia son provisionales.
- Pendientes: Damián Arce, Patricio Vidal, Santino Bevilacqua, Federico Batule, Joaquín Céliz; confirmar salida de Miguel Mellado/Valentino Werro.
- Borradores sin integración al runtime. La próxima etapa es la auditoría general de medias y atributos.


## Auditoría general de medias y atributos — 08/11/2026

Primera pasada completada sobre 1.026 jugadores de Primera Nacional. Se corrigieron 654 valores de reflejos de jugadores de campo para respetar el mínimo 15 definido por el motor; no se tocaron medias ni los otros siete atributos. La escala actual promedia 68,42 (rango 56–78), con 88,9% de jugadores entre 64 y 72: falta ampliar la diferenciación individual mediante estadísticas y rendimiento, sin otra suba general automática. Se reforzó `test-plantel-calibration.js` para los conteos actuales, los ocho atributos y la regla de reflejos para Primera Nacional. Informe completo: [auditoría general de medias y atributos](auditoria-vigencia-2026-11-08.md). Sin cambios en runtime.


## Calibración individual — primera tanda — 08/11/2026

Se recalibraron seis medias con estadísticas 2026 verificables (Saccone, Thiago Ocampo, Patricio Moyano, Arón Agüero, Juan Pablo De La Reta y Enzo Cardozo) y se corrigieron los partidos de liga de Mayco Bergia. Promedio general resultante: 68.43. Se conservaron +10 trazables, los atributos dentro de rango y el runtime sin cambios. Ver detalles y fuentes en la sección de auditoría general del informe.


## Calibración individual — segunda tanda — 08/11/2026

Se recalibraron dos medias con evidencia estadística de temporada y se normalizaron sus presencias de Primera Nacional:
- **Renzo Uriburu (San Telmo): 66 → 67.** Se consolidan 32 presencias, 31 titularidades, 2.634 minutos, 0 goles, 1 asistencia y valoración media 6,40. El ajuste es moderado (+1) por continuidad como titular; no se premia sólo el volumen de partidos. Fuentes: https://www.soloascenso.com.ar/perfil/renzo-uriburu/29119 ; https://nofluffpicks.com/es/jugador/944327-renzo-sebastian-uriburu
- **Elías Ocampo (Colegiales): 66 → 67.** 33 partidos, 23 titularidades, 1.963 minutos, 1 gol y 1 asistencia; se conserva el rol MD (interior derecho). Fuentes: https://www.fotmob.com/es/players/1606614/elias-ocampo

En ambos casos se actualizaron `rating`, `rating_base` y los siete atributos de campo en +1; `ajuste_rating` sigue en +10 y `ref = 15`. Se corrigió también el conteo de presencias a 32 para Uriburu y 33 para Ocampo. Promedio recalculado: **68,43**. Validación posterior: 1.026 jugadores, bloques 155/171/182/194/164/160, 33 columnas, fórmula de escala correcta y ningún error en los ocho atributos. Sin cambios en runtime.


### Tercera tanda de calibración individual — 08/11/2026

- **Luis Silba (Deportivo Madryn): 74 → 75.** Se registran 32 partidos, 28 titularidades, 2.440 minutos, 16 goles y 2 asistencias en Primera Nacional 2026. Ajuste moderado de +1 por producción goleadora de élite en la categoría, sin ignorar edad ni volumen de minutos. Fuente: https://www.fotmob.com/es/players/807031/luis-silba
- Se actualizaron `rating`, `rating_base` y los siete atributos de campo en +1; se conserva `ajuste_rating = 10` y `ref = 15`.
- Promedio global recalculado: **68,43**. La validación estructural sigue en 1.026 jugadores y cero errores. Sin integración al runtime.


### Cuarta tanda de calibración individual — 08/11/2026

- **Alejandro Quintana (Atlanta): 72 → 73.** 33 presencias y 31 titularidades según Solo Ascenso; 7 goles. ZeroZero registra 6 goles y 5 asistencias en su corte. Ajuste +1 por continuidad y aporte ofensivo. Fuentes: https://www.soloascenso.com.ar/perfil/alejandro-quintana/6368 ; https://www.ceroacero.es/jugador/alejandro-quintana/122712
- **Ezequiel Aguirre (Defensores de Belgrano): 73 → 74.** 33 partidos, 33 titularidades, 2.611 minutos, 3 goles y 6 asistencias. Ajuste +1 por continuidad y creación ofensiva. Fuente: https://www.fotmob.com/es-419/players/816733/ezequiel-aguirre
- Se actualizaron `rating`, `rating_base` y los siete atributos de campo en +1 en ambas fichas. Promedio global: **68,43**. Validación: 1.026 jugadores, 33 columnas por fila, fórmula +10 correcta y cero errores de atributos/reflejos. Sin integración al runtime.


### Quinta tanda de calibración individual — 08/11/2026

- **Martín Pino (Godoy Cruz): 75 → 77.** 32 partidos, 32 titularidades, 2.742 minutos, 19 goles y 7 asistencias en Primera Nacional 2026. Se aplica +2 para reflejar una temporada de figura y una producción ofensiva muy superior al promedio de la categoría. Fuente: https://www.fotmob.com/es/players/1085220/martin-pino
- Se actualizaron `rating`, `rating_base` y los siete atributos de campo en +2; se mantiene `ajuste_rating = 10` y `ref = 15`.
- Promedio recalculado: **68,44**. Validación estructural completa: 1.026 jugadores, seis bloques correctos, 33 columnas y cero errores. Sin integración al runtime.


## Revisión de distribución tras cinco tandas — 08/11/2026

Se recalculó la distribución de medias sobre los 1.026 jugadores y se contrastaron los 36 promedios de club, las cuatro líneas y todos los subroles contra `ROLE_OFFSETS` de `public/data.js`. Resultado: promedio 68,44; mediana 69; P10 64; P25 67; P75 71; P90 72; rango 56–78. Hay 882 jugadores (86,0%) entre 64 y 72. Promedios por posición: POR 68,47; DEF 68,72; MED 68,13; DEL 68,50. No hay subroles sin perfil ni errores estructurales. La distribución sigue concentrada, por lo que la calibración debe continuar con evidencia individual y sin subas generales.


## Integración completada — 08/11/2026

**CI: success**

La publicación automática terminó correctamente. Resultado final: **66 clubes y 2.039 jugadores** (1.013 de Primera + 1.026 de Primera Nacional). `public/squads-meta.json` confirma cero nombres duplicados, cero dorsales duplicados y cobertura completa de edad, dorsal, nacionalidad y rol específico. Las 920 medias con fuente individual y las 1.119 estimaciones propias permanecen diferenciadas; no se presentan las estimaciones como OVR oficial. Los ocho atributos técnicos se conservan en los CSV; cuando no son manuales, el motor los deriva por perfil, puesto y media.

Se corrigieron los conflictos de dorsales detectados en la revisión final. Los dorsales reasignados internamente siguen identificados como tales y no se anuncian como oficiales. Godoy Cruz se contrastó con la formación de la fecha 36 del 31/10/2026: https://tn.com.ar/deportes/futbol/2026/10/31/godoy-cruz-vs-almirante-brown-en-vivo-por-la-fecha-36-de-la-primera-nacional-hora-donde-ver-y-formaciones/.

Ejecución CI: https://github.com/carp1901/liga-fc1/actions/runs/42448336693


## Pie dominante — 09/11/2026

Los seis bloques tienen el campo pie completo (1.026/1.026). Se conservaron y normalizaron las asignaciones anteriores; para los registros sin fuente individual confiable se aplicó el valor predeterminado autorizado por el usuario según rol_especifico (LI/EI/MI zurdo; LD/ED/MD y resto de roles diestro). Las asignaciones orientativas están documentadas en pies-dominantes-2026.md y no deben confundirse con verificaciones biográficas.
