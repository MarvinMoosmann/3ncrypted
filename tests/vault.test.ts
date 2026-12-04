import { describe, expect, it } from "vitest";
import { CryptoError, decryptArmored, encryptText, generateKeyPair } from "../src/core/crypto";
import { MemoryKV, Store, makeContact, openBackup, parseKeyMaterial } from "../src/core/vault";

const LOGN = 10; // fast scrypt for tests; the app uses 18
const PW = "sehr-geheim-123";

describe("vault", () => {
  it("creates, locks and unlocks", async () => {
    const kv = new MemoryKV();
    const store = new Store(kv, LOGN);
    expect(store.hasVault()).toBe(false);
    const s = await store.create("Marvin", PW);
    expect(store.hasVault()).toBe(true);
    expect(store.info()).toEqual({ name: "Marvin", recipient: s.recipient });

    // nothing secret in storage
    const dump = JSON.stringify([...(kv as unknown as { m: Map<string, string> }).m.entries()]);
    expect(dump).not.toContain("AGE-SECRET-KEY");

    const s2 = await new Store(kv, LOGN).unlock(PW);
    expect(s2.identity).toBe(s.identity);
    expect(s2.recipient).toBe(s.recipient);
  });

  it("rejects wrong passphrase and short passphrase", async () => {
    const store = new Store(new MemoryKV(), LOGN);
    await expect(store.create("x", "short")).rejects.toBeInstanceOf(CryptoError);
    await store.create("x", PW);
    await expect(store.unlock("falsch-falsch")).rejects.toMatchObject({ code: "wrong-passphrase" });
    expect(await store.verifyPassphrase(PW)).toBe(true);
    expect(await store.verifyPassphrase("nope-nope")).toBe(false);
  });

  it("stores contacts encrypted", async () => {
    const kv = new MemoryKV();
    const store = new Store(kv, LOGN);
    const s = await store.create("Marvin", PW);
    const bob = await generateKeyPair();
    await s.saveContacts([makeContact("Bob Geheim", bob.recipient)]);
    const dump = JSON.stringify([...(kv as unknown as { m: Map<string, string> }).m.entries()]);
    expect(dump).not.toContain("Bob Geheim");
    expect(dump).not.toContain(bob.recipient);
    const s2 = await store.unlock(PW);
    expect(s2.contacts).toHaveLength(1);
    expect(s2.contacts[0].name).toBe("Bob Geheim");
    expect(s2.contacts[0].recipient).toBe(bob.recipient);
  });

  it("changes passphrase", async () => {
    const store = new Store(new MemoryKV(), LOGN);
    const s = await store.create("x", PW);
    await store.changePassphrase(PW, "neues-passwort-456");
    await expect(store.unlock(PW)).rejects.toMatchObject({ code: "wrong-passphrase" });
    expect((await store.unlock("neues-passwort-456")).identity).toBe(s.identity);
    await expect(store.changePassphrase("falsch-falsch", "x".repeat(10))).rejects.toBeInstanceOf(CryptoError);
  });

  it("renames and wipes", async () => {
    const store = new Store(new MemoryKV(), LOGN);
    const s = await store.create("alt", PW);
    s.rename("neu");
    expect(store.info()?.name).toBe("neu");
    store.wipe();
    expect(store.hasVault()).toBe(false);
  });

  it("imports an existing age key", async () => {
    const kp = await generateKeyPair();
    const store = new Store(new MemoryKV(), LOGN);
    const s = await store.create("imp", PW, kp.identity);
    expect(s.recipient).toBe(kp.recipient);
    await expect(store.create("imp", PW, "AGE-SECRET-KEY-1NOPE")).rejects.toMatchObject({ code: "invalid-key" });
  });

  it("exports and restores backups incl. contacts", async () => {
    const store = new Store(new MemoryKV(), LOGN);
    const s = await store.create("Marvin", PW);
    const bob = await generateKeyPair();
    await s.saveContacts([makeContact("Bob", bob.recipient, true)]);
    const backup = await store.exportBackup(s, "backup-passwort");
    const payload = await openBackup(backup, "backup-passwort");
    expect(payload.identity).toBe(s.identity);
    expect(payload.name).toBe("Marvin");
    expect(payload.contacts[0]).toMatchObject({ name: "Bob", recipient: bob.recipient, verified: true });
    await expect(openBackup(backup, "falsch-falsch")).rejects.toMatchObject({ code: "wrong-passphrase" });

    // restore on a "new device"
    const store2 = new Store(new MemoryKV(), LOGN);
    const s2 = await store2.create(payload.name, "anderes-passwort", payload.identity, payload.contacts);
    expect(s2.recipient).toBe(s.recipient);
    expect(s2.contacts).toHaveLength(1);

    // old messages still readable after restore
    const msg = await encryptText("alte Nachricht", [s.recipient]);
    expect(new TextDecoder().decode(await decryptArmored(msg, [s2.identity]))).toBe("alte Nachricht");
  });

  it("parses age-keygen output", async () => {
    const kp = await generateKeyPair();
    const text = `# created: 2026-12-04T00:00:00Z\n# public key: ${kp.recipient}\n${kp.identity}\n`;
    const p = await parseKeyMaterial(text);
    expect(p.identity).toBe(kp.identity);
    await expect(parseKeyMaterial("nothing")).rejects.toMatchObject({ code: "invalid-key" });
  });

  it("ignores broken contact entries", async () => {
    const kp = await generateKeyPair();
    const p = await parseKeyMaterial(
      JSON.stringify({
        app: "3ncrypted",
        v: 1,
        name: "n",
        identity: kp.identity,
        contacts: [{ name: "bad", recipient: "age1bad" }, null, 5],
      }),
    );
    expect(p.contacts).toEqual([]);
  });
});
