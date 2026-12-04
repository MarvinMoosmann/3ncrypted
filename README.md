# 3ncrypted

**Encrypt messages and files on your device. Send them over any messenger.**
WhatsApp, Discord, Telegram, email – the platform only ever sees gibberish.

> 🇩🇪 **Kurz auf Deutsch:** 3ncrypted verschlüsselt Text und Dateien lokal auf deinem Gerät. Das Ergebnis schickst du über
> einen beliebigen Messenger – der sieht nur Zeichensalat. Kein Server, kein Konto, Open Source (GPL-3.0). Verschlüsselt
> wird mit dem etablierten [age](https://age-encryption.org)-Format, nicht mit Eigenbau-Krypto.

```
-----BEGIN AGE ENCRYPTED FILE-----
YWdlLWVuY3J5cHRpb24ub3JnL3YxCi0+IFgyNTUxOSBQb0V6cE1qcHdrTUJmU0dE
...
-----END AGE ENCRYPTED FILE-----
```

> ⚠️ **Status: MVP / early preview.** Not independently audited yet. Don't bet your life on it – see
> [SECURITY.md](SECURITY.md) for the threat model and known limitations.

## How it works

1. **Create a key pair.** Your private key never leaves the device and is stored encrypted with your passphrase.
2. **Exchange public keys** with friends (copy the invite text, QR code or invite link).
3. **Verify** each contact by comparing a 60-digit _safety number_ in person or on the phone – this defeats key-swapping
   attacks by the messenger.
4. **Encrypt** a message for one or more contacts → it's copied to the clipboard → paste it into any chat.
5. The recipient pastes it into 3ncrypted and it's **decrypted automatically**.

Files work the same way (`photo.jpg` → `photo.jpg.age`).

## Features

- Text and file encryption for one or many recipients (groups), encrypt-to-self so you can re-read what you sent
- Robust against messenger mangling: collapsed line breaks, extra spaces, quote markers, smart dashes, zero-width chars
- Contacts stored encrypted; safety numbers to verify keys out of band
- Passphrase-protected key, auto-lock after inactivity
- Encrypted backup (key + contacts) – a standard age file, restorable even without this app
- Invite texts, invite links (`#add=age1…`) and QR codes for sharing your public key
- German & English UI, dark & light theme
- **No network access at all** (enforced by Content-Security-Policy: `connect-src 'none'`), no telemetry, no accounts
- **100 % compatible with the `age` CLI** – no lock-in. Your key can be used with `age`, `rage`, `passage` and others.

## Download / use

| Platform                          | How                                                                                                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon + Intel) | `.dmg` from the [Desktop builds](../../actions/workflows/desktop.yml) workflow (or Releases). Unsigned → first start: right-click → _Open_. See [docs/TESTEN.md](docs/TESTEN.md). |
| **Windows** 10/11                 | `.exe` installer (or `.msi`) from the same workflow. Unsigned → SmartScreen: _More info → Run anyway_.                                                                            |
| **Linux**                         | `.AppImage` / `.deb` from the same workflow.                                                                                                                                      |
| **Any browser, offline**          | `3ncrypted.html` from the [CI](../../actions/workflows/ci.yml) workflow – a single self-contained file. Double-click, done.                                                       |
| **Web**                           | https://marvinmoosmann.github.io/3ncrypted/ (once GitHub Pages is enabled)                                                                                                        |

## Cryptography

3ncrypted implements **no cryptography of its own**. It uses
[typage](https://github.com/FiloSottile/typage) (`age-encryption` on npm), the reference TypeScript implementation of
the [age v1 format](https://age-encryption.org/v1) by Filippo Valsorda:

- **Key agreement:** X25519
- **Payload:** ChaCha20-Poly1305 in the age STREAM construction (authenticated – tampering is detected)
- **Key derivation:** HKDF-SHA-256
- **Passphrases** (key storage, backups): scrypt, work factor 2^18 (same as the `age` CLI)
- **Messages** are ASCII-armored age files, so they survive any text channel

Compatibility is tested in CI against the official `age` CLI in both directions.

```sh
# Decrypt a 3ncrypted message with the age CLI
age -d -i my-key.txt message.age
# Encrypt for a 3ncrypted user with the age CLI
age -a -r age1… message.txt
```

## Development

```sh
npm install
npm run dev          # web app on http://localhost:5173
npm test             # unit + interop tests (interop needs the `age` CLI)
npm run build        # static web build → dist/
npm run build:single # single self-contained HTML → dist-single/index.html
npx playwright test  # end-to-end tests (after npm run build)
npm run test:desktop # Linux: drives the real desktop app via tauri-driver (after tauri build --no-bundle)
npm run tauri dev    # desktop app (needs Rust + Tauri prerequisites)
npm run tauri build  # desktop installers
```

Project layout:

```
src/core/      crypto glue (crypto.ts), key storage (vault.ts), safety numbers (fingerprint.ts)
src/ui/        Preact UI
src-tauri/     desktop shell (Tauri 2) – only a window + save dialog, no crypto in Rust
tests/         Vitest unit + age CLI interop tests
e2e/           Playwright end-to-end tests (two users exchanging messages, backups, …)
e2e-desktop/   smoke test of the real desktop app (WebKit) incl. age CLI interop
```

## Roadmap

- [ ] Sender authentication (signatures) – today anyone with your public key can write to you
- [ ] Optional post-quantum keys (`age1pq1…`, ML-KEM-768 + X25519 – already supported by typage, but keys are ~2 KB)
- [ ] Android app (Tauri mobile) with share-sheet integration
- [ ] Code signing / notarization for macOS and Windows
- [ ] Independent security review

## License

[GPL-3.0-or-later](LICENSE). © 2026 Marvin Moosmann.
