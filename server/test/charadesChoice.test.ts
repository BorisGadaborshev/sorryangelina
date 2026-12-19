import { expect, it, vi } from 'vitest';
import { CHARADES_WARMUP_MARKER, Room } from '../src/types';
import { RoomService } from '../src/services/RoomService';
import {
  canDrawCharadesStroke, chooseCharadesWord, clearCharades, emitCharadesStateToSocket,
  ensureCharadesPlaying, restoreCharades, serializeCharades
} from '../src/realtime/charades';

vi.mock('../src/services/RoomService', () => ({ RoomService: { getRoom: vi.fn() } }));
vi.mock('../src/realtime/runtime', () => ({
  io: {
    in: () => ({ fetchSockets: async () => [] }),
    to: () => ({ emit: vi.fn() })
  },
  persistRoomEphemeral: vi.fn(),
  roomWhiteboards: new Map()
}));

const room = {
  id: 'choice', phase: 'warmup', warmupQuestions: [CHARADES_WARMUP_MARKER],
  users: [{ name: 'Аня' }, { name: 'Борис' }]
} as Room;

const stateFor = (userName: string) => {
  const emit = vi.fn();
  emitCharadesStateToSocket({ data: { userName }, emit }, room.id);
  return emit.mock.calls[0][1];
};

it('keeps three choices private and stable until the drawer selects once', async () => {
  vi.stubEnv('POLZA_API_KEY', '');
  vi.mocked(RoomService.getRoom).mockResolvedValue(room);
  try {
    await ensureCharadesPlaying(room.id);
    const saved = serializeCharades(room.id)!;
    const drawer = saved.drawerName!;
    const other = room.users.find(user => user.name !== drawer)!.name;
    expect(saved.wordOptions).toHaveLength(3);
    expect(new Set(saved.wordOptions).size).toBe(3);
    expect(stateFor(other).wordOptions).toBeUndefined();
    expect(canDrawCharadesStroke(room, drawer)).toBe(false);
    clearCharades(room.id);
    restoreCharades(room.id, saved);
    await ensureCharadesPlaying(room.id);
    expect(stateFor(drawer).wordOptions).toEqual(saved.wordOptions);

    await chooseCharadesWord(room, other, saved.round, 0);
    await chooseCharadesWord(room, drawer, saved.round - 1, 0);
    await chooseCharadesWord(room, drawer, saved.round, 3);
    expect(stateFor(drawer).status).toBe('choosing');
    await chooseCharadesWord(room, drawer, saved.round, 1);
    await chooseCharadesWord(room, drawer, saved.round, 2);
    expect(stateFor(drawer).word).toBe(saved.wordOptions![1]);
    expect(stateFor(other).word).toBeUndefined();
    expect(stateFor(drawer).wordOptions).toBeUndefined();
    expect(canDrawCharadesStroke(room, drawer)).toBe(true);
    expect(serializeCharades(room.id)?.usedWords).toEqual([saved.wordOptions![1]]);
  } finally {
    clearCharades(room.id);
    vi.unstubAllEnvs();
  }
});
