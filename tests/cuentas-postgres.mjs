// Registro de cuentas y baneo contra un Postgres de verdad y descartable, con el esquema completo de store.js (nunca producción).
// PG_TEST_URL=postgres://…@localhost/… node tests/cuentas-postgres.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pg from "pg";
import worker from "../src/worker.mjs";

const url = new URL(process.env.PG_TEST_URL || "http://falta");
if (!/^postgres/.test(url.protocol) || !["localhost", "127.0.0.1"].includes(url.hostname)) { console.error("PG_TEST_URL tiene que ser un Postgres local"); process.exit(2); }
const pool = new pg.Pool({ connectionString: url.href });
const SCHEMA = readFileSync(new URL("../store.js", import.meta.url), "utf8").match(/const SCHEMA=`([\s\S]*?)`/)[1];
await pool.query(SCHEMA);
const env = { CHAT_OWNER_ID: "0", __DB_QUERY__: async (sql, params) => { const r = await pool.query(sql, params); return { rows: r.rows, rowCount: r.rowCount }; } };
const pide = (ruta, { token, body } = {}) => worker.fetch(new Request("https://game.test/api/" + ruta, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), env).then(async r => ({ s: r.status, j: await r.json() }));
const ok = m => console.log("OK  " + m);
try {
  await pool.query("TRUNCATE usuarios RESTART IDENTITY CASCADE");
  const clave = "clave-segura-123", alta = u => pide("auth/registro", { body: { usuario: u, clave } });
  const duena = (await alta("Duena")).j; env.CHAT_OWNER_ID = String((await pool.query("SELECT id FROM usuarios")).rows[0].id);
  const mala = (await alta("Mala_Onda")).j; await alta("MalaXOnda");
  await pool.query("INSERT INTO usuarios(usuario,usuario_lc,pass_hash,creado) SELECT 'jug'||g,'jug'||g,'x',now()-g*interval '1 day' FROM generate_series(1,40) g");
  const id = (await pool.query("SELECT id FROM usuarios WHERE usuario='Mala_Onda'")).rows[0].id;
  await pool.query("INSERT INTO perfiles(usuario_id,club_favorito) VALUES($1,'boca')", [id]);
  await pool.query("INSERT INTO carreras(usuario_id,torneo_id,club,modalidad) VALUES($1,'t1','boca','offline'),($1,'t2','boca','offline')", [id]);
  const lista = q => pide("admin/cuentas?" + q, { token: duena.token }).then(r => { assert.equal(r.s, 200); return r.j; });
  let d = await lista(""), d2 = await lista("pagina=1");
  assert.deepEqual([d.total, d.cuentas.length, d2.cuentas.length, d.baneos], [43, 30, 13, true]);
  assert.equal(new Set([...d.cuentas, ...d2.cuentas].map(c => c.id)).size, 43); ok("lista por páginas, de la más nueva a la más vieja, sin repetir");
  d = await lista("q=MALA_"); assert.deepEqual([d.total, d.cuentas[0].usuario, d.cuentas[0].club, d.cuentas[0].torneos], [1, "Mala_Onda", "boca", 2]); ok("búsqueda literal (el guion bajo no es comodín), con club y torneos");
  assert.equal((await lista("q=%25")).total, 0);
  assert.equal((await pide("admin/banear", { token: duena.token, body: { id, razon: "Nombre ofensivo" } })).s, 200);
  assert.equal((await pide("auth/yo", { token: mala.token })).s, 401);
  const no = await pide("auth/login", { body: { usuario: "mala_onda", clave } }); assert.equal(no.s, 403); assert.match(no.j.error, /Nombre ofensivo/); ok("baneada: sin sesión y sin poder entrar, con el motivo a la vista");
  assert.equal((await pool.query("SELECT count(*)::int n FROM sesiones WHERE usuario_id=$1", [id])).rows[0].n, 0);
  assert.equal((await pide("admin/banear", { token: duena.token, body: { id, razon: "Trampas" } })).s, 200);
  d = await lista("estado=baneadas"); assert.deepEqual([d.total, d.cuentas[0].baneada.razon], [1, "Trampas"]); ok("filtro de baneadas y cambio de motivo");
  assert.equal((await pool.query("SELECT count(*)::int n FROM carreras WHERE usuario_id=$1", [id])).rows[0].n, 2);
  assert.equal((await pide("admin/desbanear", { token: duena.token, body: { id } })).s, 200);
  assert.equal((await pide("auth/login", { body: { usuario: "Mala_Onda", clave } })).s, 200); ok("desbaneada: vuelve a entrar y conserva todo");
  await pool.query("DROP TABLE cuentas_baneadas");
  assert.equal((await pide("auth/login", { body: { usuario: "Mala_Onda", clave } })).s, 200);
  d = await lista(""); assert.deepEqual([d.total, d.baneos], [43, false]); ok("sin la tabla: ingreso y lista siguen funcionando");
  await pool.query(SCHEMA); console.log("Todo OK");
} catch (e) { console.error("FALLA", e); process.exitCode = 1; } finally { await pool.end(); }
