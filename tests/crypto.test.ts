import { describe, expect, it } from "vitest";
import {
  ARMOR_BEGIN,
  CryptoError,
  containsArmoredMessage,
  decryptArmored,
  decryptBytes,
  decryptWithPassphrase,
  encryptBytes,
  encryptText,
  encryptWithPassphrase,
  findArmoredMessages,
  findRecipients,
  generateKeyPair,
  isValidIdentity,
  isValidRecipient,
  recipientFromIdentity,
  safeUtf8,
} from "../src/core/crypto";
import { keyFingerprint, safetyNumber } from "../src/core/fingerprint";

const dec = (b: Uint8Array) => new TextDecoder().decode(b);

async function expectCode(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(CryptoError);
    expect((e as CryptoError).code).toBe(code);
    return;
  }
  throw new Error(`expected CryptoError ${code}`);
}

describe("keys", () => {
  it("generates valid X25519 key pairs", async () => {
    const kp = await generateKeyPair();
    expect(kp.identity).toMatch(/^AGE-SECRET-KEY-1[0-9A-Z]{58}$/);
    expect(kp.recipient).toMatch(/^age1[0-9a-z]{58}$/);
    expect(await recipientFromIdentity(kp.identity)).toBe(kp.recipient);
    expect(isValidRecipient(kp.recipient)).toBe(true);
    expect(await isValidIdentity(kp.identity)).toBe(true);
  });

  it("generates different keys every time", async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    expect(a.identity).not.toBe(b.identity);
  });

  it("rejects invalid keys", async () => {
    const kp = await generateKeyPair();
    const broken = kp.recipient.slice(0, -1) + (kp.recipient.endsWith("q") ? "p" : "q");
    expect(isValidRecipient(broken)).toBe(false);
    expect(isValidRecipient("age1")).toBe(false);
    expect(isValidRecipient("hello")).toBe(false);
    expect(isValidRecipient(kp.identity)).toBe(false);
    expect(await isValidIdentity("AGE-SECRET-KEY-1XYZ")).toBe(false);
  });

  it("finds keys inside chat text", async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const text = `Hey! Mein 3ncrypted-Schlüssel: ${a.recipient}\nund von Lisa: ${b.recipient.toUpperCase()}. Ciao ${a.recipient}`;
    expect(findRecipients(text)).toEqual([a.recipient, b.recipient]);
    expect(findRecipients("nothing here age1abc")).toEqual([]);
    // text glued to the key
    expect(findRecipients(`key:${a.recipient}Danke`)).toEqual([a.recipient]);
  });
});

describe("encrypt / decrypt", () => {
  it("round-trips text for the recipient", async () => {
    const alice = await generateKeyPair();
    const bob = await generateKeyPair();
    const msg = "Hallo Bob! Umlaute äöüß, Emoji 🔐 und\nmehrere Zeilen.";
    const armored = await encryptText(msg, [bob.recipient, alice.recipient]);
    expect(armored.startsWith(ARMOR_BEGIN)).toBe(true);
    expect(armored).not.toContain("Hallo");
    expect(dec(await decryptArmored(armored, [bob.identity]))).toBe(msg);
    // sender can read own message (encrypt-to-self)
    expect(dec(await decryptArmored(armored, [alice.identity]))).toBe(msg);
  });

  it("does not open for third parties", async () => {
    const bob = await generateKeyPair();
    const eve = await generateKeyPair();
    const armored = await encryptText("secret", [bob.recipient]);
    await expectCode(decryptArmored(armored, [eve.identity]), "not-for-me");
  });

  it("is randomized (same input → different ciphertext)", async () => {
    const bob = await generateKeyPair();
    const a = await encryptText("same", [bob.recipient]);
    const b = await encryptText("same", [bob.recipient]);
    expect(a).not.toBe(b);
  });

  it("supports groups (many recipients)", async () => {
    const members = await Promise.all(Array.from({ length: 5 }, () => generateKeyPair()));
    const armored = await encryptText(
      "an alle",
      members.map((m) => m.recipient),
    );
    for (const m of members) expect(dec(await decryptArmored(armored, [m.identity]))).toBe("an alle");
  });

  it("deduplicates recipients and validates them", async () => {
    const bob = await generateKeyPair();
    await encryptText("x", [bob.recipient, bob.recipient.toUpperCase(), " " + bob.recipient]);
    await expectCode(encryptText("x", []), "no-recipients");
    await expectCode(encryptText("x", ["age1nope"]), "invalid-key");
  });

  it("detects tampering", async () => {
    const bob = await generateKeyPair();
    const bin = await encryptBytes("integrity matters", [bob.recipient]);
    const tampered = bin.slice();
    tampered[tampered.length - 5] ^= 0x01;
    await expectCode(decryptBytes(tampered, [bob.identity]), "malformed");
    const truncated = bin.slice(0, bin.length - 3);
    await expectCode(decryptBytes(truncated, [bob.identity]), "malformed");
  });

  it("round-trips binary files", async () => {
    const bob = await generateKeyPair();
    const data = new Uint8Array(200_000);
    for (let i = 0; i < data.length; i += 65536) crypto.getRandomValues(data.subarray(i, i + 65536));
    const enc = await encryptBytes(data, [bob.recipient]);
    const out = await decryptBytes(enc, [bob.identity]);
    expect(out).toEqual(data);
    expect(safeUtf8(out)).toBeNull();
  });

  it("decrypts armored files that were saved to disk", async () => {
    const bob = await generateKeyPair();
    const armored = await encryptText("from disk", [bob.recipient]);
    const out = await decryptBytes(new TextEncoder().encode(armored), [bob.identity]);
    expect(dec(out)).toBe("from disk");
  });

  it("handles empty messages", async () => {
    const bob = await generateKeyPair();
    const armored = await encryptText("", [bob.recipient]);
    expect(dec(await decryptArmored(armored, [bob.identity]))).toBe("");
  });
});

