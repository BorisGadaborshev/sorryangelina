import {
  EMPTY_MAFIA_STATE,
  MAFIA_MIN_PLAYERS,
  MAFIA_PHASE_MS,
  MAFIA_MODES,
  MafiaAction,
  MafiaMessage,
  MafiaSettings,
  MafiaPickPayload,
  majorityTarget,
  MafiaLogEntry,
  MafiaPhase,
  MafiaPrivateState,
  MafiaPublicPlayer,
  MafiaSeat,
  MafiaState,
  MafiaWinner,
  Room,
  assignMafiaRoles,
  isMafiaWarmup,
  mafiaWinner,
  mafiaWinnerLine,
  resolveMafiaNight,
  resolveMafiaVote
} from '../types';
import { RoomService } from '../services/RoomService';
import { io, persistRoomEphemeral } from './runtime';

export interface StoredMafia {
  settings?: MafiaSettings;
  confirmed?: string[];
  chat?: MafiaMessage[];
  phase: MafiaPhase;
  round: number;
  players: MafiaSeat[];
  log: MafiaLogEntry[];
  nightPicks: Array<[string, string]>;
  votes: Array<[string, string]>;
  phaseEndsAt?: number;
  winner?: MafiaWinner;
  seq: number;
}

interface MafiaRoomState {
  settings: MafiaSettings;
  confirmed: Set<string>;
  chat: MafiaMessage[];
  phase: MafiaPhase;
  round: number;
  players: MafiaSeat[];
  log: MafiaLogEntry[];
  nightPicks: Map<string, string>;
  votes: Map<string, string>;
  phaseEndsAt?: number;
  winner?: MafiaWinner;
  seq: number;
}

const games = new Map<string, MafiaRoomState>();
const timers = new Map<string, NodeJS.Timeout>();
const tails = new Map<string, Promise<void>>();

const PHASES = new Set<MafiaPhase>(['lobby', 'night', 'dawn', 'day', 'vote', 'verdict', 'ended']);

const emptyGame = (): MafiaRoomState => ({
  settings: MAFIA_MODES.Быстрый,
  confirmed: new Set(),
  chat: [],
  phase: 'lobby',
  round: 0,
  players: [],
  log: [],
  nightPicks: new Map(),
  votes: new Map(),
  seq: 1
});

const getGame = (roomId: string): MafiaRoomState => {
  const existing = games.get(roomId);
  if (existing) return existing;
  const created = emptyGame();
  games.set(roomId, created);
  return created;
};

const phaseMs = (phase: MafiaPhase, settings: MafiaSettings): number | undefined => {
  if (phase === 'lobby' || phase === 'ended') return undefined;
  if (phase === 'night' || phase === 'day' || phase === 'vote') return settings[phase] * 1000;
  return MAFIA_PHASE_MS[phase];
};

const pushLog = (game: MafiaRoomState, text: string, actions?: MafiaAction[]): void => {
  game.seq += 1;
  game.log = [...game.log, { id: String(game.seq), text, round: game.round, actions }];
};

const enterPhase = (game: MafiaRoomState, phase: MafiaPhase): void => {
  game.phase = phase;
  game.confirmed.clear();
  game.chat = [];
  const duration = phaseMs(phase, game.settings);
  game.phaseEndsAt = duration ? Date.now() + duration : undefined;
};

const finishGame = (game: MafiaRoomState, winner: MafiaWinner): void => {
  game.winner = winner;
  enterPhase(game, 'ended');
  game.phaseEndsAt = undefined;
  pushLog(game, mafiaWinnerLine(winner));
};

const withLock = async <T>(roomId: string, task: () => Promise<T>): Promise<T> => {
  const previous = tails.get(roomId) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  tails.set(roomId, gate);
  await previous.catch(() => undefined);
  try {
    return await task();
  } finally {
    release();
  }
};

const isLive = (room: Room): boolean =>
  room.phase === 'warmup' && isMafiaWarmup(room.warmupQuestions);

const canChat = (game: MafiaRoomState, seat?: MafiaSeat): boolean =>
  game.phase === 'night' && Boolean(seat?.alive && seat.role === 'saboteur');

