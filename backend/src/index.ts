export { Room } from "./room";

const ROOM_SOCKET_PATH = /^\/api\/rooms\/([a-z0-9]{6})\/ws$/;

export default {
  async fetch(request, env): Promise<Response> {
    const match = ROOM_SOCKET_PATH.exec(new URL(request.url).pathname);
    if (match === null) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    return env.ROOM.getByName(match[1]).fetch(request);
  },
} satisfies ExportedHandler<Env>;
