/**
 * Local storage of the user's key and contacts.
 *
 * - The private key is stored encrypted with the user's passphrase
 *   (age scrypt, armored). Without the passphrase it is useless.
 * - The contact list is encrypted to the user's own public key, so it can be
 *   updated while unlocked without re-running scrypt, and can only be read
 *   after unlocking.
 * - Only the display name and public key are stored in plain text (both are
 *   meant to be shared anyway).
 */
import {
  CryptoError,
  DEFAULT_SCRYPT_LOG_N,
  armorEncode,
  decryptArmored,
  decryptWithPassphrase,
  encryptText,
  encryptWithPassphrase,
  generateKeyPair,
  isValidRecipient,
  recipientFromIdentity,
  safeUtf8,
} from "./crypto";
import { armor } from "age-encryption";

export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export class MemoryKV implements KV {
  private m = new Map<string, string>();
  get(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  set(k: string, v: string) {
    this.m.set(k, v);
  }
  remove(k: string) {
    this.m.delete(k);
  }
}

export function browserKV(): KV {
  return {
    get: (k) => localStorage.getItem(k),
    set: (k, v) => localStorage.setItem(k, v),
    remove: (k) => localStorage.removeItem(k),
  };
}

export interface Contact {
  id: string;
  name: string;
  recipient: string;
  verified: boolean;
  addedAt: number;
}

interface VaultRecord {
  v: 1;
  name: string;
  recipient: string;
  lockedIdentity: string;
  createdAt: number;
}

export interface BackupPayload {
  app: "3ncrypted";
  v: 1;
  name: string;
  identity: string;
  contacts: Contact[];
}

export const MIN_PASSPHRASE_LENGTH = 8;

const K_VAULT = "3ncrypted.v1.vault";
const K_CONTACTS = "3ncrypted.v1.contacts";

export class Session {
  constructor(
    private readonly store: Store,
    public readonly identity: string,
    public readonly recipient: string,
    public name: string,
    public contacts: Contact[],
  ) {}

  async saveContacts(contacts: Contact[]): Promise<void> {
    this.contacts = contacts;
    await this.store.writeContacts(this.recipient, contacts);
  }

  rename(name: string): void {
    this.name = name;
    this.store.rename(name);
  }
}

function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function makeContact(name: string, recipient: string, verified = false): Contact {
  const r = recipient.trim().toLowerCase();
  if (!isValidRecipient(r)) throw new CryptoError("invalid-key");
  return { id: newId(), name: name.trim(), recipient: r, verified, addedAt: Date.now() };
}

function sanitizeContacts(input: unknown): Contact[] {
  if (!Array.isArray(input)) return [];
  const out: Contact[] = [];
  for (const c of input) {
    if (!c || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    if (typeof o.recipient !== "string" || !isValidRecipient(o.recipient)) continue;
    if (out.some((x) => x.recipient === o.recipient)) continue;
    out.push({
      id: typeof o.id === "string" && o.id ? o.id : newId(),
      name: typeof o.name === "string" ? o.name.slice(0, 100) : "?",
      recipient: o.recipient,
      verified: o.verified === true,
      addedAt: typeof o.addedAt === "number" ? o.addedAt : Date.now(),
    });
  }
  return out;
}

export class Store {
  constructor(
    private readonly kv: KV,
    private readonly logN: number = DEFAULT_SCRYPT_LOG_N,
  ) {}

  private readVault(): VaultRecord | null {
    const raw = this.kv.get(K_VAULT);
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as VaultRecord;
      if (v.v !== 1 || typeof v.lockedIdentity !== "string" || typeof v.recipient !== "string") return null;
      return v;
    } catch {
      return null;
    }
  }

  hasVault(): boolean {
    return this.readVault() !== null;
  }

  info(): { name: string; recipient: string } | null {
    const v = this.readVault();
    return v ? { name: v.name, recipient: v.recipient } : null;
  }

  /** Creates a new vault. If `identity` is given (import), it is used instead of a fresh key. */
  async create(
    name: string,
    passphrase: string,
    identity?: string,
    contacts: Contact[] = [],
  ): Promise<Session> {
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) throw new CryptoError("wrong-passphrase", "passphrase too short");
    let id: string;
    let recipient: string;
    if (identity) {
      id = identity.trim();
      recipient = await recipientFromIdentity(id);
    } else {
      const kp = await generateKeyPair();
      id = kp.identity;
      recipient = kp.recipient;
    }
    const lockedIdentity = armorEncode(await encryptWithPassphrase(id, passphrase, this.logN));
    const rec: VaultRecord = { v: 1, name: name.trim(), recipient, lockedIdentity, createdAt: Date.now() };
    this.kv.set(K_VAULT, JSON.stringify(rec));
    const clean = sanitizeContacts(contacts);
    await this.writeContacts(recipient, clean);
    return new Session(this, id, recipient, rec.name, clean);
  }

  async unlock(passphrase: string): Promise<Session> {
    const v = this.readVault();
    if (!v) throw new CryptoError("malformed", "no vault");
    const identity = await this.openIdentity(v, passphrase);
    const contacts = await this.readContacts(identity);
    return new Session(this, identity, v.recipient, v.name, contacts);
  }

  private async openIdentity(v: VaultRecord, passphrase: string): Promise<string> {
    const plain = await decryptWithPassphrase(armor.decode(v.lockedIdentity), passphrase);
    const identity = new TextDecoder().decode(plain).trim();
    if ((await recipientFromIdentity(identity)) !== v.recipient) {
      throw new CryptoError("malformed", "vault key mismatch");
    }
    return identity;
  }

  async changePassphrase(oldPassphrase: string, newPassphrase: string): Promise<void> {
    const v = this.readVault();
    if (!v) throw new CryptoError("malformed", "no vault");
    if (newPassphrase.length < MIN_PASSPHRASE_LENGTH) throw new CryptoError("wrong-passphrase", "passphrase too short");
    const identity = await this.openIdentity(v, oldPassphrase);
    v.lockedIdentity = armorEncode(await encryptWithPassphrase(identity, newPassphrase, this.logN));
    this.kv.set(K_VAULT, JSON.stringify(v));
  }

  async verifyPassphrase(passphrase: string): Promise<boolean> {
    const v = this.readVault();
    if (!v) return false;
    try {
      await this.openIdentity(v, passphrase);
      return true;
    } catch {
      return false;
    }
  }

  rename(name: string): void {
    const v = this.readVault();
    if (!v) return;
    v.name = name.trim();
    this.kv.set(K_VAULT, JSON.stringify(v));
  }

  async writeContacts(recipient: string, contacts: Contact[]): Promise<void> {
    this.kv.set(K_CONTACTS, await encryptText(JSON.stringify(contacts), [recipient]));
  }

  private async readContacts(identity: string): Promise<Contact[]> {
    const raw = this.kv.get(K_CONTACTS);
    if (!raw) return [];
    const plain = await decryptArmored(raw, [identity]);
    try {
      return sanitizeContacts(JSON.parse(new TextDecoder().decode(plain)));
    } catch {
      return [];
    }
  }

  /** Deletes key and contacts from this device. Irreversible without a backup. */
  wipe(): void {
    this.kv.remove(K_VAULT);
    this.kv.remove(K_CONTACTS);
  }

  async exportBackup(session: Session, passphrase: string): Promise<Uint8Array> {
    const payload: BackupPayload = {
      app: "3ncrypted",
      v: 1,
      name: session.name,
      identity: session.identity,
      contacts: session.contacts,
    };
    // Backup is a standard age passphrase-encrypted file: `age -d backup.age`
    // works as a last resort.
    return await encryptWithPassphrase(JSON.stringify(payload, null, 2), passphrase, this.logN);
  }
}

