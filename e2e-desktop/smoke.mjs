// Desktop smoke test: drives the real Tauri app (WebKit engine) via tauri-driver
// and checks interoperability with the official `age` CLI in both directions.
//
// Linux only (tauri-driver needs WebKitWebDriver). Run:
//   npm run tauri build -- --no-bundle
//   node e2e-desktop/smoke.mjs
// Requires: tauri-driver (cargo install tauri-driver), webkit2gtk-driver, age, Xvfb or a display.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const APP = process.env.APP_PATH ?? resolve(import.meta.dirname, "../src-tauri/target/release/threencrypted");
const dir = mkdtempSync(join(tmpdir(), "3nc-desktop-"));
const PASS = "desktop smoke passphrase";

// isolated app data, so a real vault on this machine is never touched
const driver = spawn("tauri-driver", [], {
  env: { ...process.env, XDG_DATA_HOME: join(dir, "data"), XDG_CONFIG_HOME: join(dir, "config") },
  stdio: "ignore",
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(1500);

const B = "http://127.0.0.1:4444";
async function j(method, path, body) {
  const r = await fetch(B + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json();
  if (d.value && d.value.error) throw new Error(`${path}: ${d.value.error} ${d.value.message}`);
  return d.value;
}

const keyfile = join(dir, "friend.txt");
execFileSync("age-keygen", ["-o", keyfile], { stdio: "ignore" });
const FRIEND = execFileSync("age-keygen", ["-y", keyfile]).toString().trim();

const s = await j("POST", "/session", { capabilities: { alwaysMatch: { "tauri:options": { application: APP } } } });
const S = `/session/${s.sessionId}`;
async function el(tid) {
  for (let i = 0; i < 60; i++) {
    try {
      return Object.values(
        await j("POST", `${S}/element`, { using: "css selector", value: `[data-testid="${tid}"]` }),
      )[0];
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`element not found: ${tid}`);
}
const click = async (tid) => j("POST", `${S}/element/${await el(tid)}/click`, {});
async function type(tid, text) {
  const e = await el(tid);
  await j("POST", `${S}/element/${e}/clear`, {});
  await j("POST", `${S}/element/${e}/value`, { text });
}
const text = async (tid) => j("GET", `${S}/element/${await el(tid)}/text`);
const val = async (tid) => j("GET", `${S}/element/${await el(tid)}/property/value`);
function check(cond, msg) {
  if (!cond) throw new Error(`FAILED: ${msg}`);
  console.log(`✓ ${msg}`);
}

let failed = false;
try {
  await click("start-create");
  await type("name", "Desktop");
  await type("pass1", PASS);
  await type("pass2", PASS);
  await click("create-submit");
  const mine = (await text("my-key")).trim();
  check(/^age1[0-9a-z]{58}$/.test(mine), "key pair created in the desktop app");

  await click("tab-contacts");
  await type("contact-key", FRIEND);
  await type("contact-name", "Friend");
  await click("contact-add");
  await sleep(800);
  check((await text("contact-list")).includes("Friend"), "contact added");

  // (WebDriver typing drops emoji, so the text here is BMP only; emoji are covered by the browser E2E tests)
  await click("tab-encrypt");
  await type("enc-input", "Hallo aus der Desktop-App, äöüß");
  await click("enc-submit");
  writeFileSync(join(dir, "msg.age"), await val("enc-output"));
  const dec = execFileSync("age", ["-d", "-i", keyfile, join(dir, "msg.age")]).toString();
  check(dec === "Hallo aus der Desktop-App, äöüß", "age CLI decrypts a message from the app");

  writeFileSync(join(dir, "plain.txt"), "Antwort vom age CLI");
  const armored = execFileSync("age", ["-a", "-r", mine, join(dir, "plain.txt")]).toString();
  await click("tab-decrypt");
  await type("dec-input", armored);
  await sleep(1500);
  check((await text("dec-output")) === "Antwort vom age CLI", "app decrypts a message from the age CLI");

  await click("lock");
  await type("unlock-pass", PASS);
  await click("unlock-submit");
  await el("tab-encrypt");
  await click("tab-contacts");
  check((await text("contact-list")).includes("Friend"), "lock/unlock keeps contacts");
} catch (e) {
  failed = true;
  console.error(e.message);
} finally {
  await j("DELETE", S).catch(() => {});
  driver.kill();
}
process.exit(failed ? 1 : 0);
