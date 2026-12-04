import { useState } from "preact/hooks";
import { MIN_PASSPHRASE_LENGTH, openBackup, parseKeyMaterial, type Session, type Store } from "../core/vault";
import { errorText, useT } from "../i18n";
import { readFile } from "../platform";
import { Button, DropZone, Field, Notice, PasswordInput, StrengthMeter } from "./components";
import { Logo } from "./Logo";

type Step = "welcome" | "create" | "restore";

export function Onboarding({ store, onDone }: { store: Store; onDone: (s: Session, restored: boolean) => void }) {
  const t = useT();
  const [step, setStep] = useState<Step>("welcome");

  if (step === "create")
    return <Create store={store} onBack={() => setStep("welcome")} onDone={(s) => onDone(s, false)} />;
  if (step === "restore")
    return <Restore store={store} onBack={() => setStep("welcome")} onDone={(s) => onDone(s, true)} />;

  return (
    <div class="card card-narrow onboarding" data-testid="welcome">
      <Logo big />
      <p class="tagline">{t("app.tagline")}</p>
      <ol class="steps">
        <li>{t("onb.point1")}</li>
        <li>{t("onb.point2")}</li>
        <li>{t("onb.point3")}</li>
      </ol>
      <div class="stack">
        <Button variant="primary" onClick={() => setStep("create")} data-testid="start-create">
          {t("onb.create")}
        </Button>
        <Button variant="ghost" onClick={() => setStep("restore")} data-testid="start-restore">
          {t("onb.restore")}
        </Button>
      </div>
    </div>
  );
}

function validatePass(t: ReturnType<typeof useT>, p1: string, p2: string): string | null {
  if (p1.length < MIN_PASSPHRASE_LENGTH) return t("onb.passTooShort", { n: MIN_PASSPHRASE_LENGTH });
  if (p1 !== p2) return t("onb.passMismatch");
  return null;
}

function Create({ store, onBack, onDone }: { store: Store; onBack: () => void; onDone: (s: Session) => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    setTouched(true);
    const v = validatePass(t, p1, p2);
    if (v) return setError(v);
    setBusy(true);
    setError(null);
    try {
      // let the spinner render before scrypt blocks the main thread
      await new Promise((r) => setTimeout(r, 30));
      onDone(await store.create(name.trim() || "Anonym", p1));
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  };

  return (
    <form class="card card-narrow" onSubmit={submit} data-testid="create-form">
      <h1>{t("onb.createTitle")}</h1>
      <Field label={t("common.name")} hint={t("onb.nameHint")}>
        <input
          value={name}
          maxLength={60}
          onInput={(e) => setName((e.target as HTMLInputElement).value)}
          data-testid="name"
        />
      </Field>
      <Field label={t("common.passphrase")} hint={t("onb.passHint", { n: MIN_PASSPHRASE_LENGTH })}>
        <PasswordInput value={p1} onValue={setP1} data-testid="pass1" />
        <StrengthMeter value={p1} />
      </Field>
      <Field label={t("common.passphraseRepeat")}>
        <PasswordInput value={p2} onValue={setP2} data-testid="pass2" />
      </Field>
      {touched && error && <Notice kind="error">{error}</Notice>}
      <Notice kind="warn">{t("onb.noRecovery")}</Notice>
      <div class="row">
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          {t("common.back")}
        </Button>
        <Button variant="primary" type="submit" busy={busy} data-testid="create-submit">
          {busy ? t("onb.creating") : t("onb.create")}
        </Button>
      </div>
    </form>
  );
}

function Restore({ store, onBack, onDone }: { store: Store; onBack: () => void; onDone: (s: Session) => void }) {
  const t = useT();
  const [mode, setMode] = useState<"file" | "key">("file");
  const [file, setFile] = useState<File | null>(null);
  const [keyText, setKeyText] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    if (mode === "key") {
      const v = validatePass(t, p1, p2);
      if (v) return setError(v);
    } else if (!file) {
      return setError(t("onb.noFile"));
    } else if (p1.length < MIN_PASSPHRASE_LENGTH) {
      // the passphrase also protects the key on this device, so it must meet our minimum
      return setError(t("onb.passTooShort", { n: MIN_PASSPHRASE_LENGTH }));
    }
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 30));
      const payload = mode === "file" ? await openBackup(await readFile(file!), p1) : await parseKeyMaterial(keyText);
      const s = await store.create(payload.name || "Anonym", p1, payload.identity, payload.contacts);
      onDone(s);
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  };

  return (
    <form class="card card-narrow" onSubmit={submit} data-testid="restore-form">
      <h1>{t("onb.restoreTitle")}</h1>
      <div class="segmented" role="tablist">
        <button type="button" class={mode === "file" ? "active" : ""} onClick={() => setMode("file")}>
          {t("onb.restoreFile")}
        </button>
        <button
          type="button"
          class={mode === "key" ? "active" : ""}
          onClick={() => setMode("key")}
          data-testid="restore-mode-key"
        >
          {t("onb.restoreKey")}
        </button>
      </div>
      {mode === "file" ? (
        <>
          <p class="muted">{t("onb.restoreFileHint")}</p>
          <DropZone label={file ? file.name : t("onb.chooseFile")} onFile={setFile} testId="restore-file" />
          <Field label={t("common.passphrase")}>
            <PasswordInput value={p1} onValue={setP1} data-testid="restore-pass" />
          </Field>
        </>
      ) : (
        <>
          <p class="muted">{t("onb.restoreKeyHint")}</p>
          <textarea
            rows={3}
            class="mono"
            placeholder="AGE-SECRET-KEY-1…"
            value={keyText}
            onInput={(e) => setKeyText((e.target as HTMLTextAreaElement).value)}
            autocomplete="off"
            spellcheck={false}
            data-testid="restore-key"
          />
          <Field label={t("common.passphrase")} hint={t("onb.passHint", { n: MIN_PASSPHRASE_LENGTH })}>
            <PasswordInput value={p1} onValue={setP1} data-testid="restore-pass" />
            <StrengthMeter value={p1} />
          </Field>
          <Field label={t("common.passphraseRepeat")}>
            <PasswordInput value={p2} onValue={setP2} data-testid="restore-pass2" />
          </Field>
        </>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      <div class="row">
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          {t("common.back")}
        </Button>
        <Button variant="primary" type="submit" busy={busy} data-testid="restore-submit">
          {busy ? t("onb.restoring") : t("onb.restoreBtn")}
        </Button>
      </div>
    </form>
  );
}
