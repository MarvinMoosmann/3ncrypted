export type Lang = "de" | "en";

export interface Settings {
  lang: Lang;
  /** Minutes of inactivity before the app locks itself. 0 = never. */
  autoLockMinutes: number;
  /** Also encrypt every message to my own key, so I can read what I sent. */
  encryptToSelf: boolean;
}

const KEY = "3ncrypted.v1.settings";

function detectLang(): Lang {
  const l = (typeof navigator !== "undefined" && navigator.language) || "en";
  return l.toLowerCase().startsWith("de") ? "de" : "en";
}

export function defaultSettings(): Settings {
  return { lang: detectLang(), autoLockMinutes: 10, encryptToSelf: true };
}

export function loadSettings(): Settings {
  const d = defaultSettings();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      lang: s.lang === "de" || s.lang === "en" ? s.lang : d.lang,
      autoLockMinutes:
        typeof s.autoLockMinutes === "number" && s.autoLockMinutes >= 0 && s.autoLockMinutes <= 1440
          ? s.autoLockMinutes
          : d.autoLockMinutes,
      encryptToSelf: typeof s.encryptToSelf === "boolean" ? s.encryptToSelf : d.encryptToSelf,
    };
  } catch {
    return d;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or disabled – settings are not critical */
  }
}

export function clearSettings(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
