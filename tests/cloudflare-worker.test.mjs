import test from "node:test";
import assert from "node:assert/strict";
import DTP from "../public/dt.js";
import worker, { RoomCoordinator, ChatHub, LobbyCoordinator, RandomCoordinator } from "../src/worker.mjs";
import { PRESENCIA_MS } from "../src/chat-hub.mjs";
import Data from "../public/data.js";
import Desafio from "../public/desafio.js";
import Historicos from "../public/historicos.js";
import Engine from "../public/engine.js";
import { addCareers, addTitle, offlineTitleRecord, rankRows, rankingCoaches, rankingFans, MIN_EQUIPOS as CAREERS_MIN_EQUIPOS } from "../src/careers.mjs";
import * as Chat from "../src/chat.mjs";
import { server2dEnabled, applyServer2d } from "../src/worker.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

class MemoryStorage {
  data = new Map();
  alarm = null;
  async get(key) { return this.data.get(key); }
  async put(key, value) { this.data.set(key, structuredClone(value)); }
  async delete(key) { return this.data.delete(key); }
  async list(options = {}) { return new Map([...this.data.entries()].filter(([key]) => !options.prefix || key.startsWith(options.prefix))); }
  async getAlarm() { return this.alarm; }
  async setAlarm(value) { this.alarm = value; }
  async deleteAlarm() { this.alarm = null; }
}

function mockEnv() {
  const objects = new Map();
  const storages = new Map();
  const lobbyObjects = new Map();
  const lobbyStorages = new Map();
  const randomObjects = new Map();
  const randomStorages = new Map();
  const env = {};
  env.ROOMS = {
    idFromName: name => name,
    get: id => {
      if (!objects.has(id)) {
        const storage = new MemoryStorage();
        storages.set(id, storage);
        const instance = new RoomCoordinator({ storage }, env);
        objects.set(id, { fetch: req => instance.fetch(req), instance });
      }
      return objects.get(id);
    }
  };
  env.RANDOM = {
    idFromName: name => name,
    get: id => {
      if (!randomObjects.has(id)) {
        const storage = new MemoryStorage();
        randomStorages.set(id, storage);
        const instance = new RandomCoordinator({ storage }, env);
        randomObjects.set(id, { fetch: req => instance.fetch(req), instance });
      }
      return randomObjects.get(id);
    }
  };
  env.LOBBY = {
    idFromName: name => name,
    get: id => {
      if (!lobbyObjects.has(id)) {
        const storage = new MemoryStorage();
        lobbyStorages.set(id, storage);
        const instance = new LobbyCoordinator({ storage }, env);
        lobbyObjects.set(id, { fetch: req => instance.fetch(req), instance });
      }
      return lobbyObjects.get(id);
    }
  };
  return { env, storages, lobbyStorages, randomStorages };
}

const post = (url, body, headers) => new Request(url, {
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body)
});

// Estado completo de una sala, directo del objeto (no hay ruta pública que lo devuelva).
const roomState = (env, code) => env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request("https://game.test/room/" + code + "/state"));

test("Worker health endpoint reports the integrated room runtime", async () => {
  const { env } = mockEnv();
  const response = await worker.fetch(new Request("https://game.test/health"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, platform: "cloudflare-workers", phase: "single-room-runtime", engine: "integrated"
  });
});

