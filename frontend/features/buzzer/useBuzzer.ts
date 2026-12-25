import { useEffect, useRef, useState } from "react";
import type {
  BuzzerClientMessage,
  BuzzerServerMessage,
  BuzzerState,
  Player,
} from "../../../shared/buzzer";
import { connectRoom, type RoomSocket } from "../../lib/socket";

export type Buzzer = {
  connected: boolean;
  /** サーバーから届いた状態。最初に届くまでは null */
  state: BuzzerState | null;
  /** 自分が押して、サーバーの返事を待っている間だけ true */
  waiting: boolean;
  buzz: () => void;
  next: () => void;
};

export function useBuzzer(roomId: string, player: Player): Buzzer {
  const socketRef = useRef<RoomSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<BuzzerState | null>(null);
  const [pressedRound, setPressedRound] = useState<number | null>(null);

  useEffect(() => {
    const socket = connectRoom({
      roomId,
      player,
      onMessage: (message) => {
        const data = message as BuzzerServerMessage;
        if (data.type === "buzzer") setState(data.state);
      },
      onConnectionChange: (isConnected) => {
        setConnected(isConnected);
        // 切れる直前に押した分は届いていないかもしれないので、押し直せるようにする
        setPressedRound(null);
      },
    });
    socketRef.current = socket;
    return () => socket.close();
  }, [roomId, player]);

  function send(message: BuzzerClientMessage): boolean {
    return socketRef.current?.send(message) ?? false;
  }

  const waiting =
    state !== null && state.winner === null && pressedRound === state.round;

  return {
    connected,
    state,
    waiting,
    buzz: () => {
      if (state === null || state.winner !== null || waiting) return;
      if (send({ type: "buzz", round: state.round })) {
        setPressedRound(state.round);
      }
    },
    next: () => {
      if (state !== null) send({ type: "next", round: state.round });
    },
  };
}
