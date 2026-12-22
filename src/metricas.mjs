import { dbQuery } from "./db.mjs";

// Contadores diarios para el panel del dueño (tabla metricas_dia: dia, clave, n).
// CREATE TABLE metricas_dia (dia date NOT NULL, clave text NOT NULL, n integer NOT NULL DEFAULT 0, PRIMARY KEY (dia, clave));
// Nunca guardan datos de jugadores: solo cantidades por día (hora argentina).
export const CLAVES = ["partidos", "torneos", "manoamano", "errores", "respaldo"];
export const hoyAR = (t = Date.now()) => new Date(t - 3 * 3600e3).toISOString().slice(0, 10);

export async function sumar(env, valores) {
  const keys = Object.keys(valores || {}).filter(k => CLAVES.includes(k) && valores[k] > 0);
  if (!keys.length || !(env.DATABASE_URL || env.__DB_QUERY__)) return;
  const params = [hoyAR()];
  const rows = keys.map(k => { params.push(k, Math.round(valores[k])); return `($1,$${params.length - 1},$${params.length})`; });
  await dbQuery(env, `INSERT INTO metricas_dia (dia, clave, n) VALUES ${rows.join(",")} ON CONFLICT (dia, clave) DO UPDATE SET n = metricas_dia.n + EXCLUDED.n`, params);
}

// Junta los conteos en memoria y los escribe juntos (una consulta por fecha jugada, no por partido).
export class Contador {
  constructor(env) { this.env = env; this.pend = {}; }
  add(clave, n = 1) { if (n > 0) this.pend[clave] = (this.pend[clave] || 0) + n; }
  flush(waitUntil) {
    const valores = this.pend;
    if (!Object.keys(valores).length) return null;
    this.pend = {};
    const job = sumar(this.env, valores).catch(error => console.error("Metrics write failed:", error?.message || error));
    if (waitUntil) waitUntil(job);
    return job;
  }
}

export async function resumen(env, dias = 14) {
  const d = Math.max(1, Math.min(60, dias | 0));
  const desde = hoyAR(Date.now() - (d - 1) * 86400e3);
  const m = await dbQuery(env, "SELECT to_char(dia,'YYYY-MM-DD') AS dia, clave, n FROM metricas_dia WHERE dia >= $1::date", [desde]);
  const u = await dbQuery(env, "SELECT to_char((creado AT TIME ZONE 'America/Argentina/Buenos_Aires')::date,'YYYY-MM-DD') AS dia, count(*)::int AS n FROM usuarios WHERE (creado AT TIME ZONE 'America/Argentina/Buenos_Aires')::date >= $1::date GROUP BY 1", [desde]);
  const t = await dbQuery(env, "SELECT count(*)::int AS n FROM usuarios", []);
  const out = [];
  for (let i = 0; i < d; i++) {
    const dia = hoyAR(Date.now() - i * 86400e3), fila = { dia, cuentas: 0 };
    CLAVES.forEach(k => { fila[k] = 0; });
    out.push(fila);
  }
  const byDay = new Map(out.map(f => [f.dia, f]));
  for (const r of m.rows) { const f = byDay.get(r.dia); if (f && CLAVES.includes(r.clave)) f[r.clave] = Number(r.n) || 0; }
  for (const r of u.rows) { const f = byDay.get(r.dia); if (f) f.cuentas = Number(r.n) || 0; }
  return { dias: out, cuentasTotales: Number(t.rows[0]?.n) || 0 };
}
