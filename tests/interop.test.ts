/**
 * Interoperability with the reference `age` CLI (https://age-encryption.org).
 * Proves that 3ncrypted produces and reads standard age files, so users are
 * never locked in. Skipped automatically if `age` is not installed.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  armorEncode,
  decryptArmored,
  decryptBytes,
  encryptBytes,
  encryptText,
  encryptWithPassphrase,
  generateKeyPair,
} from "../src/core/crypto";
import { MemoryKV, Store, openBackup } from "../src/core/vault";

function hasAge(): boolean {
  try {
    execFileSync("age", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

const dir = mkdtempSync(join(tmpdir(), "3nc-"));

describe.skipIf(!hasAge())("age CLI interop", () => {
  it("age CLI decrypts what 3ncrypted encrypts (armored text)", async () => {
    const kp = await generateKeyPair();
    writeFileSync(join(dir, "key.txt"), kp.identity + "\n");
    writeFileSync(join(dir, "msg.age"), await encryptText("Grüße an age 🔐", [kp.recipient]));
    const out = execFileSync("age", ["-d", "-i", join(dir, "key.txt"), join(dir, "msg.age")]);
    expect(out.toString("utf8")).toBe("Grüße an age 🔐");
  });

  it("age CLI decrypts binary files from 3ncrypted", async () => {
    const kp = await generateKeyPair();
    const data = new Uint8Array(100_000).map((_, i) => (i * 7) & 0xff);
    writeFileSync(join(dir, "key2.txt"), kp.identity + "\n");
    writeFileSync(join(dir, "file.age"), await encryptBytes(data, [kp.recipient]));
    const out = execFileSync("age", ["-d", "-i", join(dir, "key2.txt"), join(dir, "file.age")]);
    expect(new Uint8Array(out)).toEqual(data);
  });

  it("3ncrypted decrypts what age CLI encrypts (armored + binary)", async () => {
    const kp = await generateKeyPair();
    writeFileSync(join(dir, "plain.txt"), "von der Kommandozeile");
    execFileSync("age", ["-a", "-r", kp.recipient, "-o", join(dir, "cli.age"), join(dir, "plain.txt")]);
    const armored = readFileSync(join(dir, "cli.age"), "utf8");
    expect(new TextDecoder().decode(await decryptArmored(armored, [kp.identity]))).toBe("von der Kommandozeile");
    execFileSync("age", ["-r", kp.recipient, "-o", join(dir, "cli.bin.age"), join(dir, "plain.txt")]);
    const bin = new Uint8Array(readFileSync(join(dir, "cli.bin.age")));
    expect(new TextDecoder().decode(await decryptBytes(bin, [kp.identity]))).toBe("von der Kommandozeile");
  });

  it("keys from age-keygen work in 3ncrypted", async () => {
    const keyfile = join(dir, "keygen.txt");
    execFileSync("age-keygen", ["-o", keyfile], { stdio: "ignore" });
    const identity = readFileSync(keyfile, "utf8").match(/AGE-SECRET-KEY-1[0-9A-Z]+/)![0];
    const recipient = execFileSync("age-keygen", ["-y", keyfile]).toString().trim();
    const msg = await encryptText("keygen", [recipient]);
    expect(new TextDecoder().decode(await decryptArmored(msg, [identity]))).toBe("keygen");
  });

  it("passphrase files are readable by age CLI (backup escape hatch)", async () => {
    // age CLI reads passphrases from the terminal only, so we test the reverse
    // direction structurally: header must be a standard scrypt stanza.
    const enc = await encryptWithPassphrase("x", "pw-pw-pw-pw", 10);
    const header = new TextDecoder().decode(enc.slice(0, 80));
    expect(header).toMatch(/^age-encryption\.org\/v1\n-> scrypt [A-Za-z0-9+/]{22} 10\n/);
    const store = new Store(new MemoryKV(), 10);
    const s = await store.create("n", "pw-pw-pw-pw");
    const backup = await store.exportBackup(s, "pw-pw-pw-pw");
    expect((await openBackup(new TextEncoder().encode(armorEncode(backup)), "pw-pw-pw-pw")).identity).toBe(s.identity);
  });
});
