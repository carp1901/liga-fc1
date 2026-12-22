import { neon } from "@neondatabase/serverless";

// Copia diaria de la base a un segundo proyecto de Neon (secreto DATABASE_URL_RESPALDO). Sirve de respaldo y de plan B:
// si el proyecto principal se acerca al límite gratuito, se intercambian los dos secretos en Cloudflare.
// Es una copia completa, en una sola transacción: o queda igual que la original o queda como estaba.
// Orden: primero las tablas a las que apuntan las demás. Una tabla nueva se agrega acá (tests/cloudflare-worker.test.mjs lo controla).
export const TABLAS = ["usuarios", "sesiones", "perfiles", "carreras", "titulos", "amistades", "chat_mensajes", "chat_reacciones",
  "chat_sanciones", "chat_moderadores", "cuentas_baneadas", "metricas_dia"];
export const CON_ID = ["usuarios", "carreras", "titulos", "amistades", "chat_mensajes"];

const servidor = url => { try { return new URL(url).hostname.replace("-pooler", ""); } catch { return ""; } };

// abrir(url) devuelve { leer(consultas), escribir(consultas) }; los tests pasan uno de mentira.
function abrirNeon(url) {
  const sql = neon(url, { fullResults: true });
  const correr = (consultas, opciones) => sql.transaction(consultas.map(([texto, params]) => sql.query(texto, params || [])), opciones);
  return {
    leer: consultas => correr(consultas, { isolationLevel: "RepeatableRead", readOnly: true }),
    escribir: consultas => correr(consultas)
  };
}

export async function copiar(env, abrir = abrirNeon) {
  const origen = env.DATABASE_URL, destino = env.DATABASE_URL_RESPALDO;
  if (!origen || !destino) return { ok: false, motivo: "falta configurar" };
  if (!servidor(origen) || servidor(origen) === servidor(destino)) return { ok: false, motivo: "origen y destino son la misma base" };
  // Cada tabla viaja como un solo texto JSON armado por la base: el Worker no recorre las filas.
  const datos = await abrir(origen).leer(TABLAS.map(t => [`SELECT count(*)::int AS n, coalesce(json_agg(t), '[]')::text AS filas FROM ${t} t`]));
  const filas = datos.map(r => r.rows[0]);
  if (!Number(filas[0].n)) return { ok: false, motivo: "la base principal no tiene cuentas: no se pisa la copia" };
  const base = abrir(destino);
  await base.escribir([
    [`TRUNCATE ${TABLAS.join(", ")}`],
    ...TABLAS.map((t, i) => [`INSERT INTO ${t} SELECT * FROM json_populate_recordset(NULL::${t}, $1::json)`, [filas[i].filas]]),
    ...CON_ID.map(t => [`SELECT setval(pg_get_serial_sequence('${t}', 'id'), coalesce((SELECT max(id) FROM ${t}), 0) + 1, false)`])
  ]);
  return { ok: true, tablas: TABLAS.length, filas: filas.reduce((a, f) => a + Number(f.n), 0) };
}
