# Modo historia: planteles

Un CSV por campeonato. `node tools/historico.js` arma `public/historicos/<id>.json` y anota su versión en `public/historicos.js`.

## Reglas
- Ningún nombre inventado: cada fila lleva su fuente.
- Mínimo por club: 16 jugadores y 2 arqueros. Si a un club le falta, el torneo entero no se genera ni se ofrece en el juego.
- Edad y nacionalidad solo si constan (2006 y 2009). En los demás no se muestran.
- `pj` y `goles` son los que figuran en la fuente. En 1997 `pj` queda vacío: solo se vieron las formaciones de algunos partidos.

## Medias (estimación propia, la misma regla para todos)
1. El once titular de cada club apunta a un promedio de 66,5 (último de la tabla) a 77 (campeón), según sus puntos reales.
2. Dentro del club suma quien más jugó (hasta 7 puntos) y quien más goles hizo para su puesto (hasta 6).
3. Las figuras reconocidas (selección, premios, trayectoria) tienen media fija, hasta 90. Para el promedio del equipo cuentan como mucho 83.
4. Límites: 52 a 90.

## Fuentes principales
- 1973 y 1980: historical-lineups.com (Colussi, Guris y Kurhy). Los goles y partidos coinciden con los totales oficiales.
- 1997: pasiongranate.com.ar, historiadelmaspopular.blogspot.com y josecarluccio.blogspot.com.
- 2006 y 2009: statscrew.com; puestos completados con las formaciones de los dos blogs. Tablas: rsssf.org.

## Diferencias con la realidad
- 1973 y 1980 se juegan con 3 puntos por victoria (eran 2).
- El Apertura 2006 lo define la tabla, sin partido desempate.
