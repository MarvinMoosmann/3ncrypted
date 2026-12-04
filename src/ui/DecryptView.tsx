import { useEffect, useRef, useState } from "preact/hooks";
import { containsArmoredMessage, decryptArmored, decryptBytes, findArmoredMessages, safeUtf8 } from "../core/crypto";
import { errorText, formatSize, useT } from "../i18n";
import { readClipboard, readFile, saveFile } from "../platform";
import type { AppCtx } from "./App";
import { Button, CopyButton, DropZone, Notice, useToast } from "./components";

type Result = { kind: "text"; text: string } | { kind: "binary"; data: Uint8Array };

function outputName(name: string): string {
  if (/\.age$/i.test(name) && name.length > 4) return name.slice(0, -4);
  return `${name}.decrypted`;
}

export function DecryptView({ ctx, active }: { ctx: AppCtx; active: boolean }) {
  const t = useT();
  const toast = useToast();
  const { session } = ctx;
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastTried = useRef("");

  const run = async (text: string) => {
    setError(null);
    setResult(null);
    lastTried.current = text;
    setBusy(true);
    try {
      setCount(findArmoredMessages(text).length);
      const plain = await decryptArmored(text, [session.identity]);
      const s = safeUtf8(plain);
      setResult(s !== null ? { kind: "text", text: s } : { kind: "binary", data: plain });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  // text handed over from the encrypt view or an invite
  useEffect(() => {
    if (ctx.handoff?.tab === "decrypt") {
      const text = ctx.handoff.text;
      ctx.setHandoff(null);
      setInput(text);
      void run(text);
    }
  }, [ctx.handoff]);

  useEffect(() => {
    if (active && !input) inputRef.current?.focus();
  }, [active]);

  const onInput = (text: string) => {
    setInput(text);
    // decrypt automatically as soon as a complete message was pasted
    if (containsArmoredMessage(text) && text !== lastTried.current) void run(text);
    if (!text) {
      setResult(null);
      setError(null);
      lastTried.current = "";
    }
  };

  const pasteFromClipboard = async () => {
    const text = await readClipboard();
    if (text === null) return toast(t("common.pasteFailed"), "error");
    setInput(text);
    void run(text);
  };

  const decryptFile = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const plain = await decryptBytes(await readFile(file), [session.identity]);
      const name = outputName(file.name);
      if (await saveFile(plain, name)) toast(t("dec.fileDone", { name }));
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  const clear = () => {
    setInput("");
    setResult(null);
    setError(null);
    lastTried.current = "";
    inputRef.current?.focus();
  };

  return (
    <div class="view">
      <div class="card">
        <textarea
          ref={inputRef}
          class="mono"
          rows={6}
          placeholder={t("dec.placeholder")}
          value={input}
          data-testid="dec-input"
          onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)}
          spellcheck={false}
        />
        <div class="row row-between">
          <div class="row">
            <Button variant="ghost" onClick={pasteFromClipboard} data-testid="dec-paste">
              📋 {t("common.paste")}
            </Button>
            {input && (
              <Button variant="ghost" onClick={clear}>
                {t("common.clear")}
              </Button>
            )}
          </div>
          <Button
            variant="primary"
            busy={busy}
            disabled={!input.trim()}
            onClick={() => run(input)}
            data-testid="dec-submit"
          >
            🔓 {t("dec.btn")}
          </Button>
        </div>
        {error && (
          <Notice kind="error">
            <span data-testid="dec-error">{error}</span>
          </Notice>
        )}
      </div>

      {result && (
        <div class="card card-result" data-testid="dec-result">
          <span class="field-label">{t("dec.result")}</span>
          {count > 1 && <Notice kind="info">{t("dec.multiple", { n: count })}</Notice>}
          {result.kind === "text" ? (
            <>
              <div class="plaintext" data-testid="dec-output">
                {result.text}
              </div>
              <div class="row row-between">
                <span class="muted small">{t("dec.senderNote")}</span>
                <CopyButton text={result.text} />
              </div>
            </>
          ) : (
            <div class="row row-between">
              <span>{t("dec.binary", { size: formatSize(result.data.byteLength) })}</span>
              <Button variant="primary" onClick={() => saveFile(result.data, "3ncrypted-file.bin")}>
                {t("dec.saveFile")}
              </Button>
            </div>
          )}
        </div>
      )}

      <div class="card">
        <span class="field-label">{t("enc.file")}</span>
        <DropZone label={t("dec.dropFile")} onFile={decryptFile} testId="dec-file" />
      </div>
    </div>
  );
}
