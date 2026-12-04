import { useState } from "preact/hooks";
import type { Session, Store } from "../core/vault";
import { errorText, useT } from "../i18n";
import { Button, Modal, Notice, PasswordInput } from "./components";
import { Logo } from "./Logo";

export function Unlock({
  store,
  onUnlock,
  onWipe,
}: {
  store: Store;
  onUnlock: (s: Session) => void;
  onWipe: () => void;
}) {
  const t = useT();
  const info = store.info();
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const [confirm, setConfirm] = useState("");

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!pass) return;
    setBusy(true);
    setError(null);
    try {
      await new Promise((r) => setTimeout(r, 30));
      const s = await store.unlock(pass);
      setPass("");
      onUnlock(s);
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  };

  return (
    <>
      <form class="card card-narrow" onSubmit={submit} data-testid="unlock-form">
        <Logo big />
        <h1>{info?.name ? t("unlock.title", { name: info.name }) : t("unlock.titleNoName")}</h1>
        <p class="muted">{t("unlock.hint")}</p>
        <PasswordInput
          value={pass}
          onValue={setPass}
          autoFocus
          data-testid="unlock-pass"
          aria-label={t("common.passphrase")}
        />
        {error && <Notice kind="error">{error}</Notice>}
        <Button variant="primary" type="submit" busy={busy} data-testid="unlock-submit">
          {busy ? t("unlock.unlocking") : t("unlock.btn")}
        </Button>
        <button type="button" class="linklike" onClick={() => setForgot(true)}>
          {t("unlock.forgot")}
        </button>
      </form>
      {forgot && (
        <Modal title={t("unlock.forgot")} onClose={() => setForgot(false)}>
          <p>{t("unlock.forgotText")}</p>
          <label class="field">
            <span class="field-label">{t("set.wipeConfirm", { word: t("set.wipeWord") })}</span>
            <input
              value={confirm}
              onInput={(e) => setConfirm((e.target as HTMLInputElement).value)}
              data-testid="wipe-confirm"
            />
          </label>
          <div class="row">
            <Button variant="ghost" onClick={() => setForgot(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={confirm.trim() !== t("set.wipeWord")}
              onClick={onWipe}
              data-testid="wipe-submit"
            >
              {t("unlock.wipe")}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
