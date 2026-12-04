import { useEffect, useState } from "preact/hooks";
import { keyFingerprint } from "../core/fingerprint";
import { APP_URL } from "../config";
import { useT } from "../i18n";
import { canShare, shareText } from "../platform";
import type { AppCtx } from "./App";
import { Button, CopyButton, DigitGroups, KeyText, Notice, QrCode } from "./components";

export function inviteLink(recipient: string, name: string): string {
  const p = new URLSearchParams({ add: recipient, name });
  return `${APP_URL}#${p.toString()}`;
}

export function MyKeyView({ ctx }: { ctx: AppCtx }) {
  const t = useT();
  const { session } = ctx;
  const [fp, setFp] = useState<string[] | null>(null);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    void keyFingerprint(session.recipient).then(setFp);
  }, [session.recipient]);

  const invite = t("key.invite", {
    name: session.name,
    key: session.recipient,
    fp: fp ? fp.join(" ") : "",
    url: inviteLink(session.recipient, session.name),
  });

  return (
    <div class="view">
      {!ctx.backupDone && (
        <Notice kind="warn">
          {t("key.backupReminder")}{" "}
          <button class="linklike" onClick={() => ctx.go("settings")} data-testid="backup-reminder">
            {t("key.backupNow")} →
          </button>
        </Notice>
      )}
      <div class="card">
        <h2>{t("key.public")}</h2>
        <p class="muted">{t("key.publicHint")}</p>
        <KeyText value={session.recipient} testId="my-key" />
        <div class="row row-end">
          <CopyButton text={session.recipient} label={t("key.copyKey")} testId="copy-key" />
          {canShare() && (
            <Button variant="secondary" onClick={() => shareText(invite)}>
              {t("common.share")}
            </Button>
          )}
          <CopyButton text={invite} label={t("key.copyInvite")} variant="primary" testId="copy-invite" />
        </div>
      </div>
      <div class="card">
        <h2>{t("key.fingerprint")}</h2>
        {fp && <DigitGroups groups={fp} testId="my-fingerprint" />}
        <div class="row">
          <Button variant="ghost" onClick={() => setShowQr(!showQr)} data-testid="toggle-qr">
            ▦ {t("key.qr")}
          </Button>
        </div>
        {showQr && (
          <div class="qr-wrap">
            <QrCode text={session.recipient} size={220} />
          </div>
        )}
      </div>
    </div>
  );
}
