/**
 * 3ncrypted core crypto.
 *
 * We do NOT implement any cryptography ourselves. Everything is delegated to
 * `age-encryption` (typage, the reference TypeScript implementation of the
 * age format by Filippo Valsorda): X25519 + ChaCha20-Poly1305 + HKDF-SHA256,
 * scrypt for passphrases. Files produced here are standard age files and can
 * be decrypted with the `age` command line tool and vice versa.
 *
 * This module only adds glue: key validation, robust handling of armored
 * messages that went through messengers, and error classification.
 */
import { Decrypter, Encrypter, armor, generateX25519Identity, identityToRecipient } from "age-encryption";

export const ARMOR_BEGIN = "-----BEGIN AGE ENCRYPTED FILE-----";
export const ARMOR_END = "-----END AGE ENCRYPTED FILE-----";

/** Default scrypt work factor (log2 N) for passphrase protection, same as the age CLI. */
export const DEFAULT_SCRYPT_LOG_N = 18;

export type CryptoErrorCode =
  | "no-message" // no armored age message found in the input
  | "malformed" // structurally broken (truncated, altered, wrong format)
  | "not-for-me" // valid message, but none of our keys can open it
  | "wrong-passphrase"
  | "invalid-key"
  | "no-recipients"
  | "too-large";

export class CryptoError extends Error {
  constructor(
    public readonly code: CryptoErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "CryptoError";
  }
}

export interface KeyPair {
  /** Private key, `AGE-SECRET-KEY-1...`. Never leaves the device unencrypted. */
  identity: string;
  /** Public key, `age1...`. Safe to share. */
  recipient: string;
}

/** Maximum plaintext size we handle in memory (files). */
export const MAX_FILE_BYTES = 256 * 1024 * 1024;

export async function generateKeyPair(): Promise<KeyPair> {
  const identity = await generateX25519Identity();
  const recipient = await identityToRecipient(identity);
  return { identity, recipient };
}

export async function recipientFromIdentity(identity: string): Promise<string> {
  try {
    return await identityToRecipient(identity.trim());
  } catch {
    throw new CryptoError("invalid-key", "invalid private key");
  }
}

