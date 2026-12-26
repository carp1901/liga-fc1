import Engine from "../public/engine.js";
import Data from "../public/data.js";
import Desafio from "../public/desafio.js";
import Logros from "../shared/logros.js";
import DTP from "../public/dt.js";
import Ranking from "../shared/ranking.js";
import Sim2D from "../public/sim2d.js";
import * as Auth from "./auth.mjs";
import { dbQuery } from "./db.mjs";
import * as Social from "./social.mjs";
import * as Chat from "./chat.mjs";
import * as Careers from "./careers.mjs";
import * as Metricas from "./metricas.mjs";
import * as Cuentas from "./cuentas.mjs";
import * as Respaldo from "./respaldo.mjs";
import { ChatHub } from "./chat-hub.mjs";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};
const ROOM_RE = /^[a-z0-9]{3,12}$/i;

Engine.CFG.externalClock = true;
Engine.CFG.offline = false;
// 2D sin pantalla en el servidor (faltas, córners, ataques y remates salen de ahí en salas online con humanos).
// APAGADO por defecto: solo se activa con la variable SERVER_2D="1". Cualquier otro valor (o ninguno) usa el motor clásico.
export function server2dEnabled(env) {
  return String(env && env.SERVER_2D != null ? env.SERVER_2D : "").trim() === "1";
}
export function applyServer2d(env) {
  Engine.CFG.auth2dServer = server2dEnabled(env);
  // Tope de partidos con 2D por alarma: SERVER_2D_MAX (16 con el plan pago); si falta, 2, que es lo que entra en el plan gratis (10 ms de CPU).
  const max = Number(env && env.SERVER_2D_MAX);
  Engine.CFG.srvMax = Number.isFinite(max) && max >= 1 ? Math.floor(max) : 2;
  // Las salas aleatorias comparten un solo Durable Object (un mismo reloj): entre todas nunca pasan de 8, aunque el tope por sala sea mayor.
  Engine.CFG.srvMaxR = Math.min(Engine.CFG.srvMax, 8);
  return Engine.CFG.auth2dServer;
}
Engine.CFG.Sim = Sim2D.Sim;
Engine.CFG.auth2dServer = false;

const AUTH_ATTEMPTS = new Map();
const ROOM_CREATE_MAX = 20; // salas privadas por IP y por hora (mismo tope que server.js)
const CHAT_SEND_TIMES = new Map();
let authSweepCount = 0;
function allowAuthAttempt(key, limit, windowMs = 60 * 60 * 1000) {
  const now = Date.now();
  if (++authSweepCount % 256 === 0) {
    for (const [storedKey, values] of AUTH_ATTEMPTS) {
      const active = values.filter(time => now - time < windowMs);
      if (active.length) AUTH_ATTEMPTS.set(storedKey, active);
      else AUTH_ATTEMPTS.delete(storedKey);
    }
  }
  const recent = (AUTH_ATTEMPTS.get(key) || []).filter(time => now - time < windowMs);
  if (recent.length >= limit) {
    AUTH_ATTEMPTS.set(key, recent);
    return false;
  }
  recent.push(now);
  AUTH_ATTEMPTS.set(key, recent);
  return true;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}
function validRoomId(value) {
  return ROOM_RE.test(value || "");
}
export function deltaSender(controller) { // exportada para tools/medir-sse.mjs
  let previous = null;
  let sent = 0;
  const encoder = new TextEncoder();
  const isObject = value => value !== null && typeof value === "object";
  function diff(a, b, path, sets, deletes) {
    if (Object.is(a, b)) return;
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      for (let i = 0; i < b.length; i++) diff(a[i], b[i], path.concat(i), sets, deletes);
      return;
    }
    if (isObject(a) && isObject(b) && !Array.isArray(a) && !Array.isArray(b)) {
      for (const key of Object.keys(a)) {
        if (!Object.prototype.hasOwnProperty.call(b, key)) deletes.push(path.concat(key));
      }
      for (const key of Object.keys(b)) {
        if (!Object.prototype.hasOwnProperty.call(a, key)) sets.push([path.concat(key), b[key]]);
        else diff(a[key], b[key], path.concat(key), sets, deletes);
      }
      return;
    }
    sets.push([path, b]);
  }
  return value => {
    const snapshot = JSON.parse(JSON.stringify(value));
    if (!previous || ++sent % 30 === 0) {
      controller.enqueue(encoder.encode("data:" + JSON.stringify({ __cf: "full", v: snapshot }) + "\n\n"));
      previous = snapshot;
      return;
    }
    const sets = [];
    const deletes = [];
    diff(previous, snapshot, [], sets, deletes);
    if (sets.length || deletes.length) {
      const patch = JSON.stringify({ __cf: "patch", u: sets, d: deletes });
      const full = JSON.stringify({ __cf: "full", v: snapshot });
      controller.enqueue(encoder.encode("data:" + (patch.length < full.length ? patch : full) + "\n\n"));
    }
    previous = snapshot;
  };
}
function addCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET,POST,OPTIONS");
  headers.set("access-control-allow-headers", "Content-Type,Authorization");
  headers.set("access-control-max-age", "86400");
  headers.append("vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
// Tope de tamaño (SRV-11): el pedido más grande del juego no llega a 4 KB. Se corta mientras se lee, sin confiar en content-length.
const BODY_MAX = 16 * 1024;
async function readJson(request) {
  try {
    if (Number(request.headers.get("content-length")) > BODY_MAX || !request.body) return null;
    const reader = request.body.getReader(), decoder = new TextDecoder();
    let size = 0, text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > BODY_MAX) { reader.cancel().catch(() => {}); return null; }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch { return null; }
}

export default {
  // Copia diaria de la base (horario en wrangler.jsonc, «triggers»). Al registro va solo la cantidad de filas, nunca datos ni direcciones.
  async scheduled(event, env) {
    try {
      const r = await Respaldo.copiar(env);
      if (r.ok) console.log("Respaldo listo: " + r.tablas + " tablas, " + r.filas + " filas"); else console.error("Respaldo no hecho: " + r.motivo);
      if (r.ok) await Metricas.sumar(env, { respaldo: 1 });
    } catch (error) { console.error("Respaldo falló:", String(error?.code || error?.name || "error")); }
  },
  async fetch(request, env, ctx) {
    applyServer2d(env);
    const origin = request.headers.get("origin") || "";
    const allowed = String(env.FRONTEND_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) return json({ error: "Origen no autorizado" }, 403);
    if (request.method === "OPTIONS") return addCors(new Response(null, { status: 204 }), origin);
    const response = await routeRequest(request, env);
    if (response.status >= 500) {
      const job = Metricas.sumar(env, { errores: 1 }).catch(() => {});
      if (ctx && ctx.waitUntil) ctx.waitUntil(job);
    }
    return addCors(response, origin);
  }
};

// Resumen público de una sala (para las invitaciones del chat): cupos, fase y si se puede entrar. miembro: si ese pid juega en la sala.
async function roomInfo(env, code, pid) {
  try {
    if (!env.ROOMS) return { ok: false };
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const res = await stub.fetch(new Request("https://room.internal/room/" + code + "/info?pid=" + encodeURIComponent(pid || "")));
    return res.ok ? await res.json() : { ok: false };
  } catch (error) { console.error("Room info failed:", error?.message || error); return { ok: false }; }
}
const CHAT_INVITE_TIMES = new Map();
async function publishChat(env, tipo, data) {
  const id = env.CHAT.idFromName("global");
  const stub = env.CHAT.get(id);
  await stub.fetch(new Request("https://chat.internal/broadcast", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tipo, data })
  }));
}

