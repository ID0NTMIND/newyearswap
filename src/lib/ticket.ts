import type { Participant, Round, TicketPayload } from '../types';

const HASH_PREFIX = '#t=';

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeTicket(target: Pick<Participant, 'name'>): string {
  const payload: TicketPayload = { v: 1, n: target.name };
  return encodeBase64Url(JSON.stringify(payload));
}

export function decodeTicket(value: string): TicketPayload | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(value));
    if (typeof parsed !== 'object' || parsed === null) return null;

    const data = parsed as Record<string, unknown>;
    if (data.v !== 1) return null;
    if (typeof data.n !== 'string') return null;

    const name = data.n.trim();
    if (!name || name.length > 80) return null;

    return { v: 1, n: name };
  } catch {
    return null;
  }
}

export function readTicketHash(hash: string): { kind: 'none' } | { kind: 'ok'; ticket: TicketPayload } | { kind: 'bad' } {
  if (!hash.startsWith(HASH_PREFIX)) return { kind: 'none' };
  const ticket = decodeTicket(hash.slice(HASH_PREFIX.length));
  return ticket ? { kind: 'ok', ticket } : { kind: 'bad' };
}

export function buildTicketUrl(target: Pick<Participant, 'name'>): string {
  // Works both on a normal host and when the built site is opened via file://.
  const base = window.location.href.split('#')[0];
  return `${base}${HASH_PREFIX}${encodeTicket(target)}`;
}

export function buildAllTicketLinks(round: Round): string {
  return round.players
    .map((giver) => {
      const receiver = round.players.find((player) => player.id === round.assignment[giver.id]);
      return receiver ? `${giver.name}: ${buildTicketUrl(receiver)}` : '';
    })
    .filter(Boolean)
    .join('\n');
}

export function buildPairList(round: Round, revealed: number): string {
  const rows = round.order.slice(0, revealed).map((giverId, index) => {
    const giver = round.players.find((player) => player.id === giverId);
    const receiver = giver ? round.players.find((player) => player.id === round.assignment[giver.id]) : undefined;
    if (!giver || !receiver) return '';
    return `${index + 1}. ${giver.name} → ${receiver.name}`;
  });
  return ['ТАЙНЫЙ САНТА • ПАРЫ', '', ...rows.filter(Boolean)].join('\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API can be unavailable (http, old browsers, denied permission).
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
