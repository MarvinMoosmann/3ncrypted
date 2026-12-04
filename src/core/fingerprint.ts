/**
 * Human-comparable key fingerprints.
 *
 * Exchanging public keys over the same messenger you want to protect against
 * allows a man-in-the-middle to swap keys. To detect that, both people compare
 * a "safety number" through a different channel (in person, phone call).
 * Both sides compute the same number, independent of who is "me".
 */

const enc = new TextEncoder();

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.byteLength;
  }
  return out;
}

/** Turns 5 bytes into a zero-padded 5 digit group (like Signal safety numbers). */
function digitGroups(bytes: Uint8Array, groups: number): string[] {
  const out: string[] = [];
  for (let g = 0; g < groups; g++) {
    let n = 0;
    for (let i = 0; i < 5; i++) n = n * 256 + bytes[g * 5 + i];
    out.push(String(n % 100000).padStart(5, "0"));
  }
  return out;
}

async function stretch(label: string, data: Uint8Array): Promise<Uint8Array> {
  // A few iterations make brute-forcing a colliding key slightly more costly.
  let h = await sha256(concat(enc.encode(label), data));
  for (let i = 0; i < 1024; i++) h = await sha256(concat(h, data));
  return h;
}

/**
 * Short fingerprint of a single public key: 6 groups of 5 digits.
 * Useful to quickly check "is this really my key?".
 */
export async function keyFingerprint(recipient: string): Promise<string[]> {
  const h = await stretch("3ncrypted/fingerprint/v1\n", enc.encode(recipient.trim().toLowerCase()));
  return digitGroups(h, 6);
}

/**
 * Safety number for a pair of keys: 12 groups of 5 digits.
 * Symmetric: safetyNumber(a, b) === safetyNumber(b, a).
 */
export async function safetyNumber(recipientA: string, recipientB: string): Promise<string[]> {
  const [a, b] = [recipientA, recipientB].map((r) => r.trim().toLowerCase()).sort();
  const ha = await stretch("3ncrypted/safety/v1\n", enc.encode(a));
  const hb = await stretch("3ncrypted/safety/v1\n", enc.encode(b));
  return [...digitGroups(ha, 6), ...digitGroups(hb, 6)];
}
