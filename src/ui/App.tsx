import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Store, browserKV, type Contact, type Session } from "../core/vault";
import { I18nContext, makeT, useT } from "../i18n";
import { clearSettings, loadSettings, saveSettings, type Settings } from "../settings";
import { ToastProvider, useToast } from "./components";
import { Onboarding } from "./Onboarding";
import { Unlock } from "./Unlock";
import { EncryptView } from "./EncryptView";
import { DecryptView } from "./DecryptView";
import { ContactsView } from "./ContactsView";
import { MyKeyView } from "./MyKeyView";
import { SettingsView } from "./SettingsView";
import { Logo } from "./Logo";

export type Tab = "encrypt" | "decrypt" | "contacts" | "mykey" | "settings";

export interface AppCtx {
  session: Session;
  store: Store;
  settings: Settings;
  setSettings: (s: Settings) => void;
  setContacts: (c: Contact[]) => Promise<void>;
  go: (tab: Tab) => void;
  /** Text handed from one view to another (e.g. ciphertext pasted into the encrypt box). */
  handoff: { tab: Tab; text: string } | null;
  setHandoff: (h: { tab: Tab; text: string } | null) => void;
  backupDone: boolean;
  markBackupDone: () => void;
  /** Re-render after mutating the session (e.g. rename). */
  refresh: () => void;
  wipe: () => void;
}

const K_BACKUP = "3ncrypted.v1.backupAt";

/** Parses `#add=age1...&name=Foo` invite links. */
function readInviteFromHash(): { recipient: string; name: string } | null {
  const h = window.location.hash.replace(/^#/, "");
  if (!h) return null;
  const p = new URLSearchParams(h);
  const r = p.get("add");
  if (!r) return null;
  return { recipient: r, name: p.get("name") ?? "" };
}

export function App() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const t = useMemo(() => makeT(settings.lang), [settings.lang]);
  useEffect(() => {
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);
  return (
    <I18nContext.Provider value={{ t, lang: settings.lang }}>
      <ToastProvider>
        <Root
          settings={settings}
          setSettings={(s) => {
            setSettingsState(s);
            saveSettings(s);
          }}
        />
      </ToastProvider>
    </I18nContext.Provider>
  );
}

function Root({ settings, setSettings }: { settings: Settings; setSettings: (s: Settings) => void }) {
  const store = useMemo(() => new Store(browserKV()), []);
  const [hasVault, setHasVault] = useState(() => store.hasVault());
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>("encrypt");
  const [, setVersion] = useState(0);
  const [handoff, setHandoff] = useState<{ tab: Tab; text: string } | null>(null);
  const [invite, setInvite] = useState(readInviteFromHash);
  const [backupDone, setBackupDone] = useState(() => !!localStorage.getItem(K_BACKUP));
  const toast = useToast();
  const t = useT();

  // pick up invite links opened while the app is running
  useEffect(() => {
    const onHash = () => setInvite(readInviteFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (session && invite) {
      setHandoff({ tab: "contacts", text: `${invite.name}\n${invite.recipient}` });
      setTab("contacts");
      setInvite(null);
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [session, invite]);

  const lock = useCallback(
    (auto = false) => {
      setSession(null);
      setHandoff(null);
      setTab("encrypt");
      toast(auto ? t("lock.auto") : t("lock.locked"), "info");
    },
    [toast, t],
  );

  // Auto-lock after inactivity
  const lastActivity = useRef(Date.now());
  useEffect(() => {
    if (!session || settings.autoLockMinutes <= 0) return;
    const bump = () => {
      lastActivity.current = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    bump();
    const h = setInterval(() => {
      if (Date.now() - lastActivity.current > settings.autoLockMinutes * 60_000) lock(true);
    }, 5000);
    return () => {
      clearInterval(h);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [session, settings.autoLockMinutes, lock]);

  if (!hasVault || !session) {
    return (
      <div class="shell shell-center">
        {!hasVault ? (
          <Onboarding
            store={store}
            onDone={(s, restored) => {
              setHasVault(true);
              setSession(s);
              if (restored) {
                localStorage.setItem(K_BACKUP, String(Date.now()));
                setBackupDone(true);
              }
              setTab(restored ? "encrypt" : "mykey");
            }}
          />
        ) : (
          <Unlock
            store={store}
            onUnlock={(s) => {
              setSession(s);
              setTab(s.contacts.length ? "encrypt" : "mykey");
            }}
            onWipe={() => {
              store.wipe();
              localStorage.removeItem(K_BACKUP);
              setBackupDone(false);
              setHasVault(false);
            }}
          />
        )}
      </div>
    );
  }

  const ctx: AppCtx = {
    session,
    store,
    settings,
    setSettings,
    setContacts: async (c) => {
      await session.saveContacts(c);
      setVersion((v) => v + 1);
    },
    go: setTab,
    refresh: () => setVersion((v) => v + 1),
    handoff,
    setHandoff,
    backupDone,
    markBackupDone: () => {
      localStorage.setItem(K_BACKUP, String(Date.now()));
      setBackupDone(true);
    },
    wipe: () => {
      store.wipe();
      clearSettings();
      localStorage.removeItem(K_BACKUP);
      setBackupDone(false);
      setSession(null);
      setHasVault(false);
    },
  };

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "encrypt", label: t("nav.encrypt"), icon: "🔒" },
    { id: "decrypt", label: t("nav.decrypt"), icon: "🔓" },
    { id: "contacts", label: t("nav.contacts"), icon: "👥" },
    { id: "mykey", label: t("nav.mykey"), icon: "🔑" },
    { id: "settings", label: t("nav.settings"), icon: "⚙" },
  ];

  return (
    <div class="shell">
      <header class="topbar">
        <Logo />
        <div class="topbar-right">
          <span class="whoami" title={session.recipient}>
            {session.name}
          </span>
          <button class="btn btn-ghost btn-sm" onClick={() => lock(false)} data-testid="lock">
            🔒 {t("nav.lock")}
          </button>
        </div>
      </header>
      <nav class="tabs" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={tab === x.id}
            class={`tab ${tab === x.id ? "active" : ""}`}
            onClick={() => setTab(x.id)}
            data-testid={`tab-${x.id}`}
          >
            <span class="tab-icon" aria-hidden="true">
              {x.icon}
            </span>
            <span class="tab-label">{x.label}</span>
          </button>
        ))}
      </nav>
      <main class="content">
        {/* All views stay mounted while unlocked so drafts survive tab switches;
            locking unmounts everything and drops plaintext from memory. */}
        <section hidden={tab !== "encrypt"} data-testid="view-encrypt">
          <EncryptView ctx={ctx} active={tab === "encrypt"} />
        </section>
        <section hidden={tab !== "decrypt"} data-testid="view-decrypt">
          <DecryptView ctx={ctx} active={tab === "decrypt"} />
        </section>
        <section hidden={tab !== "contacts"} data-testid="view-contacts">
          <ContactsView ctx={ctx} active={tab === "contacts"} />
        </section>
        <section hidden={tab !== "mykey"} data-testid="view-mykey">
          <MyKeyView ctx={ctx} />
        </section>
        <section hidden={tab !== "settings"} data-testid="view-settings">
          <SettingsView ctx={ctx} />
        </section>
      </main>
    </div>
  );
}