test("player actions do not postpone the room clock alarm", async () => {
  // With several players sending board updates every ~1.5 s, an action that moved the alarm forward starved the clock.
  const { env, storages } = mockEnv();
  await worker.fetch(post("https://game.test/act", { a: "create", room: "alarmroom", pid: "p1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 2 } }), env);
  const st = storages.get("alarmroom"), first = st.alarm;
  assert.ok(first);
  st.alarm = Date.now() - 10;   // overdue alarm: it must stay as it is
  await worker.fetch(post("https://game.test/act", { a: "join", room: "alarmroom", pid: "p2", name: "B", cfg: {} }), env);
  await worker.fetch(post("https://game.test/act", { a: "busy", room: "alarmroom", pid: "p1", v: 2, d: 1 }), env);
  assert.ok(st.alarm <= Date.now(), "an action must not move a pending alarm later");
  st.alarm = null;   // no alarm (consumed): an action schedules one
  await worker.fetch(post("https://game.test/act", { a: "busy", room: "alarmroom", pid: "p2", v: 2, d: 1 }), env);
  assert.ok(st.alarm > Date.now());
});

test("online engine creates a room inside its Durable Object and persists it", async () => {
  const { env, storages } = mockEnv();
  const create = await worker.fetch(post("https://game.test/act", {
    a: "create", room: "testroom", pid: "player1", name: "DT",
    cfg: { div: "ar1", fmt: "liga1", n: 8 }
  }), env);

  assert.equal(create.status, 200);
  assert.deepEqual(await create.json(), { ok: true });
  assert.ok(storages.get("testroom").alarm);

  const state = await roomState(env, "testroom");
  assert.equal(state.status, 200);
  const data = await state.json();
  assert.equal(data.snapshot.code, "testroom");
  assert.equal(data.snapshot.phase, "pick");
  assert.deepEqual(data.snapshot.order, ["player1"]);
});


test("player actions use the original engine and survive persistence", async () => {
  const { env } = mockEnv();
  const room = "pickroom";
  const team = Data.DIVS.find(div => div.id === "ar1").teams[0].id;

  const create = await worker.fetch(post("https://game.test/act", {
    a: "create", room, pid: "player1", name: "DT",
    cfg: { div: "ar1", fmt: "liga1", n: 8 }
  }), env);
  assert.equal(create.status, 200);

  const pick = await worker.fetch(post("https://game.test/act", {
    a: "pick", room, pid: "player1", team
  }), env);
  assert.equal(pick.status, 200);

  const state = await roomState(env, room);
  const data = await state.json();
  assert.equal(data.snapshot.pl.player1.team, team);
  assert.equal(data.snapshot.phase, "pick");
});

test("SEG-09: changing the pid does not dodge the action limit nor write the room state", async () => {
  const { env, storages } = mockEnv();
  const act = (body, ip) => worker.fetch(new Request("https://game.test/act", { method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body) }), env);
  await act({ a: "create", room: "flood2", pid: "player1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 } }, "203.0.113.1");
  const storage = storages.get("flood2");
  let puts = 0; const put = storage.put.bind(storage); storage.put = (...a) => { puts++; return put(...a); };
  const codes = {};
  for (let i = 0; i < 300; i++) { const r = await act({ a: "chat", room: "flood2", pid: "falso" + i, text: "x" }, "203.0.113.9"); codes[r.status] = (codes[r.status] || 0) + 1; }
  assert.equal(codes[429], 60, "after 240 actions from one IP the rest are rejected");
  assert.equal(codes[200], 7, "in the pick phase a newcomer's first action takes one of the 7 free seats");
  assert.equal(puts, 7, "only those joins are saved; rejected actions from outsiders are not");
  // cuatro amigos en la misma red, cada uno con 50 acciones, siguen jugando
  await act({ a: "create", room: "amigos1", pid: "player1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 } }, "203.0.113.1");
  for (const p of ["a1", "a2", "a3"]) assert.equal((await act({ a: "join", room: "amigos1", pid: p, name: p }, "203.0.113.1")).status, 200);
  for (let i = 0; i < 50; i++) for (const p of ["player1", "a1", "a2", "a3"]) assert.notEqual((await act({ a: "chat", room: "amigos1", pid: p, text: "hola " + i }, "203.0.113.1")).status, 429);
});

test("SEG-10: the full room state is not reachable from the public entry", async () => {
  const { env } = mockEnv();
  await worker.fetch(post("https://game.test/act", { a: "create", room: "privada1", pid: "player1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 } }), env);
  for (const path of ["/__cf/rooms/state?room=privada1", "/room/privada1/state"]) {
    const r = await worker.fetch(new Request("https://game.test" + path), env);
    assert.equal(r.status, 404); assert.ok(!(await r.text()).includes("player1"));
  }
});

test("SRV-11: oversized bodies are rejected", async () => {
  const { env } = mockEnv();
  const r = await worker.fetch(post("https://game.test/act", { a: "create", room: "grande1", pid: "player1", name: "x".repeat(40000), cfg: { div: "ar1", fmt: "liga1", n: 8 } }), env);
  assert.equal(r.status, 400); assert.ok(!Engine.rooms.grande1);
});

test("a player who floods a room with actions gets 429 and nothing more is saved", async () => {
  const { env, storages } = mockEnv();
  await worker.fetch(post("https://game.test/act", {
    a: "create", room: "flood1", pid: "player1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 }
  }), env);
  const storage = storages.get("flood1");
  let puts = 0; const put = storage.put.bind(storage); storage.put = (...a) => { puts++; return put(...a); };
  const codes = [];
  for (let i = 0; i < 70; i++) {
    const r = await worker.fetch(post("https://game.test/act", { a: "chat", room: "flood1", pid: "player1", text: "hola " + i }), env);
    codes.push(r.status);
  }
  assert.equal(codes.filter(c => c === 429).length, 70 - 59, "after 60 actions in 30 s the rest are rejected");
  const before = puts;
  const other = await worker.fetch(post("https://game.test/act", { a: "chat", room: "flood1", pid: "player2", text: "otro" }), env);
  assert.notEqual(other.status, 429, "the limit is per player");
  assert.ok(puts >= before, "other players keep saving");
  assert.ok(puts <= 62, "flooding does not keep writing the room state (" + puts + " writes)");
});

test("room state survives recreation of the Durable Object instance", async () => {
  const { env, storages } = mockEnv();
  await worker.fetch(post("https://game.test/act", {
    a: "create", room: "persist1", pid: "player1", name: "DT",
    cfg: { div: "ar1", fmt: "liga1", n: 8 }
  }), env);

  const restarted = new RoomCoordinator({ storage: storages.get("persist1") }, {});
  const state = await restarted.fetch(new Request("https://game.test/room/persist1/state"));
  assert.equal(state.status, 200);
  const data = await state.json();
  assert.equal(data.snapshot.phase, "pick");
  assert.deepEqual(data.snapshot.order, ["player1"]);
});

test("client-supplied account IDs are stripped before the engine receives actions", async () => {
  const { env } = mockEnv();
  const response = await worker.fetch(new Request("https://game.test/act", {
    method: "POST",
    headers: { "content-type": "application/json", "x-clash-auth-user-id": "999999" },
    body: JSON.stringify({
      a: "create", room: "secure1", pid: "player1", uid: 999999, name: "DT",
      cfg: { div: "ar1", fmt: "liga1", n: 8 }
    })
  }), env);
  assert.equal(response.status, 200);

  const state = await roomState(env, "secure1");
  const data = await state.json();
  assert.equal(data.snapshot.pl.player1.uid, undefined);
});


test("session recovery and SSE preserve the frontend delta protocol", async () => {
  const { env } = mockEnv();
  const room = "stream01";
  const create = await worker.fetch(post("https://game.test/act", {
    a: "create", room, pid: "player1", name: "DT",
    cfg: { div: "ar1", fmt: "liga1", n: 8 }
  }), env);
  assert.equal(create.status, 200);

  const session = await worker.fetch(new Request(
    "https://game.test/api/sesion?room=" + room + "&pid=player1"
  ), env);
  assert.deepEqual(await session.json(), { ok: true });

  const stream = await worker.fetch(new Request(
    "https://game.test/ev?room=" + room + "&pid=player1&v=2"
  ), env);
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get("content-type"), /text\/event-stream/);
  const reader = stream.body.getReader();
  let wire = "";
  while (!wire.includes("data:")) {
    const part = await reader.read();
    assert.equal(part.done, false);
    wire += new TextDecoder().decode(part.value);
  }
  const payload = wire.slice(wire.indexOf("data:") + 5).split("\n")[0];
  const event = JSON.parse(payload);
  assert.equal(event.__cf, "full");
  assert.equal(event.v.code, room);
  await reader.cancel();
});

test("teams.json remains available from the bundled game data", async () => {
  const { env } = mockEnv();
  const response = await worker.fetch(new Request("https://game.test/teams.json"), env);
  assert.equal(response.status, 200);
  const divisions = await response.json();
  assert.ok(divisions.some(div => div.id === "ar1"));
});


test("CORS allows only the configured Pages origin", async () => {
  const { env } = mockEnv();
  env.FRONTEND_ORIGINS = "https://clash-futbol.pages.dev";
  const allowed = await worker.fetch(new Request("https://game.test/health", {
    headers: { origin: "https://clash-futbol.pages.dev" }
  }), env);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://clash-futbol.pages.dev");

  const preflight = await worker.fetch(new Request("https://game.test/act", {
    method: "OPTIONS", headers: { origin: "https://clash-futbol.pages.dev" }
  }), env);
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("access-control-allow-headers"), /Authorization/);

  const blocked = await worker.fetch(new Request("https://game.test/health", {
    headers: { origin: "https://evil.example" }
  }), env);
  assert.equal(blocked.status, 403);
});

test("invalid room IDs are rejected before reaching Durable Objects", async () => {
  const { env } = mockEnv();
  const response = await worker.fetch(post("https://game.test/act", {
    a: "create", room: "../bad", pid: "player1", cfg: {}
  }), env);
  assert.equal(response.status, 400);
});

test("malformed actions and missing rooms return controlled errors", async () => {
  const { env } = mockEnv();
  const malformed = await worker.fetch(new Request("https://game.test/act", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{"
  }), env);
  assert.equal(malformed.status, 400);

  const missing = await worker.fetch(new Request(
    "https://game.test/ev?room=missing1&pid=player1"
  ), env);
  assert.equal(missing.status, 404);
});


function mockAuthDatabase() {
  const users = [];
  const sessions = [];
  let nextId = 1;
  const env = {
    __DB_QUERY__: async (statement, params) => {
      if (statement.startsWith("INSERT INTO usuarios")) {
        const [usuario, usuario_lc, pass_hash] = params;
        if (users.some(user => user.usuario_lc === usuario_lc)) return { rows: [], rowCount: 0 };
        const user = { id: nextId++, usuario, usuario_lc, pass_hash };
        users.push(user);
        return { rows: [{ id: user.id, usuario: user.usuario }], rowCount: 1 };
      }
      if (statement.startsWith("INSERT INTO sesiones")) {
        const [token_hash, usuario_id, vence] = params;
        sessions.push({ token_hash, usuario_id, vence });
        return { rows: [], rowCount: 1 };
      }
      if (statement.startsWith("SELECT id, usuario, pass_hash FROM usuarios")) {
        const user = users.find(item => item.usuario_lc === params[0]);
        return { rows: user ? [{ id: user.id, usuario: user.usuario, pass_hash: user.pass_hash }] : [], rowCount: user ? 1 : 0 };
      }
      if (statement.startsWith("UPDATE usuarios SET ultimo_ingreso")) return { rows: [], rowCount: 1 };
      if (statement.startsWith("DELETE FROM sesiones WHERE vence<now()")) return { rows: [], rowCount: 0 };
      if (statement.startsWith("SELECT u.id, u.usuario FROM sesiones")) {
        const session = sessions.find(item => item.token_hash === params[0] && Date.parse(item.vence) > Date.now());
        const user = session && users.find(item => item.id === session.usuario_id);
        return { rows: user ? [{ id: user.id, usuario: user.usuario }] : [], rowCount: user ? 1 : 0 };
      }
      if (statement.startsWith("DELETE FROM sesiones WHERE token_hash")) {
        const index = sessions.findIndex(item => item.token_hash === params[0]);
        if (index >= 0) sessions.splice(index, 1);
        return { rows: [], rowCount: index >= 0 ? 1 : 0 };
      }
      if (statement.startsWith("SELECT razon FROM cuentas_baneadas")) return { rows: [], rowCount: 0 };
      throw new Error("Unexpected SQL in auth test: " + statement);
    }
  };
  return { env, users, sessions };
}

test("account registration, login, token validation and logout use Neon-backed auth", async () => {
  const { env, users, sessions } = mockAuthDatabase();
  const registerResponse = await worker.fetch(post("https://game.test/api/auth/registro", {
    usuario: "Tecnico01", clave: "clave-segura-123"
  }), env);
  assert.equal(registerResponse.status, 200);
  const registered = await registerResponse.json();
  assert.equal(registered.usuario, "Tecnico01");
  assert.equal(typeof registered.token, "string");
  assert.equal(users.length, 1);
  assert.match(users[0].pass_hash, /^pbkdf2\$100000\$/);
  assert.notEqual(users[0].pass_hash, "clave-segura-123");
  assert.equal(sessions.length, 1);

  const duplicate = await worker.fetch(post("https://game.test/api/auth/registro", {
    usuario: "tecnico01", clave: "otra-clave-123"
  }), env);
  assert.equal(duplicate.status, 400);

  const me = await worker.fetch(new Request("https://game.test/api/auth/yo", {
    headers: { authorization: "Bearer " + registered.token }
  }), env);
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { usuario: "Tecnico01" });

  const loginResponse = await worker.fetch(post("https://game.test/api/auth/login", {
    usuario: "TECNICO01", clave: "clave-segura-123"
  }), env);
  assert.equal(loginResponse.status, 200);
  const loggedIn = await loginResponse.json();
  assert.equal(loggedIn.usuario, "Tecnico01");
  assert.notEqual(loggedIn.token, registered.token);

  const logout = await worker.fetch(post("https://game.test/api/auth/logout", {
    tok: loggedIn.token
  }), env);
  assert.equal(logout.status, 200);
  assert.deepEqual(await logout.json(), { ok: 1 });

  const invalid = await worker.fetch(new Request("https://game.test/api/auth/yo", {
    headers: { authorization: "Bearer " + loggedIn.token }
  }), env);
  assert.equal(invalid.status, 401);
});


test("Neon health endpoint checks the configured database adapter", async () => {
  const calls = [];
  const env = {
    __DB_QUERY__: async (statement, params) => {
      calls.push({ statement, params });
      return { rows: [{ ok: 1 }], rowCount: 1 };
    }
  };
  const response = await worker.fetch(new Request("https://game.test/api/db/health"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, database: "connected", value: 1 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].statement, "SELECT 1 AS ok");
});


test("only a validated Neon session can attribute an account to an online player", async () => {
  const { env } = mockAuthDatabase();
  env.ROOMS = mockEnv().env.ROOMS;
  const registerResponse = await worker.fetch(post("https://game.test/api/auth/registro", {
    usuario: "CuentaReal", clave: "clave-segura-456"
  }), env);
  assert.equal(registerResponse.status, 200);
  const account = await registerResponse.json();

  const response = await worker.fetch(new Request("https://game.test/act", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + account.token,
      "x-clash-auth-user-id": "999999"
    },
    body: JSON.stringify({
      a: "create", room: "authroom", pid: "player1", uid: 888888,
      name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 }
    })
  }), env);
  assert.equal(response.status, 200);

  const state = await roomState(env, "authroom");
  const snapshot = (await state.json()).snapshot;
  assert.equal(snapshot.pl.player1.uid, 1);
  assert.notEqual(snapshot.pl.player1.uid, 888888);
  assert.notEqual(snapshot.pl.player1.uid, 999999);
});


function mockSocialDatabase() {
  const users = [];
  const sessions = [];
  const profiles = new Map();
  const friendships = [];
  const carreras = new Map();
  let nextUserId = 1;
  let nextFriendId = 1;
  const env = {
    __DB_QUERY__: async (sql, params) => {
      if (sql.startsWith("INSERT INTO usuarios")) {
        const [usuario, usuario_lc, pass_hash] = params;
        if (users.some(user => user.usuario_lc === usuario_lc)) return { rows: [], rowCount: 0 };
        const user = { id: nextUserId++, usuario, usuario_lc, pass_hash, creado: "2026-01-01T00:00:00Z" };
        users.push(user);
        return { rows: [{ id: user.id, usuario: user.usuario }], rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO sesiones")) {
        const [token_hash, usuario_id, vence] = params;
        sessions.push({ token_hash, usuario_id, vence });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("SELECT id, usuario, pass_hash FROM usuarios")) {
        const user = users.find(item => item.usuario_lc === params[0]);
        return { rows: user ? [{ id: user.id, usuario: user.usuario, pass_hash: user.pass_hash }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("UPDATE usuarios SET ultimo_ingreso") || sql.startsWith("DELETE FROM sesiones WHERE vence<now()")) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) {
        const session = sessions.find(item => item.token_hash === params[0] && Date.parse(item.vence) > Date.now());
        const user = session && users.find(item => item.id === session.usuario_id);
        return { rows: user ? [{ id: user.id, usuario: user.usuario }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("DELETE FROM sesiones WHERE token_hash")) {
        const index = sessions.findIndex(item => item.token_hash === params[0]);
        if (index >= 0) sessions.splice(index, 1);
        return { rows: [], rowCount: index >= 0 ? 1 : 0 };
      }
      if (sql.startsWith("SELECT usuario,creado FROM usuarios WHERE id=")) {
        const user = users.find(item => item.id === Number(params[0]));
        return { rows: user ? [{ usuario: user.usuario, creado: user.creado }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("SELECT club_favorito,descripcion,banner FROM perfiles")) {
        const profile = profiles.get(Number(params[0]));
        return { rows: profile ? [{ club_favorito: profile.club_favorito, descripcion: profile.descripcion, banner: profile.banner ?? null }] : [], rowCount: profile ? 1 : 0 };
      }
      if (sql.startsWith("INSERT INTO perfiles")) {
        const [uid, club] = params;
        if (profiles.has(Number(uid))) return { rows: [], rowCount: 0 };
        profiles.set(Number(uid), { club_favorito: club, descripcion: "" });
        return { rows: [{ club_favorito: club }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT club_favorito FROM perfiles")) {
        const profile = profiles.get(Number(params[0]));
        return { rows: profile ? [{ club_favorito: profile.club_favorito }] : [], rowCount: profile ? 1 : 0 };
      }
      if (sql.startsWith("SELECT count(*)::int AS carreras")) {
        return { rows: [{ carreras: 0, campeonatos: 0, online: 0, clubes: 0, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT count(*)::int AS jugados")) {
        const mm = (carreras.get(Number(params[0])) || []).filter(c => c.modalidad !== "offline" && Number(c.participantes) === 2);
        return { rows: [{ jugados: mm.length, ganados: mm.filter(c => c.campeon).length }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT c.club,c.club_nombre,c.competicion_nombre,c.campeon")) {
        assert.match(sql, /LEFT JOIN usuarios r ON r\.id=c\.rival_id/);
        const mm = (carreras.get(Number(params[0])) || []).filter(c => c.modalidad !== "offline" && Number(c.participantes) === 2);
        return { rows: mm.slice(0, 200), rowCount: Math.min(200, mm.length) };
      }
      if (sql.startsWith("SELECT torneo_id,club,club_nombre")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT club, max(club_nombre)")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT club,finalizado,modalidad,origen,competicion,formato")) {
        const rows = carreras.get(Number(params[0])) || [];
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith("SELECT club,club_nombre,modalidad,competicion_nombre")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("UPDATE perfiles SET banner=")) {
        const profile = profiles.get(Number(params[0]));
        if (!profile) return { rows: [], rowCount: 0 };
        profile.banner = params[1];
        return { rows: [{ usuario_id: params[0] }], rowCount: 1 };
      }
      if (sql.startsWith("UPDATE perfiles SET descripcion=")) {
        const profile = profiles.get(Number(params[0]));
        if (!profile) return { rows: [], rowCount: 0 };
        profile.descripcion = params[1];
        return { rows: [{ descripcion: params[1] }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT u.id,u.usuario,u.creado,p.club_favorito,p.descripcion,p.banner")) {
        const user = users.find(item => item.usuario_lc === params[0]);
        if (!user) return { rows: [], rowCount: 0 };
        const profile = profiles.get(user.id);
        return { rows: [{
          id: user.id, usuario: user.usuario, creado: user.creado,
          club_favorito: profile?.club_favorito || null, descripcion: profile?.descripcion || "", banner: profile?.banner ?? null
        }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT u.usuario,p.club_favorito,c.torneo_id")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT club,club_nombre,competicion_nombre")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT count(*)::int AS n FROM amistades WHERE de_id=")) {
        const count = friendships.filter(item => item.de_id === Number(params[0]) && item.estado === "pendiente").length;
        return { rows: [{ n: count }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT count(*)::int AS n FROM amistades WHERE (de_id=")) {
        const uid = Number(params[0]);
        const count = friendships.filter(item => (item.de_id === uid || item.a_id === uid) && item.estado === "aceptada").length;
        return { rows: [{ n: count }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT id,usuario FROM usuarios WHERE usuario_lc=")) {
        const user = users.find(item => item.usuario_lc === params[0]);
        return { rows: user ? [{ id: user.id, usuario: user.usuario }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("SELECT id,de_id,a_id,estado FROM amistades")) {
        const [a, b] = params.map(Number);
        const row = friendships.find(item => (item.de_id === a && item.a_id === b) || (item.de_id === b && item.a_id === a));
        return { rows: row ? [{ id: row.id, de_id: row.de_id, a_id: row.a_id, estado: row.estado }] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith("INSERT INTO amistades")) {
        const [from, to] = params.map(Number);
        if (friendships.some(item => (item.de_id === from && item.a_id === to) || (item.de_id === to && item.a_id === from))) return { rows: [], rowCount: 0 };
        const row = { id: nextFriendId++, de_id: from, a_id: to, estado: "pendiente", creada: "2026-01-02T00:00:00Z", aceptada: null };
        friendships.push(row);
        return { rows: [{ id: row.id }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT a.id,a.de_id,a.a_id")) {
        const uid = Number(params[0]);
        const rows = friendships.filter(item => item.de_id === uid || item.a_id === uid).map(item => ({
          ...item,
          de_usuario: users.find(user => user.id === item.de_id)?.usuario,
          a_usuario: users.find(user => user.id === item.a_id)?.usuario,
          de_club: profiles.get(item.de_id)?.club_favorito || null,
          a_club: profiles.get(item.a_id)?.club_favorito || null
        }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith("SELECT de_id FROM amistades WHERE id=")) {
        const [id, uid] = params.map(Number);
        const row = friendships.find(item => item.id === id && item.a_id === uid && item.estado === "pendiente");
        return { rows: row ? [{ de_id: row.de_id }] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith("UPDATE amistades SET estado='aceptada'")) {
        const [id, uid] = params.map(Number);
        const row = friendships.find(item => item.id === id && item.a_id === uid && item.estado === "pendiente");
        if (!row) return { rows: [], rowCount: 0 };
        row.estado = "aceptada";
        row.aceptada = "2026-01-03T00:00:00Z";
        return { rows: [{ id }], rowCount: 1 };
      }
      if (sql.startsWith("DELETE FROM amistades WHERE id=")) {
        const [id, uid] = params.map(Number);
        const index = friendships.findIndex(item => item.id === id && (sql.includes("de_id=$2") ? item.de_id === uid : item.a_id === uid) && item.estado === "pendiente");
        if (index < 0) return { rows: [], rowCount: 0 };
        const [deleted] = friendships.splice(index, 1);
        return { rows: [{ id: deleted.id }], rowCount: 1 };
      }
      if (sql.startsWith("DELETE FROM amistades WHERE estado='aceptada'")) {
        const [a, b] = params.map(Number);
        const index = friendships.findIndex(item => item.estado === "aceptada" &&
          ((item.de_id === a && item.a_id === b) || (item.de_id === b && item.a_id === a)));
        if (index < 0) return { rows: [], rowCount: 0 };
        const [deleted] = friendships.splice(index, 1);
        return { rows: [{ id: deleted.id }], rowCount: 1 };
      }
      throw new Error("Unexpected SQL in social test: " + sql);
    }
  };
  return { env, users, profiles, friendships, carreras };
}

async function createAccount(env, username, ip) {
  const response = await worker.fetch(post("https://game.test/api/auth/registro", {
    usuario: username, clave: "clave-segura-123"
  }, ip ? { "cf-connecting-ip": ip } : undefined), env);
  assert.equal(response.status, 200);
  return response.json();
}

test("profile endpoint and favorite club preserve one-time selection", async () => {
  const { env, profiles } = mockSocialDatabase();
  const account = await createAccount(env, "PerfilUno");
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };

  const profile = await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env);
  assert.equal(profile.status, 200);
  const initial = await profile.json();
  assert.equal(initial.usuario, "PerfilUno");
  assert.equal(initial.perfilCompleto, false);
  assert.equal(initial.clubFavorito, null);

  const favorite = await worker.fetch(new Request("https://game.test/api/auth/favorito", {
    method: "POST", headers, body: JSON.stringify({ club: "boca" })
  }), env);
  assert.equal(favorite.status, 200);
  assert.deepEqual(await favorite.json(), { ok: 1, clubFavorito: "boca" });
  assert.equal(profiles.get(1).club_favorito, "boca");

  const secondChoice = await worker.fetch(new Request("https://game.test/api/auth/favorito", {
    method: "POST", headers, body: JSON.stringify({ club: "river" })
  }), env);
  assert.equal(secondChoice.status, 409);
  assert.equal((await secondChoice.json()).clubFavorito, "boca");

  const invalidClub = await worker.fetch(new Request("https://game.test/api/auth/favorito", {
    method: "POST", headers, body: JSON.stringify({ club: "not-a-club" })
  }), env);
  assert.equal(invalidClub.status, 400);
});

test("profile totals and the coach's phrase (descripcion)", async () => {
  const { env, profiles } = mockSocialDatabase();
  const account = await createAccount(env, "FraseDT");
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  const send = text => worker.fetch(new Request("https://game.test/api/auth/descripcion", { method: "POST", headers, body: JSON.stringify({ descripcion: text }) }), env);

  const early = await send("Antes del club");
  assert.equal(early.status, 400, "sin club favorito todavía no hay perfil para guardar la frase");
  await worker.fetch(new Request("https://game.test/api/auth/favorito", { method: "POST", headers, body: JSON.stringify({ club: "boca" }) }), env);

  const saved = await send("  El que no hace,\n\u200bve  ");
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { ok: 1, descripcion: "El que no hace, ve" });
  assert.equal(profiles.get(1).descripcion, "El que no hace, ve");

  const long = await send("x".repeat(61));
  assert.equal(long.status, 400);
  assert.equal(profiles.get(1).descripcion, "El que no hace, ve", "una frase de más de 60 caracteres no se guarda");

  const anon = await worker.fetch(new Request("https://game.test/api/auth/descripcion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ descripcion: "hola" }) }), env);
  assert.equal(anon.status, 401);

  const profile = await (await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env)).json();
  assert.equal(profile.descripcion, "El que no hace, ve");
  for (const key of ["pj", "g", "e", "p", "gf", "gc", "pts"]) assert.equal(profile.resumen[key], 0, "el resumen trae el total " + key);
  assert.deepEqual(profile.clubes, []);
  assert.equal(profile.mejor, null);

  const pub = await (await worker.fetch(new Request("https://game.test/api/tecnico?usuario=FraseDT"), env)).json();
  assert.equal(pub.descripcion, "El que no hace, ve", "la frase se ve en el perfil público");
});

test("banner del perfil: se guarda, se lee en el propio y en el público, y no muestra logros sin ganar", async () => {
  const { env, profiles } = mockSocialDatabase();
  const account = await createAccount(env, "BannerDT");
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  const send = (body, h = headers) => worker.fetch(new Request("https://game.test/api/auth/banner", { method: "POST", headers: h, body: JSON.stringify(body) }), env);
  const mine = async () => (await (await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env)).json());
  const banner = { d: "sash", c: ["#0b2a6b", "#ffffff"], n: "dt", l: ["diez"] };

  assert.equal((await send({ banner })).status, 400, "sin club favorito todavía no hay perfil");
  await worker.fetch(new Request("https://game.test/api/auth/favorito", { method: "POST", headers, body: JSON.stringify({ club: "quilmes" }) }), env);
  assert.equal((await mine()).banner, null, "de entrada es el del club");
  assert.equal((await send({ banner }, { "content-type": "application/json" })).status, 401);
  assert.equal((await send({})).status, 400);
  assert.equal((await send({ banner: { ...banner, c: ["red", "blue"] } })).status, 400);
  assert.equal(profiles.get(1).banner, undefined, "lo inválido no se guarda");

  const saved = await send({ banner });
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { ok: 1 });
  assert.deepEqual(JSON.parse(profiles.get(1).banner), banner);
  const visto = { d: "sash", c: ["#0b2a6b", "#ffffff"], n: "dt", l: [] };
  assert.deepEqual((await mine()).banner, visto, "un logro que no ganó no se muestra");
  const pub = await (await worker.fetch(new Request("https://game.test/api/tecnico?usuario=BannerDT"), env)).json();
  assert.deepEqual(pub.banner, visto);
  assert.equal(pub.clubFavorito, "quilmes", "el club favorito no cambia");

  assert.equal((await send({ banner: null })).status, 200);
  assert.equal((await mine()).banner, null, "vuelve al del club");
});

test("logros: el perfil propio y el público traen los 34 logros calculadas desde todas las carreras", async () => {
  const { env, carreras } = mockSocialDatabase();
  const account = await createAccount(env, "Medallas");
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  await worker.fetch(new Request("https://game.test/api/auth/favorito", { method: "POST", headers, body: JSON.stringify({ club: "boca" }) }), env);
  const fila = o => ({ club: "boca", modalidad: "clasico", competicion: "ar1", formato: "liga2", participantes: 10, posicion: 1, resultado: "Campeón", campeon: true, pj: 18, g: 15, e: 3, p: 0, gf: 50, gc: 8, pts: 48, competitivo: false, ...o });
  carreras.set(1, [fila({ filosofia: "lirica" }), fila({ campeon: false, posicion: 4, resultado: "4.º", p: 5, pts: 30 })]);

  const own = await (await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env)).json();
  assert.equal(own.logros.length, 34);
  const ok = new Set(own.logros.filter(l => l.ok).map(l => l.id));
  for (const id of ["primera", "lirica", "liguero", "corazon", "invicto", "muralla", "aplanadora", "paliza"]) assert.ok(ok.has(id), "desbloqueado: " + id);
  for (const id of ["copero", "rustica", "ofensiva", "dinastia", "verificado", "regional", "diez"]) assert.ok(!ok.has(id), "bloqueado: " + id);
  assert.deepEqual(own.logros.find(l => l.id === "fiel"), { ...own.logros.find(l => l.id === "fiel"), prog: 2, meta: 10, ok: false });

  const pub = await (await worker.fetch(new Request("https://game.test/api/tecnico?usuario=Medallas"), env)).json();
  assert.deepEqual(pub.logros, own.logros, "el perfil público muestra los mismos logros");
});

test("friends API supports request, receive, accept, list and remove", async () => {
  const { env, friendships } = mockSocialDatabase();
  const alice = await createAccount(env, "TecnicoA");
  const bob = await createAccount(env, "TecnicoB");
  const auth = token => ({ authorization: "Bearer " + token, "content-type": "application/json" });

  const sent = await worker.fetch(new Request("https://game.test/api/amigos/solicitar", {
    method: "POST", headers: auth(alice.token), body: JSON.stringify({ usuario: "TecnicoB" })
  }), env);
  assert.equal(sent.status, 200);
  assert.deepEqual(await sent.json(), { ok: 1, estado: "pendiente", usuario: "TecnicoB" });
  assert.equal(friendships.length, 1);

  const bobList = await worker.fetch(new Request("https://game.test/api/amigos", {
    headers: auth(bob.token)
  }), env);
  const received = await bobList.json();
  assert.equal(received.recibidas.length, 1);
  assert.equal(received.recibidas[0].usuario, "TecnicoA");

  const accept = await worker.fetch(new Request("https://game.test/api/amigos/responder", {
    method: "POST", headers: auth(bob.token), body: JSON.stringify({ id: 1, accion: "aceptar" })
  }), env);
  assert.equal(accept.status, 200);
  assert.deepEqual(await accept.json(), { ok: 1 });

  const aliceList = await worker.fetch(new Request("https://game.test/api/amigos", {
    headers: auth(alice.token)
  }), env);
  const accepted = await aliceList.json();
  assert.equal(accepted.amigos.length, 1);
  assert.equal(accepted.amigos[0].usuario, "TecnicoB");
  assert.ok("club" in accepted.amigos[0], "la lista trae el club elegido por el amigo");

  // presencia: en línea quien consultó hace poco; sin el servidor en vivo, la lista sale igual y sin el dato
  assert.equal("enLinea" in accepted.amigos[0], false);
  const hub = new ChatHub({}), conHub = { ...env, CHAT: { idFromName: name => name, get: () => hub } };
  const lista = async (e, token) => (await (await worker.fetch(new Request("https://game.test/api/amigos", { headers: auth(token) }), e)).json()).amigos[0];
  assert.equal((await lista(conHub, alice.token)).enLinea, false);
  assert.equal((await lista(conHub, bob.token)).enLinea, true);
  assert.equal((await lista(conHub, alice.token)).enLinea, true);
  for (const id of hub.vistos.keys()) hub.vistos.set(id, Date.now() - PRESENCIA_MS - 1);
  assert.equal((await lista(conHub, alice.token)).enLinea, false);
  assert.equal(hub.vistos.size, 1, "los vencidos se olvidan");
  const roto = { ...env, CHAT: { idFromName: name => name, get: () => { throw new Error("sin hub"); } } };
  assert.equal((await lista(roto, alice.token)).usuario, "TecnicoB");

  const remove = await worker.fetch(new Request("https://game.test/api/amigos/quitar", {
    method: "POST", headers: auth(alice.token), body: JSON.stringify({ id: 2 })
  }), env);
  assert.equal(remove.status, 200);
  assert.deepEqual(await remove.json(), { ok: 1 });
  assert.equal(friendships.length, 0);
});

test("public technician profile is available without authentication", async () => {
  const { env } = mockSocialDatabase();
  const account = await createAccount(env, "PerfilPublico");
  const favorite = await worker.fetch(post("https://game.test/api/auth/favorito", {
    tok: account.token, club: "river"
  }), env);
  assert.equal(favorite.status, 200);

  const response = await worker.fetch(new Request("https://game.test/api/tecnico?usuario=PerfilPublico"), env);
  assert.equal(response.status, 200);
  const profile = await response.json();
  assert.equal(profile.usuario, "PerfilPublico");
  assert.equal(profile.clubFavorito, "river");
  assert.equal(profile.resumen.puntos, 0);
  assert.equal(profile.resumenOffline.puntos, 0, "SEG-04: el perfil trae el resumen offline aparte");
  assert.deepEqual(profile.historial, []);
});


test("mano a mano con un amigo: invitar, aceptar, rechazar, cancelar, cruzada y sin mezclarse con el rival al azar", async () => {
  const limpiar = () => { for (const [code, room] of Object.entries(Engine.rooms)) if (room.mm) Engine.removeRoom(code); };
  limpiar();
  const social = mockSocialDatabase(), salas = mockEnv(), hub = new ChatHub({});
  const env = { ...salas.env, ...social.env, ROOMS: salas.env.ROOMS, RANDOM: salas.env.RANDOM, LOBBY: salas.env.LOBBY, CHAT: { idFromName: n => n, get: () => hub } };
  const ana = await createAccount(env, "InvitaA", "198.51.100.90"), beto = await createAccount(env, "InvitaB", "198.51.100.90"), ceci = await createAccount(env, "InvitaC", "198.51.100.90");
  const pedir = async (ruta, token, body) => {
    const r = await worker.fetch(new Request("https://game.test/api/" + ruta, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
    return { status: r.status, ...(await r.json()) };
  };
  await pedir("amigos/solicitar", ana.token, { usuario: "InvitaB" });
  const sol = (await pedir("amigos", beto.token)).recibidas[0];
  await pedir("amigos/responder", beto.token, { id: sol.sol, accion: "aceptar" });
  const idB = (await pedir("amigos", ana.token)).amigos[0].id, idA = sol.id;
  const invita = () => pedir("mano/invitar", ana.token, { pid: "inv-a", name: "Ana", id: idB, uid: 999 });

  assert.equal((await pedir("mano/invitar", null, { pid: "x", id: idB })).status, 401, "hace falta cuenta");
  assert.match((await pedir("mano/invitar", ceci.token, { pid: "x", id: idB })).error, /tus amigos/);
  const uno = await invita();
  assert.match(uno.room, /^mm[a-z0-9]{8}$/);
  assert.equal(Engine.rooms[uno.room].mm.inv.n, "InvitaB");
  const recibe = await pedir("amigos", beto.token);
  assert.deepEqual(recibe.invitaciones.map(x => [x.de, x.code]), [[Number(idA), uno.room]]);
  assert.ok(recibe.invitaciones[0].l > 170000 && recibe.invitaciones[0].l <= 180000);
  assert.deepEqual((await pedir("amigos", ana.token)).invitaciones, [], "quien invita no recibe su propia invitación");
  assert.match((await pedir("mano/aceptar", ceci.token, { pid: "inv-c", code: uno.room })).error, /venció/, "con el código no alcanza");
  assert.equal((await pedir("mano/rechazar", ceci.token, { code: uno.room })).status, 400);
  const azar = await pedir("mano", beto.token, { pid: "inv-b2", name: "Beto" });
  assert.notEqual(azar.room, uno.room, "el rival al azar no entra en una sala reservada");
  assert.equal((await pedir("mano/aceptar", beto.token, { pid: "inv-b", name: "Beto", code: uno.room })).room, uno.room);
  assert.equal(Engine.rooms[uno.room].phase, "mmc");
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones, [], "aceptada, se borra el aviso");

  const dos = await invita();
  assert.equal((await pedir("mano/rechazar", beto.token, { code: dos.room })).ok, 1);
  assert.equal(Engine.rooms[dos.room].closed, "rechazo");
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones, []);

  await invita(); const cuatro = await invita();
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones.map(x => x.code), [cuatro.room], "una sola invitación por persona");
  const cruzada = await pedir("mano/invitar", beto.token, { pid: "inv-b", name: "Beto", id: idA });
  assert.equal(cruzada.room, cuatro.room, "si los dos se invitan, misma sala");

  await invita();
  await pedir("mano/cancelar", ana.token, {});
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones, []);
  await invita();
  for (const x of hub.invitaciones.values()) x.hasta = Date.now() - 1;
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones, [], "la vencida no se muestra");

  // Invitar a un amigo a la sala privada en la que estoy, con el nombre que le puso el anfitrión.
  const accion = body => worker.fetch(new Request("https://game.test/act", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ room: "salaami1", ...body }) }), env).then(r => r.json());
  assert.equal((await accion({ a: "create", pid: "inv-a", name: "Ana", cfg: { div: "ar2", fmt: "liga1", n: 4 } })).ok, true);
  assert.equal((await accion({ a: "rname", pid: "inv-a", v: "La Doce" })).ok, true);
  const aSala = (token, body) => pedir("mano/sala", token, { pid: "inv-a", id: idB, code: "salaami1", ...body });
  assert.equal((await aSala(null)).status, 401);
  assert.match((await aSala(ana.token, { pid: "otro" })).error, /en la que estés/);
  assert.match((await aSala(ceci.token)).error, /tus amigos/);
  assert.equal((await aSala(ana.token)).ok, 1);
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones.map(x => [x.de, x.code, x.sala]), [[Number(idA), "salaami1", "La Doce"]]);
  const mm = await pedir("mano/invitar", beto.token, { pid: "inv-b", name: "Beto", id: idA });
  assert.match(mm.room, /^mm/, "una invitación a sala no se confunde con un mano a mano");
  assert.equal((await pedir("mano/sala-no", beto.token, { code: "salaami1" })).ok, 1);
  assert.deepEqual((await pedir("amigos", beto.token)).invitaciones, []);
  const info = await pedir("sala-info?code=salaami1");
  assert.deepEqual([info.nom, info.dt], ["La Doce", "Ana"]);
  Engine.removeRoom("salaami1");
  limpiar();
});

let nextChatMockBase = 1000;
function mockChatDatabase() {
  const users = [], sessions = [], profiles = new Map(), messages = [], reactions = [];
  const sanctions = new Map(), moderators = new Set(), events = [];
  let nextUserId = nextChatMockBase, nextMessageId = 1;
  nextChatMockBase += 100;
  const env = {
    // CHAT_OWNER_ID se fija en cada test con el id de la cuenta propietaria (nunca por nombre).
    CHAT: {
      idFromName: name => name,
      get: () => ({ fetch: async request => {
        const url = new URL(request.url);
        if (url.pathname === "/broadcast") {
          const body = await request.json();
          events.push(body);
          return new Response(JSON.stringify({ ok: true }));
        }
        if (url.pathname === "/stream") return new Response("stream");
        return new Response("not found", { status: 404 });
      }})
    },
    __DB_QUERY__: async (sql, params) => {
      if (sql.startsWith("INSERT INTO usuarios")) {
        const [usuario, usuario_lc, pass_hash] = params;
        const user = { id: nextUserId++, usuario, usuario_lc, pass_hash, creado: "2026-01-01T00:00:00Z" };
        users.push(user);
        return { rows: [{ id: user.id, usuario }], rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO sesiones")) {
        sessions.push({ token_hash: params[0], usuario_id: params[1], vence: params[2] });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("SELECT id, usuario, pass_hash FROM usuarios")) {
        const user = users.find(row => row.usuario_lc === params[0]);
        return { rows: user ? [{ id: user.id, usuario: user.usuario, pass_hash: user.pass_hash }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) {
        const session = sessions.find(row => row.token_hash === params[0] && Date.parse(row.vence) > Date.now());
        const user = session && users.find(row => row.id === session.usuario_id);
        return { rows: user ? [{ id: user.id, usuario: user.usuario }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("UPDATE usuarios SET ultimo_ingreso") || sql.startsWith("DELETE FROM sesiones WHERE vence<now()")) return { rows: [], rowCount: 1 };
      if (sql.startsWith("SELECT 1 FROM chat_moderadores")) return { rows: moderators.has(Number(params[0])) ? [{ "?column?": 1 }] : [], rowCount: moderators.has(Number(params[0])) ? 1 : 0 };
      if (sql.startsWith("SELECT tipo,hasta FROM chat_sanciones")) {
        const row = sanctions.get(Number(params[0]));
        const active = row && (row.tipo === "suspension" || !row.hasta || Date.parse(row.hasta) > Date.now());
        return { rows: active ? [{ tipo: row.tipo, hasta: row.hasta }] : [], rowCount: active ? 1 : 0 };
      }
      if (sql.startsWith("SELECT u.usuario,p.club_favorito FROM usuarios")) {
        const user = users.find(row => row.id === Number(params[0]));
        const profile = profiles.get(Number(params[0]));
        return { rows: user ? [{ usuario: user.usuario, club_favorito: profile?.club_favorito || null }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("INSERT INTO chat_mensajes")) {
        const row = { id: nextMessageId++, usuario_id: Number(params[0]), usuario: params[1], mensaje: params[2], canal: params[3] || "global", sala: params[4] || null, creado: "2026-01-02T00:00:00Z", eliminado: false };
        messages.push(row);
        return { rows: [{ id: row.id, usuario: row.usuario, mensaje: row.mensaje, creado: row.creado, canal: row.canal, sala: row.sala }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT m.id,m.usuario,m.mensaje")) {
        const uid = params[1] == null ? null : Number(params[1]);
        const rows = messages.filter(row => !row.eliminado && (row.canal || "global") === (params[3] || "global")).slice(-Number(params[0])).map(row => ({
          id: row.id, usuario: row.usuario, mensaje: row.mensaje, creado: row.creado, canal: row.canal, sala: row.sala,
          club_favorito: profiles.get(row.usuario_id)?.club_favorito || null,
          likes: reactions.filter(v => v.mensaje_id === row.id && v.valor === 1).length,
          dislikes: reactions.filter(v => v.mensaje_id === row.id && v.valor === -1).length,
          mi_voto: reactions.find(v => v.mensaje_id === row.id && v.usuario_id === uid)?.valor || 0,
          mio: row.usuario_id === uid, es_owner: params[2] != null && row.usuario_id === Number(params[2])
        }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith("UPDATE chat_mensajes SET eliminado=true")) {
        const row = messages.find(item => item.id === Number(params[0]));
        if (row) row.eliminado = true;
        return { rows: [], rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith("DELETE FROM chat_reacciones WHERE mensaje_id=")) {
        const before = reactions.length;
        for (let i = reactions.length - 1; i >= 0; i--) if (reactions[i].mensaje_id === Number(params[0])) reactions.splice(i, 1);
        return { rows: [], rowCount: before - reactions.length };
      }
      if (sql.startsWith("SELECT usuario_id FROM chat_mensajes")) {
        const row = messages.find(item => item.id === Number(params[0]) && !item.eliminado);
        return { rows: row ? [{ usuario_id: row.usuario_id }] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith("DELETE FROM chat_reacciones WHERE mensaje_id=$1 AND usuario_id=$2 AND valor=$3")) {
        const index = reactions.findIndex(row => row.mensaje_id === Number(params[0]) && row.usuario_id === Number(params[1]) && row.valor === Number(params[2]));
        if (index < 0) return { rows: [], rowCount: 0 };
        const [row] = reactions.splice(index, 1);
        return { rows: [{ mensaje_id: row.mensaje_id }], rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO chat_reacciones")) {
        const [mensaje_id, usuario_id, valor] = params.map(Number);
        const old = reactions.find(row => row.mensaje_id === mensaje_id && row.usuario_id === usuario_id);
        if (old) old.valor = valor;
        else reactions.push({ mensaje_id, usuario_id, valor });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("SELECT COUNT(*) FILTER(WHERE valor=1)")) {
        const rows = reactions.filter(row => row.mensaje_id === Number(params[0]));
        return { rows: [{ likes: rows.filter(row => row.valor === 1).length, dislikes: rows.filter(row => row.valor === -1).length, mi_voto: rows.find(row => row.usuario_id === Number(params[1]))?.valor || 0 }], rowCount: 1 };
      }
      if (sql.startsWith("SELECT u.usuario FROM chat_reacciones")) {
        const rows = reactions.filter(row => row.mensaje_id === Number(params[0]) && row.valor === Number(params[1])).map(row => ({ usuario: users.find(user => user.id === row.usuario_id)?.usuario }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith("SELECT id,usuario FROM usuarios WHERE usuario_lc=")) {
        const user = users.find(row => row.usuario_lc === params[0]);
        return { rows: user ? [{ id: user.id, usuario: user.usuario }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.startsWith("INSERT INTO chat_sanciones")) {
        const [uid, tipo, hasta, razon, por_id] = sql.includes("'mute'") ? [params[0], "mute", params[1], params[2], params[3]] : [params[0], "suspension", null, params[1], params[2]];
        sanctions.set(Number(uid), { tipo, hasta, razon, por_id });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("SELECT por_id FROM chat_sanciones")) {
        const row = sanctions.get(Number(params[0]));
        return { rows: row ? [{ por_id: row.por_id }] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith("DELETE FROM chat_sanciones")) {
        const deleted = sanctions.delete(Number(params[0]));
        return { rows: deleted ? [{ usuario_id: Number(params[0]) }] : [], rowCount: deleted ? 1 : 0 };
      }
      if (sql.startsWith("INSERT INTO chat_moderadores")) {
        moderators.add(Number(params[0]));
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("DELETE FROM chat_moderadores")) {
        const deleted = moderators.delete(Number(params[0]));
        return { rows: deleted ? [{ usuario_id: Number(params[0]) }] : [], rowCount: deleted ? 1 : 0 };
      }
      throw new Error("Unexpected chat SQL: " + sql);
    }
  };
  return { env, users, profiles, messages, reactions, sanctions, moderators, events };
}

test("public chat history, authenticated sending, profanity filter and live event", async () => {
  const { env, users, profiles, messages, events } = mockChatDatabase();
  const account = await createAccount(env, "ChatUser");
  profiles.set(users[0].id, { club_favorito: "boca" });
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  const sent = await worker.fetch(new Request("https://game.test/api/chat", {
    method: "POST", headers, body: JSON.stringify({ mensaje: "Hola poronga" })
  }), env);
  assert.equal(sent.status, 200);
  const payload = await sent.json();
  assert.equal(payload.mensaje.mensaje, "Hola •••••••");
  assert.equal(messages.length, 1);
  assert.equal(events.at(-1).tipo, "mensaje");

  const history = await worker.fetch(new Request("https://game.test/api/chat?limit=20"), env);
  assert.equal(history.status, 200);
  const list = await history.json();
  assert.equal(list.enabled, true);
  assert.equal(list.mensajes.length, 1);
  assert.equal(list.mensajes[0].club_favorito, "boca");
});

test("chat requires login to write and favorite club to post", async () => {
  const { env } = mockChatDatabase();
  const account = await createAccount(env, "ChatNoClub");
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  const denied = await worker.fetch(new Request("https://game.test/api/chat", {
    method: "POST", headers, body: JSON.stringify({ mensaje: "Hola" })
  }), env);
  assert.equal(denied.status, 403);
  const anonymous = await worker.fetch(post("https://game.test/api/chat", { mensaje: "Hola" }), env);
  assert.equal(anonymous.status, 401);
});

test("chat reactions, owner moderation permissions and sanctions are enforced", async () => {
  const { env, users, profiles, messages, reactions, sanctions, moderators } = mockChatDatabase();
  const author = await createAccount(env, "ChatAutor");
  const user = await createAccount(env, "ChatOtro");
  const owner = await createAccount(env, "Propietario");
  env.CHAT_OWNER_ID = String(users[2].id);
  profiles.set(users[0].id, { club_favorito: "boca" });
  profiles.set(users[1].id, { club_favorito: "river" });
  profiles.set(users[2].id, { club_favorito: "independiente" });
  const auth = token => ({ authorization: "Bearer " + token, "content-type": "application/json" });

  const sent = await worker.fetch(new Request("https://game.test/api/chat", {
    method: "POST", headers: auth(author.token), body: JSON.stringify({ mensaje: "Buenas" })
  }), env);
  assert.equal(sent.status, 200);
  const messageId = (await sent.json()).mensaje.id;
  const voted = await worker.fetch(new Request("https://game.test/api/chat/reaccion", {
    method: "POST", headers: auth(user.token), body: JSON.stringify({ id: messageId, valor: 1 })
  }), env);
  assert.equal(voted.status, 200);
  assert.equal((await voted.json()).reaccion.likes, 1);
  assert.equal(reactions.length, 1);

  const unauthorizedMod = await worker.fetch(new Request("https://game.test/api/chat/moderar", {
    method: "POST", headers: auth(user.token), body: JSON.stringify({ usuario: "ChatAutor", accion: "suspender" })
  }), env);
  assert.equal(unauthorizedMod.status, 403);

  const mute = await worker.fetch(new Request("https://game.test/api/chat/moderar", {
    method: "POST", headers: auth(owner.token), body: JSON.stringify({ usuario: "ChatAutor", accion: "silenciar", minutos: 5, razon: "spam" })
  }), env);
  assert.equal(mute.status, 200);
  assert.equal(sanctions.get(users[0].id).tipo, "mute");

  const suspended = await createAccount(env, "ChatSuspendido");
  profiles.set(users[3].id, { club_favorito: "racing" });
  sanctions.set(users[3].id, { tipo: "suspension", hasta: null });
  const suspendedPost = await worker.fetch(new Request("https://game.test/api/chat", {
    method: "POST", headers: auth(suspended.token), body: JSON.stringify({ mensaje: "No debería pasar" })
  }), env);
  assert.equal(suspendedPost.status, 403);
  assert.match((await suspendedPost.json()).error, /suspendida/);
  assert.equal(messages.length, 1);

  const promote = await worker.fetch(new Request("https://game.test/api/chat/moderar", {
    method: "POST", headers: auth(owner.token), body: JSON.stringify({ usuario: "ChatOtro", accion: "moderar" })
  }), env);
  assert.equal(promote.status, 200);
  assert.ok(moderators.has(users[1].id));
});

test("ChatHub broadcasts live SSE events to connected clients", async () => {
  const hub = new ChatHub({ storage: {} });
  const streamResponse = await hub.fetch(new Request("https://chat.test/stream"));
  const reader = streamResponse.body.getReader();
  const first = await reader.read();
  assert.match(new TextDecoder().decode(first.value), /event: conectado/);
  await hub.fetch(new Request("https://chat.test/broadcast", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ tipo: "mensaje", data: { id: 7, mensaje: "hola" } })
  }));
  const event = await reader.read();
  assert.match(new TextDecoder().decode(event.value), /event: mensaje/);
  assert.match(new TextDecoder().decode(event.value), /"id":7/);
  await reader.cancel();
});


test("club palmares ranking preserves modality, season and tie rules", () => {
  const rows = [
    { club: "ar_boca", club_nombre: "Boca", modalidad: "clasico", competicion: "ar1", formato: "liga1", finalizado: "2026-01-01T00:00:00Z" },
    { club: "ar_boca", club_nombre: "Boca", modalidad: "offline", competicion: "custom", formato: "copa", finalizado: "2026-02-01T00:00:00Z" },
    { club: "ar_river", club_nombre: "River", modalidad: "clasico", competicion: "ar1", formato: "liga1", finalizado: "2026-03-01T00:00:00Z" }
  ];
  assert.equal(rankRows(rows, { mod: "online" }).rows[0].club, "ar_boca");
  assert.equal(rankRows(rows, { mod: "offline" }).rows[0].club, "ar_boca");
  assert.equal(rankRows(rows, { mod: "online", year: 2026 }).total, 2);
});

test("offline title validation keeps the existing club, format and participant constraints", () => {
  const validClub = Data.DIVS.find(div => div.id === "ar1").teams[0].id;
  const valid = offlineTitleRecord({ tid: "torneo123456", comp: "ar1", club: validClub, fmt: "liga1", n: 8 }, Data);
  assert.equal(typeof valid, "object");
  assert.equal(valid.mod, "offline");
  assert.equal(valid.competitivo, true);
  assert.equal(offlineTitleRecord({ tid: "torneo123456", comp: "ar1", club: "no-existe", fmt: "liga1", n: 8 }, Data), "El club no pertenece a esa competición");
  assert.equal(offlineTitleRecord({ tid: "torneo123456", comp: "ar1", club: validClub, fmt: "liga1", n: 3 }, Data), "Cantidad de equipos inválida");
});

test("Sudamericana: el registro offline acepta la llave de 40 (con los terceros de la Libertadores) y clubes de afuera", () => {
  assert.equal(typeof offlineTitleRecord({ tid: "sud123456789", comp: "sudamericana", club: "racing", fmt: "grupos", n: 40 }, Data), "object");
  assert.equal(typeof offlineTitleRecord({ tid: "sud123456789", comp: "sudamericana", club: "rosario", fmt: "grupos", n: 40 }, Data), "object");   // 3.º de la Libertadores que jugó el playoff
  assert.equal(offlineTitleRecord({ tid: "sud123456789", comp: "sudamericana", club: "racing", fmt: "grupos", n: 41 }, Data), "Cantidad de equipos inválida");
  assert.equal(offlineTitleRecord({ tid: "lib123456789", comp: "libertadores", club: "rosario", fmt: "grupos", n: 40 }, Data), "Cantidad de equipos inválida");
  assert.equal(offlineTitleRecord({ tid: "reg123456789", comp: "regional", club: "ra_boxingclub", fmt: "grupos", n: 39 }, Data).compNombre, "Torneo Regional Amateur 2026");
  // Se puede jugar con cualquier club del juego en lugar de uno, o desde la fase previa.
  for (const [comp, club, n] of [["sudamericana", "huracan", 40], ["libertadores", "huracan", 32], ["libertadores", "uy_racing", 32], ["libertadores", "br_bahia", 19]]) assert.equal(typeof offlineTitleRecord({ tid: "sud123456789", comp, club, fmt: "grupos", n }, Data), "object");
  assert.equal(offlineTitleRecord({ tid: "sud123456789", comp: "sudamericana", club: "no-existe", fmt: "grupos", n: 40 }, Data), "El club no pertenece a esa competición");
  assert.equal(offlineTitleRecord({ tid: "sud123456789", comp: "regional", club: "huracan", fmt: "copa", n: 8 }, Data), "El club no pertenece a esa competición");
});

test("REA-03: la Copa Argentina solo acepta clubes de divisiones argentinas", () => {
  const ar = Data.DIVS.find(div => div.id === "ar6").teams[0].id, uy = Data.DIVS.find(div => div.id === "uy1").teams[0].id;
  const ok = offlineTitleRecord({ tid: "copaarg12345", comp: "copaarg", club: ar, fmt: "copa", n: 64 }, Data);
  assert.equal(typeof ok, "object");
  assert.equal(ok.compNombre, "Copa Argentina");
  assert.equal(offlineTitleRecord({ tid: "copaarg12345", comp: "copaarg", club: uy, fmt: "copa", n: 64 }, Data), "El club no pertenece a esa competición");
  // las carreras personalizadas y realistas siguen aceptando cualquier club del juego
  assert.equal(typeof offlineTitleRecord({ tid: "persuy123456", comp: "pers", club: uy, fmt: "liga2", n: 8 }, Data), "object");
});

test("career writes are idempotent and bind the authenticated account ID", async () => {
  const calls = [];
  const env = { __DB_QUERY__: async (sql, params) => { calls.push({ sql, params }); return { rows: [], rowCount: 1 }; } };
  await addCareers(env, [{ uid: 7, tid: "career-1", club: "ar_boca", mod: "offline", humanos: 1, campeon: true }]);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /ON CONFLICT\(usuario_id,torneo_id\) DO NOTHING/);
  assert.equal(calls[0].params[0], 7);
  assert.equal(calls[0].params[1], "career-1");
  assert.equal(calls[0].params[24], 0, "sin clásicos ganados guarda 0");
  await addCareers(env, [{ uid: 7, tid: "career-2", club: "ar_boca", mod: "offline", pj: 4, clw: 50 }, { uid: 7, tid: "career-3", club: "ar_boca", mod: "offline", clw: "x" }]);
  assert.equal(calls[1].params[24], 4, "no más clásicos ganados que partidos jugados");
  assert.equal(calls[2].params[24], 0, "un valor inválido queda en 0");
});

test("club title inserts are idempotent", async () => {
  let sqlSeen = "";
  const env = { __DB_QUERY__: async (sql) => { sqlSeen = sql; return { rows: [], rowCount: 0 }; } };
  const result = await addTitle(env, { tid: "torneo123456", club: "ar_boca", clubNombre: "Boca", mod: "clasico", comp: "ar1", compNombre: "Primera", fmt: "liga1", n: 8 });
  assert.deepEqual(result, { status: "duplicate" });
  assert.match(sqlSeen, /ON CONFLICT\(torneo_id\) DO NOTHING/);
});

test("technician ranking keeps the eight-player eligibility", async () => {
  let query = "";
  const env = { __DB_QUERY__: async (sql) => { query = sql; return { rows: [], rowCount: 0 }; } };
  const result = await rankingCoaches(env, "historico");
  assert.equal(result.enabled, true);
  assert.equal(result.tipo, "online", "por defecto, el ranking online (verificado)");
  assert.match(query, /c\.competitivo=true AND c\.modalidad IN \('clasico','barrial'\) AND c\.origen<>'offline'/);
  assert.doesNotMatch(query, /modalidad='offline'/, "el ranking online no incluye carreras offline");
  const offline = await rankingCoaches({ __DB_QUERY__: async (sql) => { query = sql; return { rows: [], rowCount: 0 }; } }, "historico", "offline");
  assert.equal(offline.tipo, "offline");
  assert.equal(Data.MIN_EQUIPOS, 8);
  assert.match(query, new RegExp("c\\.modalidad='offline' AND c\\.participantes >= " + Data.MIN_EQUIPOS + "\\)"));
  assert.doesNotMatch(query, /competitivo=true|CASE WHEN|ELSE 10|>= ?10\b/, "el ranking offline no incluye carreras online");
});

test("fan ranking groups accounts by their one-time favorite club", async () => {
  const env = { __DB_QUERY__: async () => ({ rows: [{ club: "ar_boca", puntos: 3 }, { club: "ar_river", puntos: 1 }], rowCount: 2 }) };
  const result = await rankingFans(env);
  assert.equal(result.totalCuentas, 4);
  assert.equal(result.rows[0].club, "ar_boca");
  assert.equal(result.rows[0].hinchas, 3);
});


test("authenticated career endpoint accepts only validated offline career records", async () => {
  const token = "career-token-test-unique";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const inserts = [];
  const env = {
    __DB_QUERY__: async (sql, params) => {
      if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) {
        return { rows: params[0] === tokenHash ? [{ id: 42, usuario: "CarreraTest" }] : [], rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO carreras")) {
        inserts.push({ sql, params });
        return { rows: [], rowCount: 1 };
      }
      throw new Error("Unexpected career SQL: " + sql);
    }
  };
  const club = Data.DIVS.find(div => div.id === "ar1").teams[0].id;
  const response = await worker.fetch(post("https://game.test/api/auth/carrera", {
    tok: token, tid: "career001", comp: "ar1", club, fmt: "liga1", n: 8,
    pos: 1, resultado: "Campeón", campeon: true, origen: "clasico", mod: "clasico", pj: 7, clw: 3, dts: 48.3, dtn: 7, dtm: 9.4, dte: .61
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: 1 });
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].params[0], 42);
  assert.equal(inserts[0].params[4], "offline");
  assert.equal(inserts[0].params[5], "offline");
  assert.equal(inserts[0].params[23], null, "una carrera offline no guarda filosofía");
  assert.match(inserts[0].sql, /finalizado,filosofia,clasicos_ganados,rival_id,rival_club,nota_suma,nota_pj,nota_max,esperado\)/);
  assert.equal(inserts[0].params[24], 3, "guarda los clásicos ganados");
  assert.equal(inserts[0].params[25], null, "una carrera offline no guarda rival");
  assert.equal(inserts[0].params[26], null);
  assert.deepEqual(inserts[0].params.slice(27), [48.3, 7, 9.4, .61], "guarda la suma de notas, los partidos, la mejor y lo esperado del club");
});


test("desafío del día: el Worker guarda origen desafio: solo si coincide con el desafío de hoy o ayer", async () => {
  const token = "desafio-token-test-unico";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const inserts = [];
  const env = { __DB_QUERY__: async (sql, params) => {
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) return { rows: params[0] === tokenHash ? [{ id: 7, usuario: "Desafio" }] : [], rowCount: 1 };
    if (sql.startsWith("INSERT INTO carreras")) { inserts.push(params); return { rows: [], rowCount: 1 }; }
    throw new Error("SQL inesperado: " + sql);
  } };
  const hoy = Desafio.hoyAR(), d = Desafio.desafioDe(hoy, Data);
  const clubs = (Data.CUPS.find(c => c.id === d.comp) || {}).clubs || (Historicos.T.find(t => t.id === d.comp) || {}).clubes || Data.DIVS.find(x => x.id === d.comp).teams.map(t => t.id);
  const enviar = async (o, i) => (await worker.fetch(post("https://game.test/api/auth/carrera", { tok: token, tid: "desafio00" + i, comp: d.comp, club: clubs[0], fmt: d.fmt, n: d.n, mix: 1, pos: 1, resultado: "Campeón", campeon: true, ...o }), env)).status;
  assert.equal(await enviar({ desafio: hoy }, 1), 200);
  assert.equal(inserts.at(-1)[5], "desafio:" + hoy);
  await enviar({ desafio: Desafio.sumar(hoy, -3) }, 2);
  assert.equal(inserts.at(-1)[5], "offline", "fecha vieja: offline común");
  await enviar({ desafio: hoy, n: d.n === 8 ? 16 : 8 }, 3);
  assert.equal(inserts.at(-1)[5], "offline", "otro tamaño: offline común");
  await enviar({ desafio: hoy, mix: 0 }, 5);
  assert.equal(inserts.at(-1)[5], "offline", "sin planteles parejos: offline común");
  await enviar({ desafio: "2026-99-99" }, 4);
  assert.equal(inserts.at(-1)[5], "offline", "fecha basura: offline común");
});

test("desafío del día con un campeonato histórico: vale ese día, con el club de siempre, y no se acepta suelto", async () => {
  const real = Date.now, inserts = [], fecha = Array.from({ length: 400 }, (_, i) => Desafio.sumar("2027-01-01", i)).find(d => Desafio.desafioDe(d, Data).comp === "h09");
  const env = { __DB_QUERY__: async (sql, params) => {
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) return { rows: [{ id: 8, usuario: "Historia" }], rowCount: 1 };
    if (sql.startsWith("INSERT INTO carreras")) { inserts.push(params); return { rows: [], rowCount: 1 }; }
    throw new Error("SQL inesperado: " + sql);
  } };
  const carrera = { tok: "historia-token-test", comp: "h09", club: "velez", fmt: "liga1", n: 10, mix: 1, pos: 1, resultado: "Campeón", campeon: true, desafio: fecha };
  const enviar = async (o, i) => (await worker.fetch(post("https://game.test/api/auth/carrera", { ...carrera, tid: "historia0" + i, ...o }), env)).status;
  try {
    Date.now = () => Date.parse(fecha + "T15:00:00Z");
    assert.equal(Desafio.desafioDe(fecha, Data).comp, "h09");
    assert.equal(await enviar({}, 1), 200);
    assert.deepEqual([inserts[0][2], inserts[0][3], inserts[0][5], inserts[0][6], inserts[0][7]], ["velez", Data.TM.velez.name, "desafio:" + fecha, "h09", "Torneo Clausura 2009"]);
    assert.equal(await enviar({ mix: 0 }, 2), 400, "sin planteles parejos no es el desafío");
    assert.equal(await enviar({ n: 20 }, 3), 400, "el torneo entero del modo historia no se registra");
    assert.equal(await enviar({ club: "platense" }, 4), 400, "club que no jugó ese torneo");
    assert.equal(await enviar({ comp: "h73", club: "huracan" }, 5), 400, "otro histórico que no es el de hoy");
    assert.equal(inserts.length, 1);
    assert.ok(!Data.INTL.some(c => c.id === "h09"), "los datos del servidor no cambian");
  } finally { Date.now = real; }
});

test("desafíos de la cuenta: GET /api/auth/desafios para la racha entre dispositivos", async () => {
  const token = "desafios-token-test";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const consultas = [];
  const env = { __DB_QUERY__: async (sql, params) => {
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) return { rows: params[0] === tokenHash ? [{ id: 9, usuario: "Racha" }] : [], rowCount: 1 };
    if (sql.startsWith("SELECT origen, club FROM carreras")) { consultas.push({ sql, params }); return { rows: [{ origen: "desafio:2026-12-10", club: "boca", campeon: true }, { origen: "desafio:2026-12-09", club: "river", campeon: true }], rowCount: 2 }; }
    throw new Error("SQL inesperado: " + sql);
  } };
  assert.equal((await worker.fetch(new Request("https://game.test/api/auth/desafios"), env)).status, 401);
  const r = await worker.fetch(new Request("https://game.test/api/auth/desafios", { headers: { authorization: "Bearer " + token } }), env);
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).desafios, { "2026-12-10": "boca", "2026-12-09": "river" });
  assert.equal(consultas[0].params[0], 9);
  assert.match(consultas[0].sql, /campeon AND origen LIKE 'desafio:%'/);
});

test("public lobby creates, lists, joins and closes rooms through Durable Objects", async () => {
  const { env } = mockEnv();
  const entry = Data.catalog().find(item => item.clubs >= 10 && item.sizes.liga1.includes(10));
  assert.ok(entry);
  const create = await worker.fetch(post("https://game.test/api/pub", {
    op: "create", pid: "host-player", uid: 999999, name: "Anfitrion", div: entry.key, fmt: "liga1", n: 10, title: "Sala de prueba"
  }), env);
  assert.equal(create.status, 200);
  const created = await create.json();
  assert.match(created.room, /^pub[a-z0-9]{5}$/);
  const createdState = await roomState(env, created.room);
  const createdSnapshot = (await createdState.json()).snapshot;
  assert.equal(createdSnapshot.pl["host-player"].uid, undefined);

  const list = await worker.fetch(new Request("https://game.test/api/salas"), env);
  assert.equal(list.status, 200);
  let rooms = await list.json();
  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].code, created.room);
  assert.equal(rooms[0].h, 1);

  const join = await worker.fetch(post("https://game.test/api/pub", {
    op: "play", room: created.room, pid: "second-player", name: "DT 2"
  }), env);
  assert.equal(join.status, 200);
  assert.deepEqual(await join.json(), { room: created.room });

  const afterJoin = await worker.fetch(new Request("https://game.test/api/salas"), env);
  rooms = await afterJoin.json();
  assert.equal(rooms[0].h, 2);

  const duplicateCreate = await worker.fetch(post("https://game.test/api/pub", {
    op: "create", pid: "host-player", name: "Anfitrion", div: entry.key, fmt: "liga1", n: 10
  }), env);
  assert.deepEqual(await duplicateCreate.json(), { room: created.room });

  const watch = await worker.fetch(post("https://game.test/api/pub", {
    op: "watch", room: created.room, pid: "spectator-1", name: "Espectador"
  }), env);
  assert.equal(watch.status, 200);
  assert.deepEqual(await watch.json(), { room: created.room });
  const withSpectator = await worker.fetch(new Request("https://game.test/api/salas"), env);
  rooms = await withSpectator.json();
  assert.equal(rooms[0].spec, 1);
  const spectatorControl = await worker.fetch(post("https://game.test/act", {
    a: "ready", room: created.room, pid: "spectator-1", ready: true
  }), env);
  assert.notEqual(spectatorControl.status, 200);

  const close = await worker.fetch(post("https://game.test/api/pub", {
    op: "close", room: created.room, pid: "host-player", name: "Anfitrion"
  }), env);
  assert.equal(close.status, 200);
  assert.deepEqual(await close.json(), { ok: 1 });

  const afterClose = await worker.fetch(new Request("https://game.test/api/salas"), env);
  assert.deepEqual(await afterClose.json(), []);
});


test("public lobby persists abandonment blocks for account users", async () => {
  const { env } = mockEnv();
  const lobby = env.LOBBY.get("global");
  for (let i = 0; i < 3; i++) {
    const reported = await lobby.fetch(post("https://lobby.internal/abandon", { uid: 77, room: "pub12345" }));
    assert.equal(reported.status, 200);
  }
  const blocked = await lobby.fetch(post("https://lobby.internal/api", {
    op: "create", uid: 77, pid: "blocked-player", div: "ar1", fmt: "liga1", n: 10
  }));
  assert.equal(blocked.status, 403);
  assert.match((await blocked.json()).error, /bloqueado por abandonos/);
  const randomCheck = await lobby.fetch(post("https://lobby.internal/check", { uid: 77 }));
  assert.equal(randomCheck.status, 200);
  assert.equal((await randomCheck.json()).blocked, true);
});


test("public lobby handles simultaneous room creation without duplicate IDs", async () => {
  const { env } = mockEnv();
  const entry = Data.catalog().find(item => item.clubs >= 10 && item.sizes.liga1.includes(10));
  const requests = Array.from({ length: 8 }, (_, index) => worker.fetch(post("https://game.test/api/pub", {
    op: "create", pid: "parallel-host-" + index, name: "DT " + index,
    div: entry.key, fmt: "liga1", n: 10
  }), env));
  const responses = await Promise.all(requests);
  assert.ok(responses.every(response => response.status === 200));
  const created = await Promise.all(responses.map(response => response.json()));
  const codes = created.map(item => item.room);
  assert.equal(new Set(codes).size, 8);
  const listing = await worker.fetch(new Request("https://game.test/api/salas"), env);
  const rooms = await listing.json();
  assert.equal(rooms.length, 8);
  assert.deepEqual(new Set(rooms.map(room => room.code)), new Set(codes));
});


test("random matchmaking creates one durable MIN_HUMANOS-player queue (8) and serves it over SSE", async () => {
  clearRandomEngineState();
  assert.equal(Data.MIN_HUMANOS, 8);
  assert.equal(Engine.CFG.randN, Data.MIN_HUMANOS);
  const { env, randomStorages } = mockEnv();
  let room = "";
  for (let i = 0; i < Data.MIN_HUMANOS; i++) {
    const joined = await worker.fetch(post("https://game.test/api/random", {
      pid: "quick-" + i, name: "DT " + i
    }), env);
    assert.equal(joined.status, 200);
    const result = await joined.json();
    assert.match(result.room, /^rnd[a-z0-9]{5,9}$/);
    if (!room) room = result.room;
    assert.equal(result.room, room);
  }
  const stored = randomStorages.get("global").data;
  assert.ok(stored.has("random-room:" + room));
  assert.equal(stored.get("random-room:" + room).phase, "vote1");
  const events = await worker.fetch(new Request(
    "https://game.test/ev?room=" + room + "&pid=quick-0"
  ), env);
  assert.equal(events.status, 200);
  const reader = events.body.getReader();
  await reader.read(); // SSE retry directive precedes the initial state event.
  const first = await reader.read();
  const payload = new TextDecoder().decode(first.value);
  assert.match(payload, /"phase":"vote1"/);
  assert.match(payload, new RegExp('"need":' + Data.MIN_HUMANOS + "\\b"));
  await reader.cancel();
});

test("random matchmaking queue survives Durable Object reconstruction", async () => {
  clearRandomEngineState();
  const { env, randomStorages } = mockEnv();
  const first = await worker.fetch(post("https://game.test/api/random", { pid: "persist-a", name: "A" }), env);
  const room = (await first.json()).room;
  const storage = randomStorages.get("global");
  const restarted = new RandomCoordinator({ storage }, env);
  env.RANDOM.get = () => ({ fetch: request => restarted.fetch(request), instance: restarted });
  const second = await worker.fetch(post("https://game.test/api/random", { pid: "persist-b", name: "B" }), env);
  assert.equal((await second.json()).room, room);
  assert.equal(storage.data.get("random-room:" + room).order.length, 2);
});


// ---- Mano a mano contra un rival al azar: el emparejador solo junta; cada partido vive en su propia sala (código mm…).
const askMano = async (env, pid, extra = {}, headers) => {
  const response = await worker.fetch(post("https://game.test/api/mano", { pid, name: "DT " + pid, ...extra }, headers), env);
  return { status: response.status, ...(await response.json()) };
};
const openStream = async (env, room, pid) => {
  const response = await worker.fetch(new Request(`https://game.test/ev?room=${room}&pid=${pid}`), env);
  assert.equal(response.status, 200);
  return response.body.getReader();
};
const clearMano = () => { for (const [code, room] of Object.entries(Engine.rooms)) if (room.mm) Engine.removeRoom(code); };

test("mano a mano al azar: junta de a dos, cada partido en su propia sala de ROOMS", async () => {
  clearMano();
  const { env, storages, randomStorages } = mockEnv();
  const a = await askMano(env, "mm-a");
  assert.equal(a.status, 200);
  assert.match(a.room, /^mm[a-z0-9]{8}$/);
  assert.equal(storages.get(a.room).data.get("game-room").phase, "mmq");
  const wait = storages.get(a.room).alarm - Date.now();
  assert.ok(wait > 8000 && wait <= 10000, "mientras espera, una alarma cada 10 s (" + wait + ")");
  assert.deepEqual(randomStorages.get("global").data.get("mano-open").map(x => x.c), [a.room]);
  assert.equal((await askMano(env, "mm-a")).room, a.room, "volver a pedir devuelve la misma sala");
  const b = await askMano(env, "mm-b");
  assert.equal(b.room, a.room);
  assert.equal(storages.get(a.room).data.get("game-room").phase, "mmc");
  assert.ok(storages.get(a.room).alarm - Date.now() < 1100, "con rival, el reloj de la sala arranca enseguida");
  assert.deepEqual(randomStorages.get("global").data.get("mano-open"), []);
  assert.equal([...randomStorages.get("global").data.keys()].some(k => k.startsWith("random-room:")), false);
  const c = await askMano(env, "mm-c");
  assert.notEqual(c.room, a.room);
  const reader = await openStream(env, a.room, "mm-b");
  await reader.read();
  assert.match(new TextDecoder().decode((await reader.read()).value), /"phase":"mmc"/);
  await reader.cancel();
  clearMano();
});

test("mano a mano al azar: el uid del pedido no se cree, la misma cuenta no se empareja y la bloqueada recibe 403", async () => {
  clearMano();
  const { env, storages } = mockEnv();
  const g = await askMano(env, "mm-g", { uid: 999 });
  assert.equal(storages.get(g.room).data.get("game-room").pl["mm-g"].uid, undefined);
  clearMano();
  const { env: env2, randomStorages } = mockEnv();
  const direct = (pid, uid) => env2.RANDOM.get("global").fetch(new Request("https://random.internal/mano", {
    method: "POST", headers: { "content-type": "application/json", "x-clash-auth-user-id": String(uid) }, body: JSON.stringify({ pid, name: pid })
  }));
  const one = await (await direct("mm-1", 71)).json(), two = await (await direct("mm-2", 71)).json();
  assert.notEqual(one.room, two.room);
  assert.equal(randomStorages.get("global").data.get("mano-open").length, 2);
  const three = await (await direct("mm-3", 72)).json();
  assert.equal(three.room, one.room, "otra cuenta entra a la que espera hace más");
  env2.LOBBY.get = () => ({ fetch: async () => new Response(JSON.stringify({ blocked: true, error: "Bloqueado por abandonos" })) });
  const blocked = await direct("mm-4", 73);
  assert.equal(blocked.status, 403);
  assert.equal((await blocked.json()).error, "Bloqueado por abandonos");
  clearMano();
});

test("mano a mano: empareja por nivel, afloja con la espera y cierra la sala del que se muda", async () => {
  clearMano();
  const { env, randomStorages, storages } = mockEnv(), dia = i => new Date(Date.UTC(2026, 10, 1 + i)).toISOString();
  // 81 le gana 12 veces a 82: niveles bien separados. 83 es nuevo (1000).
  const filas = Array.from({ length: 12 }, (_, i) => ({ torneo_id: "e" + i, usuario_id: 81, rival_id: 82, campeon: true, finalizado: dia(i), usuario: "u81", club: null })).concat([{ torneo_id: "z", usuario_id: 82, rival_id: 99, campeon: false, finalizado: dia(20), usuario: "u82", club: null }]);
  env.__DB_QUERY__ = async sql => /participantes=2/.test(sql) ? { rows: filas, rowCount: filas.length } : { rows: [], rowCount: 0 };
  const pide = async (pid, uid, extra) => (await env.RANDOM.get("global").fetch(new Request("https://random.internal/mano", { method: "POST", headers: { "content-type": "application/json", "x-clash-auth-user-id": String(uid) }, body: JSON.stringify({ pid, name: pid, ...extra }) }))).json();
  const espera = () => randomStorages.get("global").data.get("mano-open");
  const alto = await pide("el-1", 81), bajo = await pide("el-2", 82);
  assert.notEqual(alto.room, bajo.room, "muy distintos: cada uno espera en su sala");
  assert.ok(espera()[0].lv - espera()[1].lv > 200, "la espera guarda el nivel de cada uno");
  assert.equal((await pide("el-2", 82, { sala: bajo.room })).room, bajo.room, "si pregunta enseguida, sigue en la suya");
  espera().forEach(x => { x.t -= 31000; });
  assert.equal((await pide("el-2", 82, { sala: bajo.room })).room, alto.room, "a los 30 segundos vale cualquiera");
  assert.equal(storages.get(alto.room).data.get("game-room").phase, "mmc");
  assert.equal(Engine.rooms[bajo.room]?.closed ?? "cambio", "cambio", "la sala que dejó queda cerrada");
  assert.deepEqual(espera(), []);
  assert.equal((await pide("el-1", 81, { sala: alto.room })).room, alto.room, "quien ya consiguió rival no sale a buscar otro");
  clearMano();
});

test("mano a mano al azar: la sala vencida o abandonada se descarta y se abre otra", async () => {
  clearMano();
  const { env, storages, randomStorages } = mockEnv();
  const a = await askMano(env, "mm-v1");
  Engine.rooms[a.room].mm.until = Date.now() - 1;
  const b = await askMano(env, "mm-v2");
  assert.notEqual(b.room, a.room);
  assert.deepEqual(randomStorages.get("global").data.get("mano-open").map(x => x.c), [b.room]);
  await env.ROOMS.get(a.room).instance.alarm();
  assert.equal(storages.get(a.room).data.get("game-room").closed, "sinrival");
  Engine.rooms[b.room].pl["mm-v2"].lost = Date.now() - 6000;
  const c = await askMano(env, "mm-v3");
  assert.notEqual(c.room, b.room);
  clearMano();
});

test("mano a mano al azar: emparejador y sala sobreviven a la reconstrucción del Durable Object", async () => {
  clearMano();
  const { env, storages, randomStorages } = mockEnv();
  const a = await askMano(env, "mm-r1");
  const random = new RandomCoordinator({ storage: randomStorages.get("global") }, env);
  env.RANDOM.get = () => ({ fetch: request => random.fetch(request), instance: random });
  Engine.removeRoom(a.room);
  const room = new RoomCoordinator({ storage: storages.get(a.room) }, env), get = env.ROOMS.get;
  env.ROOMS.get = id => id === a.room ? { fetch: request => room.fetch(request), instance: room } : get(id);
  const b = await askMano(env, "mm-r2");
  assert.equal(b.room, a.room);
  for (const [pid, team] of [["mm-r1", "boca"], ["mm-r2", "uy_nacional"]]) {
    const response = await worker.fetch(post("https://game.test/act", { a: "mmclub", room: a.room, pid, team }), env);
    assert.equal(response.status, 200);
  }
  const saved = storages.get(a.room).data.get("game-room");
  assert.equal(saved.phase, "mms");
  assert.ok(saved.mm.vn.n);
  clearMano();
});

test("mano a mano al azar: la ruta interna de la sala no se puede llamar desde afuera", async () => {
  const { env } = mockEnv();
  const response = await worker.fetch(post("https://game.test/room/mmabcdefgh/mano", { op: "create", pid: "x" }), env);
  assert.equal(response.status, 404);
});

function clearRandomEngineState() {
  for (const [code, room] of Object.entries(Engine.rooms)) {
    if (room.rand) Engine.removeRoom(code);
  }
  Engine.setRandomQueueCode(null);
}

test("random matchmaking completes both 15-second votes and reaches team selection", async () => {
  clearRandomEngineState();
  const { env } = mockEnv();
  const players = Array.from({ length: Data.MIN_HUMANOS }, (_, i) => "flow-" + i);
  let roomCode = "";
  for (const pid of players) {
    const response = await worker.fetch(post("https://game.test/api/random", { pid, name: pid }), env);
    assert.equal(response.status, 200);
    const result = await response.json();
    roomCode ||= result.room;
    assert.equal(result.room, roomCode);
  }
  assert.equal(Engine.rooms[roomCode].phase, "vote1");

  for (const pid of players) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: "rv", room: roomCode, pid, v: "clasico"
    }), env);
    assert.equal(response.status, 200);
  }
  Engine.rooms[roomCode].t = 1;
  await env.RANDOM.get("global").instance.alarm();
  assert.equal(Engine.rooms[roomCode].phase, "vote2");
  assert.equal(Engine.rooms[roomCode].rand.cat, "clasico");

  const competition = Data.catalog().find(item => item.cat === "clasico" && item.random);
  assert.ok(competition);
  for (const pid of players) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: "rv", room: roomCode, pid, v: competition.key
    }), env);
    assert.equal(response.status, 200);
  }
  Engine.rooms[roomCode].t = 1;
  await env.RANDOM.get("global").instance.alarm();
  assert.equal(Engine.rooms[roomCode].phase, "pick");
  assert.equal(Engine.rooms[roomCode].cfg.div, competition.key);

  const division = Data.DIVS.find(item => item.id === competition.key);
  assert.ok(division);
  for (let i = 0; i < players.length; i++) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: "pick", room: roomCode, pid: players[i], team: division.teams[i].id
    }), env);
    assert.equal(response.status, 200);
  }
  assert.equal(Engine.rooms[roomCode].phase, "pre");

  for (const pid of players) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: "ready", room: roomCode, pid, v: true
    }), env);
    assert.equal(response.status, 200);
  }
  assert.equal(Engine.rooms[roomCode].phase, "cer");
  const stored = await env.RANDOM.get("global").instance.state.storage.get("random-room:" + roomCode);
  assert.equal(stored.phase, "cer");
});

test("random matchmaking keeps legacy request throttling", async () => {
  clearRandomEngineState();
  const { env } = mockEnv();
  let last;
  for (let i = 0; i < 401; i++) {
    last = await worker.fetch(new Request("https://game.test/api/random", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "198.51.100.77" },
      body: JSON.stringify({ pid: "rate-limited-player", name: "Jugador" })
    }), env);
    if (i < 400) assert.equal(last.status, 200);
  }
  assert.equal(last.status, 429);
  assert.match((await last.json()).error, /Demasiados intentos/);
});

test("random matchmaking blocks new matches but allows reconnecting to the same active room", async () => {
  clearRandomEngineState();
  const { env } = mockEnv();
  const random = env.RANDOM.get("global");
  const joined = await random.fetch(new Request("https://random.internal/join", {
    method: "POST",
    headers: { "content-type": "application/json", "x-clash-auth-user-id": "77" },
    body: JSON.stringify({ pid: "returning-account", name: "Cuenta" })
  }));
  const room = (await joined.json()).room;
  const lobby = env.LOBBY.get("global");
  for (let i = 0; i < 3; i++) {
    await lobby.fetch(post("https://lobby.internal/abandon", { uid: 77, room }));
  }
  const reconnect = await random.fetch(new Request("https://random.internal/join", {
    method: "POST",
    headers: { "content-type": "application/json", "x-clash-auth-user-id": "77" },
    body: JSON.stringify({ pid: "returning-account", name: "Cuenta" })
  }));
  assert.equal(reconnect.status, 200);
  assert.equal((await reconnect.json()).room, room);

  const newMatch = await random.fetch(new Request("https://random.internal/join", {
    method: "POST",
    headers: { "content-type": "application/json", "x-clash-auth-user-id": "77" },
    body: JSON.stringify({ pid: "new-device-player", name: "Cuenta" })
  }));
  assert.equal(newMatch.status, 403);
});


test("online 8-player room starts its original match clock and streams phase changes", async () => {
  const { env, storages } = mockEnv();
  const room = "onlineflow8";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = Array.from({ length: 8 }, (_, i) => "online-flow-" + i);
  for (let i = 0; i < players.length; i++) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
      ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 8 } } : {}),
      ...(i === 0 ? {} : { team: division.teams[i].id })
    }), env);
    assert.equal(response.status, 200);
  }
  // The creator also selects a club after creating the room.
  const creatorPick = await worker.fetch(post("https://game.test/act", {
    a: "pick", room, pid: players[0], team: division.teams[0].id
  }), env);
  assert.equal(creatorPick.status, 200);
  assert.equal(Engine.rooms[room].phase, "pre");

  const events = await worker.fetch(new Request(
    "https://game.test/ev?room=" + room + "&pid=" + players[0]
  ), env);
  assert.equal(events.status, 200);
  const reader = events.body.getReader();
  await reader.read(); // retry directive
  const initial = new TextDecoder().decode((await reader.read()).value);
  assert.match(initial, /"phase":"pre"/);

  for (const pid of players) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: "ready", room, pid, v: true
    }), env);
    assert.equal(response.status, 200);
  }
  assert.equal(Engine.rooms[room].phase, "cer");
  assert.equal(Engine.rooms[room].ms.length, 4);
  // Each ready action broadcasts a state update to the connected SSE client.
  for (let i = 0; i < players.length; i++) await reader.read();

  Engine.rooms[room].t = 0.5; // one alarm tick removes 1/spd s (online spd 1.5)
  await env.ROOMS.get(room).instance.persist(room);
  // A Durable Object restart closes its old SSE stream; the browser reconnects.
  await reader.cancel();
  const restarted = new RoomCoordinator({ storage: storages.get(room) }, env);
  const reconnected = await restarted.fetch(new Request(
    "https://game.test/room/" + room + "/ev?pid=" + players[0]
  ));
  assert.equal(reconnected.status, 200);
  const resumedReader = reconnected.body.getReader();
  await resumedReader.read(); // retry directive
  const resumed = new TextDecoder().decode((await resumedReader.read()).value);
  assert.match(resumed, /"phase":"cer"/);
  await restarted.alarm();
  assert.equal(Engine.rooms[room].phase, "m1");
  assert.equal(Engine.rooms[room].ms.length, 4);
  const update = new TextDecoder().decode((await resumedReader.read()).value);
  assert.match(update, /"phase":"m1"/);
  await resumedReader.cancel();
});



