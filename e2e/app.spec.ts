import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PASS, addContact, copyInvite, decrypt, encrypt, errorsOf, myKey, newUser } from "./helpers";

test("two people exchange keys and messages", async ({ browser }) => {
  const alice = await newUser(browser, "Alice");
  const bob = await newUser(browser, "Bob");
  const eve = await newUser(browser, "Eve");

  // Exchange invites (name is picked from the invite text automatically)
  const bobInvite = await copyInvite(bob);
  expect(bobInvite).toContain(await myKey(bob));
  await addContact(alice, bobInvite);
  await expect(alice.getByTestId("contact-list")).toContainText("Bob");
  await addContact(bob, await myKey(alice), "Alice");
  await expect(bob.getByTestId("contact-list")).toContainText("Alice");

  // duplicate and own-key are rejected
  await addContact(alice, bobInvite, "Bob2");
  await expect(alice.getByText("Diesen Schlüssel hast du schon")).toBeVisible();
  await addContact(alice, await myKey(alice), "me");
  await expect(alice.getByText("Das ist dein eigener Schlüssel.")).toBeVisible();

  // Safety numbers match on both sides
  await alice.getByTestId("tab-contacts").click();
  await alice.getByTestId("verify-Bob").click();
  const snA = await alice.getByTestId("safety-number").textContent();
  await alice.getByTestId("verify-match").click();
  await expect(alice.getByTestId("contact-list")).toContainText("Verifiziert");
  await bob.getByTestId("tab-contacts").click();
  await bob.getByTestId("verify-Alice").click();
  const snB = await bob.getByTestId("safety-number").textContent();
  expect(snA).toBeTruthy();
  expect(snA).toBe(snB);
  await bob.keyboard.press("Escape");

  // Alice → Bob
  const secret = "Treffen um 18:00 beim Bahnhof 🚉 – äöü";
  const armored = await encrypt(alice, secret, ["Bob"]);
  expect(armored).toContain("BEGIN AGE ENCRYPTED FILE");
  expect(armored).not.toContain("Treffen");
  // auto-copied to clipboard
  expect(await alice.evaluate(() => navigator.clipboard.readText())).toBe(armored);

  // Bob reads it, even after a messenger collapsed the newlines
  await decrypt(bob, armored.replace(/\n/g, " "));
  await expect(bob.getByTestId("dec-output")).toHaveText(secret);

  // Alice can read her own sent message (encrypt-to-self)
  await decrypt(alice, armored);
  await expect(alice.getByTestId("dec-output")).toHaveText(secret);

  // Eve cannot
  await decrypt(eve, armored);
  await expect(eve.getByTestId("dec-error")).toContainText("nicht für deinen Schlüssel");

  // Tampered message is detected
  const lines = armored.trim().split("\n");
  const mid = Math.floor(lines.length / 2);
  lines[mid] = lines[mid].slice(0, 10) + (lines[mid][10] === "A" ? "B" : "A") + lines[mid].slice(11);
  await decrypt(bob, lines.join("\n"));
  await expect(bob.getByTestId("dec-error")).toBeVisible();

  // Bob → Alice reply
  const reply = await encrypt(bob, "Passt! 👍", ["Alice"]);
  await decrypt(alice, reply);
  await expect(alice.getByTestId("dec-output")).toHaveText("Passt! 👍");

  // Pasting ciphertext into the encrypt box offers to switch
  await alice.getByTestId("tab-encrypt").click();
  await alice.getByTestId("enc-input").fill(reply);
  await alice.getByRole("button", { name: /Zum Entschlüsseln/ }).click();
  await expect(alice.getByTestId("dec-output")).toHaveText("Passt! 👍");

  for (const p of [alice, bob, eve]) expect(errorsOf(p)).toEqual([]);
});

