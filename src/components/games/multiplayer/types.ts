import type { RoomSnapshot } from '@/lib/multiplayerRoom';

export interface MultiplayerGameProps<TState = unknown> {
  room: RoomSnapshot<TState>;
  playerId: string;
  isHost: boolean;
  updateRoom: (
    updater: (prev: RoomSnapshot<TState>) => RoomSnapshot<TState>,
    pushRemote?: boolean,
    immediate?: boolean
  ) => void;
  pushInput: (input: unknown) => void;
  onBackToLobby: () => void;
  onOpenHelp: () => void;
}