// Mano a mano entre amigos: la sala (mm…) queda reservada para la cuenta invitada y el aviso vive en la memoria de ChatHub, junto a la presencia.
const SALA_INV_MS = 300000;   // la invitación a una sala dura 5 minutos
const MANO_CODE = /^mm[a-z0-9]{8}$/;
const avisoMano = async (env, body) => (await env.CHAT.get(env.CHAT.idFromName("global")).fetch(new Request("https://chat.internal/invitacion", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
}))).json();
const salaMano = async (env, code, body) => (await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request("https://room.internal/room/" + code + "/mano", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
}))).json();
async function manoAmigo(env, user, ruta, body) {
  const pid = String(body.pid || "").slice(0, 40), uid = Number(user.id), name = body.name;
  // Invitar a un amigo a la sala privada en la que estoy: el aviso le llega como el del mano a mano y entra con el código.
  if (ruta === "sala" || ruta === "sala-no") {
    const code = String(body.code || "").toLowerCase();
    if (!validRoomId(code)) return { error: "Código de sala inválido" };
    if (ruta === "sala-no") { await avisoMano(env, { op: "sacar", code, para: uid }); return { ok: 1 }; }
    const id = Number(body.id), info = await roomInfo(env, code, pid);
    if (!pid || !info.miembro) return { error: "Solo podés invitar a una sala en la que estés" };
    if (!info.abierta) return { error: "La sala ya está llena o empezó" };
    if (!(await Social.friends(env, uid)).amigos.some(x => Number(x.id) === id)) return { error: "Solo podés invitar a tus amigos" };
    await avisoMano(env, { op: "poner", de: uid, para: id, code, ms: SALA_INV_MS, sala: info.nom || code });
    return { ok: 1 };
  }
  if (ruta === "cancelar") { await avisoMano(env, { op: "sacar", de: uid }); return { ok: 1 }; }
  if (ruta === "rechazar") {
    const code = String(body.code || "");
    if (!MANO_CODE.test(code)) return { error: "Esa invitación ya no está" };
    const r = await salaMano(env, code, { op: "rechazo", pid: pid || "x", uid });
    if (!r.error) await avisoMano(env, { op: "sacar", code });
    return r;
  }
  if (!pid) return { error: "Falta id" };
  if (env.LOBBY) {
    const status = await (await env.LOBBY.get(env.LOBBY.idFromName("global")).fetch(new Request("https://lobby.internal/check", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid })
    }))).json();
    if (status.blocked) return { error: status.error };
  }
  const elo = await Careers.nivelMano(env, uid);
  const entrar = async code => {
    const r = await salaMano(env, code, { op: "join", pid, name, uid, elo });
    if (r.room) await avisoMano(env, { op: "sacar", code });
    return r;
  };
  if (ruta === "aceptar") {
    const code = String(body.code || ""), r = MANO_CODE.test(code) ? await entrar(code) : {};
    return r.room ? r : { error: "La invitación venció o se canceló" };
  }
  const id = Number(body.id), amigo = (await Social.friends(env, uid)).amigos.find(x => Number(x.id) === id);
  if (!amigo) return { error: "Solo podés invitar a tus amigos" };
  // Si ese amigo ya me invitó, se juega en su sala.
  for (const x of (await avisoMano(env, { op: "ver", para: uid })).inv) if (x.de === id && !x.sala) { const r = await entrar(x.code); if (r.room) return r; }
  const code = "mm" + Array.from(crypto.getRandomValues(new Uint8Array(8)), n => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
  const r = await salaMano(env, code, { op: "create", pid, name, uid, elo, inv: { uid: id, n: amigo.usuario } });
  if (r.error) return { error: "No se pudo abrir la sala; probá de nuevo" };
  await avisoMano(env, { op: "poner", de: uid, para: id, code, ms: Engine.CFG.mmInv });
  return r;
}

// Anota que esta cuenta está en línea y marca cuáles de SUS amigos lo están. Si falla, la lista sale igual, sin ese dato.
async function conPresencia(env, uid, lista) {
  if (!env.CHAT || !Array.isArray(lista.amigos)) return lista;
  try {
    const res = await env.CHAT.get(env.CHAT.idFromName("global")).fetch(new Request("https://chat.internal/presencia", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: uid, ids: lista.amigos.map(amigo => amigo.id) })
    }));
    const { enLinea, inv } = await res.json();
    if (!Array.isArray(enLinea)) return lista;
    const invitaciones = (inv || []).filter(x => lista.amigos.some(amigo => Number(amigo.id) === x.de));
    return { ...lista, invitaciones, amigos: lista.amigos.map(amigo => ({ ...amigo, enLinea: enLinea.includes(Number(amigo.id)) })) };
  } catch (error) {
    console.error("Presence failed:", error?.message || error);
    return lista;
  }
}

