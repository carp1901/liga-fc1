import { dbQuery } from "./db.mjs";
import { isOwnerId } from "./chat.mjs";
import { forgetUser } from "./auth.mjs";

// Registro de cuentas y baneo: solo para la cuenta dueña (el control está en worker.mjs). Nunca devuelve contraseñas, sesiones ni IP.
// La tabla cuentas_baneadas (ver store.js) puede no existir todavía: en ese caso la lista funciona igual y el baneo se informa como no disponible.
export const POR_PAGINA = 30;
export const sinTabla = error => error?.code === "42P01" || /relation "?cuentas_baneadas"? does not exist/i.test(String(error?.message || ""));
const SIN_BANEOS = "Los baneos todavía no están disponibles: falta crear la tabla en la base de datos";

const COLS = "SELECT u.id,u.usuario,u.creado,u.ultimo_ingreso,p.club_favorito,(SELECT count(*)::int FROM carreras c WHERE c.usuario_id=u.id) AS torneos";
const FILTRO = " WHERE ($1='' OR u.usuario_lc LIKE '%'||$1||'%')";

export async function listar(env, { q = "", estado = "", pagina = 0 } = {}) {
  const busca = String(q || "").trim().toLowerCase().slice(0, 16).replace(/[\\%_]/g, "\\$&");
  const page = Math.max(0, Math.min(10000, Math.floor(Number(pagina)) || 0));
  const solo = estado === "baneadas";
  const orden = ` ORDER BY u.creado DESC,u.id DESC LIMIT ${POR_PAGINA} OFFSET $2`;
  let rows, total, baneos = true;
  try {
    const cond = FILTRO + (solo ? " AND b.usuario_id IS NOT NULL" : "");
    const from = " FROM usuarios u LEFT JOIN perfiles p ON p.usuario_id=u.id LEFT JOIN cuentas_baneadas b ON b.usuario_id=u.id";
    rows = (await dbQuery(env, COLS + ",b.razon,b.creado AS baneada" + from + cond + orden, [busca, page * POR_PAGINA])).rows;
    total = (await dbQuery(env, "SELECT count(*)::int AS n" + from + cond, [busca])).rows[0]?.n || 0;
  } catch (error) {
    if (!sinTabla(error)) throw error;
    baneos = false;
    if (solo) return { cuentas: [], total: 0, pagina: 0, porPagina: POR_PAGINA, baneos };
    const from = " FROM usuarios u LEFT JOIN perfiles p ON p.usuario_id=u.id";
    rows = (await dbQuery(env, COLS + from + FILTRO + orden, [busca, page * POR_PAGINA])).rows;
    total = (await dbQuery(env, "SELECT count(*)::int AS n" + from + FILTRO, [busca])).rows[0]?.n || 0;
  }
  return {
    cuentas: rows.map(r => ({
      id: r.id, usuario: r.usuario, club: r.club_favorito || null, creada: r.creado, ultimoIngreso: r.ultimo_ingreso || null,
      torneos: Number(r.torneos) || 0, duena: isOwnerId(r.id, env), baneada: r.baneada ? { razon: r.razon, desde: r.baneada } : null
    })),
    total, pagina: page, porPagina: POR_PAGINA, baneos
  };
}

const idValido = v => Number.isInteger(v) && v > 0 && v <= 2147483647;

export async function banear(env, ownerId, { id, razon } = {}) {
  if (!idValido(id)) return { error: "Cuenta inválida" };
  const motivo = String(razon || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  if (motivo.length < 3 || motivo.length > 200) return { error: "Escribí el motivo (entre 3 y 200 caracteres)" };
  if (isOwnerId(id, env) || id === ownerId) return { error: "No se puede banear la cuenta dueña" };
  const user = (await dbQuery(env, "SELECT id,usuario FROM usuarios WHERE id=$1", [id])).rows[0];
  if (!user) return { error: "Esa cuenta no existe" };
  try {
    await dbQuery(env, "INSERT INTO cuentas_baneadas(usuario_id,razon,por_id) VALUES($1,$2,$3) ON CONFLICT (usuario_id) DO UPDATE SET razon=EXCLUDED.razon,por_id=EXCLUDED.por_id", [id, motivo, ownerId]);
  } catch (error) { if (sinTabla(error)) return { error: SIN_BANEOS }; throw error; }
  await dbQuery(env, "DELETE FROM sesiones WHERE usuario_id=$1", [id]);
  forgetUser(id);
  return { ok: 1, usuario: user.usuario };
}

export async function desbanear(env, { id } = {}) {
  if (!idValido(id)) return { error: "Cuenta inválida" };
  try {
    const result = await dbQuery(env, "DELETE FROM cuentas_baneadas WHERE usuario_id=$1", [id]);
    return result.rowCount ? { ok: 1 } : { error: "Esa cuenta no estaba baneada" };
  } catch (error) { if (sinTabla(error)) return { error: SIN_BANEOS }; throw error; }
}
