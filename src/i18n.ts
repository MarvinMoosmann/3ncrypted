import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Lang } from "./settings";

const de = {
  "app.tagline": "Verschlüssle Nachrichten lokal. Schick sie über jeden Messenger.",
  "common.cancel": "Abbrechen",
  "common.close": "Schließen",
  "common.copy": "Kopieren",
  "common.copied": "Kopiert ✓",
  "common.copyFailed": "Kopieren nicht möglich – bitte manuell markieren.",
  "common.save": "Speichern",
  "common.delete": "Löschen",
  "common.rename": "Umbenennen",
  "common.back": "Zurück",
  "common.paste": "Einfügen",
  "common.pasteFailed": "Zwischenablage nicht lesbar – bitte mit Strg/⌘+V einfügen.",
  "common.clear": "Leeren",
  "common.share": "Teilen",
  "common.name": "Name",
  "common.passphrase": "Passphrase",
  "common.passphraseRepeat": "Passphrase wiederholen",
  "common.working": "Einen Moment …",
  "common.chars": "{n} Zeichen",
  "common.you": "du",

  "nav.encrypt": "Verschlüsseln",
  "nav.decrypt": "Entschlüsseln",
  "nav.contacts": "Kontakte",
  "nav.mykey": "Mein Schlüssel",
  "nav.settings": "Einstellungen",
  "nav.lock": "Sperren",

  "err.no-message": "Keine verschlüsselte Nachricht gefunden. Kopiere den ganzen Block inkl. BEGIN/END-Zeilen.",
  "err.malformed": "Die Nachricht ist beschädigt, unvollständig oder wurde verändert.",
  "err.not-for-me": "Diese Nachricht ist nicht für deinen Schlüssel verschlüsselt.",
  "err.wrong-passphrase": "Falsche Passphrase.",
  "err.invalid-key": "Ungültiger Schlüssel.",
  "err.no-recipients": "Wähle mindestens einen Empfänger.",
  "err.too-large": "Datei zu groß (max. 256 MB).",
  "err.unknown": "Unerwarteter Fehler: {msg}",

  "onb.welcomeTitle": "Willkommen bei 3ncrypted",
  "onb.point1":
    "Du bekommst ein Schlüsselpaar. Den öffentlichen Schlüssel gibst du Freunden, der private bleibt auf diesem Gerät.",
  "onb.point2":
    "Du verschlüsselst Text oder Dateien hier und schickst das Ergebnis über WhatsApp, Discord, Mail – egal.",
  "onb.point3": "Der Messenger sieht nur Zeichensalat. Kein Server, kein Konto, keine Daten bei uns.",
  "onb.create": "Neuen Schlüssel erstellen",
  "onb.restore": "Backup wiederherstellen",
  "onb.createTitle": "Schlüssel erstellen",
  "onb.nameHint": "Wird nur in deinem Einladungstext angezeigt, z. B. dein Vorname.",
  "onb.passHint":
    "Schützt deinen privaten Schlüssel auf diesem Gerät. Mindestens {n} Zeichen – am besten 4–5 zufällige Wörter.",
  "onb.passTooShort": "Mindestens {n} Zeichen.",
  "onb.passMismatch": "Die Passphrasen stimmen nicht überein.",
  "onb.passWeak": "Schwach – länger ist besser.",
  "onb.passOk": "Okay",
  "onb.passStrong": "Stark",
  "onb.noRecovery":
    "Wichtig: Es gibt keine Passwort-Wiederherstellung. Vergisst du die Passphrase und hast kein Backup, sind alte Nachrichten verloren.",
  "onb.creating": "Schlüssel wird erstellt und geschützt …",
  "onb.restoreTitle": "Wiederherstellen",
  "onb.restoreFile": "Backup-Datei",
  "onb.restoreKey": "age-Schlüssel einfügen",
  "onb.restoreFileHint":
    "Wähle deine 3ncrypted-Backup-Datei (.age) und gib die Backup-Passphrase ein. Sie schützt danach auch den Schlüssel auf diesem Gerät.",
  "onb.restoreKeyHint":
    "Füge einen bestehenden age-Schlüssel ein (AGE-SECRET-KEY-1…), z. B. aus age-keygen. Vergib dann eine Passphrase für dieses Gerät.",
  "onb.chooseFile": "Datei wählen",
  "onb.noFile": "Keine Datei gewählt",
  "onb.restoreBtn": "Wiederherstellen",
  "onb.restoring": "Backup wird entschlüsselt …",

  "unlock.title": "Hallo {name}",
  "unlock.titleNoName": "Willkommen zurück",
  "unlock.hint": "Gib deine Passphrase ein, um deinen Schlüssel zu entsperren.",
  "unlock.btn": "Entsperren",
  "unlock.unlocking": "Entsperre …",
  "unlock.forgot": "Passphrase vergessen?",
  "unlock.forgotText":
    "Ohne Passphrase lässt sich der Schlüssel nicht öffnen – das ist Absicht. Du kannst ihn von diesem Gerät löschen und ein Backup wiederherstellen oder neu anfangen. Nachrichten an den alten Schlüssel sind dann nicht mehr lesbar.",
  "unlock.wipe": "Schlüssel von diesem Gerät löschen",

  "enc.to": "An",
  "enc.noContacts": "Noch keine Kontakte. Füge einen Kontakt mit seinem öffentlichen Schlüssel hinzu.",
  "enc.addContact": "Kontakt hinzufügen",
  "enc.self": "Nur ich (Notiz)",
  "enc.text": "Text",
  "enc.file": "Datei",
  "enc.placeholder": "Deine Nachricht …",
  "enc.btn": "Verschlüsseln",
  "enc.shortcut": "Strg/⌘ + Enter",
  "enc.result": "Verschlüsselte Nachricht – kopieren und im Messenger einfügen:",
  "enc.copyResult": "Nachricht kopieren",
  "enc.tooLongDiscord": "Länger als {n} Zeichen – zu lang für Discord. WhatsApp, Signal, Telegram & Mail gehen.",
  "enc.unverified":
    "Nicht verifiziert: {names}. Vergleiche die Sicherheitsnummer, um sicherzugehen, dass der Schlüssel echt ist.",
  "enc.looksEncrypted": "Das sieht nach einer verschlüsselten Nachricht aus.",
  "enc.goDecrypt": "Zum Entschlüsseln",
  "enc.dropFile": "Datei hierher ziehen oder klicken",
  "enc.fileBtn": "Verschlüsseln & speichern",
  "enc.fileDone": "Gespeichert: {name}",
  "enc.selfNote": "Du kannst diese Nachricht selbst wieder lesen.",
  "enc.recipients": "{n} Empfänger",
  "enc.newMessage": "Neue Nachricht",
  "enc.doneCopied": "Verschlüsselt und kopiert ✓ – jetzt im Messenger einfügen.",
  "enc.done": "Verschlüsselt ✓",

  "dec.placeholder": "Verschlüsselte Nachricht hier einfügen (-----BEGIN AGE ENCRYPTED FILE----- …)",
  "dec.btn": "Entschlüsseln",
  "dec.result": "Entschlüsselte Nachricht",
  "dec.binary": "Der Inhalt ist eine Datei ({size}).",
  "dec.saveFile": "Datei speichern",
  "dec.dropFile": ".age-Datei hierher ziehen oder klicken",
  "dec.fileDone": "Entschlüsselt und gespeichert: {name}",
  "dec.senderNote":
    "Hinweis: Der Absender ist nicht kryptografisch bestätigt – jeder mit deinem öffentlichen Schlüssel kann dir schreiben.",
  "dec.multiple": "{n} Nachrichten gefunden – die erste wird angezeigt.",

  "con.title": "Kontakte",
  "con.add": "Kontakt hinzufügen",
  "con.keyLabel": "Öffentlicher Schlüssel",
  "con.keyPlaceholder": "age1… (oder ganzen Einladungstext einfügen)",
  "con.addBtn": "Hinzufügen",
  "con.added": "{name} hinzugefügt.",
  "con.dup": "Diesen Schlüssel hast du schon als „{name}“.",
  "con.own": "Das ist dein eigener Schlüssel.",
  "con.noKey": "Kein gültiger öffentlicher Schlüssel gefunden.",
  "con.nameRequired": "Bitte einen Namen eingeben.",
  "con.empty": "Noch keine Kontakte.",
  "con.verified": "Verifiziert",
  "con.unverified": "Nicht verifiziert",
  "con.verify": "Verifizieren",
  "con.copyKey": "Schlüssel kopieren",
  "con.confirmDelete": "„{name}“ wirklich löschen?",
  "con.deleted": "Kontakt gelöscht.",
  "con.verifyTitle": "{name} verifizieren",
  "con.verifyText":
    "Vergleicht diese Sicherheitsnummer über einen anderen Weg als den Messenger – persönlich oder am Telefon. Ihr beide seht dieselbe Nummer.",
  "con.verifyMatch": "Stimmt überein",
  "con.verifyNoMatch": "Stimmt nicht",
  "con.verifyMismatchText":
    "Wenn die Nummern nicht übereinstimmen, hat jemand den Schlüssel unterwegs ausgetauscht oder ihr habt einen falschen Schlüssel. Lösche den Kontakt und tauscht die Schlüssel erneut aus.",
  "con.markUnverified": "Als nicht verifiziert markieren",
  "con.multipleKeys": "{n} Schlüssel gefunden – der erste wird verwendet.",
  "con.newName": "Neuer Name",

  "key.title": "Mein Schlüssel",
  "key.public": "Dein öffentlicher Schlüssel",
  "key.publicHint": "Den kannst du gefahrlos teilen. Wer ihn hat, kann dir verschlüsselte Nachrichten schicken.",
  "key.copyInvite": "Einladung kopieren",
  "key.copyKey": "Nur Schlüssel kopieren",
  "key.fingerprint": "Fingerabdruck",
  "key.qr": "QR-Code",
  "key.invite":
    "🔐 3ncrypted-Schlüssel von {name}:\n{key}\n\nFingerabdruck: {fp}\nDamit kannst du mir verschlüsselte Nachrichten schicken. App (Open Source, kostenlos): {url}",
  "key.backupReminder": "Noch kein Backup? Ohne Backup ist dein Schlüssel weg, wenn dieses Gerät kaputtgeht.",
  "key.backupNow": "Backup erstellen",

  "set.title": "Einstellungen",
  "set.language": "Sprache",
  "set.autolock": "Automatisch sperren nach",
  "set.never": "nie",
  "set.minutes": "{n} Min.",
  "set.encryptToSelf": "Nachrichten auch an mich verschlüsseln (damit ich Gesendetes später lesen kann)",
  "set.profile": "Profil",
  "set.backup": "Backup",
  "set.backupText":
    "Exportiert deinen privaten Schlüssel und deine Kontakte als passphrase-geschützte Datei. Bewahre sie sicher auf (z. B. USB-Stick, Passwort-Manager).",
  "set.backupBtn": "Backup exportieren",
  "set.backupPassHint": "Backup-Passphrase (darf gleich wie deine Passphrase sein)",
  "set.backupDone": "Backup gespeichert.",
  "set.changePass": "Passphrase ändern",
  "set.oldPass": "Aktuelle Passphrase",
  "set.newPass": "Neue Passphrase",
  "set.passChanged": "Passphrase geändert.",
  "set.danger": "Gefahrenzone",
  "set.wipeText":
    "Löscht deinen Schlüssel, deine Kontakte und Einstellungen von diesem Gerät. Ohne Backup ist das endgültig.",
  "set.wipeBtn": "Alles löschen",
  "set.wipeConfirm": "Tippe {word} zur Bestätigung",
  "set.wipeWord": "LÖSCHEN",
  "set.about": "Über",
  "set.aboutText":
    "3ncrypted {v} · Open Source (GPL-3.0) · Verschlüsselung: age (X25519, ChaCha20-Poly1305) via typage",
  "set.source": "Quellcode",
  "set.limits": "Grenzen",
  "set.limitsText":
    "Keine Forward Secrecy: Wird dein privater Schlüssel samt Passphrase gestohlen, sind alte Nachrichten lesbar. Metadaten (wer, wann, mit wem) sieht der Messenger weiterhin. Noch kein unabhängiges Security-Audit.",

  "lock.locked": "Gesperrt.",
  "lock.auto": "Automatisch gesperrt.",
} as const;

