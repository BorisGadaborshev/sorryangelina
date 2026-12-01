import {
  EMPTY_MAFIA_STATE,
  MAFIA_MIN_PLAYERS,
  MAFIA_PHASE_MS,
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

const phaseMs = (phase: MafiaPhase): number | undefined => {
  if (phase === 'lobby' || phase === 'ended') return undefined;
  return MAFIA_PHASE_MS[phase];
};

const pushLog = (game: MafiaRoomState, text: string): void => {
  game.seq += 1;
  game.log = [...game.log, { id: String(game.seq), text }].slice(-40);
};

const enterPhase = (game: MafiaRoomState, phase: MafiaPhase): void => {
  game.phase = phase;
  const duration = phaseMs(phase);
  game.phaseEndsAt = duration ? Date.now() + duration : undefined;
};

const finishGame = (game: MafiaRoomState, winner: MafiaWinner): void => {
  game.winner = winner;
  game.phase = 'ended';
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

const build = (game: MafiaRoomState, room: Room, viewerName?: string): MafiaState => {
  const seated = game.phase !== 'lobby';
  const players: MafiaPublicPlayer[] = seated
    ? game.players.map((seat) => ({
      name: seat.name,
      alive: seat.alive,
      eliminatedBy: seat.eliminatedBy,
      role: game.phase === 'ended' || seat.eliminatedBy === 'vote' ? seat.role : undefined,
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
      canAct: seat.alive && (
        (game.phase === 'night' && seat.role !== 'developer')
        || game.phase === 'vote'
      )
    };
  }

  return {
    active: true,
    phase: game.phase,
    round: game.round,
    phaseEndsAt: game.phaseEndsAt,
    players,
    log: game.log,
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

const applyAdvance = async (game: MafiaRoomState): Promise<void> => {
  if (game.phase === 'night') {
    const resolved = resolveMafiaNight(game.players, Object.fromEntries(game.nightPicks), game.round);
    game.players = resolved.seats;
    game.nightPicks = new Map();
    pushLog(game, resolved.log);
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
    const resolved = resolveMafiaVote(game.players, Object.fromEntries(game.votes));
    game.players = resolved.seats;
    game.votes = new Map();
    pushLog(game, resolved.log);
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

export const hostAdvanceMafia = async (room: Room): Promise<string | null> => {
  if (!isLive(room)) return 'Инцидент доступен только в разминке';
  return withLock(room.id, async () => {
    const game = getGame(room.id);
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
      games.set(room.id, emptyGame());
      await commit(room.id);
      return null;
    }
    await applyAdvance(game);
    await commit(room.id);
    return null;
  });
};

export const pickMafia = async (room: Room, userName: string, target: string): Promise<boolean> => {
  if (!isLive(room)) return false;
  const normalized = target.trim();
  if (!normalized) return false;
  return withLock(room.id, async () => {
    const game = games.get(room.id);
    if (!game) return false;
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
    game.nightPicks.delete(userName);
    game.votes.delete(userName);
    for (const [actor, picked] of game.nightPicks) {
      if (picked === userName) game.nightPicks.delete(actor);
    }
    for (const [voter, picked] of game.votes) {
      if (picked === userName) game.votes.delete(voter);
    }
    pushLog(game, `${userName} вышел из созвона.`);
    const winner = mafiaWinner(game.players);
    if (winner) finishGame(game, winner);
    await commit(room.id);
  });
};

export const isMafiaNight = (room: Room): boolean =>
  isLive(room) && games.get(room.id)?.phase === 'night';