test("online match completes first half, second half, final whistle and records the round", async () => {
  const { env } = mockEnv();
  const room = "fullflow8";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = Array.from({ length: 8 }, (_, i) => "full-match-" + i);
  const previousFastWaits = Engine.CFG.fastWaits;
  Engine.removeRoom(room);
  Engine.CFG.fastWaits = true;
  try {
    for (let i = 0; i < players.length; i++) {
      const response = await worker.fetch(post("https://game.test/act", {
        a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
        ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 8 } } : {}),
        ...(i === 0 ? {} : { team: division.teams[i].id })
      }), env);
      assert.equal(response.status, 200);
    }
    const creatorPick = await worker.fetch(post("https://game.test/act", {
      a: "pick", room, pid: players[0], team: division.teams[0].id
    }), env);
    assert.equal(creatorPick.status, 200);

    for (const pid of players) {
      const response = await worker.fetch(post("https://game.test/act", {
        a: "ready", room, pid, v: true
      }), env);
      assert.equal(response.status, 200);
    }
    const state = Engine.rooms[room];
    assert.equal(state.phase, "cer");
    assert.equal(state.ms.length, 4);

    // Begin the first half, then finish all four fixtures at their 45-minute limits.
    state.t = 1;
    Engine.tickRoom(room);
    assert.equal(state.phase, "m1");
    state.ms.forEach(match => {
      match.clock = 45;
      match.limit = 45;
      match.halfDone = false;
    });
    Engine.tickRoom(room);
    assert.equal(state.phase, "ht");
    assert.ok(state.ms.every(match => match.halfDone));

    // The halftime countdown starts the second half at minute 45.
    state.t = 1;
    Engine.tickRoom(room);
    assert.equal(state.phase, "m2");
    assert.ok(state.ms.every(match => match.clock === 45 && !match.finished));

    // Finish the second half at each match's 90-minute limit.
    state.ms.forEach(match => {
      match.clock = 90;
      match.limit = 90;
      match.finished = false;
    });
    Engine.tickRoom(room);
    assert.equal(state.phase, "fin");
    assert.ok(state.ms.every(match => match.finished));

    // The final whistle awards the date, then endRound records results and standings.
    state.t = 1;
    Engine.tickRoom(room);
    assert.equal(state.phase, "awd");
    state.t = 1;
    Engine.tickRoom(room);
    assert.equal(state.phase, "lobby");
    assert.equal(state.round, 1);
    assert.equal(state.hist.length, 1);
    assert.ok(Object.values(state.table).every(team => team.pj === 1));
  } finally {
    Engine.CFG.fastWaits = previousFastWaits;
    Engine.removeRoom(room);
  }
});

