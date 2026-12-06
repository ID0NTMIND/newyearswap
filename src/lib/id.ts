export function makeId(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    try {
      return cryptoObject.randomUUID();
    } catch {
      // fall through to the timestamp-based id
    }
  }
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
