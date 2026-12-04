import { useEffect, useState } from "preact/hooks";
import { findRecipients } from "../core/crypto";
import { safetyNumber } from "../core/fingerprint";
import { makeContact, type Contact } from "../core/vault";
import { errorText, useT } from "../i18n";
import { readClipboard } from "../platform";
import type { AppCtx } from "./App";
import { Button, CopyButton, DigitGroups, Field, Modal, Notice, shortKey, useToast } from "./components";

/** Picks the name out of an invite text ("3ncrypted key from Lisa:") – only a suggestion. */
export function guessName(text: string): string {
  const m = text.match(/3ncrypted[^\n]*?\b(?:von|from)\s+([^:\n]{1,60}):/i);
  return m ? m[1].trim() : "";
}

export function ContactsView({ ctx, active }: { ctx: AppCtx; active: boolean }) {
  const t = useT();
  const toast = useToast();
  const { session } = ctx;
  const contacts = session.contacts;
  const [name, setName] = useState("");
  const [keyText, setKeyText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verifying, setVerifying] = useState<Contact | null>(null);
  const [renaming, setRenaming] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  // invite links (#add=...) are handed over by App
  useEffect(() => {
    if (ctx.handoff?.tab === "contacts") {
      const [n, ...rest] = ctx.handoff.text.split("\n");
      ctx.setHandoff(null);
      setName(n ?? "");
      setKeyText(rest.join("\n"));
    }
  }, [ctx.handoff]);

  const found = findRecipients(keyText);

  const onKeyInput = (v: string) => {
    setKeyText(v);
    setError(null);
    if (!name) {
      const g = guessName(v);
      if (g) setName(g);
    }
  };

  const add = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (found.length === 0) return setError(t("con.noKey"));
    if (!name.trim()) return setError(t("con.nameRequired"));
    const recipient = found[0];
    if (recipient === session.recipient) return setError(t("con.own"));
    const dup = contacts.find((c) => c.recipient === recipient);
    if (dup) return setError(t("con.dup", { name: dup.name }));
    // clear the form right away so nothing typed meanwhile gets lost; restore on failure
    const [prevName, prevKey] = [name, keyText];
    setName("");
    setKeyText("");
    try {
      const c = makeContact(prevName, recipient);
      await ctx.setContacts([...contacts, c].sort((a, b) => a.name.localeCompare(b.name)));
      toast(t("con.added", { name: c.name }));
      setInfo(found.length > 1 ? t("con.multipleKeys", { n: found.length }) : null);
    } catch (err) {
      setName(prevName);
      setKeyText(prevKey);
      setError(errorText(t, err));
    }
  };

  const update = async (id: string, patch: Partial<Contact>) => {
    await ctx.setContacts(contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  return (
    <div class="view">
      <form class="card" onSubmit={add} data-testid="contact-form">
        <h2>{t("con.add")}</h2>
        <Field label={t("con.keyLabel")}>
          <textarea
            class="mono"
            rows={3}
            placeholder={t("con.keyPlaceholder")}
            value={keyText}
            onInput={(e) => onKeyInput((e.target as HTMLTextAreaElement).value)}
            spellcheck={false}
            autoFocus={active}
            data-testid="contact-key"
          />
        </Field>
        <Field label={t("common.name")}>
          <input
            value={name}
            maxLength={60}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            data-testid="contact-name"
          />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        {info && <Notice kind="info">{info}</Notice>}
        <div class="row row-between">
          <Button
            variant="ghost"
            onClick={async () => {
              const v = await readClipboard();
              if (v === null) toast(t("common.pasteFailed"), "error");
              else onKeyInput(v);
            }}
          >
            📋 {t("common.paste")}
          </Button>
          <Button variant="primary" type="submit" disabled={found.length === 0} data-testid="contact-add">
            {t("con.addBtn")}
          </Button>
        </div>
      </form>

      <div class="card">
        <h2>
          {t("con.title")} <span class="muted">({contacts.length})</span>
        </h2>
        {contacts.length === 0 ? (
          <p class="muted">{t("con.empty")}</p>
        ) : (
          <ul class="contact-list" data-testid="contact-list">
            {contacts.map((c) => (
              <li key={c.id} class="contact">
                <div class="contact-main">
                  <span class="contact-name">{c.name}</span>
                  <span class={`badge ${c.verified ? "badge-ok" : "badge-warn"}`}>
                    {c.verified ? `✓ ${t("con.verified")}` : t("con.unverified")}
                  </span>
                  <code class="contact-key" title={c.recipient}>
                    {shortKey(c.recipient)}
                  </code>
                </div>
                <div class="contact-actions">
                  <Button
                    variant={c.verified ? "ghost" : "secondary"}
                    class="btn-sm"
                    onClick={() => setVerifying(c)}
                    data-testid={`verify-${c.name}`}
                  >
                    {t("con.verify")}
                  </Button>
                  <CopyButton text={c.recipient} label={t("con.copyKey")} variant="ghost" />
                  <Button variant="ghost" class="btn-sm" onClick={() => setRenaming(c)}>
                    {t("common.rename")}
                  </Button>
                  <Button
                    variant="ghost"
                    class="btn-sm danger-text"
                    onClick={() => setDeleting(c)}
                    data-testid={`delete-${c.name}`}
                  >
                    {t("common.delete")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {verifying && (
        <VerifyModal
          contact={verifying}
          own={session.recipient}
          onClose={() => setVerifying(null)}
          onResult={async (ok) => {
            await update(verifying.id, { verified: ok });
            if (ok) setVerifying(null);
          }}
        />
      )}
      {renaming && (
        <RenameModal
          contact={renaming}
          onClose={() => setRenaming(null)}
          onSave={async (n) => {
            await update(renaming.id, { name: n });
            setRenaming(null);
          }}
        />
      )}
      {deleting && (
        <Modal title={t("common.delete")} onClose={() => setDeleting(null)}>
          <p>{t("con.confirmDelete", { name: deleting.name })}</p>
          <div class="row row-end">
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              data-testid="confirm-delete"
              onClick={async () => {
                await ctx.setContacts(contacts.filter((x) => x.id !== deleting.id));
                setDeleting(null);
                toast(t("con.deleted"));
              }}
            >
              {t("common.delete")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function VerifyModal({
  contact,
  own,
  onClose,
  onResult,
}: {
  contact: Contact;
  own: string;
  onClose: () => void;
  onResult: (ok: boolean) => void;
}) {
  const t = useT();
  const [groups, setGroups] = useState<string[] | null>(null);
  const [mismatch, setMismatch] = useState(false);
  useEffect(() => {
    void safetyNumber(own, contact.recipient).then(setGroups);
  }, [own, contact.recipient]);
  return (
    <Modal title={t("con.verifyTitle", { name: contact.name })} onClose={onClose}>
      <p>{t("con.verifyText")}</p>
      {groups ? <DigitGroups groups={groups} testId="safety-number" /> : <p class="muted">{t("common.working")}</p>}
      {mismatch && <Notice kind="error">{t("con.verifyMismatchText")}</Notice>}
      <div class="row row-end">
        {contact.verified ? (
          <Button variant="ghost" onClick={() => onResult(false)}>
            {t("con.markUnverified")}
          </Button>
        ) : (
          <Button
            variant="danger"
            onClick={() => {
              setMismatch(true);
              onResult(false);
            }}
          >
            {t("con.verifyNoMatch")}
          </Button>
        )}
        <Button variant="primary" onClick={() => onResult(true)} disabled={!groups} data-testid="verify-match">
          ✓ {t("con.verifyMatch")}
        </Button>
      </div>
    </Modal>
  );
}

function RenameModal({
  contact,
  onClose,
  onSave,
}: {
  contact: Contact;
  onClose: () => void;
  onSave: (n: string) => void;
}) {
  const t = useT();
  const [n, setN] = useState(contact.name);
  return (
    <Modal title={t("common.rename")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (n.trim()) onSave(n.trim());
        }}
      >
        <Field label={t("con.newName")}>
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