const build = (game: MafiaRoomState, room: Room, viewerName?: string): MafiaState => {
  const seated = game.phase !== 'lobby';
  const players: MafiaPublicPlayer[] = seated
    ? game.players.map((seat) => ({
      name: seat.name,
      alive: seat.alive,
      eliminatedBy: seat.eliminatedBy,
      role: game.phase === 'ended' || (game.settings.revealRole && seat.eliminatedBy === 'vote') ? seat.role : undefined,
      voted: game.phase === 'vote' ? game.votes.has(seat.name) : undefined
    }))
    : room.users.map((user) => ({ name: user.name, alive: true }));

  const seat = seated ? game.players.find((player) => player.name === viewerName) : undefined;
  let me: MafiaPrivateState | undefined;
  if (seat) {
    const saboteurs = game.players.filter((player) => player.role === 'saboteur');
    me = {
      role: seat.role,
      alive: seat.alive,
      teammates: seat.role === 'saboteur'
        ? saboteurs.map((player) => player.name).filter((name) => name !== seat.name)
        : [],
      teammatePicks: seat.role === 'saboteur' && seat.alive && game.phase === 'night'
        ? saboteurs
          .filter((player) => player.name !== seat.name)
          .map((player) => ({ name: player.name, target: game.nightPicks.get(player.name) }))
        : [],
      auditLog: seat.role === 'auditor' ? seat.auditLog : [],
      nightTarget: game.phase === 'night' ? game.nightPicks.get(seat.name) : undefined,
      voteTarget: game.phase === 'vote' ? game.votes.get(seat.name) : undefined,
      confirmed: game.confirmed.has(seat.name),
      chat: canChat(game, seat) ? game.chat : undefined,
      canAct: seat.alive && !game.confirmed.has(seat.name) && (
        (game.phase === 'night' && seat.role !== 'developer')
        || game.phase === 'vote'
      )
    };
  }

  return {
    active: true,
    settings: game.settings,
    phase: game.phase,
    round: game.round,
    phaseEndsAt: game.phaseEndsAt,
    players,
    log: game.phase === 'ended' ? game.log : game.log.slice(-40).map(({ id, text }) => ({ id, text })),
    winner: game.winner,
    watching: Boolean(viewerName && seated && !seat),
    minPlayers: MAFIA_MIN_PLAYERS,
    me
  };
};

const payloadFor = (room: Room, viewerName?: string): MafiaState => {
  if (!isLive(room)) return EMPTY_MAFIA_STATE;
  return build(games.get(room.id) ?? emptyGame(), room, viewerName);
};

export const serializeMafia = (roomId: string): StoredMafia | undefined => {
  const game = games.get(roomId);
  if (!game) return undefined;
  return {
    phase: game.phase,
    round: game.round,
    settings: game.settings,
    confirmed: [...game.confirmed],
    chat: game.chat,
    players: game.players,
    log: game.log,
    nightPicks: Array.from(game.nightPicks.entries()),
    votes: Array.from(game.votes.entries()),
    phaseEndsAt: game.phaseEndsAt,
    winner: game.winner,
    seq: game.seq
  };
};

export const restoreMafia = (roomId: string, stored?: StoredMafia | null): void => {
  if (!stored || games.has(roomId) || !PHASES.has(stored.phase)) return;
  games.set(roomId, {
    settings: stored.settings ?? MAFIA_MODES.Классический,
    confirmed: new Set(stored.confirmed ?? []),
    chat: stored.chat ?? [],
    phase: stored.phase,
    round: stored.round || 0,
    players: Array.isArray(stored.players) ? stored.players : [],
    log: Array.isArray(stored.log) ? stored.log : [],
    nightPicks: new Map(stored.nightPicks || []),
    votes: new Map(stored.votes || []),
    phaseEndsAt: stored.phaseEndsAt,
    winner: stored.winner,
    seq: stored.seq || 1
  });
};

const clearTimer = (roomId: string): void => {
  const timer = timers.get(roomId);
  if (timer) clearTimeout(timer);
  timers.delete(roomId);
};

export const clearMafia = (roomId: string): void => {
  clearTimer(roomId);
  games.delete(roomId);
};

export const pauseMafia = (roomId: string): void => {
  clearTimer(roomId);
  const game = games.get(roomId);
  if (game) game.phaseEndsAt = undefined;
};

export const emitMafiaCleared = (roomId: string): void => {
  clearMafia(roomId);
  io.to(roomId).emit('mafia-state', EMPTY_MAFIA_STATE);
};

const armTimer = (roomId: string): void => {
  clearTimer(roomId);
  const game = games.get(roomId);
  if (!game?.phaseEndsAt) return;
  const delay = Math.max(0, game.phaseEndsAt - Date.now());
  timers.set(roomId, setTimeout(() => {
    void onTimer(roomId);
  }, delay));
};

