const RECONNECT_DELAY_MS = 1000;

export type RoomSocket = {
  /** 送れたら true。つながっていなければ何もせず false を返す */
  send: (message: object) => boolean;
  close: () => void;
};

type Options = {
  roomId: string;
  player: { id: string; name: string };
  onMessage: (message: unknown) => void;
  onConnectionChange: (connected: boolean) => void;
};

/** 部屋につなぐ。切れたら、close() を呼ぶまで1秒おきにつなぎ直す。 */
export function connectRoom(options: Options): RoomSocket {
  const { roomId, player, onMessage, onConnectionChange } = options;
  const params = new URLSearchParams({ playerId: player.id, name: player.name });
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = `${protocol}//${window.location.host}/api/rooms/${roomId}/ws?${params}`;

  let ws: WebSocket;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  function open() {
    ws = new WebSocket(url);
    ws.onopen = () => {
      if (!closed) onConnectionChange(true);
    };
    ws.onmessage = (event) => {
      if (!closed) onMessage(JSON.parse(event.data));
    };
    ws.onclose = () => {
      if (closed) return;
      onConnectionChange(false);
      timer = setTimeout(open, RECONNECT_DELAY_MS);
    };
  }
  open();

  return {
    send(message) {
      if (ws.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify(message));
      return true;
    },
    close() {
      closed = true;
      clearTimeout(timer);
      ws.close();
    },
  };
}