describe("messenger mangling", () => {
  it("survives collapsed newlines, extra spaces, CRLF, em dashes and quotes", async () => {
    const bob = await generateKeyPair();
    const msg = "überlebt WhatsApp & Co.";
    const armored = await encryptText(msg, [bob.recipient]);
    const variants = [
      armored.replace(/\n/g, " "), // newlines collapsed
      armored.replace(/\n/g, "\r\n"), // windows
      armored.replace(/\n/g, ""), // all on one line
      armored.replace(/-----/g, "——"), // smart punctuation
      armored
        .split("\n")
        .map((l) => "> " + l)
        .join("\n"), // mail quoting
      "[12:01] Bob: " + armored + " (weitergeleitet)", // chat context around
      armored.replace(/\n/g, "\n\n"), // double spacing
      armored.replace(/(.{20})/g, "$1​"), // zero-width spaces
      " " + armored.replace(/\n/g, " \n"), // non-breaking spaces
    ];
    for (const v of variants) {
      expect(containsArmoredMessage(v)).toBe(true);
      expect(dec(await decryptArmored(v, [bob.identity]))).toBe(msg);
    }
  });

  it("finds multiple messages and reports when there is none", async () => {
    const bob = await generateKeyPair();
    const a = await encryptText("eins", [bob.recipient]);
    const b = await encryptText("zwei", [bob.recipient]);
    expect(findArmoredMessages(`${a}\nblabla\n${b}`)).toHaveLength(2);
    expect(containsArmoredMessage("just text")).toBe(false);
    await expectCode(decryptArmored("just text", [bob.identity]), "no-message");
  });

  it("rejects garbage inside the markers", async () => {
    const bob = await generateKeyPair();
    const fake = "-----BEGIN AGE ENCRYPTED FILE-----\nSGFsbG8gV2VsdA==\n-----END AGE ENCRYPTED FILE-----";
    await expectCode(decryptArmored(fake, [bob.identity]), "malformed");
  });
});

describe("passphrase", () => {
  it("round-trips and rejects wrong passphrases", async () => {
    const enc = await encryptWithPassphrase("geheim", "correct horse battery", 10);
    expect(dec(await decryptWithPassphrase(enc, "correct horse battery"))).toBe("geheim");
    await expectCode(decryptWithPassphrase(enc, "wrong horse battery"), "wrong-passphrase");
  });
});

describe("fingerprints", () => {
  it("are stable and symmetric", async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const f1 = await keyFingerprint(a.recipient);
    expect(f1).toHaveLength(6);
    expect(f1.every((g) => /^\d{5}$/.test(g))).toBe(true);
    expect(await keyFingerprint(a.recipient.toUpperCase())).toEqual(f1);
    expect(await keyFingerprint(b.recipient)).not.toEqual(f1);
    const s1 = await safetyNumber(a.recipient, b.recipient);
    const s2 = await safetyNumber(b.recipient, a.recipient);
    expect(s1).toEqual(s2);
    expect(s1).toHaveLength(12);
    const c = await generateKeyPair();
    expect(await safetyNumber(a.recipient, c.recipient)).not.toEqual(s1);
  });
});