const emitMafiaStateToRoom = async (roomId: string): Promise<void> => {
  const room = await RoomService.getRoom(roomId);
  if (!room) return;
  const sockets = await io.in(roomId).fetchSockets();
  sockets.forEach((connectedSocket) => {
    const userName = typeof connectedSocket.data.userName === 'string' ? connectedSocket.data.userName : undefined;
    connectedSocket.emit('mafia-state', payloadFor(room, userName));
  });
};

const commit = async (roomId: string): Promise<void> => {
  armTimer(roomId);
  await persistRoomEphemeral(roomId);
  await emitMafiaStateToRoom(roomId);
};

const actors = (game: MafiaRoomState) => game.players.filter(player =>
  player.alive && (game.phase === 'vote' || (game.phase === 'night' && player.role !== 'developer'))
);

const actionsForHistory = (game: MafiaRoomState): MafiaAction[] => {
  const active = actors(game);
  const attack = majorityTarget(active.filter(p => p.role === 'saboteur').map(p => game.nightPicks.get(p.name)));
  return active.map(({ name, role }) => {
    if (game.phase === 'vote') return { type: 'vote', name, target: game.votes.get(name) };
    const target = game.nightPicks.get(name);
    if (role === 'oncall') return { type: 'save', name, target, success: target === attack };
    if (role === 'auditor') {
      return { type: 'audit', name, target, success: game.players.some(p => p.name === target && p.role === 'saboteur') };
    }
    return { type: 'attack', name, target };
  });
};

const applyAdvance = async (game: MafiaRoomState): Promise<void> => {
  if (game.phase === 'night') {
    const actions = actionsForHistory(game);
    const resolved = resolveMafiaNight(game.players, Object.fromEntries(game.nightPicks), game.round);
    game.players = resolved.seats;
    game.nightPicks = new Map();
    pushLog(game, resolved.log, actions);
    if (resolved.winner) finishGame(game, resolved.winner);
    else enterPhase(game, 'dawn');
    return;
  }
  if (game.phase === 'dawn') {
    enterPhase(game, 'day');
    return;
  }
  if (game.phase === 'day') {
    game.votes = new Map();
    enterPhase(game, 'vote');
    return;
  }
  if (game.phase === 'vote') {
    const actions = actionsForHistory(game);
    const resolved = resolveMafiaVote(game.players, Object.fromEntries(game.votes), game.settings.revealRole);
    game.players = resolved.seats;
    game.votes = new Map();
    pushLog(game, resolved.log, actions);
    if (resolved.winner) finishGame(game, resolved.winner);
    else enterPhase(game, 'verdict');
    return;
  }
  if (game.phase === 'verdict') {
    game.round += 1;
    game.nightPicks = new Map();
    enterPhase(game, 'night');
  }
};

const onTimer = (roomId: string): Promise<void> => withLock(roomId, async () => {
  const room = await RoomService.getRoom(roomId);
  if (!room || !isLive(room)) return;
  const game = games.get(roomId);
  if (!game || game.phase === 'lobby' || game.phase === 'ended') return;
  if (!game.phaseEndsAt || game.phaseEndsAt > Date.now() + 250) return;
  await applyAdvance(game);
  await commit(roomId);
});

export const emitMafiaStateToSocket = (
  socket: { data: { userName?: unknown }; emit: (event: string, payload: MafiaState) => void },
  room: Room
): void => {
  const userName = typeof socket.data.userName === 'string' ? socket.data.userName : undefined;
  socket.emit('mafia-state', payloadFor(room, userName));
};

export const ensureMafia = async (roomId: string): Promise<void> => {
  const room = await RoomService.getRoom(roomId);
  if (!room || !isLive(room)) return;
  await withLock(roomId, async () => {
    const game = getGame(roomId);
    if (game.phase !== 'lobby' && game.phase !== 'ended' && !game.phaseEndsAt) {
      enterPhase(game, game.phase);
    }
    await commit(roomId);
  });
};

