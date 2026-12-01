import { describe, expect, it } from 'vitest';
import {
  MAFIA_MIN_PLAYERS,
  MAFIA_WARMUP_MARKER,
  assignMafiaRoles,
  isMafiaWarmup,
  majorityTarget,
  mafiaRolePlan,
  mafiaWinner,
  normalizeWarmupQuestions,
  resolveMafiaNight,
  resolveMafiaVote,
  visibleWarmupQuestions,
  type MafiaSeat
} from '../src/types';

const seat = (name: string, role: MafiaSeat['role'], alive = true): MafiaSeat => ({
  name,
  role,
  alive,
  auditLog: []
});

describe('mafia warmup', () => {
  it('keeps the mafia marker out of the question list', () => {
    expect(normalizeWarmupQuestions([MAFIA_WARMUP_MARKER])).toEqual([MAFIA_WARMUP_MARKER]);
    expect(isMafiaWarmup([MAFIA_WARMUP_MARKER])).toBe(true);
    expect(visibleWarmupQuestions([MAFIA_WARMUP_MARKER, 'Как дела?'])).toEqual(['Как дела?']);
  });

  it('scales saboteurs and special roles with the table size', () => {
    expect(mafiaRolePlan(4)).toEqual({ saboteurs: 1, oncall: false, auditor: false });
    expect(mafiaRolePlan(6)).toEqual({ saboteurs: 1, oncall: true, auditor: true });
    expect(mafiaRolePlan(8)).toEqual({ saboteurs: 2, oncall: true, auditor: true });
    expect(mafiaRolePlan(12)).toEqual({ saboteurs: 3, oncall: true, auditor: true });
  });

  it('deals every seat once', () => {
    const names = ['Аня', 'Боря', 'Вика', 'Гена', 'Даша', 'Егор'];
    const seats = assignMafiaRoles(names, () => 0.3);
    expect(seats.map((item) => item.name).sort()).toEqual([...names].sort());
    expect(seats.filter((item) => item.role === 'saboteur')).toHaveLength(1);
    expect(seats.filter((item) => item.role === 'oncall')).toHaveLength(1);
    expect(seats.filter((item) => item.role === 'auditor')).toHaveLength(1);
    expect(assignMafiaRoles(names.slice(0, MAFIA_MIN_PLAYERS - 1))).toEqual([]);
  });

  it('needs a strict majority and treats a tie as no target', () => {
    expect(majorityTarget(['Аня', 'Аня', 'Боря'])).toBe('Аня');
    expect(majorityTarget(['Аня', 'Боря'])).toBeNull();
    expect(majorityTarget([undefined, undefined])).toBeNull();
  });

  it('lets the on-call cancel a night hit and still tells the auditor the truth', () => {
    const seats = [
      seat('Аня', 'saboteur'),
      seat('Боря', 'oncall'),
      seat('Вика', 'auditor'),
      seat('Гена', 'developer')
    ];
    const saved = resolveMafiaNight(seats, { Аня: 'Гена', Боря: 'Гена', Вика: 'Аня' }, 1);
    expect(saved.seats.every((item) => item.alive)).toBe(true);
    expect(saved.log).toContain('Прод на месте');
    expect(saved.seats.find((item) => item.role === 'auditor')?.auditLog).toEqual([
      { name: 'Аня', saboteur: true, round: 1 }
    ]);

    const killed = resolveMafiaNight(seats, { Аня: 'Гена', Боря: 'Боря', Вика: 'Гена' }, 2);
    const victim = killed.seats.find((item) => item.name === 'Гена');
    expect(victim?.alive).toBe(false);
    expect(victim?.eliminatedBy).toBe('night');
    expect(victim?.role).toBe('developer');
    expect(killed.winner).toBeNull();
  });

  it('reveals a lynched role and ends the incident when saboteurs catch up', () => {
    const seats = [
      seat('Аня', 'saboteur'),
      seat('Боря', 'developer'),
      seat('Вика', 'developer')
    ];
    const tied = resolveMafiaVote(seats, { Аня: 'Боря', Боря: 'Аня', Вика: 'Боря' });
    expect(tied.seats.find((item) => item.name === 'Боря')?.eliminatedBy).toBe('vote');
    expect(tied.log).toContain('разработчик');
    expect(tied.winner).toBe('saboteurs');
    expect(mafiaWinner([seat('Аня', 'saboteur', false), seat('Боря', 'developer')])).toBe('developers');
    expect(mafiaWinner(seats)).toBeNull();
  });
});