test("spectators keep read-only access and receive the live room stream after reconnecting", async () => {
  const { env, storages } = mockEnv();
  const entry = Data.catalog().find(item => item.clubs >= 10 && item.sizes.liga1.includes(10));
  const created = await worker.fetch(post("https://game.test/api/pub", {
    op: "create", pid: "spectator-host", name: "Anfitrion",
    div: entry.key, fmt: "liga1", n: 10
  }), env);
  assert.equal(created.status, 200);
  const { room } = await created.json();

  const watched = await worker.fetch(post("https://game.test/api/pub", {
    op: "watch", room, pid: "watch-only", name: "Espectador"
  }), env);
  assert.equal(watched.status, 200);

  const session = await worker.fetch(new Request(
    "https://game.test/api/sesion?room=" + room + "&pid=watch-only"
  ), env);
  assert.deepEqual(await session.json(), { ok: true });

  const events = await worker.fetch(new Request(
    "https://game.test/ev?room=" + room + "&pid=watch-only&v=2"
  ), env);
  assert.equal(events.status, 200);
  const reader = events.body.getReader();
  await reader.read(); // retry directive
  const first = JSON.parse(new TextDecoder().decode((await reader.read()).value).replace(/^data:/, "").trim());
  assert.equal(first.__cf, "full");
  assert.equal(first.v.sp, true);
  assert.equal(first.v.ns, 1);

  const forbidden = await worker.fetch(post("https://game.test/act", {
    a: "ready", room, pid: "watch-only", ready: true
  }), env);
  assert.equal(forbidden.status, 400);
  assert.match((await forbidden.json()).error, /mirando esta sala/);
  await reader.cancel();

  const restarted = new RoomCoordinator({ storage: storages.get(room) }, env);
  const resumed = await restarted.fetch(new Request(
    "https://game.test/room/" + room + "/ev?pid=watch-only&v=2"
  ));
  assert.equal(resumed.status, 200);
  const resumedReader = resumed.body.getReader();
  await resumedReader.read(); // retry directive
  const resumedEvent = JSON.parse(new TextDecoder().decode((await resumedReader.read()).value).replace(/^data:/, "").trim());
  assert.equal(resumedEvent.__cf, "full");
  assert.equal(resumedEvent.v.sp, true);
  await resumedReader.cancel();
});