test("files, lock/unlock, backup and restore", async ({ browser }) => {
  const dir = mkdtempSync(join(tmpdir(), "3nc-e2e-"));
  const alice = await newUser(browser, "Alice");
  const bob = await newUser(browser, "Bob");
  await addContact(alice, await myKey(bob), "Bob");

  // Encrypt a file for Bob
  const original = Buffer.from(Array.from({ length: 50_000 }, (_, i) => (i * 31) & 0xff));
  writeFileSync(join(dir, "foto.jpg"), original);
  await alice.getByTestId("tab-encrypt").click();
  await alice.getByTestId("enc-mode-file").click();
  await alice.getByTestId("enc-file").setInputFiles(join(dir, "foto.jpg"));
  const dl1 = alice.waitForEvent("download");
  await alice.getByTestId("enc-file-submit").click();
  const encDownload = await dl1;
  expect(encDownload.suggestedFilename()).toBe("foto.jpg.age");
  const encPath = join(dir, "foto.jpg.age");
  await encDownload.saveAs(encPath);
  expect(readFileSync(encPath).subarray(0, 21).toString()).toBe("age-encryption.org/v1");

  // Bob decrypts it
  await bob.getByTestId("tab-decrypt").click();
  const dl2 = bob.waitForEvent("download");
  await bob.getByTestId("dec-file").setInputFiles(encPath);
  const decDownload = await dl2;
  expect(decDownload.suggestedFilename()).toBe("foto.jpg");
  const decPath = join(dir, "foto-dec.jpg");
  await decDownload.saveAs(decPath);
  expect(readFileSync(decPath).equals(original)).toBe(true);

  // Lock and unlock
  const key = await myKey(alice);
  await alice.getByTestId("lock").click();
  await expect(alice.getByTestId("unlock-form")).toBeVisible();
  await expect(alice.getByText("Hallo Alice")).toBeVisible();
  await alice.getByTestId("unlock-pass").fill("falsche passphrase");
  await alice.getByTestId("unlock-submit").click();
  await expect(alice.getByText("Falsche Passphrase.")).toBeVisible({ timeout: 20_000 });
  await alice.getByTestId("unlock-pass").fill(PASS);
  await alice.getByTestId("unlock-submit").click();
  await expect(alice.getByTestId("tab-encrypt")).toBeVisible({ timeout: 20_000 });
  expect(await myKey(alice)).toBe(key);
  await alice.getByTestId("tab-contacts").click();
  await expect(alice.getByTestId("contact-list")).toContainText("Bob");

  // Reload keeps the vault (but locked)
  await alice.reload();
  await expect(alice.getByTestId("unlock-form")).toBeVisible();
  await alice.getByTestId("unlock-pass").fill(PASS);
  await alice.getByTestId("unlock-submit").click();
  await expect(alice.getByTestId("tab-encrypt")).toBeVisible({ timeout: 20_000 });

  // Backup
  await alice.getByTestId("tab-settings").click();
  await alice.getByTestId("backup-open").click();
  await alice.getByTestId("new-pass1").fill("backup passphrase 123");
  await alice.getByTestId("new-pass2").fill("backup passphrase 123");
  const dl3 = alice.waitForEvent("download");
  await alice.getByTestId("backup-submit").click();
  const backup = await dl3;
  expect(backup.suggestedFilename()).toMatch(/^3ncrypted-backup-\d{4}-\d{2}-\d{2}\.age$/);
  const backupPath = join(dir, "backup.age");
  await backup.saveAs(backupPath);

  // Wipe everything
  await alice.getByTestId("wipe-open").click();
  await alice.getByTestId("wipe-confirm").fill("LÖSCHEN");
  await alice.getByTestId("wipe-submit").click();
  await expect(alice.getByTestId("welcome")).toBeVisible();

  // Restore with wrong, then right passphrase
  await alice.getByTestId("start-restore").click();
  await alice.getByTestId("restore-file").setInputFiles(backupPath);
  await alice.getByTestId("restore-pass").fill("wrong passphrase");
  await alice.getByTestId("restore-submit").click();
  await expect(alice.getByText("Falsche Passphrase.")).toBeVisible({ timeout: 20_000 });
  await alice.getByTestId("restore-pass").fill("backup passphrase 123");
  await alice.getByTestId("restore-submit").click();
  await expect(alice.getByTestId("tab-encrypt")).toBeVisible({ timeout: 30_000 });
  expect(await myKey(alice)).toBe(key);
  await alice.getByTestId("tab-contacts").click();
  await expect(alice.getByTestId("contact-list")).toContainText("Bob");

  // Restored key still decrypts the earlier file
  await alice.getByTestId("tab-decrypt").click();
  const dl4 = alice.waitForEvent("download");
  await alice.getByTestId("dec-file").setInputFiles(encPath);
  const again = await dl4;
  await again.saveAs(join(dir, "again.jpg"));
  expect(readFileSync(join(dir, "again.jpg")).equals(original)).toBe(true);

  for (const p of [alice, bob]) expect(errorsOf(p)).toEqual([]);
});

test("invite links, language switch, passphrase change, no network", async ({ browser }) => {
  const bob = await newUser(browser, "Bob");
  const bobKey = await myKey(bob);

  const ctx = await browser.newContext({ locale: "en-US" });
  const page = await ctx.newPage();
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost:4173")) external.push(r.url());
  });
  await page.goto(`/#add=${bobKey}&name=Bob`);
  // English UI from browser locale
  await page.getByTestId("start-create").click();
  await expect(page.getByRole("heading", { name: "Create key" })).toBeVisible();
  await page.getByTestId("name").fill("Carol");
  await page.getByTestId("pass1").fill("short");
  await page.getByTestId("pass2").fill("short");
  await page.getByTestId("create-submit").click();
  await expect(page.getByText("At least 8 characters.")).toBeVisible();
  await page.getByTestId("pass1").fill(PASS);
  await page.getByTestId("pass2").fill(PASS);
  await page.getByTestId("create-submit").click();

  // The invite link pre-fills the contact form
  await expect(page.getByTestId("contact-name")).toHaveValue("Bob", { timeout: 30_000 });
  await expect(page.getByTestId("contact-key")).toHaveValue(bobKey);
  await page.getByTestId("contact-add").click();
  await expect(page.getByTestId("contact-list")).toContainText("Bob");

  // Switch to German
  await page.getByTestId("tab-settings").click();
  await page.getByTestId("lang").selectOption("de");
  await expect(page.getByTestId("tab-encrypt")).toContainText("Verschlüsseln");

  // Change passphrase
  await page.getByTestId("change-pass").click();
  await page.getByTestId("old-pass").fill(PASS);
  await page.getByTestId("new-pass1").fill("ganz neue passphrase");
  await page.getByTestId("new-pass2").fill("ganz neue passphrase");
  await page.getByTestId("pass-submit").click();
  await expect(page.getByText("Passphrase geändert.")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("lock").click();
  await page.getByTestId("unlock-pass").fill("ganz neue passphrase");
  await page.getByTestId("unlock-submit").click();
  await expect(page.getByTestId("tab-encrypt")).toBeVisible({ timeout: 20_000 });

  // QR code renders
  await page.getByTestId("tab-mykey").click();
  await page.getByTestId("toggle-qr").click();
  await expect(page.locator("svg.qr")).toBeVisible();

  expect(external).toEqual([]);
});
