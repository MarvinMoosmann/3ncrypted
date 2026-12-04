import { expect, type Browser, type Page } from "@playwright/test";

export const PASS = "korrekt pferd batterie heftklammer";

export async function newUser(browser: Browser, name: string, lang = "de-DE"): Promise<Page> {
  const ctx = await browser.newContext({ locale: lang, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  (page as Page & { errors: string[] }).errors = errors;
  await page.goto("/");
  await page.getByTestId("start-create").click();
  await page.getByTestId("name").fill(name);
  await page.getByTestId("pass1").fill(PASS);
  await page.getByTestId("pass2").fill(PASS);
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("my-key")).toBeVisible({ timeout: 30_000 });
  return page;
}

export async function myKey(page: Page): Promise<string> {
  await page.getByTestId("tab-mykey").click();
  return (await page.getByTestId("my-key").textContent())!.trim();
}

export async function copyInvite(page: Page): Promise<string> {
  await page.getByTestId("tab-mykey").click();
  await page.getByTestId("copy-invite").click();
  return await page.evaluate(() => navigator.clipboard.readText());
}

export async function addContact(page: Page, keyOrInvite: string, name?: string) {
  await page.getByTestId("tab-contacts").click();
  await page.getByTestId("contact-key").fill(keyOrInvite);
  if (name !== undefined) await page.getByTestId("contact-name").fill(name);
  await page.getByTestId("contact-add").click();
}

export async function encrypt(page: Page, text: string, to: string[]): Promise<string> {
  await page.getByTestId("tab-encrypt").click();
  const chips = page.getByTestId("recipient-chips");
  for (const n of to) {
    const chip = chips.getByRole("button", { name: new RegExp(n) });
    if ((await chip.getAttribute("aria-pressed")) !== "true") await chip.click();
  }
  await page.getByTestId("enc-input").fill(text);
  await page.getByTestId("enc-submit").click();
  const out = page.getByTestId("enc-output");
  await expect(out).toBeVisible();
  return await out.inputValue();
}

export async function decrypt(page: Page, armored: string) {
  await page.getByTestId("tab-decrypt").click();
  await page.getByTestId("dec-input").fill("");
  await page.getByTestId("dec-input").fill(armored);
}

export function errorsOf(page: Page): string[] {
  return (page as Page & { errors: string[] }).errors;
}
