import { useState } from "preact/hooks";
import { MIN_PASSPHRASE_LENGTH } from "../core/vault";
import { SOURCE_URL, VERSION } from "../config";
import { errorText, useT } from "../i18n";
import { openExternal, saveFile, today } from "../platform";
import type { Lang } from "../settings";
import type { AppCtx } from "./App";
import { Button, Field, Modal, Notice, PasswordInput, StrengthMeter, useToast } from "./components";

export function SettingsView({ ctx }: { ctx: AppCtx }) {
  const t = useT();
  const toast = useToast();
  const { settings, setSettings, session, store } = ctx;
  const [modal, setModal] = useState<null | "backup" | "pass" | "wipe" | "rename">(null);

  return (
    <div class="view">
      <div class="card">
        <h2>{t("set.title")}</h2>
        <Field label={t("set.language")}>
          <select
            value={settings.lang}
            onChange={(e) => setSettings({ ...settings, lang: (e.target as HTMLSelectElement).value as Lang })}
            data-testid="lang"
          >
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </Field>
        <Field label={t("set.autolock")}>
          <select
            value={String(settings.autoLockMinutes)}
            onChange={(e) =>
              setSettings({ ...settings, autoLockMinutes: Number((e.target as HTMLSelectElement).value) })
            }
            data-testid="autolock"
          >
            {[1, 5, 10, 30, 60].map((n) => (
              <option key={n} value={String(n)}>
                {t("set.minutes", { n })}
              </option>
            ))}
            <option value="0">{t("set.never")}</option>
          </select>
        </Field>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.encryptToSelf}
            onChange={(e) => setSettings({ ...settings, encryptToSelf: (e.target as HTMLInputElement).checked })}
          />
          <span>{t("set.encryptToSelf")}</span>
        </label>
      </div>

      <div class="card">
        <h2>{t("set.profile")}</h2>
        <div class="row row-between">
          <span>
            {t("common.name")}: <b>{session.name}</b>
          </span>
          <Button variant="ghost" onClick={() => setModal("rename")}>
            {t("common.rename")}
          </Button>
        </div>
        <div class="row row-between">
          <span>{t("common.passphrase")}</span>
          <Button variant="ghost" onClick={() => setModal("pass")} data-testid="change-pass">
            {t("set.changePass")}
          </Button>
        </div>
      </div>

      <div class="card">
        <h2>{t("set.backup")}</h2>
        <p class="muted">{t("set.backupText")}</p>
        <div class="row row-end">
          <Button
            variant={ctx.backupDone ? "secondary" : "primary"}
            onClick={() => setModal("backup")}
            data-testid="backup-open"
          >
            💾 {t("set.backupBtn")}
          </Button>
        </div>
      </div>

      <div class="card">
        <h2>{t("set.about")}</h2>
        <p class="muted small">{t("set.aboutText", { v: VERSION })}</p>
        <p class="muted small">
          <b>{t("set.limits")}:</b> {t("set.limitsText")}
        </p>
        <p class="small">
          <button class="linklike" onClick={() => void openExternal(SOURCE_URL)}>
            {t("set.source")} ↗
          </button>
        </p>
      </div>

      <div class="card card-danger">
        <h2>{t("set.danger")}</h2>
        <p class="muted">{t("set.wipeText")}</p>
        <div class="row row-end">
          <Button variant="danger" onClick={() => setModal("wipe")} data-testid="wipe-open">
            {t("set.wipeBtn")}
          </Button>
        </div>
      </div>

      {modal === "backup" && (
        <BackupModal
          onClose={() => setModal(null)}
          onExport={async (pass) => {
            const data = await store.exportBackup(session, pass);
            if (await saveFile(data, `3ncrypted-backup-${today()}.age`)) {
              ctx.markBackupDone();
              toast(t("set.backupDone"));
              setModal(null);
            }
          }}
        />
      )}
      {modal === "pass" && (
        <ChangePassModal
          onClose={() => setModal(null)}
          onChange={async (oldP, newP) => {
            await store.changePassphrase(oldP, newP);
            toast(t("set.passChanged"));
            setModal(null);
          }}
        />
      )}
      {modal === "rename" && (
        <RenameSelf
          name={session.name}
          onClose={() => setModal(null)}
          onSave={(n) => {
            session.rename(n);
            setModal(null);
            ctx.refresh();
          }}
        />
      )}
      {modal === "wipe" && <WipeModal onClose={() => setModal(null)} onWipe={ctx.wipe} />}
    </div>
  );
}

