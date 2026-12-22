// SRV-04: tope total de conexiones SSE del chat por instancia; al pasarlo se responde 503 y el navegador reintenta solo.
export const CHAT_MAX_CLIENTS = 1000;
// Presencia de amigos: figura en línea quien consultó hace menos de este tiempo (el juego consulta cada 60 s como máximo).
// Vive solo en la memoria de esta instancia, no se guarda: si se reinicia, cada uno vuelve a figurar con su próxima consulta.
export const PRESENCIA_MS = 100000;
export class ChatHub {
  constructor(state) {
    this.state = state;
    this.clients = new Set();
    this.vistos = new Map();
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/stream") {
      if (this.clients.size >= CHAT_MAX_CLIENTS) return new Response(JSON.stringify({ error: "Chat lleno; reintentá en unos segundos" }), { status: 503, headers: { "content-type": "application/json", "retry-after": "30" } });
      let client;
      const stream = new ReadableStream({
        start: controller => {
          client = controller;
          this.clients.add(controller);
          controller.enqueue(new TextEncoder().encode("retry:3000\nevent: conectado\ndata:{}\n\n"));
        },
        cancel: () => this.clients.delete(client)
      });
      return new Response(stream, { headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-accel-buffering": "no"
      }});
    }
    if (request.method === "POST" && url.pathname === "/broadcast") {
      const body = await request.json();
      const packet = "event: " + String(body.tipo || "mensaje") + "\ndata:" + JSON.stringify(body.data || {}) + "\n\n";
      const bytes = new TextEncoder().encode(packet);
      for (const client of this.clients) {
        try { client.enqueue(bytes); }
        catch { this.clients.delete(client); }
      }
      return new Response(JSON.stringify({ ok: true, clients: this.clients.size }), {
        headers: { "content-type": "application/json" }
      });
    }
    if (request.method === "POST" && url.pathname === "/presencia") {
      const body = await request.json(), now = Date.now(), vigente = id => now - (this.vistos.get(Number(id)) || 0) < PRESENCIA_MS;
      for (const [id, visto] of this.vistos) if (now - visto >= PRESENCIA_MS) this.vistos.delete(id);
      this.vistos.set(Number(body.id), now);
      return new Response(JSON.stringify({ enLinea: (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(vigente) }), {
        headers: { "content-type": "application/json" }
      });
    }
    return new Response("Not found", { status: 404 });
  }
}
