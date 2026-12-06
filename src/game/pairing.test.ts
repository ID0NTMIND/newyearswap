import { describe, expect, it } from 'vitest';
import { buildAssignment } from './pairing';
import type { Participant } from '../types';

function makePlayers(count: number): Participant[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    name: `Игрок ${index + 1}`,
  }));
}

/** Small deterministic PRNG for repeatable tests. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function verify(players: Participant[], assignment: Record<string, string>, avoidMutual: boolean): void {
  const receivers = Object.values(assignment);
  expect(Object.keys(assignment)).toHaveLength(players.length);
  expect(new Set(receivers).size).toBe(players.length);

  for (const player of players) {
    const receiver = assignment[player.id];
    expect(receiver).toBeTruthy();
    expect(receiver).not.toBe(player.id);
    if (avoidMutual && players.length >= 3) {
      expect(assignment[receiver]).not.toBe(player.id);
    }
  }
}

describe('buildAssignment', () => {
  it('never assigns a player to themselves and uses every receiver exactly once', () => {
    for (let count = 2; count <= 12; count += 1) {
      for (let seed = 0; seed < 80; seed += 1) {
        const players = makePlayers(count);
        const assignment = buildAssignment(players, { rng: mulberry32(seed + count * 1000) });
        verify(players, assignment, false);
      }
    }
  });

  it('avoids mutual pairs when asked and possible', () => {
    for (let count = 3; count <= 12; count += 1) {
      for (let seed = 0; seed < 100; seed += 1) {
        const players = makePlayers(count);
        const assignment = buildAssignment(players, {
          avoidMutual: true,
          rng: mulberry32(seed + count * 2000),
        });
        verify(players, assignment, true);
      }
    }
  });

  it('falls back to a valid big cycle when sampling is unlucky', () => {
    const players = makePlayers(6);
    // A constant 0.5 rng produces a permutation with fixed points every time,
    // so the rejection loop is exhausted and the cyclic fallback is used.
    const assignment = buildAssignment(players, { avoidMutual: true, rng: () => 0.5 });
    verify(players, assignment, true);
  });

  it('falls back to a swap for two players, mutual is unavoidable', () => {
    const players = makePlayers(2);
    const assignment = buildAssignment(players, { avoidMutual: true, rng: () => 0.5 });
    verify(players, assignment, false);
    expect(assignment[players[0].id]).toBe(players[1].id);
    expect(assignment[players[1].id]).toBe(players[0].id);
  });

  it('requires at least two players', () => {
    expect(() => buildAssignment([])).toThrow('NEED_TWO_PLAYERS');
    expect(() => buildAssignment(makePlayers(1))).toThrow('NEED_TWO_PLAYERS');
  });
});
