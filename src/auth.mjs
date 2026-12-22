import { dbQuery } from "./db.mjs";

const USER_RE = /^[A-Za-z0-9_.-]{3,16}$/;
const RESERVED = /^(admin|administrador|invitado|guest|cpu|anonimo|sistema|ligafc)$/i;
const SESSION_DAYS = 90;
const PBKDF2_ITERATIONS = 100000;
const encoder = new TextEncoder();
const USER_CACHE = new Map();
export const USER_CACHE_MAX = 5000;

function bytesToHex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}
function hexToBytes(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return new Uint8Array();
  return Uint8Array.from(value.match(/.{2}/g), byte => parseInt(byte, 16));
}
function randomHex(size) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}
async function sha256(value) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(String(value)))));
}
async function derivePassword(password, salt, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(hash)}`;
}
async function verifyPassword(password, encoded) {
  const [algorithm, roundsText, saltText, hashText] = String(encoded || "").split("$");
  const rounds = Number(roundsText);
  if (algorithm !== "pbkdf2" || !Number.isInteger(rounds) || rounds < 100000 || rounds > 100000
      || !saltText || !hashText) {
    // Same-cost dummy derivation for unknown users or malformed stored hashes.
    const dummy = await derivePassword(password, new Uint8Array(16));
    return constantTimeEqual(dummy, new Uint8Array(32)) && false;
  }
  const actual = await derivePassword(password, hexToBytes(saltText), rounds);
  return constantTimeEqual(actual, hexToBytes(hashText));
}
// Código de recuperación: 12 caracteres al azar (sin 0/O ni 1/I/L), unos 59 bits. Se muestra una sola vez y en la base queda solo el hash.
const REC_ABC = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newRecoveryCode() {
  let out = "";
  while (out.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && out.length < 12) out += REC_ABC[b % 31];
  return out.replace(/(.{4})(?=.)/g, "$1-");
}
const recHash = code => sha256("rec:" + String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));

async function createSession(env, userId) {
  const token = randomHex(32);
  await dbQuery(env,
    "INSERT INTO sesiones(token_hash, usuario_id, vence) VALUES($1,$2,$3)",
    [await sha256(token), userId, new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()]
  );
  return token;
}

export async function register(env, username, password) {
  const usuario = String(username || "").trim();
  const clave = String(password || "");
  if (!USER_RE.test(usuario)) return { error: "El usuario debe tener entre 3 y 16 caracteres: letras, números, _ . -" };
  if (RESERVED.test(usuario)) return { error: "Ese nombre está reservado; elegí otro" };
  if (clave.length < 6 || clave.length > 72) return { error: "La contraseña debe tener entre 6 y 72 caracteres" };

  const encoded = await hashPassword(clave), codigo = newRecoveryCode();
  const result = await dbQuery(env,
    "INSERT INTO usuarios(usuario, usuario_lc, pass_hash, rec_hash) VALUES($1,$2,$3,$4) ON CONFLICT (usuario_lc) DO NOTHING RETURNING id, usuario",
    [usuario, usuario.toLowerCase(), encoded, await recHash(codigo)]
  );
  const user = result.rows[0];
  if (!user) return { error: "Ese usuario ya existe" };
  return { token: await createSession(env, user.id), usuario: user.usuario, codigo };
}

// Contraseña nueva con el código de recuperación. El código sirve una sola vez: se cambia por otro en la misma consulta y se cierran las sesiones abiertas.
export async function recover(env, username, code, password) {
  const clave = String(password || ""), limpio = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clave.length < 6 || clave.length > 72) return { error: "La contraseña debe tener entre 6 y 72 caracteres" };
  if (limpio.length !== 12) return { error: "Usuario o código incorrectos" };
  const encoded = await hashPassword(clave), codigo = newRecoveryCode();
  const result = await dbQuery(env,
    "UPDATE usuarios SET pass_hash=$3, rec_hash=$4, ultimo_ingreso=now() WHERE usuario_lc=$1 AND rec_hash=$2 RETURNING id, usuario",
    [String(username || "").trim().toLowerCase(), await recHash(limpio), encoded, await recHash(codigo)]
  );
  const user = result.rows[0];
  if (!user) return { error: "Usuario o código incorrectos" };
  await dbQuery(env, "DELETE FROM sesiones WHERE usuario_id=$1", [user.id]);
  forgetUser(user.id);
  // Una cuenta suspendida tampoco entra por acá (mismo orden que en login: primero la sesión, después el baneo).
  const token = await createSession(env, user.id), ban = await banOf(env, user.id);
  if (ban) {
    await dbQuery(env, "DELETE FROM sesiones WHERE usuario_id=$1", [user.id]);
    return { error: "Esta cuenta está suspendida. Motivo: " + ban.razon, baneada: true };
  }
  return { token, usuario: user.usuario, codigo };
}

// Código nuevo para una cuenta con la sesión abierta (las creadas antes de que existiera, o si lo perdió). Pide la contraseña.
export async function renewRecoveryCode(env, userId, password) {
  const result = await dbQuery(env, "SELECT id, usuario, pass_hash FROM usuarios WHERE id=$1", [userId]);
  const user = result.rows[0], valid = await verifyPassword(String(password || ""), user ? user.pass_hash : "");
  if (!user || !valid) return { error: "Contraseña incorrecta" };
  const codigo = newRecoveryCode();
  await dbQuery(env, "UPDATE usuarios SET rec_hash=$2 WHERE id=$1", [user.id, await recHash(codigo)]);
  return { codigo };
}

export async function login(env, username, password) {
  const usuario = String(username || "").trim();
  const clave = String(password || "");
  const result = await dbQuery(env,
    "SELECT id, usuario, pass_hash FROM usuarios WHERE usuario_lc=$1",
    [usuario.toLowerCase()]
  );
  const user = result.rows[0];
  const valid = await verifyPassword(clave, user ? user.pass_hash : "");
  if (!user || !valid) return { error: "Usuario o contraseña incorrectos" };

  // La sesión se crea antes de mirar el baneo: si la cuenta se banea justo en el medio, o se borra acá o la borra el baneo.
  const token = await createSession(env, user.id);
  const ban = await banOf(env, user.id);
  if (ban) {
    await dbQuery(env, "DELETE FROM sesiones WHERE usuario_id=$1", [user.id]);
    return { error: "Esta cuenta está suspendida. Motivo: " + ban.razon, baneada: true };
  }
  await dbQuery(env, "UPDATE usuarios SET ultimo_ingreso=now() WHERE id=$1", [user.id]);
  await dbQuery(env, "DELETE FROM sesiones WHERE vence<now()", []);
  return { token, usuario: user.usuario };
}

// Cuenta baneada (cuentas.mjs). Si la tabla todavía no existe, nadie está baneado y el ingreso sigue igual.
async function banOf(env, userId) {
  try {
    return (await dbQuery(env, "SELECT razon FROM cuentas_baneadas WHERE usuario_id=$1", [userId])).rows[0] || null;
  } catch (error) {
    if (error?.code === "42P01" || /relation "?cuentas_baneadas"? does not exist/i.test(String(error?.message || ""))) return null;
    throw error;
  }
}
// Olvida las sesiones en caché de una cuenta (baneo o borrado). En otras instancias del Worker el caché vence solo en 30 s.
export function forgetUser(userId) {
  for (const [hash, cached] of USER_CACHE) if (cached.id === userId) USER_CACHE.delete(hash);
}

export async function userByToken(env, token) {
  if (typeof token !== "string" || !token || token.length > 128) return null;
  const hash = await sha256(token);
  const cached = USER_CACHE.get(hash);
  if (cached && cached.expires > Date.now()) return { id: cached.id, usuario: cached.usuario };

  const result = await dbQuery(env,
    "SELECT u.id, u.usuario FROM sesiones s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=$1 AND s.vence>now()",
    [hash]
  );
  const user = result.rows[0];
  if (!user) {
    USER_CACHE.delete(hash);
    return null;
  }
  // REN-07: el caché de sesiones se purga (vencidas) y tiene tope, para que no crezca sin límite en una instancia larga.
  if (USER_CACHE.size >= USER_CACHE_MAX) {
    const now = Date.now();
    for (const [key, entry] of USER_CACHE) if (entry.expires <= now) USER_CACHE.delete(key);
    while (USER_CACHE.size >= USER_CACHE_MAX) USER_CACHE.delete(USER_CACHE.keys().next().value);
  }
  USER_CACHE.set(hash, { id: user.id, usuario: user.usuario, expires: Date.now() + 30000 });
  return { id: user.id, usuario: user.usuario };
}

export async function logout(env, token) {
  if (typeof token !== "string" || !token || token.length > 128) return;
  const hash = await sha256(token);
  USER_CACHE.delete(hash);
  await dbQuery(env, "DELETE FROM sesiones WHERE token_hash=$1", [hash]);
}

export function tokenFromRequest(request, body) {
  const header = String(request.headers.get("authorization") || "");
  return header.startsWith("Bearer ") ? header.slice(7).trim() : String(body?.tok || "");
}

// Borrado de cuenta pedido por el propio usuario (política de privacidad): confirma con la contraseña.
// Las tablas que referencian usuarios se borran en cascada (sesiones, perfil, carreras, amistades, reacciones, sanciones,
// moderación); los mensajes del chat quedaban con usuario_id NULL y el nombre a la vista, así que se borran explícitamente,
// y en los títulos públicos el técnico pasa a «Cuenta eliminada».
export const DELETED_DT = "Cuenta eliminada";
export async function deleteAccount(env, userId, password) {
  const result = await dbQuery(env, "SELECT id, usuario, pass_hash FROM usuarios WHERE id=$1", [userId]);
  const user = result.rows[0];
  const valid = await verifyPassword(String(password || ""), user ? user.pass_hash : "");
  if (!user || !valid) return { error: "Contraseña incorrecta" };
  await dbQuery(env, "DELETE FROM chat_mensajes WHERE usuario_id=$1", [user.id]);
  await dbQuery(env, "UPDATE titulos SET dt=$2 WHERE dt=$1", [user.usuario, DELETED_DT]);
  await dbQuery(env, "DELETE FROM usuarios WHERE id=$1", [user.id]);
  forgetUser(user.id);
  return { ok: 1 };
}