function NewPassFields({
  p1,
  p2,
  setP1,
  setP2,
  label,
}: {
  p1: string;
  p2: string;
  setP1: (v: string) => void;
  setP2: (v: string) => void;
  label: string;
}) {
  const t = useT();
  return (
    <>
      <Field label={label} hint={t("onb.passHint", { n: MIN_PASSPHRASE_LENGTH })}>
        <PasswordInput value={p1} onValue={setP1} data-testid="new-pass1" />
        <StrengthMeter value={p1} />
      </Field>
      <Field label={t("common.passphraseRepeat")}>
        <PasswordInput value={p2} onValue={setP2} data-testid="new-pass2" />
      </Field>
    </>
  );
}

function checkNew(t: ReturnType<typeof useT>, p1: string, p2: string): string | null {
  if (p1.length < MIN_PASSPHRASE_LENGTH) return t("onb.passTooShort", { n: MIN_PASSPHRASE_LENGTH });
  if (p1 !== p2) return t("onb.passMismatch");
  return null;
}

function BackupModal({ onClose, onExport }: { onClose: () => void; onExport: (p: string) => Promise<void> }) {
  const t = useT();
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={t("set.backupBtn")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const v = checkNew(t, p1, p2);
          if (v) return setError(v);
          setBusy(true);
          setError(null);
          try {
            await new Promise((r) => setTimeout(r, 30));
            await onExport(p1);
          } catch (err) {
            setError(errorText(t, err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p class="muted">{t("set.backupText")}</p>
        <NewPassFields p1={p1} p2={p2} setP1={setP1} setP2={setP2} label={t("set.backupPassHint")} />
        {error && <Notice kind="error">{error}</Notice>}
        <div class="row row-end">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" type="submit" busy={busy} data-testid="backup-submit">
            💾 {t("set.backupBtn")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ChangePassModal({
  onClose,
  onChange,
}: {
  onClose: () => void;
  onChange: (o: string, n: string) => Promise<void>;
}) {
  const t = useT();
  const [old, setOld] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={t("set.changePass")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const v = checkNew(t, p1, p2);
          if (v) return setError(v);
          setBusy(true);
          setError(null);
          try {
            await new Promise((r) => setTimeout(r, 30));
            await onChange(old, p1);
          } catch (err) {
            setError(errorText(t, err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label={t("set.oldPass")}>
          <PasswordInput value={old} onValue={setOld} data-testid="old-pass" />
        </Field>
        <NewPassFields p1={p1} p2={p2} setP1={setP1} setP2={setP2} label={t("set.newPass")} />
        {error && <Notice kind="error">{error}</Notice>}
        <div class="row row-end">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" type="submit" busy={busy} data-testid="pass-submit">
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RenameSelf({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (n: string) => void }) {
  const t = useT();
  const [n, setN] = useState(name);
  return (
    <Modal title={t("common.rename")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (n.trim()) onSave(n.trim());
        }}
      >
        <Field label={t("common.name")}>
          <input value={n} maxLength={60} onInput={(e) => setN((e.target as HTMLInputElement).value)} />
        </Field>
        <div class="row row-end">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" type="submit" disabled={!n.trim()}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function WipeModal({ onClose, onWipe }: { onClose: () => void; onWipe: () => void }) {
  const t = useT();
  const [c, setC] = useState("");
  const word = t("set.wipeWord");
  return (
    <Modal title={t("set.wipeBtn")} onClose={onClose}>
      <p>{t("set.wipeText")}</p>
      <Field label={t("set.wipeConfirm", { word })}>
        <input value={c} onInput={(e) => setC((e.target as HTMLInputElement).value)} data-testid="wipe-confirm" />
      </Field>
      <div class="row row-end">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" disabled={c.trim() !== word} onClick={onWipe} data-testid="wipe-submit">
          {t("set.wipeBtn")}
        </Button>
      </div>
    </Modal>
  );
}
