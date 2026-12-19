export const MAFIA_WARMUP_MARKER = '__mafia__';
export const MAFIA_MIN_PLAYERS = 4;

export const MAFIA_PHASE_MS = {
  night: 45_000,
  dawn: 8_000,
  day: 120_000,
  vote: 40_000,
  verdict: 8_000
} as const;

export interface MafiaSettings {
  night: number;
  day: number;
  vote: number;
  autoAdvance: boolean;
  revealRole: boolean;
}

export const MAFIA_MODES: Record<string, MafiaSettings> = {
  Быстрый: { night: 20, day: 60, vote: 20, autoAdvance: true, revealRole: true },
  Классический: { night: 45, day: 120, vote: 40, autoAdvance: true, revealRole: true },
  Хардкор: { night: 60, day: 180, vote: 45, autoAdvance: true, revealRole: false }
};

export interface MafiaMessage {
  name: string;
  text: string;
}

export interface MafiaAction {
  name: string;
  target?: string;
  type: 'attack' | 'save' | 'audit' | 'vote';
  success?: boolean;
}

export type MafiaRole = 'developer' | 'saboteur' | 'oncall' | 'auditor';
export type MafiaPhase = 'lobby' | 'night' | 'dawn' | 'day' | 'vote' | 'verdict' | 'ended';
export type MafiaWinner = 'developers' | 'saboteurs';
export type MafiaElimination = 'night' | 'vote' | 'left';

export interface MafiaAuditEntry {
  name: string;
  saboteur: boolean;
  round: number;
}

export interface MafiaLogEntry {
  id: string;
  round?: number;
  actions?: MafiaAction[];
  text: string;
}

export interface MafiaPublicPlayer {
  name: string;
  alive: boolean;
  eliminatedBy?: MafiaElimination;
  role?: MafiaRole;
  voted?: boolean;
}

export interface MafiaTeammatePick {
  name: string;
  target?: string;
}

export interface MafiaPrivateState {
  role: MafiaRole;
  alive: boolean;
  teammates: string[];
  teammatePicks: MafiaTeammatePick[];
  auditLog: MafiaAuditEntry[];
  nightTarget?: string;
  voteTarget?: string;
  canAct: boolean;
  confirmed?: boolean;
  chat?: MafiaMessage[];
}

export interface MafiaState {
  active: boolean;
  settings: MafiaSettings;
  phase: MafiaPhase;
  round: number;
  phaseEndsAt?: number;
  players: MafiaPublicPlayer[];
  log: MafiaLogEntry[];
  winner?: MafiaWinner;
  watching: boolean;
  minPlayers: number;
  me?: MafiaPrivateState;
}

export const EMPTY_MAFIA_STATE: MafiaState = {
  active: false,
  settings: MAFIA_MODES.Быстрый,
  phase: 'lobby',
  round: 0,
  players: [],
  log: [],
  watching: false,
  minPlayers: MAFIA_MIN_PLAYERS
};

export interface MafiaSeat {
  name: string;
  role: MafiaRole;
  alive: boolean;
  eliminatedBy?: MafiaElimination;
  auditLog: MafiaAuditEntry[];
}

export interface MafiaRolePlan {
  saboteurs: number;
  oncall: boolean;
  auditor: boolean;
}

export const isMafiaWarmup = (questions?: string[] | null): boolean =>
  Array.isArray(questions) && questions.includes(MAFIA_WARMUP_MARKER);

export const mafiaRolePlan = (count: number): MafiaRolePlan => {
  if (count >= 12) return { saboteurs: 3, oncall: true, auditor: true };
  if (count >= 8) return { saboteurs: 2, oncall: true, auditor: true };
  return { saboteurs: 1, oncall: count >= 6, auditor: count >= 6 };
};

