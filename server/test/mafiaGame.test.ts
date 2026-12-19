import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MAFIA_WARMUP_MARKER, MafiaState, Room } from '../src/types';
import { RoomService } from '../src/services/RoomService';
import {
  chatMafia, clearMafia, configureMafia, emitMafiaStateToSocket, ensureMafia, hostAdvanceMafia,
  noteMafiaPlayerLeft, pickMafia, restoreMafia, serializeMafia
} from '../src/realtime/mafia';

vi.mock('../src/services/RoomService', () => ({ RoomService: { getRoom: vi.fn() } }));
vi.mock('../src/realtime/runtime', () => ({
  io: { in: () => ({ fetchSockets: async () => [] }) },
  persistRoomEphemeral: vi.fn()
}));

const room = {
  id: 'mafia-test', phase: 'warmup', warmupQuestions: [MAFIA_WARMUP_MARKER],
  users: Array.from({ length: 8 }, (_, i) => ({ name: 'P' + i }))
} as Room;

function view(userName = 'observer'): MafiaState {
  const emit = vi.fn();
  emitMafiaStateToSocket({ data: { userName }, emit }, room);
  return emit.mock.calls[0][1];
}
const advance = () => hostAdvanceMafia(room, { phase: view().phase, deadline: view().phaseEndsAt });
const pick = (user: string, target: string, confirm = false) =>
  pickMafia(room, user, { target, confirm, deadline: view().phaseEndsAt! });
async function choose(user: string, target: string) {
  expect(await pick(user, target)).toBe(true);
  expect(await pick(user, target, true)).toBe(true);
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.mocked(RoomService.getRoom).mockResolvedValue(room);
  await configureMafia(room, { revealRole: false, night: 30 });
  await advance();
});
afterEach(() => {
  clearMafia(room.id);
  vi.useRealTimers();
});

function seats() {
  const players = serializeMafia(room.id)!.players;
  const names = (role: string) => players.filter(p => p.role === role).map(p => p.name);
  return { spies: names('saboteur'), doctor: names('oncall')[0], auditor: names('auditor')[0], devs: names('developer') };
}

it('limits chat to living teammates at night and restores pending choices', async () => {
  const { spies: [a, b], devs: [d], doctor, auditor } = seats();
  const deadline = view().phaseEndsAt!;
  expect(deadline - Date.now()).toBe(30000);
  expect(await configureMafia(room, { revealRole: true })).toBe(false);
  expect(await chatMafia(room, a, 'secret', deadline)).toBe(true);
  for (const name of [d, doctor, auditor, 'observer']) {
    expect(await chatMafia(room, name, 'secret', deadline)).toBe(false);
    expect(JSON.stringify(view(name))).not.toContain('secret');
  }
  await choose(a, d);
  const stored = JSON.parse(JSON.stringify(serializeMafia(room.id)));
  clearMafia(room.id);
  restoreMafia(room.id, stored);
  await ensureMafia(room.id);
  expect(view(a).me?.confirmed).toBe(true);
  expect(view(b).me?.chat).toEqual([{ name: a, text: 'secret' }]);
  expect(await pick(a, doctor)).toBe(false);
  await noteMafiaPlayerLeft(room, b);
  expect(view(b).me?.chat).toBeUndefined();
  expect(await chatMafia(room, b, 'secret', deadline)).toBe(false);
  await vi.advanceTimersByTimeAsync(30000);
  expect(view().phase).toBe('dawn');
  expect(view(a).me?.chat).toBeUndefined();
  expect(await chatMafia(room, a, 'late', deadline)).toBe(false);
  expect(view().settings.revealRole).toBe(false);
});

it('advances on the last confirmation, hides history until victory and resets for a rematch', async () => {
  const { spies: [a, b], devs: [d], doctor, auditor } = seats();
  const deadline = view().phaseEndsAt!;
  await choose(a, d);
  await choose(b, d);
  await choose(doctor, d);
  await pick(auditor, a);
  expect(view().phase).toBe('night');
  expect(await pick(auditor, b, true)).toBe(false);
  await pick(auditor, a, true);
  expect(view().phase).toBe('dawn');
  expect(view().log.some(entry => entry.actions)).toBe(false);
  expect(view(auditor).me?.auditLog[0].saboteur).toBe(true);
  expect(await hostAdvanceMafia(room, { phase: 'night', deadline })).toBeTruthy();
  await advance();
  await advance();
  expect(await pickMafia(room, d, { target: a, deadline })).toBe(false);
  for (const { name } of room.users) await choose(name, name === a ? d : a);
  expect(view().phase).toBe('verdict');
  expect(view().players.find(p => p.name === a)?.role).toBeUndefined();
  expect(view().log.at(-1)?.text).not.toContain('саботажник');
  await advance();
  await advance();
  await advance();
  await advance();
  for (const { name } of room.users) if (name !== a) await choose(name, name === b ? d : b);
  expect(view().winner).toBe('developers');
  expect(view().players.every(p => p.role)).toBe(true);
  const actions = view().log.flatMap(entry => entry.actions ?? []);
  expect(actions.filter(action => action.type === 'vote')).toHaveLength(15);
  expect(actions).toContainEqual({ type: 'save', name: doctor, target: d, success: true });
  expect(actions).toContainEqual({ type: 'audit', name: auditor, target: a, success: true });
  await advance();
  expect(view().phase).toBe('lobby');
  expect(view().settings.night).toBe(30);
  expect(view().log).toEqual([]);
});

it('waits for the timer in manual mode and counts a tentative vote', async () => {
  clearMafia(room.id);
  await configureMafia(room, { autoAdvance: false, vote: 10 });
  await advance();
  const { spies, doctor, auditor, devs: [d] } = seats();
  for (const name of [...spies, doctor, auditor]) await choose(name, d);
  expect(view().phase).toBe('night');
  await advance();
  await advance();
  await advance();
  await pick(d, spies[0]);
  await vi.advanceTimersByTimeAsync(10000);
  expect(view().phase).toBe('verdict');
  expect(view().players.find(p => p.name === spies[0])?.role).toBe('saboteur');
});