test("AI takeover after 120 seconds survives a Durable Object restart and the original player can reclaim", async () => {
  const { env, storages } = mockEnv();
  const room = "abandon1";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = Array.from({ length: 8 }, (_, i) => "abandon-player-" + i);

  for (let i = 0; i < players.length; i++) {
    const response = await worker.fetch(post("https://game.test/act", {
      a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
      ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 8 } } : {}),
      ...(i === 0 ? {} : { team: division.teams[i].id })
    }), env);
    assert.equal(response.status, 200);
  }
  const creatorPick = await worker.fetch(post("https://game.test/act", {
    a: "pick", room, pid: players[0], team: division.teams[0].id
  }), env);
  assert.equal(creatorPick.status, 200);
  assert.equal(Engine.rooms[room].phase, "pre");

  // Model a player who connected, then lost their connection.
  assert.equal(Engine.listen(room, players[0], () => {}), true);
  assert.equal(Engine.listen(room, players[0], null), true);
  Engine.rooms[room].pl[players[0]].lost = Date.now() - 121_000;
  await env.ROOMS.get(room).instance.persist(room);

  // Reconstruct the DO: the disconnect timestamp must be part of the snapshot.
  const restarted = new RoomCoordinator({ storage: storages.get(room) }, env);
  await restarted.alarm();
  assert.equal(Engine.rooms[room].pl[players[0]].ai, 1);
  assert.equal(Engine.rooms[room].pl[players[0]].bot, true);
  assert.equal(Engine.rooms[room].pl[players[0]].name, "IA (DT 0)");

  // Reconnecting the same pid invokes the engine's reclaim path.
  const stream = await restarted.fetch(new Request(
    "https://game.test/room/" + room + "/ev?pid=" + players[0]
  ));
  assert.equal(stream.status, 200);
  assert.equal(Engine.rooms[room].pl[players[0]].ai, undefined);
  assert.equal(Engine.rooms[room].pl[players[0]].bot, false);
  assert.equal(Engine.rooms[room].pl[players[0]].name, "DT 0");
  await stream.body.cancel();
});


