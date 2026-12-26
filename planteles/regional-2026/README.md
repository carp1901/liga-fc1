# Torneo Regional Federal Amateur 2026: los 245 clubes

`clubes.csv` tiene a todos los participantes por región. Lista: https://es.wikipedia.org/wiki/Torneo_Regional_Federal_Amateur_2026 (consultado: 2026-12-26). `node tools/regional-a-data.js` lo pasa a `public/data.js`.

## Planteles
| `plantel` | Clubes | Qué es |
|---|---|---|
| ya en el juego | 15 | Tenían ficha y plantel propio |
| publicado | 9 | `planteles/borradores/regional-2026/completo.csv` |
| genérico | 221 | Sin plantel publicado: 18 jugadores inventados por el juego (`genRA` en `data.js`), con inicial y apellido, sin edad. La pantalla lo aclara al pie de la lista de clubes |

- **Los 9 publicados**: Escorpión y Paraná (SN), por crónicas de noviembre y diciembre de 2026; Talleres (Perico), Boxing Club, La Amistad, Ferro (GP), Central Argentino, Ben Hur y Guaraní A. Franco, por las planillas de Soloascenso de enero y febrero de 2026, que son de la edición anterior.
- Quien ya figura en un plantel más nuevo del juego (mismo nombre y edad) no se repite acá: Huichulef, Vallejo y Coria (Talleres); Kostelak y Quiroz (Boxing); Facundo Quiroga (Ferro); Astrada, López Alba y Jiménez (Ben Hur); Galván (Guaraní).
- Si un plantel publicado queda corto, el juego lo completa con genéricos hasta tener 16 jugadores, dos arqueros, cinco defensores, cinco volantes y tres delanteros.
- Medias: estimación propia. Publicados, titular 47, suplente 44, otra presencia 43. Genéricos, de 38 a 46.

## Dos clubes de la edición anterior
No jugaron la edición 2026: están en su copa regional y no en estos 245. Van en `completo.csv` y con la misma regla.
- **Estudiantes (San Luis)**, en la Copa de Cuyo: planillas del 1/2 y del 7/2/2026. No se repiten Caro, Rosales, Brayam, Ezequiel ni Alexis Sosa, que figuran en planteles más nuevos. Pidió un lugar en el Argentino del Interior 2027; todavía no está otorgado.
- **9 de Julio (Morteros)**, en la Copa Córdoba: la formación del 25/1/2026 (https://www.ascensodelinterior.com.ar/noticias/35707/). Torres (Sol de Mayo) y Blangetti (Argentino de Monte Maíz) coinciden solo en el nombre y se dejan en los dos.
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
- **Adaptación del juego:** los otros 48. Primero, los que pidieron su plaza según la prensa; donde faltaban, los que más lejos llegaron en el Regional 2026. No había lista oficial al armarlo.
- **También adaptación:** la fase final (los dos primeros de cada región a octavos, los cuatro que ganan cuartos suben), los 4 descensos del Federal A (los 2 últimos de cada grupo de la Reválida) y el tamaño de los grupos del Regional (4 o 5 clubes de la misma región, 8 o 16 clasificados, llave a ida y vuelta y ascenso de los dos finalistas).
