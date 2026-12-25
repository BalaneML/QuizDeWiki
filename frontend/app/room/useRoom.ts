import { useEffect, useRef, useState } from "react";
import type {
  Player,
  RoomClientMessage,
  RoomServerMessage,
  RoomView,
} from "../../../shared/room";
import { connectRoom, type RoomSocket } from "../../lib/socket";

export type RoomConnection = {
  connected: boolean;
  /** 部屋が無いか、終了していれば true */
  closed: boolean;
  /** サーバーから届いた状態。最初に届くまでは null */
  view: RoomView | null;
  /** 送れたら true */
  send: (message: RoomClientMessage) => boolean;
};

export function useRoom(roomId: string, player: Player): RoomConnection {
  const socketRef = useRef<RoomSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [closed, setClosed] = useState(false);
  const [view, setView] = useState<RoomView | null>(null);

  useEffect(() => {
    const socket = connectRoom({
      roomId,
      player,
      onMessage: (data) => {
        const message = data as RoomServerMessage;
        if (message.type === "room") {
          setView(message);
        } else {
          // つなぎ直しても入れないので、ここで止める
          socket.close();
          setClosed(true);
        }
      },
      onConnectionChange: setConnected,
    });
    socketRef.current = socket;
    return () => socket.close();
  }, [roomId, player]);

  return {
    connected,
    closed,
    view,
    send: (message) => socketRef.current?.send(message) ?? false,
  };
}