export const hostAdvanceMafia = async (room: Room, expected: { phase: MafiaPhase; deadline?: number }): Promise<string | null> => {
  if (!isLive(room)) return 'Инцидент доступен только в разминке';
  return withLock(room.id, async () => {
    const game = getGame(room.id);
    if (game.phase !== expected.phase || game.phaseEndsAt !== expected.deadline) return 'Этап уже изменился';
    if (game.phase === 'lobby') {
      const seats = assignMafiaRoles(room.users.map((user) => user.name));
      if (seats.length < MAFIA_MIN_PLAYERS) {
        return `Для инцидента нужно минимум ${MAFIA_MIN_PLAYERS} человека в комнате`;
      }
      game.players = seats;
      game.round = 1;
      game.log = [];
      game.nightPicks = new Map();
      game.votes = new Map();
      game.winner = undefined;
      game.seq = 1;
      pushLog(game, 'Инцидент открыт. Роли розданы, первая ночь.');
      enterPhase(game, 'night');
      await commit(room.id);
      return null;
    }
    if (game.phase === 'ended') {
      games.set(room.id, { ...emptyGame(), settings: game.settings });
      await commit(room.id);
      return null;
    }
    await applyAdvance(game);
    await commit(room.id);
    return null;
  });
};

export const configureMafia = async (room: Room, patch: Partial<MafiaSettings>) => withLock(room.id, async () => {
  const game = getGame(room.id);
  if (!isLive(room) || game.phase !== 'lobby') return false;
  game.settings = { ...game.settings, ...patch };
  await commit(room.id);
  return true;
});

const currentDeadline = (game: MafiaRoomState, deadline: number) =>
  game.phaseEndsAt === deadline && deadline > Date.now();

export const chatMafia = async (room: Room, name: string, text: string, deadline: number) =>
  withLock(room.id, async () => {
    const game = games.get(room.id);
    if (!isLive(room) || !game || !currentDeadline(game, deadline)
      || !canChat(game, game.players.find(player => player.name === name))) return false;
    game.chat = [...game.chat, { name, text }].slice(-60);
    await commit(room.id);
    return true;
  });

const advanceIfReady = async (game: MafiaRoomState) => {
  if (!game.settings.autoAdvance) return;
  const active = actors(game);
  if (active.length && active.every(player => game.confirmed.has(player.name))) await applyAdvance(game);
};

export const pickMafia = async (room: Room, userName: string, { target, deadline, confirm }: MafiaPickPayload): Promise<boolean> => {
  if (!isLive(room)) return false;
  const normalized = target.trim();
  if (!normalized) return false;
  return withLock(room.id, async () => {
    const game = games.get(room.id);
    if (!game || !currentDeadline(game, deadline) || game.confirmed.has(userName)) return false;
    const picks = game.phase === 'night' ? game.nightPicks : game.votes;
    if (confirm && picks.get(userName) !== normalized) return false;
    const seat = game.players.find((player) => player.name === userName);
    const targetSeat = game.players.find((player) => player.name === normalized);
    if (!seat?.alive || !targetSeat?.alive) return false;
    if (game.phase === 'night') {
      if (seat.role === 'developer') return false;
      if (seat.role !== 'oncall' && normalized === userName) return false;
      game.nightPicks.set(userName, normalized);
    } else if (game.phase === 'vote') {
      if (normalized === userName) return false;
      game.votes.set(userName, normalized);
    } else {
      return false;
    }
    if (confirm) {
      game.confirmed.add(userName);
      await advanceIfReady(game);
    }
    await commit(room.id);
    return true;
  });
};

export const noteMafiaPlayerLeft = async (room: Room, userName: string): Promise<void> => {
  if (!isLive(room)) return;
  await withLock(room.id, async () => {
    const game = games.get(room.id);
    if (!game || game.phase === 'lobby' || game.phase === 'ended') {
      await emitMafiaStateToRoom(room.id);
      return;
    }
    const seat = game.players.find((player) => player.name === userName);
    if (!seat?.alive) {
      await emitMafiaStateToRoom(room.id);
      return;
    }
    seat.alive = false;
    seat.eliminatedBy = 'left';
    game.confirmed.delete(userName);
    game.nightPicks.delete(userName);
    game.votes.delete(userName);
    for (const [actor, picked] of game.nightPicks) {
      if (picked === userName) { game.nightPicks.delete(actor); game.confirmed.delete(actor); }
    }
    for (const [voter, picked] of game.votes) {
      if (picked === userName) { game.votes.delete(voter); game.confirmed.delete(voter); }
    }
    pushLog(game, `${userName} вышел из созвона.`);
    const winner = mafiaWinner(game.players);
    if (winner) finishGame(game, winner);
    else await advanceIfReady(game);
    await commit(room.id);
  });
};

export const isMafiaNight = (room: Room): boolean =>
  isLive(room) && games.get(room.id)?.phase === 'night';