const ruCount = (count: number, one: string, few: string, many: string): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${few}`;
  return `${count} ${many}`;
};

export const mafiaRosterLine = (count: number): string => {
  if (count < MAFIA_MIN_PLAYERS) {
    return `В комнате ${ruCount(count, 'человек', 'человека', 'человек')}. Для инцидента нужно минимум ${MAFIA_MIN_PLAYERS}.`;
  }
  const plan = mafiaRolePlan(count);
  const developers = count - plan.saboteurs - (plan.oncall ? 1 : 0) - (plan.auditor ? 1 : 0);
  const parts = [
    ruCount(plan.saboteurs, 'саботажник', 'саботажника', 'саботажников'),
    plan.oncall ? 'дежурный' : '',
    plan.auditor ? 'аудитор' : '',
    developers > 0 ? ruCount(developers, 'разработчик', 'разработчика', 'разработчиков') : ''
  ].filter(Boolean);
  return `Состав на старте: ${parts.join(', ')}.`;
};

export const mafiaRoleLabel = (role: MafiaRole): string => {
  switch (role) {
    case 'saboteur': return 'саботажник';
    case 'oncall': return 'дежурный';
    case 'auditor': return 'аудитор';
    default: return 'разработчик';
  }
};

export const mafiaRoleHint = (role: MafiaRole): string => {
  switch (role) {
    case 'saboteur':
      return 'Вы саботажник. Ночью выберите, кого выключить из созвона. Напарники видят ваш выбор.';
    case 'oncall':
      return 'Вы дежурный. Ночью можете откатить одного человека, включая себя. Если это цель саботажников, утром все на месте.';
    case 'auditor':
      return 'Вы аудитор. Ночью смотрите чужой diff: чистый коммит или подозрительный. Результат видите только вы.';
    default:
      return 'Вы разработчик. Ночью спите. Днём ищите, кто роняет прод.';
  }
};

export const mafiaWinnerLine = (winner: MafiaWinner): string =>
  winner === 'developers'
    ? 'Саботажников не осталось. Прод снова зелёный.'
    : 'Действующих саботажников не меньше, чем остальных. Прод лежит.';

const shuffle = <T>(items: T[], rng: () => number): T[] => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [next[index], next[swapWith]] = [next[swapWith], next[index]];
  }
  return next;
};

export const assignMafiaRoles = (names: string[], rng: () => number = Math.random): MafiaSeat[] => {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  if (unique.length < MAFIA_MIN_PLAYERS) return [];
  const plan = mafiaRolePlan(unique.length);
  const roles: MafiaRole[] = Array.from({ length: plan.saboteurs }, () => 'saboteur');
  if (plan.oncall) roles.push('oncall');
  if (plan.auditor) roles.push('auditor');
  while (roles.length < unique.length) roles.push('developer');
  return shuffle(unique, rng).map((name, index) => ({
    name,
    role: roles[index],
    alive: true,
    auditLog: []
  }));
};

export const majorityTarget = (picks: Array<string | undefined>): string | null => {
  const counts = new Map<string, number>();
  for (const pick of picks) {
    if (!pick) continue;
    counts.set(pick, (counts.get(pick) ?? 0) + 1);
  }
  let best = 0;
  const leaders: string[] = [];
  for (const [name, count] of counts) {
    if (count > best) {
      best = count;
      leaders.length = 0;
      leaders.push(name);
    } else if (count === best) {
      leaders.push(name);
    }
  }
  return leaders.length === 1 ? leaders[0] : null;
};

export const mafiaWinner = (seats: Array<Pick<MafiaSeat, 'role' | 'alive'>>): MafiaWinner | null => {
  const alive = seats.filter((seat) => seat.alive);
  const saboteurs = alive.filter((seat) => seat.role === 'saboteur').length;
  const town = alive.length - saboteurs;
  if (saboteurs === 0) return 'developers';
  if (alive.length > 0 && saboteurs >= town) return 'saboteurs';
  return null;
};

const cloneSeats = (seats: MafiaSeat[]): MafiaSeat[] =>
  seats.map((seat) => ({
    ...seat,
    auditLog: seat.auditLog.map((entry) => ({ ...entry }))
  }));

export interface MafiaResolution {
  seats: MafiaSeat[];
  log: string;
  winner: MafiaWinner | null;
}

export const resolveMafiaNight = (
  seats: MafiaSeat[],
  picks: Record<string, string>,
  round: number
): MafiaResolution => {
  const next = cloneSeats(seats);
  const saboteurPicks = next
    .filter((seat) => seat.alive && seat.role === 'saboteur')
    .map((seat) => picks[seat.name]);
  const kill = majorityTarget(saboteurPicks);
  const oncall = next.find((seat) => seat.alive && seat.role === 'oncall');
  const save = oncall ? picks[oncall.name] : undefined;
  const victim = kill ? next.find((seat) => seat.name === kill && seat.alive) : undefined;
  let log = 'Утро. Прод на месте, все вышли на стендап.';
  if (victim && save !== kill) {
    victim.alive = false;
    victim.eliminatedBy = 'night';
    log = `${victim.name} не вышел на стендап. Ночью прод лежал.`;
  }

  const auditor = seats.find((seat) => seat.alive && seat.role === 'auditor');
  const checkedName = auditor ? picks[auditor.name] : undefined;
  const checked = checkedName ? next.find((seat) => seat.name === checkedName) : undefined;
  const auditorSeat = auditor ? next.find((seat) => seat.name === auditor.name) : undefined;
  if (auditorSeat && checked) {
    auditorSeat.auditLog = [
      ...auditorSeat.auditLog,
      { name: checked.name, saboteur: checked.role === 'saboteur', round }
    ];
  }

  return { seats: next, log, winner: mafiaWinner(next) };
};

export const resolveMafiaVote = (seats: MafiaSeat[], votes: Record<string, string>, revealRole = true): MafiaResolution => {
  const next = cloneSeats(seats);
  const picks = next.filter((seat) => seat.alive).map((seat) => votes[seat.name]);
  const targetName = majorityTarget(picks);
  const victim = targetName ? next.find((seat) => seat.name === targetName && seat.alive) : undefined;
  let log = 'Стендап затянулся: голоса разошлись, никого не откатили.';
  if (victim) {
    victim.alive = false;
    victim.eliminatedBy = 'vote';
    log = `${victim.name} откатили из релиза.`;
    if (revealRole) log += ` Это ${mafiaRoleLabel(victim.role)}.`;
  }
  return { seats: next, log, winner: mafiaWinner(next) };
};
