import { describe, expect, it } from 'vitest';
import { decodeTicket, encodeTicket, readTicketHash } from './ticket';

describe('ticket links', () => {
  it('round-trips Cyrillic names', () => {
    const encoded = encodeTicket({ name: 'Александра' });
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeTicket(encoded)).toEqual({ v: 1, n: 'Александра' });
  });

  it('returns null for corrupted payloads', () => {
    expect(decodeTicket('')).toBeNull();
    expect(decodeTicket('not-a-ticket')).toBeNull();
    expect(decodeTicket(btoa('{"v":2,"n":"x"}'))).toBeNull();
    expect(decodeTicket(btoa('{"v":1,"n":""}'))).toBeNull();
  });

  it('recognises the ticket hash', () => {
    const encoded = encodeTicket({ name: 'Вика' });
    expect(readTicketHash(`#t=${encoded}`)).toEqual({ kind: 'ok', ticket: { v: 1, n: 'Вика' } });
    expect(readTicketHash('#other=1')).toEqual({ kind: 'none' });
    expect(readTicketHash('#t=broken')).toEqual({ kind: 'bad' });
  });
});