export async function isValidIdentity(identity: string): Promise<boolean> {
  try {
    await recipientFromIdentity(identity);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates a public key (recipient). Uses typage's own parser, so the rules
 * are exactly the ones used during encryption.
 */
export function isValidRecipient(recipient: string): boolean {
  if (!/^age1[0-9a-z]+$/.test(recipient)) return false;
  try {
    new Encrypter().addRecipient(recipient);
    return true;
  } catch {
    return false;
  }
}

// bech32 charset: qpzry9x8gf2tvdw0s3jn54khce6mua7l (no 1, b, i, o)
const RECIPIENT_RE = /age1(?:pq1)?[02-9ac-hj-np-z]{58,}/gi;

/**
 * Finds public keys inside arbitrary text (e.g. a forwarded message
 * "My 3ncrypted key: age1..."). Returns validated, lower-cased, unique keys.
 */
export function findRecipients(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(RECIPIENT_RE)) {
    let candidate = m[0].toLowerCase();
    // A plain X25519 key is exactly 62 characters. If letters stick to it
    // ("…p4m4mDanke"), the greedy match is too long – retry with the prefix.
    if (!isValidRecipient(candidate) && !candidate.startsWith("age1pq1")) candidate = candidate.slice(0, 62);
    if (isValidRecipient(candidate) && !out.includes(candidate)) out.push(candidate);
  }
  return out;
}

function uniqueRecipients(recipients: string[]): string[] {
  const out: string[] = [];
  for (const r of recipients) {
    const k = r.trim().toLowerCase();
    if (!k) continue;
    if (!isValidRecipient(k)) throw new CryptoError("invalid-key", `invalid public key: ${k}`);
    if (!out.includes(k)) out.push(k);
  }
  if (out.length === 0) throw new CryptoError("no-recipients");
  return out;
}

/** Encrypts bytes to one or more public keys. Returns a binary age file. */
export async function encryptBytes(data: Uint8Array | string, recipients: string[]): Promise<Uint8Array> {
  const size = typeof data === "string" ? data.length : data.byteLength;
  if (size > MAX_FILE_BYTES) throw new CryptoError("too-large");
  const e = new Encrypter();
  for (const r of uniqueRecipients(recipients)) e.addRecipient(r);
  return await e.encrypt(data);
}

/** Encrypts a text message and returns an ASCII-armored age message for pasting into a messenger. */
export async function encryptText(text: string, recipients: string[]): Promise<string> {
  return armor.encode(await encryptBytes(text, recipients));
}

/** Encrypts data with a passphrase (scrypt). Returns a binary age file. */
export async function encryptWithPassphrase(
  data: Uint8Array | string,
  passphrase: string,
  logN: number = DEFAULT_SCRYPT_LOG_N,
): Promise<Uint8Array> {
  const e = new Encrypter();
  e.setPassphrase(passphrase);
  e.setScryptWorkFactor(logN);
  return await e.encrypt(data);
}

export async function decryptWithPassphrase(data: Uint8Array, passphrase: string): Promise<Uint8Array> {
  const d = new Decrypter();
  d.addPassphrase(passphrase);
  try {
    return await d.decrypt(data);
  } catch (err) {
    throw classify(err, true);
  }
}

function classify(err: unknown, passphrase = false): CryptoError {
  if (err instanceof CryptoError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("no identity matched")) {
    return new CryptoError(passphrase ? "wrong-passphrase" : "not-for-me", msg);
  }
  return new CryptoError("malformed", msg);
}

/** True if the bytes start with the binary age header. */
export function isAgeBinary(data: Uint8Array): boolean {
  const magic = "age-encryption.org/v1\n";
  if (data.byteLength < magic.length) return false;
  for (let i = 0; i < magic.length; i++) if (data[i] !== magic.charCodeAt(i)) return false;
  return true;
}

/** Decrypts a binary age file with the given private keys. */
export async function decryptBytes(data: Uint8Array, identities: string[]): Promise<Uint8Array> {
  if (!isAgeBinary(data)) {
    // Maybe it's an armored file saved to disk.
    const text = safeUtf8(data);
    if (text !== null && findArmoredMessages(text).length > 0) {
      return await decryptArmored(text, identities);
    }
    throw new CryptoError("malformed", "not an age file");
  }
  const d = new Decrypter();
  for (const id of identities) d.addIdentity(id);
  try {
    return await d.decrypt(data);
  } catch (err) {
    throw classify(err);
  }
}

// Messengers and phones mangle text: they collapse newlines, add spaces,
// turn "-----" into em dashes or wrap long lines. We accept all of that and
// rebuild a strictly formatted armor block before handing it to typage.
const DASHES = "[-\\u2010-\\u2015\\u2212\\uFE58\\uFE63\\uFF0D]";
const ARMOR_BLOCK_RE = new RegExp(
  `${DASHES}{2,}\\s*BEGIN\\s+AGE\\s+ENCRYPTED\\s+FILE\\s*${DASHES}{2,}([\\s\\S]*?)${DASHES}{2,}\\s*END\\s+AGE\\s+ENCRYPTED\\s+FILE\\s*${DASHES}{2,}`,
  "gi",
);

const INVISIBLE_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/**
 * Finds all age armored messages in a text and returns them in canonical
 * form (64-column lines, LF, exact markers).
 */
export function findArmoredMessages(text: string): string[] {
  const out: string[] = [];
  for (const m of text.replace(INVISIBLE_RE, "").matchAll(ARMOR_BLOCK_RE)) {
    // Drop whitespace (incl. non-breaking spaces) and quote markers like ">"
    // from mail clients.
    const body = m[1].replace(/[\s>]/g, "");
    if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) continue;
    const lines = body.match(/.{1,64}/g) ?? [];
    out.push(`${ARMOR_BEGIN}\n${lines.join("\n")}\n${ARMOR_END}\n`);
  }
  return out;
}

export function containsArmoredMessage(text: string): boolean {
  ARMOR_BLOCK_RE.lastIndex = 0;
  const found = ARMOR_BLOCK_RE.test(text.replace(INVISIBLE_RE, ""));
  ARMOR_BLOCK_RE.lastIndex = 0;
  return found;
}

/** Decrypts the first armored age message found in `text`. */
export async function decryptArmored(text: string, identities: string[]): Promise<Uint8Array> {
  const blocks = findArmoredMessages(text);
  if (blocks.length === 0) throw new CryptoError("no-message");
  let raw: Uint8Array;
  try {
    raw = armor.decode(blocks[0]);
  } catch (err) {
    throw new CryptoError("malformed", err instanceof Error ? err.message : String(err));
  }
  return await decryptBytes(raw, identities);
}

/** Strict UTF-8 decode; returns null for binary data. */
export function safeUtf8(data: Uint8Array): string | null {
  try {
    const s = new TextDecoder("utf-8", { fatal: true }).decode(data);
    // Treat control characters (except tab/newlines) as binary.
    if (/[\u0000-\u0008\u000E-\u001F]/.test(s)) return null;
    return s;
  } catch {
    return null;
  }
}

export function armorEncode(data: Uint8Array): string {
  return armor.encode(data);
}
