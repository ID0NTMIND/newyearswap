import type { Assignment, Participant } from '../types';

export type BuildOptions = {
  /** Avoid A -> B together with B -> A. Ignored for two players. */
  avoidMutual?: boolean;
  /** Injectable randomness, handy for tests. */
  rng?: () => number;
};

function defaultRng(): number {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    cryptoObject.getRandomValues(buffer);
    return buffer[0] / 0x100000000;
  }
  return Math.random();
}

export function shuffle<T>(items: readonly T[], rng: () => number = defaultRng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const value = result[i];
    result[i] = result[j];
    result[j] = value;
  }
  return result;
}

function toAssignment(ids: readonly string[], permutation: readonly number[]): Assignment {
  const assignment: Assignment = {};
  for (let i = 0; i < ids.length; i += 1) {
    assignment[ids[i]] = ids[permutation[i]];
  }
  return assignment;
}

function isValidPermutation(permutation: readonly number[], avoidMutual: boolean): boolean {
  const size = permutation.length;
  for (let i = 0; i < size; i += 1) {
    if (permutation[i] === i) return false; // nobody gifts to themselves
  }
  if (avoidMutual) {
    for (let i = 0; i < size; i += 1) {
      if (permutation[permutation[i]] === i) return false; // no A <-> B pairs
    }
  }
  return true;
}

/**
 * Builds a secret-santa assignment.
 *
 * It is a derangement (no one gets themselves) and, when requested and
 * possible, without 2-cycles (A gives to B while B gives to A). Random
 * permutations are sampled first; if sampling is unlucky, a single big cycle
 * is used as a guaranteed-valid fallback.
 */
export function buildAssignment(
  players: readonly Participant[],
  options: BuildOptions = {},
): Assignment {
  const size = players.length;
  if (size < 2) {
    throw new Error('NEED_TWO_PLAYERS');
  }

  const ids = players.map((player) => player.id);
  const avoidMutual = Boolean(options.avoidMutual) && size >= 3;
  const rng = options.rng ?? defaultRng;
  const indices = ids.map((_, index) => index);

  for (let attempt = 0; attempt < 800; attempt += 1) {
    const permutation = shuffle(indices, rng);
    if (isValidPermutation(permutation, avoidMutual)) {
      return toAssignment(ids, permutation);
    }
  }

  // Guaranteed fallback: one big cycle in a shuffled order.
  // No fixed points (size >= 2) and no 2-cycles (size >= 3).
  const order = shuffle(indices, rng);
  const fallback = new Array<number>(size);
  for (let i = 0; i < size; i += 1) {
    fallback[order[i]] = order[(i + 1) % size];
  }
  return toAssignment(ids, fallback);
}

export function getReceiver(players: readonly Participant[], assignment: Assignment, giverId: string): Participant | undefined {
  const receiverId = assignment[giverId];
  if (!receiverId) return undefined;
  return players.find((player) => player.id === receiverId);
}