/**
 * Opens a backup file. Accepts 3ncrypted backups, and as a convenience also
 * age passphrase-encrypted files that just contain an `AGE-SECRET-KEY-1...`.
 */
export async function openBackup(data: Uint8Array, passphrase: string): Promise<BackupPayload> {
  let raw = data;
  const asText = safeUtf8(data);
  if (asText !== null && asText.includes("BEGIN AGE ENCRYPTED FILE")) {
    try {
      raw = armor.decode(asText.trim() + "\n");
    } catch {
      throw new CryptoError("malformed");
    }
  }
  const plain = new TextDecoder().decode(await decryptWithPassphrase(raw, passphrase));
  return await parseKeyMaterial(plain);
}

/** Parses either a backup JSON or text containing an age secret key (e.g. `age-keygen` output). */
export async function parseKeyMaterial(text: string): Promise<BackupPayload> {
  try {
    const obj = JSON.parse(text) as Partial<BackupPayload>;
    if (obj && obj.app === "3ncrypted" && typeof obj.identity === "string") {
      await recipientFromIdentity(obj.identity);
      return {
        app: "3ncrypted",
        v: 1,
        name: typeof obj.name === "string" ? obj.name : "",
        identity: obj.identity,
        contacts: sanitizeContacts(obj.contacts),
      };
    }
  } catch (err) {
    if (err instanceof CryptoError) throw err;
  }
  const m = text.match(/AGE-SECRET-KEY-1[0-9A-Z]{58}/);
  if (!m) throw new CryptoError("invalid-key");
  await recipientFromIdentity(m[0]);
  return { app: "3ncrypted", v: 1, name: "", identity: m[0], contacts: [] };
}