test("Node engine and Cloudflare Worker produce equivalent room state for the same actions", async () => {
  const { env, storages } = mockEnv();
  const room = "paritycf8";
  const baseline = "paritynd8";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = Array.from({ length: 8 }, (_, i) => "parity-player-" + i);
  Engine.removeRoom(room);
  Engine.removeRoom(baseline);

  try {
    for (let i = 0; i < players.length; i++) {
      const response = await worker.fetch(post("https://game.test/act", {
        a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
        ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 8 } } : {}),
        ...(i === 0 ? {} : { team: division.teams[i].id })
      }), env);
      assert.equal(response.status, 200);
    }
    assert.equal((await worker.fetch(post("https://game.test/act", {
      a: "pick", room, pid: players[0], team: division.teams[0].id
    }), env)).status, 200);

    const baselineSnapshot = Engine.saveRoom(room);
    assert.ok(Engine.loadRoom(baseline, baselineSnapshot));

    // Compare a deterministic action only; match simulation deliberately uses randomness.
    const actions = [{ a: "ready", room, pid: players[0], v: true }];

    for (const action of actions) {
      const cf = await worker.fetch(post("https://game.test/act", action), env);
      assert.equal(cf.status, 200);
      const nodeResult = Engine.act({ ...action, room: baseline });
      assert.equal(nodeResult, null);
    }

    const cfState = Engine.saveRoom(room);
    const nodeState = Engine.saveRoom(baseline);
    cfState.code = baseline;
    cfState.touched = nodeState.touched;
    assert.deepEqual(cfState, nodeState);
  } finally {
    Engine.removeRoom(room);
    Engine.removeRoom(baseline);
  }
});

test("pending penalty and set-piece decisions survive Durable Object persistence and restart", async () => {
  const { env, storages } = mockEnv();
  const room = "setpiece8";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = Array.from({ length: 8 }, (_, i) => "setpiece-player-" + i);
  const previousFastWaits = Engine.CFG.fastWaits;
  Engine.removeRoom(room);
  Engine.CFG.fastWaits = true;

  try {
    for (let i = 0; i < players.length; i++) {
      const response = await worker.fetch(post("https://game.test/act", {
        a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
        ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 8 } } : {}),
        ...(i === 0 ? {} : { team: division.teams[i].id })
      }), env);
      assert.equal(response.status, 200);
    }
    await worker.fetch(post("https://game.test/act", {
      a: "pick", room, pid: players[0], team: division.teams[0].id
    }), env);
    for (const pid of players) {
      await worker.fetch(post("https://game.test/act", { a: "ready", room, pid, v: true }), env);
    }

    const match = Engine.rooms[room].ms[0];
    const pending = [
      { id: "pending-penalty", o: 0, tk: 1, gk: 0, rm: 75, rf: 80,
        ev: { id: "pen-event", k: "pen", m: 12, t: 0, n: "Delantero" },
        sh: "L", dv: null, dl: Date.now() + 60000, rdy: 0 },
      { id: "pending-free-kick", kind: "fkd", o: 1, tk: 2, gk: 0,
        ev: { id: "fk-event", k: "fk", m: 23, t: 1, n: "Volante", dm: 24 },
        sh: "R", dv: null, dl: Date.now() + 20000, rdy: 0 }
    ];

    for (const decision of pending) {
      Engine.rooms[room].ms[0].pend = structuredClone(decision);
      await env.ROOMS.get(room).instance.persist(room);
      const restarted = new RoomCoordinator({ storage: storages.get(room) }, env);
      const stateResponse = await restarted.fetch(new Request("https://game.test/room/" + room + "/state"));
      assert.equal(stateResponse.status, 200);
      const restored = await stateResponse.json();
      assert.deepEqual(restored.snapshot.ms[0].pend, decision);
    }
  } finally {
    Engine.CFG.fastWaits = previousFastWaits;
    Engine.removeRoom(room);
  }
});

// ---- P1: propietario por id, jerarquía de sanciones, SERVER_2D apagado y mínimos compartidos con P2 ----

function captureConsole(fn) {
  const lines = [], saved = {};
  for (const k of ["log", "warn", "error", "info", "debug"]) { saved[k] = console[k]; console[k] = (...a) => lines.push(a.map(String).join(" ")); }
  try { return { value: fn(), lines }; } finally { Object.assign(console, saved); }
}

test("CHAT_OWNER_ID: solo un entero positivo válido designa propietario; el secreto nunca va al log", () => {
  const invalid = [undefined, null, "", "   ", "0", "-5", "abc", "12a", "1.5", "1e3", "0x10", "007", "9007199254740993", "Burzaco", "secreto-zz9"];
  const { lines } = captureConsole(() => {
    for (const value of invalid) {
      assert.equal(Chat.ownerId({ CHAT_OWNER_ID: value }), null, "inválido: " + value);
      assert.equal(Chat.isOwner({ id: 1000, usuario: "Burzaco" }, { CHAT_OWNER_ID: value }), false, "nadie es propietario con " + value);
    }
    assert.equal(Chat.ownerId({}), null);
    assert.equal(Chat.ownerId({ CHAT_OWNER_ID: "1000" }), 1000);
    assert.equal(Chat.ownerId({ CHAT_OWNER_ID: " 1000 " }), 1000);
    assert.equal(Chat.ownerId({ CHAT_OWNER_ID: 1000 }), 1000);
  });
  for (const line of lines) {
    for (const value of ["secreto-zz9", "Burzaco", "9007199254740993", "12a"]) assert.ok(!line.includes(value), "el log no debe contener el valor del secreto");
  }
  const env = { CHAT_OWNER_ID: "1000" };
  assert.equal(Chat.isOwner({ id: 1000, usuario: "Cualquiera" }, env), true, "el id decide");
  assert.equal(Chat.isOwner({ id: "1000", usuario: "Cualquiera" }, env), true, "id como texto de la base");
  assert.equal(Chat.isOwner({ id: 1001, usuario: "Burzaco" }, env), false, "el nombre no da permisos");
  assert.equal(Chat.isOwner({ usuario: "Burzaco" }, env), false, "sin id no hay propietario");
  assert.equal(Chat.isOwnerId("", env), false);
  assert.equal(Chat.isOwnerId(null, env), false);
});

test("chat: una cuenta llamada como el viejo propietario no obtiene permisos; con CHAT_OWNER_ID manda el id", async () => {
  const { env, users } = mockChatDatabase();
  const impostor = await createAccount(env, "Burzaco");
  const real = await createAccount(env, "DuenoReal");
  const perms = async token => (await worker.fetch(new Request("https://game.test/api/chat/permisos", { headers: { authorization: "Bearer " + token } }), env)).json();
  assert.deepEqual(await perms(impostor.token), { owner: false, moderador: false }, "sin CHAT_OWNER_ID nadie es propietario");
  env.CHAT_OWNER_ID = "abc";
  assert.equal((await perms(real.token)).owner, false, "CHAT_OWNER_ID inválido: nadie es propietario");
  env.CHAT_OWNER_ID = String(users[1].id);
  assert.equal((await perms(impostor.token)).owner, false, "el nombre «Burzaco» no da permisos");
  const realPerms = await perms(real.token);
  assert.equal(realPerms.owner, true);
  assert.equal(realPerms.moderador, true);
});

test("chat: por_id registra al autor y un moderador no puede modificar ni levantar sanciones del propietario", async () => {
  const { env, users, profiles, sanctions, moderators } = mockChatDatabase();
  const owner = await createAccount(env, "Propietario");
  const mod = await createAccount(env, "Moderador");
  await createAccount(env, "Infractor");
  await createAccount(env, "Otro");
  const [ownerId, modId, targetId, otherId] = users.map(u => u.id);
  env.CHAT_OWNER_ID = String(ownerId);
  users.forEach(u => profiles.set(u.id, { club_favorito: "boca" }));
  const moderate = (token, usuario, accion, extra = {}) => worker.fetch(new Request("https://game.test/api/chat/moderar", {
    method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ usuario, accion, ...extra })
  }), env);

  assert.equal((await moderate(owner.token, "Moderador", "moderar")).status, 200);
  assert.ok(moderators.has(modId));

  // El propietario suspende: por_id = propietario.
  assert.equal((await moderate(owner.token, "Infractor", "suspender", { razon: "grave" })).status, 200);
  assert.equal(sanctions.get(targetId).tipo, "suspension");
  assert.equal(Number(sanctions.get(targetId).por_id), ownerId, "por_id identifica al propietario");

  // El moderador no puede pisarla con un silencio ni levantarla.
  const overwrite = await moderate(mod.token, "Infractor", "silenciar", { minutos: 5 });
  assert.equal(overwrite.status, 400);
  assert.match((await overwrite.json()).error, /propietario/);
  const lift = await moderate(mod.token, "Infractor", "reactivar");
  assert.equal(lift.status, 400);
  assert.equal(sanctions.get(targetId).tipo, "suspension", "la suspensión del propietario sigue intacta");
  assert.equal(Number(sanctions.get(targetId).por_id), ownerId);

  // El moderador sí sanciona a otro: por_id = moderador; el propietario puede cambiarla o levantarla.
  assert.equal((await moderate(mod.token, "Otro", "silenciar", { minutos: 5 })).status, 200);
  assert.equal(sanctions.get(otherId).tipo, "mute");
  assert.equal(Number(sanctions.get(otherId).por_id), modId, "por_id identifica al moderador");
  assert.equal((await moderate(mod.token, "Otro", "reactivar")).status, 200, "el moderador levanta su propia sanción");
  assert.equal(sanctions.has(otherId), false);

  // Nadie sanciona al propietario, y el propietario levanta su sanción.
  assert.equal((await moderate(mod.token, "Propietario", "silenciar", { minutos: 5 })).status, 400);
  assert.equal(sanctions.has(ownerId), false);
  assert.equal((await moderate(owner.token, "Infractor", "reactivar")).status, 200);
  assert.equal(sanctions.has(targetId), false);
});

test("SERVER_2D solo se enciende con SERVER_2D=\"1\" y producción lo tiene encendido", async () => {
  for (const value of [undefined, "", "0", "false", "true", "si", " 2 ", 1]) {
    assert.equal(server2dEnabled(value === undefined ? {} : { SERVER_2D: value }), value === 1, "SERVER_2D=" + value);
  }
  assert.equal(server2dEnabled({ SERVER_2D: "1" }), true);
  const { env } = mockEnv();
  delete env.SERVER_2D;
  await worker.fetch(new Request("https://game.test/api/salas"), env);
  assert.equal(Engine.CFG.auth2dServer, false, "sin variable, el Worker usa el motor clásico");
  const wr = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.match(wr, /"SERVER_2D": "1"/, "unificación online/offline: producción usa el 2D del servidor");
  assert.doesNotMatch(wr, /CHAT_OWNER_USERNAME|Burzaco|"CHAT_OWNER_ID"\s*:/, "el propietario no va en vars (es un secreto)");
});

// Unificación online/offline: con SERVER_2D="1" el partido lo juega el 2D del servidor por las alarmas del Durable Object,
// sigue alojado después de un reinicio (el 2D no se guarda: se vuelve a crear desde el minuto en que estaba) y termina.
test("SERVER_2D=\"1\": el 2D del servidor juega por alarmas, sobrevive a un reinicio del Durable Object y termina el partido", async () => {
  const { env, storages } = mockEnv();
  env.SERVER_2D = "1";
  const room = "srv2d4";
  const division = Data.DIVS.find(item => item.id === "ar1");
  const players = ["s2d-a", "s2d-b", "s2d-c", "s2d-d"];
  Engine.removeRoom(room);
  try {
    for (let i = 0; i < players.length; i++) {
      const response = await worker.fetch(post("https://game.test/act", {
        a: i === 0 ? "create" : "pick", room, pid: players[i], name: "DT " + i,
        ...(i === 0 ? { cfg: { div: "ar1", fmt: "liga1", n: 4 } } : {}),
        ...(i === 0 ? {} : { team: division.teams[i].id })
      }), env);
      assert.equal(response.status, 200);
    }
    await worker.fetch(post("https://game.test/act", { a: "pick", room, pid: players[0], team: division.teams[0].id }), env);
    for (const pid of players) await worker.fetch(post("https://game.test/act", { a: "ready", room, pid, v: true }), env);
    assert.equal(Engine.CFG.auth2dServer, true, "el Worker enciende el 2D con SERVER_2D=1");
    // Un tick por alarma. Las decisiones de penales y tiros libres se contestan como lo haría el jugador.
    const tick = async coordinator => {
      const r = Engine.rooms[room];
      for (const m of (r && r.ms) || []) {
        const p = m.pend;
        if (p && p.id != null) { if (p.sh == null) p.sh = p.kind ? "-" : "C"; if (p.dv == null) p.dv = p.kind ? "-" : "L"; }
      }
      if (r) r.lastTickAt = Date.now() - 1000;   // el partido avanza según el tiempo real: acá pasó un segundo entre alarmas
      await coordinator.alarm();
    };
    const first = env.ROOMS.get(room).instance;
    const partido = () => Engine.rooms[room] && Engine.rooms[room].ms && Engine.rooms[room].ms[0];
    for (let i = 0; i < 400 && !(partido() && partido().clock >= 20); i++) await tick(first);
    const antes = partido();
    assert.ok(antes && antes.clock >= 20 && !antes.finished, "el partido llega al minuto 20");
    assert.ok(antes.hosted && antes.headless && antes.sim, "el partido lo juega el 2D del servidor");
    const minuto = antes.clock;
    await first.persist(room);
    Engine.removeRoom(room); // reinicio: el isolate pierde las salas en memoria y el Durable Object carga lo guardado
    const restarted = new RoomCoordinator({ storage: storages.get(room) }, env);
    await tick(restarted);
    const despues = partido();
    assert.ok(despues && despues.clock >= minuto, "la sala se recupera desde lo guardado");
    assert.ok(despues.hosted && despues.headless && despues.sim, "después del reinicio el 2D se vuelve a crear");
    for (let i = 0; i < 600 && !partido().finished; i++) await tick(restarted);
    assert.ok(partido().finished && partido().clock >= 90, "el partido termina (minuto " + partido().clock + ")");
  } finally {
    Engine.removeRoom(room);
    applyServer2d({});
  }
});

test("Worker y Node comparten los mínimos de P2 (8 humanos / 8 equipos), sin copias propias", async () => {
  assert.equal(Data.MIN_HUMANOS, 8);
  assert.equal(Data.MIN_EQUIPOS, 8);
  assert.equal(CAREERS_MIN_EQUIPOS, Data.MIN_EQUIPOS);
  assert.equal(Engine.CFG.rankMin, Data.MIN_HUMANOS);
  assert.equal(Engine.CFG.rankMinN, Data.MIN_EQUIPOS);
  assert.equal(Engine.CFG.randN, Data.MIN_HUMANOS);
  const ar1 = Data.DIVS.find(d => d.id === "ar1").teams[0].id;
  for (const [fmt, n, expected] of [["liga1", 8, true], ["copa", 8, true], ["liga1", 6, false], ["copa", 4, false]]) {
    const rec = offlineTitleRecord({ tid: "minimos" + fmt + n + "x", comp: "ar1", club: ar1, fmt, n }, Data);
    assert.equal(typeof rec, "object", fmt + " " + n);
    assert.equal(rec.competitivo, expected, "título offline " + fmt + " de " + n + " equipos");
  }
  const { env } = mockEnv();
  const entry = Data.catalog().find(item => item.fmts.includes("liga1") && item.sizes.liga1.includes(8) && item.sizes.liga1.includes(6));
  assert.ok(entry);
  const create = n => worker.fetch(post("https://game.test/api/pub", { op: "create", pid: "min-host-" + n, name: "Anf", div: entry.key, fmt: "liga1", n }), env).then(r => r.json());
  const eight = await create(8);
  assert.match(eight.room || "", /^pub[a-z0-9]{5}$/, "sala pública de 8: se crea");
  const six = await create(6);
  assert.match(six.error || "", /8 jugadores o más/, "sala pública de 6: rechazada");
  Engine.removeRoom(eight.room);
  // Ningún módulo del Worker conserva mínimos propios ni los antiguos de 10.
  for (const file of readdirSync(new URL("../src/", import.meta.url))) {
    const src = readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /CASE WHEN [^)]*formato='copa' THEN|ELSE 10|ELSE 8|competitivo:n>=\d|participantes >= \d/, file + " no debe tener mínimos escritos a mano");
  }
});

test("SRV-01: el Worker limita la creación de salas privadas por IP (20 por hora)", async () => {
  const { env } = mockEnv();
  const create = (i, ip) => worker.fetch(new Request("https://game.test/act", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify({ a: "create", room: "lim" + i + "x" + ip.split(".").pop(), pid: "p" + i, name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 } })
  }), env);
  const codes = [];
  for (let i = 0; i < 20; i++) codes.push((await create(i, "198.51.100.7")).status);
  assert.ok(codes.every(code => code === 200), "las primeras 20 se crean: " + codes.join(","));
  const blocked = await create(20, "198.51.100.7");
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error, /Demasiadas salas/);
  assert.equal((await create(21, "198.51.100.8")).status, 200, "otra IP no queda afectada");
  for (const code of Object.keys(Engine.rooms)) if (code.startsWith("lim")) Engine.removeRoom(code);
});

test("SRV-04: ChatHub limita las conexiones SSE simultáneas (503 al pasar el tope)", async () => {
  const { CHAT_MAX_CLIENTS } = await import("../src/chat-hub.mjs");
  const hub = new ChatHub({ storage: {} });
  const readers = [];
  for (let i = 0; i < CHAT_MAX_CLIENTS; i++) {
    const r = await hub.fetch(new Request("https://chat.test/stream"));
    assert.equal(r.status, 200);
    readers.push(r.body.getReader());
  }
  const over = await hub.fetch(new Request("https://chat.test/stream"));
  assert.equal(over.status, 503);
  await readers[0].cancel();
  const again = await hub.fetch(new Request("https://chat.test/stream"));
  assert.equal(again.status, 200, "al liberarse un lugar vuelve a aceptar");
  for (const r of readers.slice(1)) await r.cancel();
  await again.body.cancel();
});

