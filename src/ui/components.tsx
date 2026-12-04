import type { ButtonHTMLAttributes, ComponentChildren } from "preact";
import { createContext } from "preact";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "preact/hooks";
import qrcode from "qrcode-generator";
import { copyText } from "../platform";
import { useT } from "../i18n";

/* ---------- Toasts ---------- */

type ToastKind = "ok" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}
const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ComponentChildren }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const push = useCallback((text: string, kind: ToastKind = "ok") => {
    const id = nextId.current++;
    setItems((xs) => [...xs.slice(-2), { id, kind, text }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div class="toasts" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} class={`toast toast-${i.kind}`}>
            {i.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------- Buttons ---------- */

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
};

export function Button({ variant = "secondary", busy, disabled, children, class: cls, type, ...rest }: BtnProps) {
  return (
    <button
      type={type ?? "button"}
      class={`btn btn-${variant} ${cls ?? ""}`}
      disabled={disabled || busy}
      aria-busy={busy ? "true" : undefined}
      {...rest}
    >
      {busy && <span class="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function CopyButton({
  text,
  label,
  variant = "secondary",
  testId,
}: {
  text: string;
  label?: string;
  variant?: BtnProps["variant"];
  testId?: string;
}) {
  const t = useT();
  const toast = useToast();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const h = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(h);
  }, [done]);
  return (
    <Button
      variant={variant}
      data-testid={testId}
      onClick={async () => {
        if (await copyText(text)) setDone(true);
        else toast(t("common.copyFailed"), "error");
      }}
    >
      {done ? t("common.copied") : (label ?? t("common.copy"))}
    </Button>
  );
}

/* ---------- Modal ---------- */

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const first = ref.current?.querySelector<HTMLElement>("input, button, textarea, select");
    first?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div class="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div class="modal-head">
          <h2>{title}</h2>
          <button class="icon-btn" aria-label="close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div class="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Form bits ---------- */

export function Field({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) {
  return (
    <label class="field">
      <span class="field-label">{label}</span>
      {children}
      {hint && <span class="field-hint">{hint}</span>}
    </label>
  );
}

export function passStrength(p: string): 0 | 1 | 2 | 3 {
  if (!p) return 0;
  const words = p
    .trim()
    .split(/[\s\-_.]+/)
    .filter((w) => w.length >= 3).length;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((r) => r.test(p)).length;
  if (p.length >= 20 || (words >= 4 && p.length >= 16) || (p.length >= 14 && classes >= 3)) return 3;
  if (p.length >= 12) return 2;
  return 1;
}

export function StrengthMeter({ value }: { value: string }) {
  const t = useT();
  const s = passStrength(value);
  if (s === 0) return null;
  const label = s === 3 ? t("onb.passStrong") : s === 2 ? t("onb.passOk") : t("onb.passWeak");
  return (
    <div class={`strength strength-${s}`}>
      <div class="strength-bar">
        <span />
        <span />
        <span />
      </div>
      <span class="strength-label">{label}</span>
    </div>
  );
}

export function PasswordInput(props: {
  value: string;
  onValue: (v: string) => void;
  autoFocus?: boolean;
  "data-testid"?: string;
  "aria-label"?: string;
}) {
  const { value, onValue, autoFocus } = props;
  const [show, setShow] = useState(false);
  return (
    <div class="pw-wrap">
      <input
        autoFocus={autoFocus}
        data-testid={props["data-testid"]}
        aria-label={props["aria-label"]}
        // preact types discriminate on literal input types; both values are valid
        type={(show ? "text" : "password") as "password"}
        value={value}
        onInput={(e) => onValue((e.target as HTMLInputElement).value)}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
      />
      <button type="button" class="pw-toggle" tabIndex={-1} aria-label="show" onClick={() => setShow(!show)}>
        {show ? "🙈" : "👁"}
      </button>
    </div>
  );
}

/* ---------- File drop zone ---------- */

export function DropZone({
  label,
  onFile,
  testId,
  accept,
}: {
  label: string;
  onFile: (f: File) => void;
  testId?: string;
  accept?: string;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      class={`dropzone ${over ? "over" : ""}`}
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer?.files?.[0];
        if (f) onFile(f);
      }}
    >
      <span class="dropzone-icon" aria-hidden="true">
        ⇪
      </span>
      <span>{label}</span>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        data-testid={testId}
        onChange={(e) => {
          const el = e.target as HTMLInputElement;
          const f = el.files?.[0];
          if (f) onFile(f);
          el.value = "";
        }}
      />
    </div>
  );
}

/* ---------- Keys ---------- */

export function KeyText({ value, testId }: { value: string; testId?: string }) {
  return (
    <code class="keytext" data-testid={testId}>
      {value}
    </code>
  );
}

export function shortKey(r: string): string {
  return `${r.slice(0, 10)}…${r.slice(-6)}`;
}

export function DigitGroups({ groups, testId }: { groups: string[]; testId?: string }) {
  return (
    <div class={`digits ${groups.length % 4 !== 0 ? "digits-3" : ""}`} data-testid={testId}>
      {groups.map((g, i) => (
        <span key={i}>{g}</span>
      ))}
    </div>
  );
}

export function QrCode({ text, size = 200 }: { text: string; size?: number }) {
  const path = useMemo(() => {
    const qr = qrcode(0, "M");
    // Upper-case bech32 is valid and lets the QR code use the denser alphanumeric mode.
    qr.addData(text.toUpperCase(), "Alphanumeric");
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { d, n };
  }, [text]);
  const q = 4; // quiet zone
  return (
    <svg
      class="qr"
      width={size}
      height={size}
      viewBox={`${-q} ${-q} ${path.n + 2 * q} ${path.n + 2 * q}`}
      shape-rendering="crispEdges"
      role="img"
      aria-label="QR"
    >
      <rect x={-q} y={-q} width={path.n + 2 * q} height={path.n + 2 * q} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}

export function Notice({
  kind = "info",
  children,
}: {
  kind?: "info" | "warn" | "error" | "ok";
  children: ComponentChildren;
}) {
  return <div class={`notice notice-${kind}`}>{children}</div>;
}
