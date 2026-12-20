const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomChars(length: number): string {
  const out: string[] = [];
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj?.getRandomValues) {
    const buf = new Uint8Array(length);
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) out.push(ID_ALPHABET[buf[i] % ID_ALPHABET.length]);
  } else {
    for (let i = 0; i < length; i += 1) out.push(ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)]);
  }
  return out.join('');
}

export function createSessionId(isDemo = false): string {
  return `${isDemo ? 'DEMO' : 'S'}-${Date.now().toString(36).toUpperCase()}-${randomChars(4)}`;
}

export function createParticipantId(isDemo = false): string {
  return `${isDemo ? 'DM' : 'P'}-${randomChars(6)}`;
}
