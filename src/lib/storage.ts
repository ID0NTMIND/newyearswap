import { makeId } from './id';
import type { Mode, Participant, PersistedState, Round } from '../types';

const STORAGE_KEY = 'gift-o-matic-2000:v1';
const MAX_PLAYERS = 24;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function sanitizePlayers(value: unknown): Participant[] {
  if (!Array.isArray(value)) return [];

  const names = new Set<string>();
  const ids = new Set<string>();
  const players: Participant[] = [];

  for (const item of value.slice(0, MAX_PLAYERS)) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 20) : '';
    if (!name) continue;
    const normalizedName = name.toLocaleLowerCase('ru');
    if (names.has(normalizedName)) continue;

    let id = typeof item.id === 'string' && item.id ? item.id : makeId();
    if (ids.has(id)) id = makeId();

    names.add(normalizedName);
    ids.add(id);
    players.push({ id, name });
  }

  return players;
}

function sanitizeRound(value: unknown): Round | null {
  if (!isRecord(value)) return null;

  const players = sanitizePlayers(value.players);
  if (players.length < 2) return null;

  const mode: Mode = value.mode === 'open' ? 'open' : 'secret';
  if (!isRecord(value.assignment)) return null;

  const assignment: Record<string, string> = {};
  const usedReceivers = new Set<string>();
  for (const player of players) {
    const receiverId = value.assignment[player.id];
    if (typeof receiverId !== 'string') return null;
    if (receiverId === player.id) return null;
    if (!players.some((candidate) => candidate.id === receiverId)) return null;
    if (usedReceivers.has(receiverId)) return null;
    usedReceivers.add(receiverId);
    assignment[player.id] = receiverId;
  }
  if (usedReceivers.size !== players.length) return null;

  const rawOrder = Array.isArray(value.order) ? value.order : [];
  const order: string[] = [];
  for (const id of rawOrder) {
    if (typeof id !== 'string') continue;
    if (players.some((player) => player.id === id) && !order.includes(id)) {
      order.push(id);
    }
  }
  if (order.length !== players.length) return null;

  const rawRevealed = typeof value.revealed === 'number' ? Math.floor(value.revealed) : 0;
  const revealed = Math.min(Math.max(Number.isFinite(rawRevealed) ? rawRevealed : 0, 0), players.length);
  const createdAt = typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString();

  return { players, assignment, order, revealed, mode, createdAt };
}

export function loadState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return null;

    const round = sanitizeRound(data.round);
    const players = round ? round.players : sanitizePlayers(data.players);
    const mode: Mode = data.mode === 'open' ? 'open' : 'secret';
    const avoidMutual = typeof data.avoidMutual === 'boolean' ? data.avoidMutual : true;

    return { players, mode, avoidMutual, round };
  } catch {
    return null;
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be blocked in private mode. The app still works in memory.
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
