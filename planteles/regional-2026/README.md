# Torneo Regional Federal Amateur 2026: 230 clubes

`clubes.csv` tiene a los participantes por región y zona. Lista: https://es.wikipedia.org/wiki/Torneo_Regional_Federal_Amateur_2026 (consultado: 2026-12-26). `node tools/regional-a-data.js` lo pasa a `public/data.js`.

- La edición tuvo 245 clubes. Por pedido del dueño, en el juego:
  - No está **Estrella del Sur**: juega la Primera C.
  - No están los cuatro que ascendieron al Federal A 2027: Altos Hornos Zapla, Juventud Unida (Gualeguaychú), Pacífico (General Alvear) y Huracán (Ingeniero White). Siguen en la copa de su zona.
  - No están los 12 que juegan el Argentino del Interior 2027, para que ningún club se repita entre los dos torneos: Alianza (Cutral Có), Laishí, Mascherano, Villa Cubas, General Paz Juniors, Racing (Olavarría), Colón (San Justo), Concepción FC, Huracán (Goya), Desamparados, Escorpión y Paraná (San Nicolás).
  - Se suman **Estudiantes (San Luis)** (Cuyo, Zona 5) y **9 de Julio (Morteros)** (Centro, Zona 10), que jugaron la edición anterior.
- `zona`: la de la edición. Coinciden la lista de arriba y el fixture https://www.ascensodelinterior.com.ar/noticias/36626/. Única excepción: sin Laishí, la Zona 1 del Litoral Norte quedaba con un solo club; Libertad (Clorinda) pasa a la de los otros formoseños y las demás se corren un número.

## Formato real
Está en `REGQ` y `regionalReal` (`public/engine.js`); lo prueba `test-regional-real.js`.
- Zonas a ida y vuelta, llave de la región a ida y vuelta con penales, y final por el ascenso a partido único en cancha neutral. Cruces de la final: Bonaerense Pampeana Sur - Patagónica, Centro - Norte, Cuyo - Bonaerense Pampeana Norte y Litoral Norte - Litoral Sur. Ascienden los cuatro ganadores.
- Pasan tantos clubes por región como en la edición: 16 a la segunda ronda en Norte y los dos Litorales; 12 directo a la tercera y 8 a la segunda en Centro y Bonaerense Pampeana Norte; 4 y 8 en Cuyo y Bonaerense Pampeana Sur; 10 y 12 en la Patagónica.
- **Criterio propio**: algunas zonas quedaron con menos clubes que en la edición, así que los lugares se completan por posición y tamaño de la zona (los segundos de zona de 4 antes que los de zona de 3, y así). De una zona de dos clubes pasa solo el ganador.
- **Criterio propio**: el Consejo Federal arma los cruces por cercanía, sin una regla publicada. En el juego, los mejores enfrentan a los peores, entre zonas vecinas y sin repetir rival de zona en el primer cruce.
- Solo se juega la región del club elegido; las otras siete se resuelven al azar según la fuerza de cada club.

## Copa de cada club
Todos están además en la copa barrial o regional de su zona (`data.js`, después de `CUPS`): por provincia y, en el Gran Buenos Aires, por ciudad. La Pampa va con la Copa Bonaerense, como en la región Bonaerense Pampeana del torneo.

## Planteles
| `plantel` | Clubes | Qué es |
|---|---|---|
| publicado | 9 | `planteles/borradores/regional-2026/completo.csv` |
| genérico | 221 | Sin plantel publicado: 18 jugadores inventados por el juego (`genRA` en `data.js`), con inicial y apellido, sin edad. La pantalla lo aclara al pie de la lista de clubes |

- **Los 9 publicados**: Estudiantes (San Luis) y 9 de Julio (Morteros), abajo; Talleres (Perico), Boxing Club, La Amistad, Ferro (GP), Central Argentino, Ben Hur y Guaraní A. Franco, por las planillas de Soloascenso de enero y febrero de 2026, que son de la edición anterior. Escorpión y Paraná (SN), del Argentino del Interior, también tienen el suyo: crónicas de noviembre y diciembre de 2026.
- Quien ya figura en un plantel más nuevo del juego (mismo nombre y edad) no se repite acá: Huichulef, Vallejo y Coria (Talleres); Kostelak y Quiroz (Boxing); Facundo Quiroga (Ferro); Astrada, López Alba y Jiménez (Ben Hur); Galván (Guaraní).
- Si un plantel publicado queda corto, el juego lo completa con genéricos hasta tener 16 jugadores, dos arqueros, cinco defensores, cinco volantes y tres delanteros.
- Medias: estimación propia. Publicados, titular 47, suplente 44, otra presencia 43. Genéricos, de 38 a 46.

