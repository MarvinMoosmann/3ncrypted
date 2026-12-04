import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { containsArmoredMessage, encryptBytes, encryptText } from "../core/crypto";
import { SHORT_MESSENGER_LIMIT } from "../config";
import { errorText, formatSize, useT } from "../i18n";
import { canShare, copyText, readFile, saveFile, shareText } from "../platform";
import type { AppCtx } from "./App";
import { Button, CopyButton, DropZone, Notice, useToast } from "./components";

const SELF = "__self__";

export function EncryptView({ ctx, active }: { ctx: AppCtx; active: boolean }) {
  const t = useT();
  const toast = useToast();
  const { session, settings } = ctx;
  const contacts = session.contacts;
  const [selected, setSelected] = useState<string[]>(() => (contacts.length === 1 ? [contacts[0].id] : []));
  const [mode, setMode] = useState<"text" | "file">("text");
  const [text, setText] = useState("");
  const [out, setOut] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // drop selections of deleted contacts; preselect if there is exactly one contact
  useEffect(() => {
    setSelected((sel) => {
      const kept = sel.filter((id) => id === SELF || contacts.some((c) => c.id === id));
      if (kept.length === 0 && contacts.length === 1) return [contacts[0].id];
      return kept;
    });
  }, [contacts]);

  useEffect(() => {
    if (active && mode === "text") textRef.current?.focus();
  }, [active, mode]);

  const selfOnly = selected.includes(SELF);
  const chosen = contacts.filter((c) => selected.includes(c.id));
  const recipients = useMemo(() => {
    if (selfOnly) return [session.recipient];
    const r = chosen.map((c) => c.recipient);
    if (r.length && settings.encryptToSelf) r.push(session.recipient);
    return r;
  }, [selfOnly, chosen, settings.encryptToSelf, session.recipient]);

  const unverified = chosen.filter((c) => !c.verified);
  const looksEncrypted = mode === "text" && containsArmoredMessage(text);

  const toggle = (id: string) => {
    setOut(null);
    setError(null);
    setSelected((sel) => {
      if (id === SELF) return sel.includes(SELF) ? [] : [SELF];
      const base = sel.filter((x) => x !== SELF);
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const encrypt = async () => {
    setError(null);
    if (recipients.length === 0) return setError(t("err.no-recipients"));
    setBusy(true);
    try {
      if (mode === "text") {
        const armored = await encryptText(text, recipients);
        setOut(armored);
        if (await copyText(armored)) toast(t("enc.doneCopied"));
        else toast(t("enc.done"));
      } else if (file) {
        const data = await encryptBytes(await readFile(file), recipients);
        const name = `${file.name}.age`;
        if (await saveFile(data, name)) toast(t("enc.fileDone", { name }));
        setFile(null);
      }
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="view">
      <div class="card">
        <div class="label-row">
          <span class="field-label">{t("enc.to")}</span>
          {recipients.length > 0 && !selfOnly && (
            <span class="muted small">{settings.encryptToSelf ? t("enc.selfNote") : ""}</span>
          )}
        </div>
        {contacts.length === 0 ? (
          <Notice kind="info">
            {t("enc.noContacts")}{" "}
            <button class="linklike" onClick={() => ctx.go("contacts")}>
              {t("enc.addContact")} →
            </button>
          </Notice>
        ) : null}
        <div class="chips" data-testid="recipient-chips">
          {contacts.map((c) => (
            <button
              key={c.id}
              class={`chip ${selected.includes(c.id) ? "on" : ""}`}
              aria-pressed={selected.includes(c.id)}
              onClick={() => toggle(c.id)}
              title={c.recipient}
            >
              {c.verified ? "✓ " : ""}
              {c.name}
            </button>
          ))}
          <button
            class={`chip chip-self ${selfOnly ? "on" : ""}`}
            aria-pressed={selfOnly}
            onClick={() => toggle(SELF)}
            data-testid="chip-self"
          >
            {t("enc.self")}
          </button>
        </div>
        {unverified.length > 0 && (
          <Notice kind="warn">{t("enc.unverified", { names: unverified.map((c) => c.name).join(", ") })}</Notice>
        )}
      </div>

      <div class="card">
        <div class="segmented" role="tablist">
          <button class={mode === "text" ? "active" : ""} onClick={() => setMode("text")}>
            {t("enc.text")}
          </button>
          <button class={mode === "file" ? "active" : ""} onClick={() => setMode("file")} data-testid="enc-mode-file">
            {t("enc.file")}
          </button>
        </div>

        {mode === "text" ? (
          <>
            <textarea
              ref={textRef}
              rows={6}
              placeholder={t("enc.placeholder")}
              value={text}
              data-testid="enc-input"
              onInput={(e) => {
                setText((e.target as HTMLTextAreaElement).value);
                setOut(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void encrypt();
                }
              }}
            />
            {looksEncrypted && (
              <Notice kind="info">
                {t("enc.looksEncrypted")}{" "}
                <button
                  class="linklike"
                  onClick={() => {
                    ctx.setHandoff({ tab: "decrypt", text });
                    setText("");
                    ctx.go("decrypt");
                  }}
                >
                  {t("enc.goDecrypt")} →
                </button>
              </Notice>
            )}
            <div class="row row-between">
              <span class="muted small">{t("enc.shortcut")}</span>
              <Button
                variant="primary"
                busy={busy}
                onClick={encrypt}
                disabled={recipients.length === 0}
                data-testid="enc-submit"
              >
                🔒 {t("enc.btn")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <DropZone
              label={file ? `${file.name} · ${formatSize(file.size)}` : t("enc.dropFile")}
              onFile={setFile}
              testId="enc-file"
            />
            <div class="row row-end">
              <Button
                variant="primary"
                busy={busy}
                onClick={encrypt}
                disabled={!file || recipients.length === 0}
                data-testid="enc-file-submit"
              >
                🔒 {t("enc.fileBtn")}
              </Button>
            </div>
          </>
        )}
        {error && <Notice kind="error">{error}</Notice>}
      </div>

      {out && mode === "text" && (
        <div class="card card-result" data-testid="enc-result">
          <span class="field-label">{t("enc.result")}</span>
          <textarea
            class="mono output"
            readOnly
            rows={8}
            value={out}
            data-testid="enc-output"
            onFocus={(e) => (e.target as HTMLTextAreaElement).select()}
          />
          <div class="row row-between">
            <span class={`small ${out.length > SHORT_MESSENGER_LIMIT ? "warn-text" : "muted"}`}>
              {t("common.chars", { n: out.length })}
              {out.length > SHORT_MESSENGER_LIMIT ? ` · ${t("enc.tooLongDiscord", { n: SHORT_MESSENGER_LIMIT })}` : ""}
            </span>
            <div class="row">
              <Button
                variant="ghost"
                onClick={() => {
                  setText("");
                  setOut(null);
                  textRef.current?.focus();
                }}
              >
                {t("enc.newMessage")}
              </Button>
              {canShare() && (
                <Button variant="secondary" onClick={() => shareText(out)}>
                  {t("common.share")}
                </Button>
              )}
              <CopyButton text={out} label={t("enc.copyResult")} variant="primary" testId="enc-copy" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