async function routeRequest(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        platform: "cloudflare-workers",
        phase: "single-room-runtime",
        engine: "integrated"
      });
    }

    if (request.method === "GET" && url.pathname === "/api/db/health") {
      try {
        const result = await dbQuery(env, "SELECT 1 AS ok", []);
        return json({ ok: true, database: "connected", value: result.rows[0]?.ok ?? null });
      } catch (error) {
        console.error("Neon health check failed:", error?.message || error);
        return json({ ok: false, database: "unavailable" }, 503);
      }
    }

    const authPath = url.pathname;
    if (request.method === "POST" && (authPath === "/api/auth/registro" || authPath === "/api/auth/login")) {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      const usernameKey = String(body.usuario || "").trim().toLowerCase().slice(0, 16);
      if (authPath.endsWith("/registro") && !allowAuthAttempt("register:" + ip, 30)) {
        return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      }
      if (authPath.endsWith("/login") &&
          (!allowAuthAttempt("login-ip:" + ip, 150) || !allowAuthAttempt("login-user:" + ip + "|" + usernameKey, 20) /* SEG-07: IP real + usuario: desde otra IP no se bloquea una cuenta ajena */)) {
        return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      }
      try {
        const result = authPath.endsWith("/registro")
          ? await Auth.register(env, body.usuario, body.clave)
          : await Auth.login(env, body.usuario, body.clave);
        return json(result, result.error ? (result.baneada ? 403 : authPath.endsWith("/login") ? 401 : 400) : 200);
      } catch (error) {
        console.error("Auth database error:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }
    if (request.method === "POST" && (authPath === "/api/auth/recuperar" || authPath === "/api/auth/codigo")) {
      const body = await readJson(request.clone()), nuevo = authPath.endsWith("/codigo");
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!allowAuthAttempt((nuevo ? "code:" : "recover:") + ip, 20)) return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      try {
        let result;
        if (nuevo) {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
          if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
          result = await Auth.renewRecoveryCode(env, user.id, body.clave);
        } else result = await Auth.recover(env, body.usuario, body.codigo, body.clave);
        return json(result, result.error ? (result.baneada ? 403 : 400) : 200);
      } catch (error) {
        console.error("Auth database error:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }
    if (request.method === "GET" && authPath === "/api/auth/yo") {
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
        return user ? json({ usuario: user.usuario }) : json({ error: "Sesión inválida o vencida" }, 401);
      } catch (error) {
        console.error("Auth database error:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }
    if (request.method === "POST" && authPath === "/api/auth/logout") {
      const body = await readJson(request.clone());
      try {
        await Auth.logout(env, Auth.tokenFromRequest(request, body));
        return json({ ok: 1 });
      } catch (error) {
        console.error("Auth database error:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }

    if (request.method === "GET" && authPath === "/api/admin/metricas") {
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        if (!Chat.isOwner(user, env)) return json({ error: "No autorizado" }, 403);
        return json(await Metricas.resumen(env, Number(url.searchParams.get("dias")) || 14));
      } catch (error) { console.error("Metrics read failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    // Registro de cuentas y baneo: solo la cuenta dueña.
    if (authPath === "/api/admin/cuentas" || authPath === "/api/admin/banear" || authPath === "/api/admin/desbanear") {
      const lista = authPath.endsWith("/cuentas");
      if (request.method !== (lista ? "GET" : "POST")) return json({ error: "Método no permitido" }, 405);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        if (!Chat.isOwner(user, env)) return json({ error: "No autorizado" }, 403);
        if (lista) return json(await Cuentas.listar(env, { q: url.searchParams.get("q"), estado: url.searchParams.get("estado"), pagina: url.searchParams.get("pagina") }));
        const body = await readJson(request.clone());
        if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
        const result = authPath.endsWith("/desbanear") ? await Cuentas.desbanear(env, body) : await Cuentas.banear(env, user.id, body);
        return json(result, result.error ? 400 : 200);
      } catch (error) { console.error("Accounts admin failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    if (request.method === "POST" && authPath === "/api/auth/borrar") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!allowAuthAttempt("delete:" + ip, 10)) return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        if (Chat.isOwner(user, env)) return json({ error: "Esta cuenta administra el chat y no se puede borrar desde el juego" }, 403);
        const result = await Auth.deleteAccount(env, user.id, body.clave);
        return json(result, result.error ? 400 : 200);
      } catch (error) {
        console.error("Account deletion failed:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }
    if (request.method === "GET" && authPath === "/api/auth/perfil") {
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        return json(await Social.profile(env, user.id));
      } catch (error) {
        console.error("Profile lookup failed:", error?.message || error);
        return json({ error: "Perfil no disponible" }, 503);
      }
    }
    if (request.method === "POST" && authPath === "/api/auth/favorito") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Iniciá sesión para elegir tu club favorito" }, 401);
        const club = String(body.club || "").trim();
        if (!Object.prototype.hasOwnProperty.call(Data.TM || {}, club)) {
          return json({ error: "Elegí un club válido" }, 400);
        }
        const result = await Social.setFavorite(env, user.id, club);
        return json(result, result.error ? 409 : 200);
      } catch (error) {
        console.error("Favorite club update failed:", error?.message || error);
        return json({ error: "No se pudo guardar el club favorito" }, 503);
      }
    }
    if (request.method === "POST" && authPath === "/api/auth/descripcion") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Iniciá sesión para cambiar tu frase" }, 401);
        const result = await Social.setDescription(env, user.id, body.descripcion);
        return json(result, result.error ? 400 : 200);
      } catch (error) {
        console.error("Description update failed:", error?.message || error);
        return json({ error: "No se pudo guardar la frase" }, 503);
      }
    }
    if (request.method === "POST" && authPath === "/api/auth/banner") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Iniciá sesión para cambiar tu banner" }, 401);
        const result = await Social.setBanner(env, user.id, body.banner);
        return json(result, result.error ? 400 : 200);
      } catch (error) {
        console.error("Banner update failed:", error?.message || error);
        return json({ error: "No se pudo guardar el banner" }, 503);
      }
    }
    if (url.pathname === "/api/amigos" || url.pathname.startsWith("/api/amigos/")) {
      const route = url.pathname.slice(12);
      const body = request.method === "POST" ? await readJson(request.clone()) : null;
      if (request.method === "POST" && (!body || typeof body !== "object")) {
        return json({ error: "Pedido inválido" }, 400);
      }
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Iniciá sesión para usar Amigos" }, 401);
        if (request.method === "GET" && route === "") {
          return json(await conPresencia(env, user.id, await Social.friends(env, user.id)));
        }
        if (request.method !== "POST") return json({ error: "No existe" }, 404);
        if (!allowAuthAttempt("friends:" + user.id, 200)) {
          return json({ error: "Demasiadas acciones; probá más tarde" }, 429);
        }
        let result;
        if (route === "solicitar") {
          if (!allowAuthAttempt("friend-requests:" + user.id, 40)) {
            return json({ error: "Enviaste muchas solicitudes; probá más tarde" }, 429);
          }
          result = await Social.requestFriend(env, user.id, body.usuario);
        } else if (route === "responder") {
          result = await Social.respondFriend(env, user.id, body.id, body.accion);
        } else if (route === "cancelar") {
          result = await Social.cancelFriendRequest(env, user.id, body.id);
        } else if (route === "quitar") {
          result = await Social.removeFriend(env, user.id, body.id);
        } else {
          return json({ error: "No existe" }, 404);
        }
        return json(result, result.error ? 400 : 200);
      } catch (error) {
        console.error("Friends request failed:", error?.message || error);
        return json({ error: "No se pudo completar la operación de amigos" }, 503);
      }
    }
    if (request.method === "GET" && url.pathname === "/api/tecnico") {
      try {
        const result = await Social.publicProfile(env, url.searchParams.get("usuario") || "");
        return json(result, result.error ? 404 : 200);
      } catch (error) {
        console.error("Public profile lookup failed:", error?.message || error);
        return json({ error: "Perfil no disponible" }, 503);
      }
    }

    // desafíos del día cumplidos por la cuenta: la racha se suma entre los dispositivos de la misma cuenta
    if (request.method === "GET" && url.pathname === "/api/auth/desafios") {
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        const result = await dbQuery(env, Logros.DESAFIOS_SQL, [user.id]);
        return json({ desafios: Logros.desafiosDe(result.rows) });
      } catch (error) {
        console.error("Challenge lookup failed:", error?.message || error);
        return json({ error: "No disponible" }, 503);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/auth/carrera") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
        if (!user) return json({ error: "Sesión inválida o vencida" }, 401);
        if (!allowAuthAttempt("career:" + user.id, 120)) return json({ error: "Demasiados registros; probá más tarde" }, 429);
        // This public-facing endpoint only accepts offline careers, as in the legacy server.
        // Online career records are generated and persisted by the authoritative Durable Object engine.
        const record = Careers.offlineTitleRecord(body, Desafio.datosPara(body, Data));   // un campeonato histórico entra solo si es el desafío del día
        if (typeof record === "string") return json({ error: record }, 400);
        const pos = body.pos == null ? null : Math.floor(Number(body.pos));
        if (pos != null && !(pos >= 1 && pos <= record.n)) return json({ error: "Posición inválida" }, 400);
        const num = value => value == null ? null : Math.max(0, Math.min(999, Math.floor(Number(value) || 0)));
        await Careers.addCareers(env, [{
          ...record, uid: user.id, origen: Desafio.coincide({ ...record, mix: body.mix }, body.desafio, Data) ? "desafio:" + body.desafio : "offline", pos,   // desafío del día: misma competición, formato y tamaño que el de esa fecha (hoy o ayer)
          resultado: String(body.resultado || "").replace(/[<>&"]/g, "").slice(0, 40) || null,
          campeon: !!body.campeon, pj: num(body.pj), g: num(body.g), e: num(body.e),
          p: num(body.p), gf: num(body.gf), gc: num(body.gc), pts: num(body.pts), clw: body.clw, dts: body.dts, dtn: body.dtn, dtm: body.dtm, dte: body.dte
        }]);
        return json({ ok: 1 });
      } catch (error) {
        console.error("Career save failed:", error?.message || error);
        return json({ error: "No se pudo guardar la carrera" }, 503);
      }
    }
    if (request.method === "POST" && url.pathname === "/api/titulo-offline") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      // SEG-05: los títulos offline exigen cuenta (tope por cuenta y por IP real); siguen yendo al ranking offline, aparte del online.
      let titleUser = null;
      try { titleUser = await Auth.userByToken(env, Auth.tokenFromRequest(request, body)); }
      catch (error) { console.error("Offline title auth failed:", error?.message || error); return json({ error: "No se pudo validar la sesión" }, 503); }
      if (!titleUser) return json({ error: "Iniciá sesión para que tus títulos offline cuenten" }, 401);
      if (!allowAuthAttempt("offline-title-ip:" + ip, 30) || !allowAuthAttempt("offline-title-user:" + titleUser.id, 30)) {
        return json({ error: "Demasiados títulos informados; probá más tarde" }, 429);
      }
      const record = Careers.offlineTitleRecord(body, Data);
      if (typeof record === "string") return json({ error: record }, 400);
      try { return json(await Careers.addTitle(env, record)); }
      catch (error) {
        console.error("Offline title save failed:", error?.message || error);
        return json({ error: "Base de datos no disponible" }, 503);
      }
    }
    if (request.method === "GET" && url.pathname === "/api/ranking") {
      const get = key => url.searchParams.get(key) || "";
      const year = /^20\d{2}$/.test(get("year")) ? Number(get("year")) : 0;
      const filters = {
        mod: ["online","clasico","barrial","offline"].includes(get("mod")) ? get("mod") : "online",
        comp: /^[a-z0-9]{1,30}$/.test(get("comp")) ? get("comp") : "",
        fmt: ["liga","copa","mixto","grupos"].includes(get("fmt")) ? get("fmt") : "",
        country: /^[A-Za-zÁÉÍÓÚáéíóúñÑ ]{2,30}$/.test(get("country")) ? get("country") : "",
        year
      };
      try { return json({ ...(await Careers.rankingClubs(env, filters)), filtros: filters }); }
      catch (error) { console.error("Club ranking failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/titulo") {
      const id = url.searchParams.get("id") || "";
      if (!/^[a-z0-9]{8,60}$/.test(id)) return json({ error: "ID inválido" }, 400);
      try { const result = await Careers.titleInfo(env, id); return json(result, result.error ? 404 : 200); }
      catch (error) { console.error("Title lookup failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/club") {
      const id = url.searchParams.get("id") || "";
      if (!/^[a-z0-9]{1,40}$/.test(id) || !Object.prototype.hasOwnProperty.call(Data.TM || {}, id)) return json({ error: "Club inexistente" }, 404);
      try { return json({ id, nombre: Data.TM[id].name, ...(await Careers.club(env, id)) }); }
      catch (error) { console.error("Club palmares failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/titulos") {
      try { return json(await Careers.listTitles(env, url.searchParams.get("limit"))); }
      catch (error) { console.error("Titles list failed:", error?.message || error); return json({ error: "Base de datos no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/ranking-tecnicos") {
      const period = Ranking.periodoRanking(url.searchParams.get("periodo"));
      const tipo = url.searchParams.get("tipo") === "offline" ? "offline" : "online";
      try { return json(await Careers.rankingCoaches(env, period, tipo)); }
      catch (error) { console.error("Coach ranking failed:", error?.message || error); return json({ error: "Ranking no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/ranking-mano") {
      const usuario = String(url.searchParams.get("usuario") || "").slice(0, 24);   // con ?usuario= viene también su fila, aunque no llegue al mínimo
      try { return json(await Careers.rankingMano(env, usuario)); }
      catch (error) { console.error("Mano ranking failed:", error?.message || error); return json({ error: "Ranking de mano a mano no disponible" }, 503); }
    }
    // tabla del Desafío del día: ?fecha=AAAA-MM-DD (hoy por defecto, nunca una fecha futura) y ?yo=usuario para devolver su fila aunque quede fuera del top
    if (request.method === "GET" && url.pathname === "/api/desafio/tabla") {
      const hoy = Desafio.hoyAR(), fecha = url.searchParams.get("fecha") || hoy;
      if (!Desafio.valida(fecha) || fecha > hoy) return json({ error: "Fecha inválida" }, 400);
      try { return json(await Careers.desafioTabla(env, fecha, String(url.searchParams.get("yo") || "").slice(0, 24))); }
      catch (error) { console.error("Challenge table failed:", error?.message || error); return json({ error: "Tabla del día no disponible" }, 503); }
    }
    if (request.method === "GET" && url.pathname === "/api/ranking-hinchas") {
      try { return json(await Careers.rankingFans(env)); }
      catch (error) { console.error("Fan ranking failed:", error?.message || error); return json({ error: "Ranking de hinchas no disponible" }, 503); }
    }

    if (request.method === "GET" && url.pathname === "/api/salas") {
      const id = env.LOBBY.idFromName("global");
      return env.LOBBY.get(id).fetch(new Request("https://lobby.internal/list"));
    }
    if (request.method === "POST" && url.pathname === "/api/pub") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!allowAuthAttempt("public-lobby:" + ip, 120)) return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      try {
        let user = null;
        const token = Auth.tokenFromRequest(request, body);
        if (token) user = await Auth.userByToken(env, token);
        const { uid: clientUid, tok: clientToken, ...safeBody } = body;
        if (user) safeBody.uid = user.id;
        const id = env.LOBBY.idFromName("global");
        return env.LOBBY.get(id).fetch(new Request("https://lobby.internal/api", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(safeBody)
        }));
      } catch (error) {
        console.error("Public lobby request failed:", error?.message || error);
        return json({ error: "No se pudo completar la operación de sala" }, 503);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/sala-info") {
      const code = String(url.searchParams.get("code") || "").toLowerCase();
      if (!Chat.SALA_RE.test(code)) return json({ error: "Código inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!allowAuthAttempt("sala-info:" + ip, 240)) return json({ error: "Demasiados pedidos" }, 429);
      const info = await roomInfo(env, code, "");
      delete info.miembro;
      return json(info);
    }
    if (url.pathname.startsWith("/api/chat")) {
      const chatPath = url.pathname;
      if (chatPath === "/api/chat/stream" && request.method === "GET") {
        const id = env.CHAT.idFromName("global");
        return env.CHAT.get(id).fetch(new Request("https://chat.internal/stream"));
      }
      if (chatPath === "/api/chat" && request.method === "GET") {
        try {
          let user = null;
          const token = Auth.tokenFromRequest(request);
          if (token) user = await Auth.userByToken(env, token);
          return json(await Chat.history(env, url.searchParams.get("limit"), user?.id || null, url.searchParams.get("canal")));
        } catch (error) {
          console.error("Chat history failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      const needsBody = request.method === "POST";
      const body = needsBody ? await readJson(request.clone()) : null;
      if (needsBody && (!body || typeof body !== "object")) return json({ error: "Pedido inválido" }, 400);
      if (chatPath === "/api/chat" && request.method === "POST") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
          if (!user) return json({ error: "Iniciá sesión para escribir en el chat" }, 401);
          const perms = await Chat.permissions(env, user);
          const sala = body.sala ? String(body.sala).toLowerCase() : "";
          if (sala) {
            // Invitación a sala: solo el código (una palabra), de una sala esperando jugadores en la que estás; una cada 30 s.
            if (!Chat.SALA_RE.test(sala)) return json({ error: "Código de sala inválido" }, 400);
            const lastInv = CHAT_INVITE_TIMES.get(user.id) || 0, waitInv = 30000 - (Date.now() - lastInv);
            if (!perms.owner && waitInv > 0) return json({ error: "Podés publicar el código de tu sala cada 30 segundos. Esperá " + Math.ceil(waitInv / 1000) + " s.", espera: Math.ceil(waitInv / 1000) }, 429);
            const info = await roomInfo(env, sala, String(body.pid || "").slice(0, 40));
            if (!info.ok || !info.abierta) return json({ error: "Esa sala no está esperando jugadores" }, 400);
            if (!info.miembro) return json({ error: "Solo podés invitar a una sala en la que estés" }, 403);
            const result = await Chat.sendMessage(env, user.id, "", body.canal, sala);
            if (result.error) return json(result, 403);
            if (!perms.owner) CHAT_INVITE_TIMES.set(user.id, Date.now());
            await publishChat(env, "mensaje", result.mensaje);
            return json(result);
          }
          const interval = perms.owner ? 0 : perms.moderador ? 10000 : 20000;
          const last = CHAT_SEND_TIMES.get(user.id) || 0;
          const wait = interval - (Date.now() - last);
          if (wait > 0) return json({
            error: "Para evitar spam, esperá " + Math.ceil(wait / 1000) + " segundos antes de enviar otro mensaje.",
            espera: Math.ceil(wait / 1000)
          }, 429);
          const badWords = ["poronga","pija","verga","concha","cogida","cogido","coger","putita","putito","puta","puto","mierda"];
          const filter = new RegExp("(^|[^\\p{L}\\p{N}])(" + badWords.join("|") + ")(?=$|[^\\p{L}\\p{N}])", "giu");
          const filtered = String(body.mensaje || "").replace(filter, (all, left, word) => left + "•".repeat(word.length));
          const result = await Chat.sendMessage(env, user.id, filtered, body.canal);
          if (result.error) return json(result, 403);
          if (!perms.owner) CHAT_SEND_TIMES.set(user.id, Date.now());
          await publishChat(env, "mensaje", result.mensaje);
          return json(result);
        } catch (error) {
          console.error("Chat send failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      if (chatPath === "/api/chat/permisos" && request.method === "GET") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
          if (!user) return json({ error: "Iniciá sesión" }, 401);
          return json(await Chat.permissions(env, user));
        } catch (error) {
          console.error("Chat permissions failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      if (chatPath === "/api/chat/reaccion" && request.method === "POST") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
          if (!user) return json({ error: "Iniciá sesión para reaccionar" }, 401);
          if (!allowAuthAttempt("chatvote:" + user.id, 180)) return json({ error: "Demasiadas reacciones; probá más tarde" }, 429);
          const result = await Chat.vote(env, user.id, body.id, body.valor);
          if (result.error) return json(result, 400);
          await publishChat(env, "reaccion", {
            id: result.reaccion.id, likes: result.reaccion.likes, dislikes: result.reaccion.dislikes
          });
          return json(result);
        } catch (error) {
          console.error("Chat reaction failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      if (chatPath === "/api/chat/reaccionarios" && request.method === "GET") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request));
          if (!user) return json({ error: "Iniciá sesión" }, 401);
          const perms = await Chat.permissions(env, user);
          if (!perms.moderador) return json({ error: "No tenés permisos para ver quién reaccionó" }, 403);
          const result = await Chat.reactionUsers(env, url.searchParams.get("id"), url.searchParams.get("valor"));
          return json(result, result.error ? 400 : 200);
        } catch (error) {
          console.error("Chat reaction users failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      if (chatPath === "/api/chat/eliminar" && request.method === "POST") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
          if (!user) return json({ error: "Iniciá sesión" }, 401);
          const perms = await Chat.permissions(env, user);
          const result = await Chat.deleteMessage(env, user.id, body.id, perms.owner, perms.moderador);
          if (result.error) return json(result, 403);
          await publishChat(env, "eliminado", { id: result.id });
          return json(result);
        } catch (error) {
          console.error("Chat delete failed:", error?.message || error);
          return json({ error: "No se pudo eliminar el comentario" }, 503);
        }
      }
      if (chatPath === "/api/chat/moderar" && request.method === "POST") {
        try {
          const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body));
          if (!user) return json({ error: "Iniciá sesión" }, 401);
          const perms = await Chat.permissions(env, user);
          if (!perms.moderador) return json({ error: "No tenés permisos de moderación" }, 403);
          const action = String(body.accion || "");
          if (["suspender", "moderar", "desmoderar"].includes(action) && !perms.owner) {
            return json({ error: "Esta acción está reservada al propietario del chat" }, 403);
          }
          const result = await Chat.moderate(env, user.id, body.usuario, action, body.minutos, body.razon);
          return json(result, result.error ? 400 : 200);
        } catch (error) {
          console.error("Chat moderation failed:", error?.message || error);
          return json({ error: "Chat no disponible" }, 503);
        }
      }
      return json({ error: "Ruta no disponible" }, 404);
    }

    if (request.method === "POST" && /^\/api\/mano\/(invitar|aceptar|rechazar|cancelar|sala|sala-no)$/.test(url.pathname)) {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      try {
        const user = await Auth.userByToken(env, Auth.tokenFromRequest(request, body)), ruta = url.pathname.slice(10);
        if (!user) return json({ error: "Iniciá sesión para jugar con tus amigos" }, 401);
        if (!allowAuthAttempt("mano-amigo:" + user.id, 200) || ((ruta === "invitar" || ruta === "sala") && !allowAuthAttempt("mano-invitar:" + user.id, 40))) return json({ error: "Demasiadas invitaciones; probá más tarde" }, 429);
        if (!env.CHAT || !env.ROOMS) return json({ error: "Invitaciones no disponibles" }, 503);
        const result = await manoAmigo(env, user, ruta, body);
        return json(result, result.error ? 400 : 200);
      } catch (error) {
        console.error("Friend match failed:", error?.message || error);
        return json({ error: "No se pudo completar la invitación" }, 503);
      }
    }

    let roomId = "";
    let path = "";
    let verifiedUid = null;
    let forwardedBody = null;
    let randomRequest = false;
    if (request.method === "POST" && (url.pathname === "/api/random" || url.pathname === "/api/mano")) {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      if (!allowAuthAttempt("random:" + ip, 400)) {   // buscando rival, la página vuelve a preguntar unas 5 veces por búsqueda
        return json({ error: "Demasiados intentos; probá más tarde" }, 429);
      }
      const token = Auth.tokenFromRequest(request, body);
      if (token) {
        try {
          const user = await Auth.userByToken(env, token);
          verifiedUid = user ? user.id : null;
        } catch (error) {
          console.error("Random matchmaking auth check failed:", error?.message || error);
          return json({ error: "No se pudo validar la sesión" }, 503);
        }
      }
      const { uid: clientUid, tok: clientToken, ...safeBody } = body;
      forwardedBody = safeBody;
      roomId = "rnd-global";
      path = url.pathname === "/api/mano" ? "/mano" : "/join";
      randomRequest = true;
    }
    if (!randomRequest && request.method === "POST" && url.pathname === "/act") {
      const body = await readJson(request.clone());
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      roomId = String(body.room || "").toLowerCase();
      if (!validRoomId(roomId)) return json({ error: "Código de sala inválido" }, 400);
      // SRV-01: cada sala privada es un Durable Object; se limita su creación por IP (límite en memoria de la instancia).
      if (body.a === "create" && !allowAuthAttempt("room-create:" + (request.headers.get("cf-connecting-ip") || "unknown"), ROOM_CREATE_MAX)) {
        return json({ error: "Demasiadas salas creadas; probá más tarde" }, 429);
      }
      const token = Auth.tokenFromRequest(request, body);
      if (token) {
        try {
          const user = await Auth.userByToken(env, token);
          verifiedUid = user ? user.id : null;
        } catch (error) {
          console.error("Game action auth check failed:", error?.message || error);
          return json({ error: "No se pudo validar la sesión" }, 503);
        }
      }
      const { uid: clientUid, tok: clientToken, ...safeBody } = body;
      forwardedBody = safeBody;
      path = "/room/" + roomId + "/act";
    } else if (!randomRequest && request.method === "GET" && url.pathname === "/ev") {
      roomId = String(url.searchParams.get("room") || "").toLowerCase();
      if (!validRoomId(roomId)) return json({ error: "Código de sala inválido" }, 400);
      path = "/room/" + roomId + "/ev?pid=" + encodeURIComponent(url.searchParams.get("pid") || "") + "&v=" + encodeURIComponent(url.searchParams.get("v") || "");
    } else if (!randomRequest && request.method === "GET" && url.pathname === "/api/sesion") {
      roomId = String(url.searchParams.get("room") || "").toLowerCase();
      if (!validRoomId(roomId)) return json({ error: "Código de sala inválido" }, 400);
      path = "/room/" + roomId + "/session?pid=" + encodeURIComponent(url.searchParams.get("pid") || "");
    } else if (!randomRequest && request.method === "GET" && url.pathname === "/teams.json") {
      return json(Data.DIVS);
    } else if (!randomRequest) {
      return json({ error: "Ruta no disponible" }, 404);
    }

    const coordinator = randomRequest || roomId.startsWith("rnd") ? env.RANDOM : env.ROOMS;
    if (!coordinator) return json({ error: "Partida rápida no disponible" }, 503);
    const id = coordinator.idFromName(randomRequest ? "global" : roomId.startsWith("rnd") ? "global" : roomId);
    const stub = coordinator.get(id);
    let forwarded;
    if (request.method === "POST" && forwardedBody) {
      const headers = new Headers(request.headers);
      headers.delete("x-clash-auth-user-id");
      headers.delete("authorization");
      headers.delete("content-length");
      headers.delete("content-encoding");
      headers.set("content-type", "application/json");
      if (verifiedUid !== null && Number.isSafeInteger(Number(verifiedUid)) && Number(verifiedUid) > 0) {
        headers.set("x-clash-auth-user-id", String(verifiedUid));
      }
      forwarded = new Request(new URL(path, url.origin), {
        method: "POST",
        headers,
        body: JSON.stringify(forwardedBody)
      });
    } else {
      forwarded = new Request(new URL(path, url.origin), request);
    }
    return stub.fetch(forwarded);
}

export { ChatHub };


export class LobbyCoordinator {
  constructor(state, env) {
    applyServer2d(env);
    this.state = state;
    this.env = env;
    this.queue = Promise.resolve();
  }
  fetch(request) {
    const run = this.queue.then(() => this.handle(request));
    this.queue = run.catch(() => {});
    return run;
  }
  async roomCodes() { return (await this.state.storage.get("public-room-codes")) || []; }
  async roomFetch(code, action, method = "GET", body = null, query = "") {
    const id = this.env.ROOMS.idFromName(code);
    const init = method === "POST" ? { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) } : { method };
    return this.env.ROOMS.get(id).fetch(new Request("https://room.internal/room/" + code + "/" + action + query, init));
  }
  async listRooms() {
    const codes = await this.roomCodes();
    const results = await Promise.all(codes.map(async code => {
      try {
        const response = await this.roomFetch(code, "public-list");
        const found = await response.json();
        return response.ok && Array.isArray(found) && found.length ? { code, rooms: found } : null;
      } catch (error) {
        console.error("Public room index cleanup failed:", error?.message || error);
        return null;
      }
    }));
    const active = results.filter(Boolean);
    const keep = active.map(item => item.code);
    if (keep.length !== codes.length) await this.state.storage.put("public-room-codes", keep);
    const list = active.flatMap(item => item.rooms).sort((a,b)=>(b.vac>0)-(a.vac>0)||b.h-a.h);
    return this.officialOn() ? [...await this.officialVirtual(list), ...list] : list;
  }
  officialOn() { return String(this.env?.SALAS_OFICIALES || "") === "1"; }
  // Salas oficiales: si una plantilla no tiene sala esperando jugadores, se muestra una entrada «virtual» (código of:<id>).
  // El primero que entra la abre de verdad; cuando esa sala arranca (o se cierra), la entrada vuelve a aparecer: siempre hay una disponible.
  // Lo que se ve en la lista (torneo y formato) es lo que se abre. Un sorteo guardado con el formato anterior (solo el texto del formato) se descarta.
  officialNext(state, t) {
    const cur = state[t.id] || (state[t.id] = {});
    if (Data.sorteoVale(t, cur.next)) return false;
    const otros = (Data.SALAS_OFICIALES || []).filter(x => x.id !== t.id).map(x => { const s = state[x.id] || {}; return s.next?.div || s.div; });
    cur.next = Data.sorteoOficial(t, [...otros, cur.div]);
    return true;
  }
  async officialVirtual(list) {
    const state = (await this.state.storage.get("official-rooms")) || {}, out = [];let dirty = false;
    for (const t of Data.SALAS_OFICIALES || []) {
      const cur = state[t.id] || (state[t.id] = {}), open = cur.code && list.find(r => r.code === cur.code && r.status === "esperando");
      if (open) continue;
      if (cur.code) { delete cur.code; dirty = true; }
      if (this.officialNext(state, t)) dirty = true;
      if (!cur.next) continue;
      const e = Data.catalog().find(x => x.key === cur.next.div) || {}, bar = e.cat === "barrial";
      out.push({ code: "of:" + t.id, oficial: 1, tpl: t.id, name: e.title || e.name, cat: bar ? "barrial" : "clasico", comp: bar ? e.title : e.name, region: bar ? e.region : "", fmt: cur.next.fmt, n: t.n, h: 0, free: t.n, vac: 0, status: "esperando", left: 0, phase: "pick", round: 0, total: 0, rd: 0, spec: 0 });
    }
    if (dirty) await this.state.storage.put("official-rooms", state);
    return out;
  }
  async abandon(uid) {
    if (!Number.isSafeInteger(Number(uid)) || Number(uid)<1) return;
    const all=(await this.state.storage.get("abandonments"))||{},key=String(uid),now=Date.now();
    const entry=all[key]||{times:[],until:0};
    entry.times=(entry.times||[]).filter(time=>now-time<864e5);entry.times.push(now);
    if(entry.times.length>=3){entry.until=now+30*60*1000;entry.times=[];}
    all[key]=entry;await this.state.storage.put("abandonments",all);
  }
  async handle(request) {
    const url=new URL(request.url);
    if(request.method==="GET"&&url.pathname==="/list")return json(await this.listRooms());
    if(request.method==="POST"&&url.pathname==="/abandon"){
      const body=await readJson(request);if(!body)return json({error:"Pedido inválido"},400);
      await this.abandon(body.uid);return json({ok:true});
    }
    if(request.method==="POST"&&url.pathname==="/check"){
      const body=await readJson(request);if(!body)return json({error:"Pedido inválido"},400);
      const uid=Number(body.uid);
      if(!Number.isSafeInteger(uid)||uid<1)return json({blocked:false,aviso:""});
      const all=(await this.state.storage.get("abandonments"))||{},entry=all[String(uid)]||{times:[],until:0},now=Date.now();
      entry.times=(entry.times||[]).filter(time=>now-time<864e5);
      if(entry.until>now){
        const until=new Date(entry.until).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Argentina/Buenos_Aires"});
        return json({blocked:true,error:"Estás bloqueado por abandonos reiterados hasta las "+until+". Podés volver a jugar entonces."});
      }
      await this.state.storage.put("abandonments",all);
      return json({blocked:false,aviso:entry.times.length>=2?"Aviso: ya abandonaste 2 partidas en las últimas 24 h. Al tercer abandono no vas a poder entrar a salas públicas ni a partida aleatoria durante 30 minutos.":""});
    }
    if(request.method!=="POST"||url.pathname!=="/api")return json({error:"Ruta no disponible"},404);
    const body=await readJson(request);if(!body||typeof body!=="object")return json({error:"Pedido inválido"},400);
    const op=String(body.op||""),pid=String(body.pid||"").slice(0,40),uid=Number(body.uid);
    if(!pid)return json({error:"Falta id"},400);
    const account=Number.isSafeInteger(uid)&&uid>0?String(uid):"";
    const all=(await this.state.storage.get("abandonments"))||{};
    const penalty=account?(all[account]||{times:[],until:0}):{times:[],until:0};
    penalty.times=(penalty.times||[]).filter(time=>Date.now()-time<864e5);
    if(["create","play","take"].includes(op)&&penalty.until>Date.now()){
      const until=new Date(penalty.until).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Argentina/Buenos_Aires"});
      return json({error:"Estás bloqueado por abandonos reiterados hasta las "+until+". Podés volver a jugar entonces."},403);
    }
    const codes=await this.roomCodes();
    if(["create","play"].includes(op)){
      for(const code of codes){
        const existing=await this.roomFetch(code,"public-player","GET",null,"?pid="+encodeURIComponent(pid));
        if((await existing.json()).ok)return json({room:code});
      }
    }
    delete body.oficial;
    let code=String(body.room||"").toLowerCase();
    if(op==="play"&&code.startsWith("of:")){
      const t=this.officialOn()&&(Data.SALAS_OFICIALES||[]).find(x=>"of:"+x.id===code);
      if(!t)return json({error:"Esa sala ya no existe o se cerró"},404);
      const state=(await this.state.storage.get("official-rooms"))||{},cur=state[t.id]||{};
      if(cur.code&&codes.includes(cur.code)){
        const join=await this.roomFetch(cur.code,"public","POST",{...body,op:"play",pid,room:cur.code});
        if(join.ok)return json(await join.json(),join.status);
      }
      const alphabet="0123456789abcdefghijklmnopqrstuvwxyz",bytes=new Uint8Array(5);
      do{crypto.getRandomValues(bytes);code="pub"+Array.from(bytes,value=>alphabet[value%alphabet.length]).join("");}while(codes.includes(code));
      this.officialNext(state,t);const next=state[t.id].next,comp=next&&Data.catalog().find(x=>x.key===next.div);if(!comp)return json({error:"Esa sala ya no existe o se cerró"},404);
      const made=await this.roomFetch(code,"public","POST",{...body,op:"create",pid,room:code,div:next.div,fmt:next.fmt,n:t.n,title:comp.title||comp.name,oficial:t.id});
      const res=await made.json();
      if(made.ok&&res.room===code){
        const latest=await this.roomCodes();if(!latest.includes(code))await this.state.storage.put("public-room-codes",[...latest,code]);
        state[t.id]={code,div:next.div};await this.state.storage.put("official-rooms",state);
      }
      return json(res,made.status);
    }
    if(op==="create"){
      if(codes.length>=60)return json({error:"Servidor lleno"},400);
      const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
      const bytes=new Uint8Array(5);crypto.getRandomValues(bytes);
      code="pub"+Array.from(bytes,value=>alphabet[value%alphabet.length]).join("");
      while(codes.includes(code)){crypto.getRandomValues(bytes);code="pub"+Array.from(bytes,value=>alphabet[value%alphabet.length]).join("");}
    }else if(!/^[a-z0-9]{3,12}$/.test(code)||!codes.includes(code)){
      return json({error:"Esa sala ya no existe o se cerró"},404);
    }
    const response=await this.roomFetch(code,"public","POST",{...body,pid,room:code});
    const result=await response.json();
    if(op==="create"&&response.ok&&result.room===code){
      const latest=await this.roomCodes();if(!latest.includes(code))await this.state.storage.put("public-room-codes",[...latest,code]);
    }
    if(result.room&&response.ok&&account&&penalty.times.length===2&&["create","play","take"].includes(op)){
      result.aviso="Aviso: ya abandonaste 2 partidas en las últimas 24 h. Al tercer abandono no vas a poder entrar a salas públicas ni a partida aleatoria durante 30 minutos.";
    }
    return json(result,response.status);
  }
}

const SAVE_EVERY_MS = 5000;
// Límite de acciones por jugador dentro de una sala: cada acción guarda el estado, así que un cliente que manda
// pedidos sin parar gastaría escrituras. 60 cada 30 s alcanza de sobra (la pizarra avisa cada ~1,5 s y el chat
// tiene su propia pausa). Por encima: 429, sin tocar el motor ni guardar.
// SEG-09: el pid lo manda el navegador, así que cambiarlo esquivaba el tope. Se suma uno por IP real (alcanza para varios amigos en la misma red).
const ACT_MAX = 60, ACT_IP_MAX = 240, ACT_WINDOW_MS = 30000;
function actAllowed(map, key, max = ACT_MAX, now = Date.now()) {
  if (map.size > 2000) for (const [k, v] of map) if (now - v.t > ACT_WINDOW_MS) map.delete(k);
  const e = map.get(key);
  if (!e || now - e.t > ACT_WINDOW_MS) { map.set(key, { t: now, n: 1 }); return true; }
  return ++e.n <= max;
}
function actFlood(owner, request, key) {
  const acts = owner.acts || (owner.acts = new Map()), ip = request.headers.get("cf-connecting-ip");
  return (ip && !actAllowed(acts, "ip|" + ip, ACT_IP_MAX)) || !actAllowed(acts, "pid|" + key);
}
// Una acción rechazada de alguien que no está en la sala no cambió nada: no hace falta guardar.
const inRoom = (code, pid) => { const r = Engine.rooms[code], p = String(pid || "").slice(0, 40); return !r || !!(r.pl[p] || (r.spec && r.spec[p])); };
// Mientras se busca rival (mano a mano al azar) no hay nada que mover: una alarma cada 10 s, o justo al vencer la espera, para no gastar escrituras.
const alarmDelay = room => room && room.phase === "mmq" && !room.closed ? Math.max(250, Math.min(10000, room.mm.until - Date.now() + 50)) : Math.max(250, Math.round(1000 / Math.max(0.5, Math.min(5, Number(room && room.spd) || 1))));
// Programa la próxima alarma del reloj. Desde el tick siempre (la alarma ya se consumió). Desde una acción de un jugador solo si no hay
// una alarma antes: si cada acción la corriera hacia adelante, con varios jugadores mandando avisos (la pizarra avisa cada ~1,5 s) el reloj
// casi no avanzaba (prueba con 8 jugadores en producción: ~2 s por minuto de partido en vez de 0,67 s). Además ahorra filas escritas.
async function armAlarm(storage, delay, fromTick) {
  if (!storage.setAlarm) return;
  const want = Date.now() + delay;
  if (!fromTick && storage.getAlarm) { const cur = await storage.getAlarm(); if (cur != null && cur <= want) return; }
  await storage.setAlarm(want);
}

export class RoomCoordinator {
  constructor(state, env) {
    applyServer2d(env);
    this.state = state;
    this.env = env;
    this.loadedCode = null;
    this.clients = new Map();
    this.queue = Promise.resolve();
  }

  installCallbacks() {
    Engine.CFG.onCareer = records => {
      const pending = Careers.addCareers(this.env, records).catch(error => {
        console.error("Career persistence failed:", error?.message || error);
      });
      if (this.state.waitUntil) this.state.waitUntil(pending);
      return pending;
    };
    Engine.CFG.onTitle = record => Careers.addTitle(this.env, record);
    this.metricas = this.metricas || new Metricas.Contador(this.env);
    Engine.CFG.onRound = (room, n) => this.metricas.add("partidos", n);
    Engine.CFG.onEnd = room => this.metricas.add(Number(room && room.cfg && room.cfg.n) === 2 ? "manoamano" : "torneos");
    Engine.CFG.onAbandon = (uid, room) => {
      if (!this.env.LOBBY) return;
      const id = this.env.LOBBY.idFromName("global");
      const pending = this.env.LOBBY.get(id).fetch(new Request("https://lobby.internal/abandon", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ uid, room })
      }));
      if (this.state.waitUntil) this.state.waitUntil(pending);
      return pending;
    };
  }

  async load(code) {
    if (this.loadedCode === code) return;
    const saved = await this.state.storage.get("game-room");
    if (saved) Engine.loadRoom(code, saved);
    this.loadedCode = code;
  }

  // Plan gratuito de Cloudflare: 100.000 filas escritas por día en toda la cuenta (cada put y cada setAlarm es una fila).
  // En los ticks del reloj la sala se guarda cada SAVE_EVERY_MS o cuando cambia la fase/fecha; las acciones de los jugadores se guardan siempre.
  flushMetricas() {
    if (this.metricas) this.metricas.flush(this.state.waitUntil ? job => this.state.waitUntil(job) : null);
  }

  async persist(code, fromTick = false) {
    this.flushMetricas();
    const room = Engine.rooms[code];
    const mark = room ? [room.phase, room.round, room.closed ? 1 : 0, (room.ms || []).filter(m => m.finished).length].join("|") : "";
    if (fromTick && room && this.savedMark === mark && Date.now() - (this.savedAt || 0) < SAVE_EVERY_MS) {
      await armAlarm(this.state.storage, alarmDelay(room), fromTick);
      return;
    }
    const snapshot = Engine.saveRoom(code);
    if (snapshot) {
      await this.state.storage.put("game-room", snapshot);
      if (this.savedCode !== code) { await this.state.storage.put("room-code", code); this.savedCode = code; }
      this.savedMark = mark; this.savedAt = Date.now();
      await armAlarm(this.state.storage, alarmDelay(Engine.rooms[code]), fromTick);
    } else {
      await this.state.storage.delete("game-room");
      await this.state.storage.delete("room-code");
      this.savedCode = null; this.savedMark = null;
    }
  }

  fetch(request) {
    const run = this.queue.then(() => this.handle(request));
    this.queue = run.catch(() => {});
    return run;
  }

  async handle(request) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/([a-z0-9]{3,12})\/(act|ev|state|session|public|public-list|public-player|info|mano)$/i);
    if (!match) return json({ error: "Ruta no disponible" }, 404);
    const code = match[1].toLowerCase();
    const action = match[2];
    await this.load(code);
    this.installCallbacks();

    if (action === "info" && request.method === "GET") {
      const room = Engine.rooms[code], pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      if (!room || room.closed || room.offline) return json({ ok: false });
      const e = Data.catalog().find(x => x.key === room.cfg.div) || {}, h = room.order.filter(p => !room.pl[p].bot).length;
      return json({ ok: true, code, h, n: room.cfg.n, fase: room.phase, abierta: room.phase === "pick" && room.order.length < room.cfg.n && !room.pub,
        comp: e.cat === "barrial" ? e.title : (e.name || Engine.titleName?.(room.cfg) || ""), fmt: room.cfg.displayFmt || room.cfg.fmt, nom: room.nom || "", dt: room.pl[room.order[0]]?.name || "",
        miembro: !!(pid && room.pl[pid] && !room.pl[pid].ai) });
    }
    if (action === "public-list" && request.method === "GET") {
      return json(Engine.pubList().filter(room => room.code === code));
    }
    if (action === "public-player" && request.method === "GET") {
      const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      const room = Engine.rooms[code];
      const active = room && room.pub && !room.closed && room.phase !== "end"
        && (room.phase !== "pick" || Date.now() < room.pub.closeAt);
      return json({ ok: !!active && !!room.pl[pid] && !room.pl[pid].ai });
    }
    if (action === "public" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      if (String(body.room || "").toLowerCase() !== code) return json({ error: "La sala no coincide" }, 400);
      const result = Engine.pubApi(body);
      await this.persist(code);
      return json(result, result.error ? 400 : 200);
    }

    // Mano a mano al azar: solo lo llama el emparejador (RandomCoordinator); el Worker de afuera no arma esta ruta.
    if (action === "mano" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const result = Engine.mano({ ...body, room: code });
      if (!result.error) await this.persist(code);
      return json(result);
    }

    if (action === "act" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      if (String(body.room || "").toLowerCase() !== code) return json({ error: "La sala no coincide" }, 400);
      // Only the outer Worker can set this internal header after validating a session in Neon.
      const { uid: clientUid, tok: clientToken, ...safeBody } = body;
      if (actFlood(this, request, String(body.pid || "").slice(0, 40))) return json({ error: "Demasiadas acciones; esperá unos segundos" }, 429);
      const trustedUid = Number(request.headers.get("x-clash-auth-user-id"));
      const action = { ...safeBody, room: code };
      if (Number.isSafeInteger(trustedUid) && trustedUid > 0) action.uid = trustedUid;
      const error = Engine.act(action);
      if (error) {
        if (inRoom(code, body.pid)) await this.persist(code);
        return json({ error }, 400);
      }
      await this.persist(code);
      return json({ ok: true });
    }

    if (action === "session" && request.method === "GET") {
      const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      const room = Engine.rooms[code];
      const player = room && !room.offline && !room.closed && pid
        && (room.pl[pid] || (room.spec && room.spec[pid]));
      return json({ ok: !!player && !(player.ai && !player.nm0) });
    }

    if (action === "state" && request.method === "GET") {
      const snapshot = Engine.saveRoom(code);
      return snapshot ? json({ snapshot }) : json({ error: "Sala inexistente" }, 404);
    }

    if (action === "ev" && request.method === "GET") {
      const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      if (!pid) return json({ error: "Falta id de jugador" }, 400);
      if (!Engine.rooms[code]) return json({ error: "Sala inexistente" }, 404);

      let client;
      const stream = new ReadableStream({
        start: controller => {
          client = { controller };
          this.clients.set(pid, client);
          const send = url.searchParams.get("v") === "2"
            ? deltaSender(controller)
            : value => controller.enqueue(new TextEncoder().encode("data:" + JSON.stringify(value) + "\n\n"));
          controller.enqueue(new TextEncoder().encode("retry:2000\n\n"));
          const connected = Engine.listen(code, pid, value => {
            try { send(value); }
            catch { this.clients.delete(pid); }
          });
          if (!connected) {
            this.clients.delete(pid);
            controller.close();
          }
        },
        cancel: () => {
          if (this.clients.get(pid) === client) {
            this.clients.delete(pid);
            Engine.listen(code, pid, null);
          }
        }
      });
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          "x-accel-buffering": "no"
        }
      });
    }

    return json({ error: "Método no disponible" }, 405);
  }

  alarm() {
    const run = this.queue.then(() => this.handleAlarm());
    this.queue = run.catch(() => {});
    return run;
  }

  async handleAlarm() {
    const code = await this.state.storage.get("room-code");
    if (!code) return;
    await this.load(code);
    this.installCallbacks();
    const room = Engine.rooms[code];
    if (!room) {
      await this.state.storage.delete("game-room");
      await this.state.storage.delete("room-code");
      return;
    }

    const idle = Date.now() - (room.touched || Date.now()) > 60 * 60 * 1000;
    const connected = room.order.some(pid => room.pl[pid] && room.pl[pid].cb)
      || Object.values(room.spec || {}).some(player => player.cb);
    if (idle && !connected) {
      Engine.removeRoom(code);
      await this.state.storage.delete("game-room");
      await this.state.storage.delete("room-code");
      return;
    }

    // La velocidad del marcador (x0.5..x5) la fija el anfitrión: el reloj corre `spd` ticks por segundo real.
    const spd = Math.max(0.5, Math.min(5, Number(room.spd) || 1)), now = Date.now();
    const elapsed = Math.max(0, Math.min(5000, now - (room.lastTickAt || now - 1000)));
    room.lastTickAt = now;
    room.tk = Math.max(.05, Math.min(3, elapsed * spd / 1000));   // tiempo que representa este tick: el 2D y las esperas avanzan según el reloj real
    room.tickAcc = Engine.CFG.auth2dServer ? 0 : (room.tickAcc || 0) + elapsed * spd / 1000;
    // Con el 2D en el servidor, un solo tick por alarma: repartir el trabajo para no pasar el límite de CPU por invocación (plan gratuito).
    const maxTicks = Engine.CFG.auth2dServer ? 1 : 8;
    const nTicks = Math.max(1, Math.min(maxTicks, Math.floor(room.tickAcc + 1e-6)));
    room.tickAcc = Math.max(0, room.tickAcc - nTicks);
    for (let i = 0; i < nTicks; i++) Engine.tickRoom(code);
    await this.persist(code, true);
    for (const client of this.clients.values()) {
      try { client.controller.enqueue(new TextEncoder().encode("event:ping\ndata:1\n\n")); }
      catch { /* A canceled stream is removed by its cancel handler. */ }
    }
  }
}


export class RandomCoordinator {
  constructor(state, env) {
    applyServer2d(env);
    this.state = state;
    this.env = env;
    this.loaded = false;
    this.clients = new Map();
    this.queue = Promise.resolve();
    this.saved = new Map();
  }

  installCallbacks() {
    Engine.CFG.onCareer = records => {
      const pending = Careers.addCareers(this.env, records).catch(error => console.error("Career persistence failed:", error?.message || error));
      if (this.state.waitUntil) this.state.waitUntil(pending);
      return pending;
    };
    Engine.CFG.onTitle = record => Careers.addTitle(this.env, record);
    this.metricas = this.metricas || new Metricas.Contador(this.env);
    Engine.CFG.onRound = (room, n) => this.metricas.add("partidos", n);
    Engine.CFG.onEnd = room => this.metricas.add(Number(room && room.cfg && room.cfg.n) === 2 ? "manoamano" : "torneos");
    Engine.CFG.onAbandon = (uid, room) => {
      if (!this.env.LOBBY) return;
      const pending = this.env.LOBBY.get(this.env.LOBBY.idFromName("global")).fetch(new Request("https://lobby.internal/abandon", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid, room })
      }));
      if (this.state.waitUntil) this.state.waitUntil(pending);
      return pending;
    };
  }

  fetch(request) {
    const run = this.queue.then(() => this.handle(request));
    this.queue = run.catch(() => {});
    return run;
  }

  async loadAll() {
    if (this.loaded) return;
    const entries = await this.state.storage.list({ prefix: "random-room:" });
    for (const [key, snapshot] of entries) {
      const code = key.slice("random-room:".length);
      if (snapshot) Engine.loadRoom(code, snapshot);
    }
    Engine.setRandomQueueCode(await this.state.storage.get("random-queue-code"));
    this.loaded = true;
  }

  async persistAll(fromTick = false) {
    if (this.metricas) this.metricas.flush(this.state.waitUntil ? job => this.state.waitUntil(job) : null);
    const codes = Object.values(Engine.rooms).filter(room => room.rand).map(room => room.code);
    const keep = new Set(codes);
    const entries = await this.state.storage.list({ prefix: "random-room:" });
    for (const key of entries.keys()) {
      const code = key.slice("random-room:".length);
      if (!keep.has(code)) { await this.state.storage.delete(key); this.saved.delete(code); }
    }
    for (const code of codes) {
      const room = Engine.rooms[code], mark = [room.phase, room.round, room.closed ? 1 : 0, (room.ms || []).filter(m => m.finished).length].join("|"), prev = this.saved.get(code);
      if (fromTick && prev && prev.mark === mark && Date.now() - prev.at < SAVE_EVERY_MS) continue;   // mismo criterio que RoomCoordinator.persist
      const snapshot = Engine.saveRoom(code);
      if (snapshot) { await this.state.storage.put("random-room:" + code, snapshot); this.saved.set(code, { mark, at: Date.now() }); }
    }
    const qc = Engine.randomQueueCode();
    if (!fromTick || qc !== this.savedQueue) { await this.state.storage.put("random-queue-code", qc); this.savedQueue = qc; }
    if (codes.length) await armAlarm(this.state.storage, 1000, fromTick);
    else if (!codes.length && this.state.storage.deleteAlarm) await this.state.storage.deleteAlarm();
  }

  // Mano a mano contra un rival al azar: acá solo se empareja. Cada partido corre en su propia sala (RoomCoordinator, código mm…), con su reloj y su 2D.
  // "mano-open" guarda las salas que esperan rival ({ c: código, lv: nivel, t: desde cuándo, pid }; casi siempre una): la que ya no sirve se descarta.
  async manoSala(code, body) {
    const res = await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).fetch(new Request("https://room.internal/room/" + code + "/mano", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    }));
    return res.json();
  }

  async mano(request) {
    const body = await readJson(request);
    if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
    const pid = String(body.pid || "").slice(0, 40), name = body.name, trusted = Number(request.headers.get("x-clash-auth-user-id"));
    if (!pid) return json({ error: "Falta id" }, 400);
    const uid = Number.isSafeInteger(trusted) && trusted > 0 ? trusted : undefined;
    let aviso;
    if (uid && this.env.LOBBY) {
      const checked = await this.env.LOBBY.get(this.env.LOBBY.idFromName("global")).fetch(new Request("https://lobby.internal/check", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid })
      }));
      const status = await checked.json();
      if (status.blocked) return json({ error: status.error }, 403);
      aviso = status.aviso || undefined;
    }
    // Se empareja por nivel (Elo del mano a mano): primero el más parecido, dentro de una diferencia que crece con la espera (DTP.brecha).
    // Quien espera vuelve a preguntar cada tanto (la página, con el mismo pid) y puede pasar a la sala de otro; la suya se cierra.
    const now = Date.now(), elo = uid ? await Careers.nivelMano(this.env, uid) : null, lv = elo ?? DTP.BASE;
    const before = ((await this.state.storage.get("mano-open")) || []).map(x => typeof x === "string" ? { c: x, lv: DTP.BASE, t: 0, pid: "" } : x);   // las guardadas por la versión anterior eran solo el código
    const mia = before.find(x => x.pid === pid), espera = x => x ? (now - x.t) / 1000 : 0, dif = x => Math.abs(x.lv - lv);
    // La página pregunta de nuevo desde una sala que ya consiguió rival (el aviso todavía viajaba): se queda en esa.
    const sala = String(body.sala || "");
    if (MANO_CODE.test(sala) && !before.some(x => x.c === sala)) return json({ room: sala });
    let keep = before.slice(), room = null;
    for (const x of before.filter(x => x !== mia && dif(x) <= DTP.brecha(Math.max(espera(x), espera(mia)))).sort((a, b) => dif(a) - dif(b))) {
      const result = await this.manoSala(x.c, { op: "join", pid, name, uid, elo });
      if (result.propio && result.pid !== pid) continue;             // la de su misma cuenta en otro lado: sigue esperando
      if (result.propio) { room = x.c; break; }                      // es la suya (volvió a tocar el botón)
      keep = keep.filter(k => k !== x);                              // entró, o esa sala ya no espera
      if (result.room) { room = x.c; break; }
    }
    if (mia && room && room !== mia.c) { keep = keep.filter(k => k !== mia); await this.manoSala(mia.c, { op: "cambio", pid }); }
    else if (mia && !room) {
      const result = await this.manoSala(mia.c, { op: "join", pid, name, uid, elo });
      if (result.propio) room = mia.c; else keep = keep.filter(k => k !== mia);
    }
    if (!room) {
      for (let i = 0; i < 5 && !room; i++) {
        const code = "mm" + Array.from(crypto.getRandomValues(new Uint8Array(8)), n => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
        const result = await this.manoSala(code, { op: "create", pid, name, uid, elo });
        if (result.room) { room = code; keep.push({ c: code, lv, t: now, pid }); }
      }
      if (!room) return json({ error: "No se pudo abrir la sala; probá de nuevo" }, 503);
    }
    const after = keep.slice(-20);
    if (after.map(x => x.c).join() !== before.map(x => x.c).join()) await this.state.storage.put("mano-open", after);
    return json({ room, aviso });
  }

  async handle(request) {
    await this.loadAll();
    this.installCallbacks();
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/join") {
      const body = await readJson(request);
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      const trustedUid = Number(request.headers.get("x-clash-auth-user-id"));
      const { uid: ignoredUid, tok: ignoredToken, ...safeBody } = body;
      if (Number.isSafeInteger(trustedUid) && trustedUid > 0) {
        const pid = String(safeBody.pid || "").slice(0, 40);
        const alreadyInThisRandomMatch = Object.values(Engine.rooms).some(room =>
          room.rand && room.phase !== "end" && !!room.pl[pid]
        );
        // A block prevents entering another match, but never prevents reconnecting
        // to the player's own active random match (legacy server behavior).
        if (!alreadyInThisRandomMatch) {
          const lobby = this.env.LOBBY && this.env.LOBBY.get(this.env.LOBBY.idFromName("global"));
          if (lobby) {
            const checked = await lobby.fetch(new Request("https://lobby.internal/check", {
              method: "POST", headers: { "content-type": "application/json" },
              body: JSON.stringify({ uid: trustedUid })
            }));
            const status = await checked.json();
            if (status.blocked) return json({ error: status.error }, 403);
            if (status.aviso) safeBody.aviso = status.aviso;
          }
        }
        safeBody.uid = trustedUid;
      }
      const result = Engine.rJoin(safeBody);
      if (safeBody.aviso && !result.error) result.aviso = safeBody.aviso;
      await this.persistAll();
      return json(result, result.error ? 400 : 200);
    }

    if (request.method === "POST" && url.pathname === "/mano") return this.mano(request);

    const match = url.pathname.match(/^\/room\/(rnd[a-z0-9]{5,9})\/(act|ev|session)$/i);
    if (!match) return json({ error: "Ruta no disponible" }, 404);
    const code = match[1].toLowerCase();
    const action = match[2];
    if (!Engine.rooms[code]) return json({ error: "Sala inexistente" }, 404);

    if (action === "act" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body !== "object") return json({ error: "Pedido inválido" }, 400);
      if (String(body.room || "").toLowerCase() !== code) return json({ error: "La sala no coincide" }, 400);
      const { uid: ignoredUid, tok: ignoredToken, ...safeBody } = body;
      if (actFlood(this, request, code + "|" + String(body.pid || "").slice(0, 40))) return json({ error: "Demasiadas acciones; esperá unos segundos" }, 429);
      const trustedUid = Number(request.headers.get("x-clash-auth-user-id"));
      const actionBody = { ...safeBody, room: code };
      if (Number.isSafeInteger(trustedUid) && trustedUid > 0) actionBody.uid = trustedUid;
      const error = Engine.act(actionBody);
      if (!error || inRoom(code, body.pid)) await this.persistAll();
      return error ? json({ error }, 400) : json({ ok: true });
    }

    if (action === "session" && request.method === "GET") {
      const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      const room = Engine.rooms[code];
      const player = room && !room.offline && pid && (room.pl[pid] || (room.spec && room.spec[pid]));
      return json({ ok: !!player && !(player.ai && !player.nm0) });
    }

    if (action === "ev" && request.method === "GET") {
      const pid = String(url.searchParams.get("pid") || "").slice(0, 40);
      if (!pid) return json({ error: "Falta id de jugador" }, 400);
      let client;
      const stream = new ReadableStream({
        start: controller => {
          client = { controller };
          const key = code + ":" + pid;
          this.clients.set(key, client);
          const send = url.searchParams.get("v") === "2"
            ? deltaSender(controller)
            : value => controller.enqueue(new TextEncoder().encode("data:" + JSON.stringify(value) + "\n\n"));
          controller.enqueue(new TextEncoder().encode("retry:2000\n\n"));
          const connected = Engine.listen(code, pid, value => {
            try { send(value); } catch { this.clients.delete(key); }
          });
          if (!connected) { this.clients.delete(key); controller.close(); }
        },
        cancel: () => {
          const key = code + ":" + pid;
          if (this.clients.get(key) === client) {
            this.clients.delete(key);
            Engine.listen(code, pid, null);
          }
        }
      });
      return new Response(stream, { headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-accel-buffering": "no"
      }});
    }
    return json({ error: "Método no disponible" }, 405);
  }

  alarm() {
    const run = this.queue.then(() => this.handleAlarm());
    this.queue = run.catch(() => {});
    return run;
  }

  async handleAlarm() {
    await this.loadAll();
    this.installCallbacks();
    const codes = Object.values(Engine.rooms).filter(room => room.rand).map(room => room.code);
    for (const code of codes) {
      const room = Engine.rooms[code];
      const idle = Date.now() - (room.touched || Date.now()) > 60 * 60 * 1000;
      const connected = room.order.some(pid => room.pl[pid] && room.pl[pid].cb);
      if (idle && !connected) Engine.removeRoom(code);
      else Engine.tickRoom(code);
    }
    await this.persistAll(true);
    for (const client of this.clients.values()) {
      try { client.controller.enqueue(new TextEncoder().encode("event:ping\ndata:1\n\n")); } catch {}
    }
  }
}