## Dos clubes de la edición anterior
No jugaron la edición 2026; están por pedido del dueño. Van en `completo.csv` y con la misma regla.
- **Estudiantes (San Luis)**: planillas del 1/2 y del 7/2/2026. No se repiten Caro, Rosales, Brayam, Ezequiel ni Alexis Sosa, que figuran en planteles más nuevos. Pidió un lugar en el Argentino del Interior 2027; todavía no está otorgado.
- **9 de Julio (Morteros)**: la formación del 25/1/2026 (https://www.ascensodelinterior.com.ar/noticias/35707/). Torres (Sol de Mayo) y Blangetti (Argentino de Monte Maíz) coinciden solo en el nombre y se dejan en los dos.
- **Argentino del Interior 2027**: al 26/12/2026 hay 16 plazas aseguradas y son las 16 del juego. Fuente: https://www.ascensodelinterior.com.ar/noticias/37137/

## Escudos y colores
- `escudo` = propio: sale de la ficha del club en Soloascenso, y los dos colores salen del escudo.
- También propio, sumados el 26/12/2026 y verificados por club y ciudad (ya no falta ninguno):
  - Base de Datos del Fútbol Argentino (bdfa.com.ar): 25 de Mayo (TRH), Alianza Futbolística, At. Alderetes, Def. Valeria del Mar, El Fortín, Independiente (SC) y San Martín (Bañado).
  - Transfermarkt: As. Cristiana (JI), Canalense, Ciclón Racing, La Fraternidad, Palmira, SOMRA, Sp. Baradero y Sp. Suardi.
  - Wikimedia Commons: Argentino (MJ), Belgrano (Paraná), Est. Experimental y Quilmes (MdP).
  - Sortitoutsi (base de clubes de Football Manager, sortitoutsi.net): 47 más. Se tomó la ficha que coincide en club y ciudad, y se controló con el texto del escudo cuando lo tiene.
    - Independencia (SP) y Social Ascensión no dicen la ciudad: se confirmaron con la ficha de Interior Futbolero. El de Talleres (NE) era de otro club y se cambió.
    - Descartado: Darwin (la ficha es de un club de Ecuador).
  - FootyStats (footystats.org): 11 de Febrero, Barrio Obrero, Estrellas de Laishí, Libertad (Metán), Los Verdes, San Jorge (SdE), San Martín (RG) y SETIA.
  - Once Patagónico (oncepatagonico.com.ar): Chimpay, Darwin, Dep. Roca (Rawson), Estrella Austral, Rada Tilly, Río Mayo y Santa Cruz FC.
  - Interior Futbolero (interiorfutbolero.com.ar): Atl. Trancas, Atl. Vialidad, Dep. Tricolor, FC Trenque Lauquen, Juventus (Humahuaca), Martínez Moreno, Ministerio, Recreativo (CdA), San Luis (LP), San Martín (Chac.), Sarmiento (VD), Sauce, Talleres (NE) y Unión y Fuerza (Mag).
    - Con otro nombre en la ficha: Trancas («Deportivo Trancas», el único de Trancas en el torneo), Sarmiento («Villa Sarmiento», el único de la Liga Dolorense) y FC Trenque Lauquen («Team Sport TL», su apodo en la prensa).
  - Dep. Roca (General Roca): versión más nítida del mismo escudo, enviada por el dueño del juego.
    - El de Los Verdes dice «Futbol Verde»: la ficha es la del club que jugó con Unión Santiago el 25 y el 31/10/2026, el de El Mojón.
- `escudo` = genérico: no se encontró. El juego dibuja uno y los colores son inventados. Hoy no hay ninguno.

## Argentino del Interior y Regional en el modo carrera (26/12/2026)

Los 64 participantes por región están en `INT27` (`public/data.js`) y las reglas en `public/engine.js` (`catsInter`, `zonInter`, `zonReg`, `interClose`).

- **Anunciado para 2027:** 64 clubes en 8 regiones de 8, todos contra todos y playoffs, ascensos al Federal A y 16 descensos al Regional ([Wikipedia](https://es.wikipedia.org/wiki/Torneo_Argentino_del_Interior), [Ascenso del Interior](https://www.ascensodelinterior.com.ar/noticias/36991/torneo-argentino-del-interior-2027:-listado-de-equipos-participantes-hasta-el-momento)).
- **Con lugar asegurado (16):** los 12 ascendidos del Regional 2026 y los 4 descendidos del Federal A.
- **Adaptación del juego:** los otros 48. Primero, los que pidieron su plaza según la prensa; donde faltaban, los que más lejos llegaron en el Regional 2026. No había lista oficial al armarlo. Estudiantes (San Luis), que pidió su plaza, juega el Regional por pedido del dueño; su lugar es de Goudge, que llegó a la tercera ronda de Cuyo.
- **También adaptación:** la fase final (los dos primeros de cada región a octavos, los cuatro que ganan cuartos suben), los 4 descensos del Federal A (los 2 últimos de cada grupo de la Reválida) y el tamaño de los grupos del Regional (4 o 5 clubes de la misma región, 8 o 16 clasificados, llave a ida y vuelta y ascenso de los dos finalistas).
