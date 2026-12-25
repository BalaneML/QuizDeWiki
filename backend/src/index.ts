import { cleanName } from "./room";

export { Room } from "./room";

const ROOM_PATH = /^\/api\/rooms\/([a-z0-9]{6})(\/ws)?$/;

export default {
  async fetch(request, env): Promise<Response> {
    const match = ROOM_PATH.exec(new URL(request.url).pathname);
    if (match === null) return new Response("Not found", { status: 404 });
    const room = env.ROOM.getByName(match[1]);

    if (match[2] === undefined) {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405 });
      }
      const roomName = cleanName(await request.text());
      if (roomName === null) {
        return new Response("Invalid room name", { status: 400 });
      }
      const created = await room.create(roomName);
      return new Response(null, { status: created ? 201 : 409 });
    }

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    return room.fetch(request);
  },
} satisfies ExportedHandler<Env>;