// ---- E3: rankings separados, títulos offline con cuenta y login por IP + usuario ----

test("SEG-04: /api/ranking-tecnicos separa online (verificado) de offline (informado)", async () => {
  const careers = [
    { usuario: "Online1", club_favorito: null, modalidad: "clasico", origen: "publica", competitivo: true, participantes: 8, formato: "liga1", posicion: 1, resultado: null, campeon: true, finalizado: "2026-03-01T00:00:00Z" },
    { usuario: "Offline1", club_favorito: null, modalidad: "offline", origen: "offline", competitivo: false, participantes: 20, formato: "liga1", posicion: 1, resultado: null, campeon: true, finalizado: "2026-03-02T00:00:00Z" }
  ];
  const env = { __DB_QUERY__: async sql => {
    const online = /competitivo=true/.test(sql), offline = /modalidad='offline' AND c\.participantes >= 8/.test(sql);
    const rows = careers.filter(c => (online && c.modalidad !== "offline" && c.competitivo) || (offline && c.modalidad === "offline" && c.participantes >= 8));
    return { rows, rowCount: rows.length };
  } };
  const get = async tipo => (await worker.fetch(new Request("https://game.test/api/ranking-tecnicos?periodo=historico" + (tipo ? "&tipo=" + tipo : "")), env)).json();
  const on = await get(), off = await get("offline");
  assert.equal(on.tipo, "online");
  assert.deepEqual(on.rows.map(r => r.usuario), ["Online1"]);
  assert.equal(off.tipo, "offline");
  assert.deepEqual(off.rows.map(r => r.usuario), ["Offline1"]);
  assert.equal(off.rows[0].puntos, DTP.puntos(careers[1]).total);
  assert.ok(off.rows[0].nivel > 1000 && off.rows[0].nombreNivel);
});

test("SEG-05: los títulos offline exigen sesión y tienen tope por cuenta", async () => {
  const token = "offline-title-token";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  let inserts = 0;
  const env = { __DB_QUERY__: async (sql, params) => {
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) return { rows: params[0] === tokenHash ? [{ id: 77, usuario: "TitulosTest" }] : [], rowCount: 1 };
    if (/INSERT INTO titulos/.test(sql)) { inserts++; return { rows: [{ id: inserts }], rowCount: 1 }; }
    return { rows: [], rowCount: 0 };
  } };
  const club = Data.DIVS.find(div => div.id === "ar1").teams[0].id;
  const send = (i, tok, ip) => worker.fetch(new Request("https://game.test/api/titulo-offline", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip || "203.0.113." + (i % 200) },
    body: JSON.stringify({ tok, tid: "tituloof" + i + "x", comp: "ar1", club, fmt: "liga1", n: 8, pid: "pid" + i })
  }), env);
  const anon = await send(0, null);
  assert.equal(anon.status, 401);
  assert.match((await anon.json()).error, /Iniciá sesión/);
  assert.equal(inserts, 0, "sin sesión no se registra nada");
  for (let i = 1; i <= 30; i++) assert.notEqual((await send(i, token)).status, 429, "título " + i);
  assert.equal(inserts, 30);
  assert.equal((await send(31, token)).status, 429, "el 31.º de la misma cuenta en una hora se rechaza aunque cambie la IP");
});

test("SEG-07: el tope de login por usuario cuenta IP + usuario (no bloquea la cuenta desde otra IP)", async () => {
  const { env } = mockChatDatabase();
  const login = ip => worker.fetch(new Request("https://game.test/api/auth/login", {
    method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify({ usuario: "VictimaLogin", clave: "incorrecta-123" })
  }), env);
  for (let i = 0; i < 20; i++) assert.notEqual((await login("198.51.100.50")).status, 429, "intento " + (i + 1));
  assert.equal((await login("198.51.100.50")).status, 429, "desde la IP atacante, el intento 21 se frena");
  assert.notEqual((await login("198.51.100.51")).status, 429, "desde otra IP el dueño puede seguir intentando");
});

test("official rooms stay hidden until SALAS_OFICIALES is on, then open on first join and reappear when one starts", async () => {
  const { env } = mockEnv();
  let rooms = await (await worker.fetch(new Request("https://game.test/api/salas"), env)).json();
  assert.equal(rooms.filter(r => r.oficial).length, 0);
  env.SALAS_OFICIALES = "1";
  const { env: on } = mockEnv();on.SALAS_OFICIALES = "1";
  rooms = await (await worker.fetch(new Request("https://game.test/api/salas"), on)).json();
  const off = rooms.filter(r => r.oficial);
  assert.deepEqual(off.map(r => r.code).sort(), ["of:of10", "of:of12", "of:of8"]);
  assert.equal(new Set(off.map(r => r.name)).size, 3, "tres torneos distintos a la vez");
  const of8 = off.find(r => r.code === "of:of8");
  assert.equal(of8.n, 8);assert.equal(of8.h, 0);assert.equal(of8.status, "esperando");
  assert.ok(off.every(r => ["liga1", "copa", "mixto", "grupos"].includes(r.fmt)), JSON.stringify(off.map(r => r.fmt)));
  // entra el primero: se abre la sala real, con el mismo formato sorteado y marcada oficial
  const j1 = await (await worker.fetch(post("https://game.test/api/pub", { op: "play", room: "of:of8", pid: "of-p1", name: "Uno" }), on)).json();
  assert.match(j1.room || "", /^pub[a-z0-9]{5}$/, JSON.stringify(j1));
  rooms = await (await worker.fetch(new Request("https://game.test/api/salas"), on)).json();
  const real = rooms.find(r => r.code === j1.room);
  assert.equal(real.oficial, 1);assert.equal(real.name, of8.name);assert.equal(real.h, 1);assert.equal(real.fmt, of8.fmt);
  assert.equal(rooms.filter(r => r.tpl === "of8").length, 1, "mientras espera jugadores no se duplica");
  // el segundo que toca la entrada oficial cae en la misma sala
  const j2 = await (await worker.fetch(post("https://game.test/api/pub", { op: "play", room: "of:of8", pid: "of-p2", name: "Dos" }), on)).json();
  assert.equal(j2.room, j1.room);
  // el anfitrión no puede cerrarla
  const cl = await (await worker.fetch(post("https://game.test/api/pub", { op: "close", room: j1.room, pid: "of-p1", name: "Uno" }), on)).json();
  assert.match(cl.error || "", /oficiales/);
  // se llena: arranca y la plantilla vuelve a aparecer vacía
  for (let i = 3; i <= 8; i++) await worker.fetch(post("https://game.test/api/pub", { op: "play", room: "of:of8", pid: "of-p" + i, name: "DT " + i }), on);
  rooms = await (await worker.fetch(new Request("https://game.test/api/salas"), on)).json();
  assert.equal(rooms.find(r => r.code === j1.room).status !== "esperando", true);
  assert.ok(rooms.find(r => r.code === "of:of8" && r.h === 0), "se repone la sala oficial");
  const otra = rooms.filter(r => r.code.startsWith("of:"));
  assert.notEqual(otra.find(r => r.code === "of:of8").name, of8.name, "no repite el torneo que acaba de salir");
  assert.equal(new Set(otra.map(r => r.name)).size, 3, "siguen siendo tres torneos distintos");
  // un cliente no puede marcar como oficial una sala propia
  const entry = Data.catalog().find(item => item.sizes.liga1 && item.sizes.liga1.includes(10));
  const own = await (await worker.fetch(post("https://game.test/api/pub", { op: "create", pid: "fake", name: "Falso", div: entry.key, fmt: "liga1", n: 10, oficial: "of8" }), on)).json();
  rooms = await (await worker.fetch(new Request("https://game.test/api/salas"), on)).json();
  assert.equal(rooms.find(r => r.code === own.room).oficial, 0);
});

test("official draw: never two rounds, only valid sizes, every competition comes up and old saved draws are dropped", () => {
  for (const t of Data.SALAS_OFICIALES) {
    const vistos = new Set(), fmts = new Set();
    for (let i = 0; i < 4000; i++) {
      const s = Data.sorteoOficial(t, ["ar1", "cup:sur"]), e = Data.catalog().find(x => x.key === s.div);
      assert.ok(e.sizes[s.fmt].includes(t.n), s.div + " " + s.fmt + " de " + t.n);
      assert.ok(s.div !== "ar1" && s.div !== "cup:sur", "evita los que ya se ven");
      vistos.add(s.div);fmts.add(s.fmt);
    }
    assert.ok(!fmts.has("liga2"));
    assert.equal(vistos.size, Data.catalog().filter(e => e.key !== "ar1" && e.key !== "cup:sur" && e.fmts.some(f => f !== "liga2" && e.sizes[f].includes(t.n))).length, "salen todos los torneos posibles");
    for (const viejo of ["liga2", "liga1", null, { div: "ar2", fmt: "liga2" }, { div: "nada", fmt: "liga1" }]) assert.equal(Data.sorteoVale(t, viejo), false);
    assert.equal(Data.sorteoVale(t, { div: "ar2", fmt: "liga1" }), true);
  }
});

test("chat: foros por país (solo hinchas de ese país escriben), invitaciones a sala cada 30 s y palabras repetidas", async () => {
  const { env, users, profiles } = mockChatDatabase();
  const { env: roomsEnv } = mockEnv();env.ROOMS = roomsEnv.ROOMS;
  const ar = await createAccount(env, "HinchaAR");
  const uy = await createAccount(env, "HinchaUY");
  profiles.set(users[0].id, { club_favorito: "boca" });
  profiles.set(users[1].id, { club_favorito: "uy_penarol" });
  const auth = token => ({ authorization: "Bearer " + token, "content-type": "application/json" });
  const send = (token, body) => worker.fetch(new Request("https://game.test/api/chat", { method: "POST", headers: auth(token), body: JSON.stringify(body) }), env);
  // un hincha de Peñarol no escribe en el foro argentino, sí en el uruguayo y en el Global
  const blocked = await send(uy.token, { mensaje: "Hola", canal: "ar" });
  assert.equal(blocked.status, 403);assert.match((await blocked.json()).error, /Argentina/);
  assert.equal((await send(uy.token, { mensaje: "Buenas desde Montevideo", canal: "uy" })).status, 200);
  // cada foro tiene su historial
  const hist = async c => (await (await worker.fetch(new Request("https://game.test/api/chat?canal=" + c), env)).json()).mensajes;
  assert.equal((await hist("uy")).length, 1);assert.equal((await hist("ar")).length, 0);assert.equal((await hist("global")).length, 0);
  // palabra repetida muchas veces: rechazado
  const spam = await send(ar.token, { mensaje: "sala1 sala1 sala1 sala1 sala1", canal: "global" });
  assert.equal(spam.status, 403);
  // invitación: sala inexistente o en la que no estás → rechazada
  assert.equal((await send(ar.token, { sala: "noexiste1", pid: "pp1", canal: "ar" })).status, 400);
  const made = await worker.fetch(post("https://game.test/act", { a: "create", room: "picado22", pid: "pp1", name: "DT", cfg: { div: "ar1", fmt: "liga1", n: 8 } }), env);
  assert.equal(made.status, 200);
  assert.equal((await send(ar.token, { sala: "picado22", pid: "otro", canal: "ar" })).status, 403);
  const inv = await send(ar.token, { sala: "picado22", pid: "pp1", canal: "ar" });
  assert.equal(inv.status, 200);const m = (await inv.json()).mensaje;assert.equal(m.sala, "picado22");assert.equal(m.canal, "ar");
  // la segunda invitación antes de 30 s se frena
  assert.equal((await send(ar.token, { sala: "picado22", pid: "pp1", canal: "ar" })).status, 429);
  // info pública de la sala para la tarjeta
  const info = await (await worker.fetch(new Request("https://game.test/api/sala-info?code=picado22"), env)).json();
  assert.equal(info.ok, true);assert.equal(info.n, 8);assert.equal(info.h, 1);assert.equal(info.abierta, true);assert.equal(info.miembro, undefined);
});

test("account deletion requires the password and removes the user's data", async () => {
  const { env } = mockSocialDatabase();
  const account = await createAccount(env, "BorrarMe");
  const base = env.__DB_QUERY__, log = [];
  let usuarios = [{ id: 1, usuario: "BorrarMe" }];
  env.__DB_QUERY__ = async (sql, params) => {
    if (sql.startsWith("SELECT id, usuario, pass_hash FROM usuarios WHERE id=")) {
      const r = await base("SELECT id, usuario, pass_hash FROM usuarios WHERE usuario_lc=$1", ["borrarme"]);
      return { rows: r.rows.filter(u => u.id === params[0] && usuarios.some(x => x.id === u.id)), rowCount: 1 };
    }
    if (sql.startsWith("DELETE FROM chat_mensajes") || sql.startsWith("UPDATE titulos SET dt") || sql.startsWith("DELETE FROM usuarios WHERE id")) {
      log.push([sql.split(" ").slice(0, 3).join(" "), params]);
      if (sql.startsWith("DELETE FROM usuarios")) usuarios = usuarios.filter(u => u.id !== params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones") && !usuarios.length) return { rows: [], rowCount: 0 };
    return base(sql, params);
  };
  const headers = { authorization: "Bearer " + account.token, "content-type": "application/json" };
  const send = (h, body) => worker.fetch(new Request("https://game.test/api/auth/borrar", { method: "POST", headers: h, body: JSON.stringify(body) }), env);

  assert.equal((await send({ "content-type": "application/json" }, { clave: "clave-segura-123" })).status, 401, "sin sesión no se borra nada");
  const wrong = await send(headers, { clave: "otra-clave" });
  assert.equal(wrong.status, 400);
  assert.equal(log.length, 0, "con la contraseña equivocada no se toca la base");

  const ok = await send(headers, { clave: "clave-segura-123" });
  assert.equal(ok.status, 200);
  assert.deepEqual(log.map(x => x[0]), ["DELETE FROM chat_mensajes", "UPDATE titulos SET", "DELETE FROM usuarios"]);
  assert.deepEqual(log[1][1], ["BorrarMe", "Cuenta eliminada"]);
  assert.deepEqual(log[2][1], [1]);
  const yo = await worker.fetch(new Request("https://game.test/api/auth/yo", { headers }), env);
  assert.equal(yo.status, 401, "la sesión deja de valer");

  const ownerEnv = mockSocialDatabase().env;
  ownerEnv.CHAT_OWNER_ID = "1";
  const owner = await createAccount(ownerEnv, "DuenoChat");
  const blocked = await worker.fetch(new Request("https://game.test/api/auth/borrar", { method: "POST", headers: { authorization: "Bearer " + owner.token, "content-type": "application/json" }, body: JSON.stringify({ clave: "clave-segura-123" }) }), ownerEnv);
  assert.equal(blocked.status, 403, "la cuenta dueña del chat no se borra desde el juego");
});

test("daily metrics: rooms batch match counts, server errors are counted and only the owner reads them", async () => {
  const writes = [];
  const recorder = base => async (sql, params) => {
    if (sql.startsWith("INSERT INTO metricas_dia")) { writes.push(params); return { rows: [], rowCount: 1 }; }
    return base ? base(sql, params) : { rows: [], rowCount: 0 };
  };

  // Una fecha jugada suma los partidos de una sola vez cuando la sala se guarda.
  const jobs = [];
  const roomEnv = { __DB_QUERY__: recorder(null) };
  const room = new RoomCoordinator({ storage: new MemoryStorage(), waitUntil: job => jobs.push(job) }, roomEnv);
  room.installCallbacks();
  Engine.CFG.onRound({}, 3);
  Engine.CFG.onRound({}, 2);
  Engine.CFG.onEnd({});
  await room.persist("met1");
  await Promise.all(jobs);
  assert.equal(writes.length, 1, "una sola escritura por guardado");
  assert.deepEqual(writes[0].slice(1), ["partidos", 5, "torneos", 1]);
  await room.persist("met1");
  await Promise.all(jobs);
  assert.equal(writes.length, 1, "sin novedades no se escribe nada");

  // Si la base falla, la sala sigue funcionando.
  const brokenEnv = { __DB_QUERY__: async () => { throw new Error("caída"); } };
  const broken = new RoomCoordinator({ storage: new MemoryStorage(), waitUntil: job => jobs.push(job) }, brokenEnv);
  broken.installCallbacks();
  Engine.CFG.onRound({}, 1);
  await broken.persist("met2");
  await Promise.all(jobs);

  // Un 503 del servidor suma un error.
  const errEnv = {};
  errEnv.__DB_QUERY__ = async (sql, params) => { if (sql.startsWith("INSERT INTO metricas_dia")) { writes.push(params); return { rows: [], rowCount: 1 }; } throw new Error("sin base"); };
  const ctxJobs = [];
  const res = await worker.fetch(new Request("https://game.test/api/auth/yo", { headers: { authorization: "Bearer " + "x".repeat(40) } }), errEnv, { waitUntil: job => ctxJobs.push(job) });
  assert.equal(res.status, 503);
  await Promise.all(ctxJobs);
  assert.deepEqual(writes.at(-1).slice(1), ["errores", 1]);

  // Solo la cuenta dueña lee las estadísticas.
  const { env } = mockSocialDatabase();
  env.CHAT_OWNER_ID = "1";
  const owner = await createAccount(env, "DuenoJuego");
  const other = await createAccount(env, "OtroJugador");
  const base = env.__DB_QUERY__;
  env.__DB_QUERY__ = async (sql, params) => {
    if (sql.startsWith("SELECT to_char(dia")) return { rows: [{ dia: params[0], clave: "partidos", n: 7 }], rowCount: 1 };
    if (sql.startsWith("SELECT to_char((creado")) return { rows: [], rowCount: 0 };
    if (sql.startsWith("SELECT count(*)::int AS n FROM usuarios")) return { rows: [{ n: 2 }], rowCount: 1 };
    return base(sql, params);
  };
  const read = token => worker.fetch(new Request("https://game.test/api/admin/metricas?dias=3", { headers: token ? { authorization: "Bearer " + token } : {} }), env);
  assert.equal((await read(null)).status, 401);
  assert.equal((await read(other.token)).status, 403);
  const ok = await read(owner.token);
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.dias.length, 3);
  assert.equal(data.cuentasTotales, 2);
  assert.equal(data.dias.at(-1).partidos, 7, "el día más viejo trae lo que guardó la base");
});

test("mano a mano: va aparte y no suma títulos ni logros de campeón (tampoco los de filosofía)", async () => {
  const { env, carreras } = mockSocialDatabase();
  const account = await createAccount(env, "Duelista");
  const headers = { authorization: "Bearer " + account.token };
  const fila = o => ({ club: "boca", modalidad: "clasico", competicion: "ar1", formato: "copa", participantes: 2, posicion: null, resultado: "Ganó el mano a mano", campeon: true, pj: 1, g: 1, e: 0, p: 0, gf: 2, gc: 1, pts: null, competitivo: false, filosofia: "rustica", ...o });
  carreras.set(1, [fila(), fila({ campeon: false, resultado: "Perdió el mano a mano", g: 0, p: 1, gf: 0, gc: 3 })]);

  const own = await (await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env)).json();
  const ok = new Set(own.logros.filter(l => l.ok).map(l => l.id));
  assert.ok(ok.has("manoamano"), "ganar un mano a mano desbloquea «Mano a mano»");
  for (const id of ["primera", "rustica", "corazon"]) assert.ok(!ok.has(id), "un mano a mano no da: " + id);
  assert.deepEqual({ j: own.manoAMano.jugados, g: own.manoAMano.ganados, p: own.manoAMano.perdidos }, { j: 2, g: 1, p: 1 });
  assert.equal(own.manoAMano.ultimos.length, 2);

  // Un torneo online de 4 ganado con filosofía rústica sí da título y «Rústico».
  carreras.set(1, [fila(), fila({ participantes: 4, resultado: "Campeón", pj: 2 })]);
  const own2 = await (await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env)).json();
  const ok2 = new Set(own2.logros.filter(l => l.ok).map(l => l.id));
  for (const id of ["primera", "rustica", "manoamano"]) assert.ok(ok2.has(id), "torneo de 4: " + id);

  const pub = await (await worker.fetch(new Request("https://game.test/api/tecnico?usuario=Duelista"), env)).json();
  assert.equal(pub.manoAMano.jugados, 1, "el perfil público también trae el récord de mano a mano");

  // El resumen y el historial del perfil excluyen los mano a mano (filtro en SQL).
  const sqls = [];
  const base = env.__DB_QUERY__;
  env.__DB_QUERY__ = async (sql, params) => { sqls.push(sql); return base(sql, params); };
  await worker.fetch(new Request("https://game.test/api/auth/perfil", { headers }), env);
  for (const p of ["SELECT count(*)::int AS carreras", "SELECT torneo_id,club,club_nombre", "SELECT club, max(club_nombre)", "SELECT club,club_nombre,modalidad,competicion_nombre"]) {
    const q = sqls.find(x => x.startsWith(p));
    assert.ok(q && q.includes("NOT (modalidad<>'offline' AND participantes=2)"), "excluye mano a mano: " + p);
  }
});