export type Key = keyof typeof de;

const en: Record<Key, string> = {
  "app.tagline": "Encrypt messages locally. Send them over any messenger.",
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.copy": "Copy",
  "common.copied": "Copied ✓",
  "common.copyFailed": "Copying is not possible – please select manually.",
  "common.save": "Save",
  "common.delete": "Delete",
  "common.rename": "Rename",
  "common.back": "Back",
  "common.paste": "Paste",
  "common.pasteFailed": "Can't read the clipboard – please paste with Ctrl/⌘+V.",
  "common.clear": "Clear",
  "common.share": "Share",
  "common.name": "Name",
  "common.passphrase": "Passphrase",
  "common.passphraseRepeat": "Repeat passphrase",
  "common.working": "One moment …",
  "common.chars": "{n} characters",
  "common.you": "you",

  "nav.encrypt": "Encrypt",
  "nav.decrypt": "Decrypt",
  "nav.contacts": "Contacts",
  "nav.mykey": "My key",
  "nav.settings": "Settings",
  "nav.lock": "Lock",

  "err.no-message": "No encrypted message found. Copy the whole block including the BEGIN/END lines.",
  "err.malformed": "The message is damaged, incomplete or was modified.",
  "err.not-for-me": "This message was not encrypted for your key.",
  "err.wrong-passphrase": "Wrong passphrase.",
  "err.invalid-key": "Invalid key.",
  "err.no-recipients": "Select at least one recipient.",
  "err.too-large": "File too large (max. 256 MB).",
  "err.unknown": "Unexpected error: {msg}",

  "onb.welcomeTitle": "Welcome to 3ncrypted",
  "onb.point1": "You get a key pair. Give the public key to friends, the private key stays on this device.",
  "onb.point2": "Encrypt text or files here and send the result via WhatsApp, Discord, email – anything.",
  "onb.point3": "The messenger only sees gibberish. No server, no account, no data with us.",
  "onb.create": "Create new key",
  "onb.restore": "Restore backup",
  "onb.createTitle": "Create key",
  "onb.nameHint": "Only shown in your invite text, e.g. your first name.",
  "onb.passHint": "Protects your private key on this device. At least {n} characters – ideally 4–5 random words.",
  "onb.passTooShort": "At least {n} characters.",
  "onb.passMismatch": "Passphrases don't match.",
  "onb.passWeak": "Weak – longer is better.",
  "onb.passOk": "Okay",
  "onb.passStrong": "Strong",
  "onb.noRecovery":
    "Important: there is no password recovery. If you forget the passphrase and have no backup, old messages are lost.",
  "onb.creating": "Creating and protecting your key …",
  "onb.restoreTitle": "Restore",
  "onb.restoreFile": "Backup file",
  "onb.restoreKey": "Paste age key",
  "onb.restoreFileHint":
    "Choose your 3ncrypted backup file (.age) and enter the backup passphrase. It will also protect the key on this device.",
  "onb.restoreKeyHint":
    "Paste an existing age key (AGE-SECRET-KEY-1…), e.g. from age-keygen. Then choose a passphrase for this device.",
  "onb.chooseFile": "Choose file",
  "onb.noFile": "No file chosen",
  "onb.restoreBtn": "Restore",
  "onb.restoring": "Decrypting backup …",

  "unlock.title": "Hi {name}",
  "unlock.titleNoName": "Welcome back",
  "unlock.hint": "Enter your passphrase to unlock your key.",
  "unlock.btn": "Unlock",
  "unlock.unlocking": "Unlocking …",
  "unlock.forgot": "Forgot passphrase?",
  "unlock.forgotText":
    "Without the passphrase the key can't be opened – that's on purpose. You can delete it from this device and restore a backup or start over. Messages sent to the old key will no longer be readable.",
  "unlock.wipe": "Delete key from this device",

  "enc.to": "To",
  "enc.noContacts": "No contacts yet. Add a contact using their public key.",
  "enc.addContact": "Add contact",
  "enc.self": "Only me (note)",
  "enc.text": "Text",
  "enc.file": "File",
  "enc.placeholder": "Your message …",
  "enc.btn": "Encrypt",
  "enc.shortcut": "Ctrl/⌘ + Enter",
  "enc.result": "Encrypted message – copy it and paste it into your messenger:",
  "enc.copyResult": "Copy message",
  "enc.tooLongDiscord": "Longer than {n} characters – too long for Discord. WhatsApp, Signal, Telegram & email work.",
  "enc.unverified": "Not verified: {names}. Compare the safety number to make sure the key is genuine.",
  "enc.looksEncrypted": "This looks like an encrypted message.",
  "enc.goDecrypt": "Go to decrypt",
  "enc.dropFile": "Drop a file here or click",
  "enc.fileBtn": "Encrypt & save",
  "enc.fileDone": "Saved: {name}",
  "enc.selfNote": "You can read this message yourself later.",
  "enc.recipients": "{n} recipients",
  "enc.newMessage": "New message",
  "enc.doneCopied": "Encrypted and copied ✓ – now paste it into your messenger.",
  "enc.done": "Encrypted ✓",

  "dec.placeholder": "Paste an encrypted message here (-----BEGIN AGE ENCRYPTED FILE----- …)",
  "dec.btn": "Decrypt",
  "dec.result": "Decrypted message",
  "dec.binary": "The content is a file ({size}).",
  "dec.saveFile": "Save file",
  "dec.dropFile": "Drop an .age file here or click",
  "dec.fileDone": "Decrypted and saved: {name}",
  "dec.senderNote":
    "Note: the sender is not cryptographically confirmed – anyone with your public key can write to you.",
  "dec.multiple": "{n} messages found – showing the first one.",

  "con.title": "Contacts",
  "con.add": "Add contact",
  "con.keyLabel": "Public key",
  "con.keyPlaceholder": "age1… (or paste the whole invite text)",
  "con.addBtn": "Add",
  "con.added": "{name} added.",
  "con.dup": "You already have this key as “{name}”.",
  "con.own": "That's your own key.",
  "con.noKey": "No valid public key found.",
  "con.nameRequired": "Please enter a name.",
  "con.empty": "No contacts yet.",
  "con.verified": "Verified",
  "con.unverified": "Not verified",
  "con.verify": "Verify",
  "con.copyKey": "Copy key",
  "con.confirmDelete": "Really delete “{name}”?",
  "con.deleted": "Contact deleted.",
  "con.verifyTitle": "Verify {name}",
  "con.verifyText":
    "Compare this safety number through a channel other than the messenger – in person or on the phone. You both see the same number.",
  "con.verifyMatch": "It matches",
  "con.verifyNoMatch": "It doesn't match",
  "con.verifyMismatchText":
    "If the numbers don't match, someone swapped the key on the way or you have the wrong key. Delete the contact and exchange keys again.",
  "con.markUnverified": "Mark as not verified",
  "con.multipleKeys": "{n} keys found – using the first one.",
  "con.newName": "New name",

  "key.title": "My key",
  "key.public": "Your public key",
  "key.publicHint": "Safe to share. Anyone who has it can send you encrypted messages.",
  "key.copyInvite": "Copy invite",
  "key.copyKey": "Copy key only",
  "key.fingerprint": "Fingerprint",
  "key.qr": "QR code",
  "key.invite":
    "🔐 3ncrypted key from {name}:\n{key}\n\nFingerprint: {fp}\nUse it to send me encrypted messages. App (open source, free): {url}",
  "key.backupReminder": "No backup yet? Without a backup your key is gone if this device breaks.",
  "key.backupNow": "Create backup",

  "set.title": "Settings",
  "set.language": "Language",
  "set.autolock": "Lock automatically after",
  "set.never": "never",
  "set.minutes": "{n} min",
  "set.encryptToSelf": "Also encrypt messages to myself (so I can read what I sent)",
  "set.profile": "Profile",
  "set.backup": "Backup",
  "set.backupText":
    "Exports your private key and contacts as a passphrase-protected file. Keep it safe (e.g. USB stick, password manager).",
  "set.backupBtn": "Export backup",
  "set.backupPassHint": "Backup passphrase (may be the same as your passphrase)",
  "set.backupDone": "Backup saved.",
  "set.changePass": "Change passphrase",
  "set.oldPass": "Current passphrase",
  "set.newPass": "New passphrase",
  "set.passChanged": "Passphrase changed.",
  "set.danger": "Danger zone",
  "set.wipeText": "Deletes your key, contacts and settings from this device. Without a backup this is permanent.",
  "set.wipeBtn": "Delete everything",
  "set.wipeConfirm": "Type {word} to confirm",
  "set.wipeWord": "DELETE",
  "set.about": "About",
  "set.aboutText": "3ncrypted {v} · Open source (GPL-3.0) · Encryption: age (X25519, ChaCha20-Poly1305) via typage",
  "set.source": "Source code",
  "set.limits": "Limitations",
  "set.limitsText":
    "No forward secrecy: if your private key and passphrase are stolen, old messages can be read. The messenger still sees metadata (who, when, with whom). No independent security audit yet.",

  "lock.locked": "Locked.",
  "lock.auto": "Locked automatically.",
};

const dicts: Record<Lang, Record<Key, string>> = { de, en };

export type T = (key: Key, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const d = dicts[lang];
  return (key, vars) => {
    let s = d[key] ?? de[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export const I18nContext = createContext<{ t: T; lang: Lang }>({ t: makeT("de"), lang: "de" });

export function useT(): T {
  return useContext(I18nContext).t;
}

export function errorText(t: T, err: unknown): string {
  const code = (err as { code?: string })?.code;
  const known: Record<string, Key> = {
    "no-message": "err.no-message",
    malformed: "err.malformed",
    "not-for-me": "err.not-for-me",
    "wrong-passphrase": "err.wrong-passphrase",
    "invalid-key": "err.invalid-key",
    "no-recipients": "err.no-recipients",
    "too-large": "err.too-large",
  };
  if (code && known[code]) return t(known[code]);
  return t("err.unknown", { msg: err instanceof Error ? err.message : String(err) });
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