test("mano a mano: la métrica diaria lo cuenta aparte de los torneos", async () => {
  const writes = [], jobs = [];
  const room = new RoomCoordinator({ storage: new MemoryStorage(), waitUntil: j => jobs.push(j) }, { __DB_QUERY__: async (sql, p) => { if (sql.startsWith("INSERT INTO metricas_dia")) writes.push(p); return { rows: [], rowCount: 1 }; } });
  room.installCallbacks();
  Engine.CFG.onEnd({ cfg: { n: 2 } });
  Engine.CFG.onEnd({ cfg: { n: 8 } });
  await room.persist("mm1");
  await Promise.all(jobs);
  assert.deepEqual(writes[0].slice(1), ["manoamano", 1, "torneos", 1]);
});

test("REN-07: el caché de sesiones del Worker tiene tope y no crece sin límite", async () => {
  const Auth = await import("../src/auth.mjs");
  const env = { __DB_QUERY__: async (sql, params) => ({ rows: [{ id: 7, usuario: "Tope" }], rowCount: 1 }) };
  for (let i = 0; i < Auth.USER_CACHE_MAX + 50; i++) await Auth.userByToken(env, "tok-" + i);
  let consultas = 0;
  const env2 = { __DB_QUERY__: async () => { consultas++; return { rows: [{ id: 7, usuario: "Tope" }], rowCount: 1 }; } };
  // El último token sigue en caché (no consulta); el primero fue desalojado (consulta de nuevo).
  await Auth.userByToken(env2, "tok-" + (Auth.USER_CACHE_MAX + 49));
  assert.equal(consultas, 0);
  await Auth.userByToken(env2, "tok-0");
  assert.equal(consultas, 1);
});

test("mano a mano: el rival se guarda, el perfil trae racha y récord por rival, y el ranking pide 5 jugados", async () => {
  const Careers = await import("../src/careers.mjs");
  const ins = [];
  await Careers.addCareers({ __DB_QUERY__: async (sql, p) => { ins.push({ sql, p }); return { rows: [], rowCount: 1 }; } }, [
    { uid: 3, tid: "mmA", club: "racing", mod: "clasico", n: 2, campeon: true, rivalUid: 9, rivalClub: "independiente" },
    { uid: 3, tid: "mmB", club: "racing", mod: "clasico", n: 8, campeon: true, rivalUid: 9, rivalClub: "independiente" },
    { uid: 3, tid: "mmC", club: "racing", mod: "clasico", n: 2, campeon: false, rivalUid: 3, rivalClub: "x';--" }
  ]);
  assert.deepEqual(ins.map(x => x.p.slice(25, 27)), [[9, "independiente"], [null, null], [null, null]], "solo mano a mano, cuenta distinta y club válido");
  let q = 0, k = 0;
  const N = ["ana", "beto", "caro", "dani"], juego = (g, p, dia) => ({ torneo_id: "p" + k++, usuario_id: g + 1, rival_id: p + 1, campeon: true, finalizado: "2026-12-" + dia + "T15:00:00Z", usuario: N[g], club: "racing" });
  const filas = []; for (const dia of ["10", "11", "12", "13", "14"]) filas.push(juego(0, 1, dia), juego(1, 3, dia)); filas.push(juego(2, 3, "15"), juego(3, 2, "16"));
  const env = { __DB_QUERY__: async sql => { q++; assert.match(sql, /participantes=2/); assert.match(sql, /rival_id IS NOT NULL/); return { rows: filas, rowCount: filas.length }; } };
  const r = await worker.fetch(new Request("https://game.test/api/ranking-mano"), env), d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(d.rows.map(x => [x.pos, x.usuario, x.pj]), [[1, "ana", 5], [2, "beto", 10], [3, "dani", 7]], "ordena por nivel; menos de 5 partidos no entra");
  assert.ok(d.rows[0].elo > 1000 && d.rows[2].elo < 1000 && d.rows[0].rango, "con nivel y rango");
  assert.ok(!/usuario_id|rival_id/.test(JSON.stringify(d)), "sin ids de cuenta");
  const yo = (await (await worker.fetch(new Request("https://game.test/api/ranking-mano?usuario=Caro"), env)).json()).yo;
  assert.equal(yo.pj, 2, "su fila viene aunque no llegue al mínimo");
  await worker.fetch(new Request("https://game.test/api/ranking-mano"), env);
  assert.equal(q, 1, "usa el caché corto del ranking");
});

// Registro de cuentas y baneo (src/cuentas.mjs). El SQL real se prueba en tests/cuentas-postgres.mjs; acá, permisos, reglas y efectos.
function mockCuentas({ tabla = true } = {}) {
  const base = mockAuthDatabase(), bans = new Map(), sqls = [], auth = base.env.__DB_QUERY__;
  base.env.CHAT_OWNER_ID = "1";
  base.env.__DB_QUERY__ = async (sql, params) => {
    sqls.push(sql);
    if (sql.includes("cuentas_baneadas") && !tabla) throw Object.assign(new Error('relation "cuentas_baneadas" does not exist'), { code: "42P01" });
    if (sql.startsWith("SELECT razon FROM cuentas_baneadas")) { const b = bans.get(params[0]); return { rows: b ? [b] : [], rowCount: b ? 1 : 0 }; }
    if (sql.startsWith("INSERT INTO cuentas_baneadas")) { bans.set(params[0], { razon: params[1], por_id: params[2] }); return { rows: [], rowCount: 1 }; }
    if (sql.startsWith("DELETE FROM cuentas_baneadas")) { const hubo = bans.delete(params[0]); return { rows: [], rowCount: hubo ? 1 : 0 }; }
    if (sql.startsWith("DELETE FROM sesiones WHERE usuario_id")) { for (let i = base.sessions.length - 1; i >= 0; i--) if (base.sessions[i].usuario_id === params[0]) base.sessions.splice(i, 1); return { rows: [], rowCount: 1 }; }
    if (sql.startsWith("SELECT id,usuario FROM usuarios WHERE id")) { const u = base.users.find(x => x.id === params[0]); return { rows: u ? [{ id: u.id, usuario: u.usuario }] : [], rowCount: u ? 1 : 0 }; }
    if (sql.startsWith("SELECT u.id,u.usuario,u.creado,u.ultimo_ingreso")) return { rows: base.users.map(u => ({ ...u, club_favorito: "boca", torneos: 3, ...(bans.has(u.id) ? { razon: bans.get(u.id).razon, baneada: "2026-12-22T00:00:00Z" } : {}) })), rowCount: base.users.length };
    if (sql.startsWith("SELECT count(*)::int AS n FROM usuarios u")) return { rows: [{ n: base.users.length }], rowCount: 1 };
    return auth(sql, params);
  };
  return { ...base, bans, sqls };
}
const admin = (env, ruta, token, body) => worker.fetch(new Request("https://game.test/api/admin/" + ruta, {
  method: body ? "POST" : "GET", headers: { ...(token ? { authorization: "Bearer " + token } : {}), "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {})
}), env);
const altaCuenta = async (env, usuario) => {   // con IP propia: el límite de registros por IP se comparte en todo el archivo
  const r = await worker.fetch(new Request("https://game.test/api/auth/registro", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "10.9.8.7" }, body: JSON.stringify({ usuario, clave: "clave-segura-123" }) }), env);
  assert.equal(r.status, 200);
  return r.json();
};
const entrar = (env, usuario) => worker.fetch(post("https://game.test/api/auth/login", { usuario, clave: "clave-segura-123" }), env);

test("cuentas: solo la dueña ve la lista y banea; nunca salen contraseñas", async () => {
  const { env, users, bans } = mockCuentas();
  const duena = await altaCuenta(env, "DuenaJuego"), otra = await altaCuenta(env, "OtraCuenta");
  const id = users[1].id;
  for (const [ruta, body] of [["cuentas"], ["banear", { id: users[0].id, razon: "porque sí" }], ["desbanear", { id }]]) {
    assert.equal((await admin(env, ruta, null, body)).status, 401, ruta + " sin sesión");
    assert.equal((await admin(env, ruta, otra.token, body)).status, 403, ruta + " con otra cuenta");
  }
  assert.equal(bans.size, 0);
  assert.equal((await admin(env, "banear", duena.token)).status, 405, "banear por GET no existe");
  const res = await admin(env, "cuentas", duena.token), txt = await res.text(), d = JSON.parse(txt);
  assert.equal(res.status, 200);
  assert.ok(!/pbkdf2|pass|hash|token|"ip"/i.test(txt), "la lista no expone credenciales");
  assert.deepEqual(d.cuentas.map(c => [c.usuario, c.club, c.duena, c.torneos]), [["DuenaJuego", "boca", true, 3], ["OtraCuenta", "boca", false, 3]]);
});

test("baneo: corta la sesión, el ingreso muestra el motivo y es reversible", async () => {
  const { env, users, bans, sessions } = mockCuentas();
  const duena = await altaCuenta(env, "DuenaJuego"), mala = await altaCuenta(env, "MalaOnda");
  const id = users[1].id, yo = () => worker.fetch(new Request("https://game.test/api/auth/yo", { headers: { authorization: "Bearer " + mala.token } }), env);
  assert.equal((await yo()).status, 200);
  for (const body of [{ id, razon: "" }, { id, razon: "x".repeat(201) }, { id: "2", razon: "Trampas" }, { id: -1, razon: "Trampas" }, { id: 999, razon: "Trampas" }, { id: users[0].id, razon: "Trampas" }]) assert.equal((await admin(env, "banear", duena.token, body)).status, 400, JSON.stringify(body).slice(0, 60));
  assert.equal(bans.size, 0);
  assert.equal((await admin(env, "banear", duena.token, { id, razon: "  Insultos\nen el chat " })).status, 200);
  assert.deepEqual(bans.get(id), { razon: "Insultos en el chat", por_id: users[0].id });
  assert.equal((await yo()).status, 401, "la sesión abierta deja de valer en el momento");
  const no = await entrar(env, "MalaOnda"), j = await no.json();
  assert.equal(no.status, 403);
  assert.match(j.error, /suspendida\. Motivo: Insultos en el chat/);
  assert.ok(!j.token && sessions.every(s => s.usuario_id !== id), "no queda ninguna sesión");
  const mal = await worker.fetch(post("https://game.test/api/auth/login", { usuario: "MalaOnda", clave: "otra-clave-999" }), env);
  assert.equal(mal.status, 401, "sin la contraseña correcta no se revela que está baneada");
  assert.equal(users.length, 2, "no se borra nada");
  assert.equal((await admin(env, "desbanear", duena.token, { id })).status, 200);
  assert.equal((await entrar(env, "MalaOnda")).status, 200, "desbaneada vuelve a entrar");
  assert.equal((await admin(env, "desbanear", duena.token, { id })).status, 400);
});

test("baneo: si la tabla todavía no existe, el ingreso y la lista siguen funcionando", async () => {
  const { env, users } = mockCuentas({ tabla: false });
  const duena = await altaCuenta(env, "DuenaJuego"); await altaCuenta(env, "OtraCuenta");
  assert.equal((await entrar(env, "OtraCuenta")).status, 200);
  const d = await (await admin(env, "cuentas", duena.token)).json();
  assert.equal(d.baneos, false);
  assert.equal(d.cuentas.length, 2);
  const r = await admin(env, "banear", duena.token, { id: users[1].id, razon: "Trampas" });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /todavía no están disponibles/);
});

test("cuenta: el código de recuperación cambia la contraseña una sola vez, cierra las sesiones y nunca se guarda a la vista", async () => {
  const users = [], sessions = [];let ban = null;
  const env = { __DB_QUERY__: async (sql, p) => {
    const out = rows => ({ rows, rowCount: rows.length });
    if (sql.startsWith("INSERT INTO usuarios")) { const u = { id: users.length + 1, usuario: p[0], usuario_lc: p[1], pass_hash: p[2], rec_hash: p[3] };users.push(u);return out([u]); }
    if (sql.startsWith("INSERT INTO sesiones")) { sessions.push({ h: p[0], uid: p[1] });return out([{}]); }
    if (sql.startsWith("SELECT u.id, u.usuario FROM sesiones")) { const s = sessions.find(x => x.h === p[0]);return out(s ? users.filter(u => u.id === s.uid) : []); }
    if (sql.startsWith("SELECT id, usuario, pass_hash FROM usuarios WHERE id=")) return out(users.filter(u => u.id === p[0]));
    if (sql.startsWith("SELECT id, usuario, pass_hash FROM usuarios")) return out(users.filter(u => u.usuario_lc === p[0]));
    if (sql.startsWith("SELECT razon FROM cuentas_baneadas")) return out(ban ? [ban] : []);
    if (sql.startsWith("UPDATE usuarios SET pass_hash")) { const u = users.find(x => x.usuario_lc === p[0] && x.rec_hash && x.rec_hash === p[1]);if (u) { u.pass_hash = p[2];u.rec_hash = p[3]; }return out(u ? [u] : []); }
    if (sql.startsWith("UPDATE usuarios SET rec_hash")) { users.find(u => u.id === p[0]).rec_hash = p[1];return out([{}]); }
    if (sql.startsWith("DELETE FROM sesiones WHERE usuario_id")) { for (let i = sessions.length; i--;) if (sessions[i].uid === p[0]) sessions.splice(i, 1);return out([]); }
    if (/^(UPDATE usuarios SET ultimo_ingreso|DELETE FROM sesiones WHERE vence)/.test(sql)) return out([]);
    throw new Error("SQL inesperado: " + sql);
  } };
  let ip = 0;
  const send = async (ruta, body, tok) => { const r = await worker.fetch(new Request("https://game.test/api/auth/" + ruta, { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113." + (++ip), ...(tok ? { authorization: "Bearer " + tok } : {}) }, body: JSON.stringify(body) }), env);return { st: r.status, ...(await r.json()) }; };
  const alta = await send("registro", { usuario: "Olvidadizo", clave: "primera-1" });
  assert.match(alta.codigo, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  assert.equal(JSON.stringify(users).includes(alta.codigo), false);assert.equal(JSON.stringify(users).includes(alta.codigo.replace(/-/g, "")), false);
  assert.equal((await send("login", { usuario: "Olvidadizo", clave: "primera-1" })).codigo, undefined, "al ingresar no se vuelve a mostrar");
  assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: "AAAA-AAAA-AAAA", clave: "segunda-2" })).st, 400);
  assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: "", clave: "segunda-2" })).st, 400);
  assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: alta.codigo, clave: "123" })).st, 400, "contraseña corta");
  const rec = await send("recuperar", { usuario: "olvidadizo", codigo: alta.codigo.toLowerCase().replace(/-/g, " "), clave: "segunda-2" });
  assert.equal(rec.st, 200, "vale en minúsculas y sin guiones");assert.ok(rec.token);assert.notEqual(rec.codigo, alta.codigo);
  assert.equal(sessions.length, 1, "se cierran las sesiones anteriores");
  assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: alta.codigo, clave: "tercera-3" })).st, 400, "el código usado no sirve más");
  assert.equal((await send("login", { usuario: "Olvidadizo", clave: "primera-1" })).st, 401);
  assert.equal((await send("login", { usuario: "Olvidadizo", clave: "segunda-2" })).st, 200);
  assert.equal((await send("codigo", { clave: "segunda-2" })).st, 401, "sin sesión no se crea un código");
  assert.equal((await send("codigo", { clave: "otra" }, rec.token)).st, 400);
  const nuevo = await send("codigo", { clave: "segunda-2" }, rec.token);assert.ok(nuevo.codigo);
  assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: rec.codigo, clave: "cuarta-44" })).st, 400, "el nuevo reemplaza al anterior");
  ban = { razon: "prueba" };const b = await send("recuperar", { usuario: "Olvidadizo", codigo: nuevo.codigo, clave: "sexta-666" });
  assert.equal(b.st, 403, "una cuenta suspendida no entra con el código");assert.equal(b.token, undefined);assert.equal(sessions.length, 0);ban = null;
  users[0].rec_hash = null;assert.equal((await send("recuperar", { usuario: "Olvidadizo", codigo: nuevo.codigo, clave: "quinta-55" })).st, 400, "una cuenta sin código no se puede recuperar");
});

test("respaldo diario: copia todas las tablas en una transacción y no pisa la copia si algo no cierra", async () => {
  const R = await import("../src/respaldo.mjs");
  const esquema = createRequire(import.meta.url)("../store.js").SCHEMA + readFileSync(new URL("../src/metricas.mjs", import.meta.url), "utf8");
  for (const [, t] of esquema.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)) assert.ok(R.TABLAS.includes(t), "falta copiar la tabla " + t);
  const env = { DATABASE_URL: "postgres://u:c@ep-uno-pooler.neon.tech/db", DATABASE_URL_RESPALDO: "postgres://u:c@ep-dos.neon.tech/db" };
  let cuentas = 3, escritas = [];
  const abrir = url => ({ leer: async q => { assert.match(url, /ep-uno/);return q.map((_, i) => ({ rows: [{ n: i ? 1 : cuentas, filas: "[]" }] })); }, escribir: async q => { assert.match(url, /ep-dos/);escritas.push(q); } });
  const r = await R.copiar(env, abrir);
  assert.deepEqual(r, { ok: true, tablas: R.TABLAS.length, filas: 3 + R.TABLAS.length - 1 });
  assert.equal(escritas.length, 1, "todo en una sola transacción");assert.match(escritas[0][0][0], /^TRUNCATE /);
  escritas = [];cuentas = 0;assert.equal((await R.copiar(env, abrir)).ok, false, "base principal vacía");
  cuentas = 3;assert.equal((await R.copiar({ ...env, DATABASE_URL_RESPALDO: "postgres://x:y@ep-uno.neon.tech/db" }, abrir)).ok, false, "misma base, aunque cambie el pooler");
  assert.equal((await R.copiar({ DATABASE_URL: env.DATABASE_URL }, abrir)).ok, false, "sin el secreto no hace nada");
  assert.equal(escritas.length, 0);
  await worker.scheduled({}, {});
});
