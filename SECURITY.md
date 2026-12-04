# Security

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Use GitHub's
[private vulnerability reporting](../../security/advisories/new) for this repository instead.

## Threat model

### What 3ncrypted protects against

| Threat                                                                              | Protection                                                                                             |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| The messenger / platform reads, scans or stores your messages (e.g. "chat control") | Content is end-to-end encrypted with age (X25519 + ChaCha20-Poly1305) before it reaches the messenger. |
| Someone modifies a message in transit                                               | age payloads are authenticated; any change makes decryption fail.                                      |
| The messenger swaps public keys during the exchange (man-in-the-middle)             | **Only if you verify the safety number** through another channel (in person, phone call).              |
| Someone gets hold of your device storage / browser profile while the app is locked  | Private key is encrypted with your passphrase (scrypt N=2^18); contacts are encrypted to your own key. |
| The app phoning home                                                                | No network code; the web build ships `connect-src 'none'`, the desktop build only allows Tauri's IPC.  |

### What 3ncrypted does NOT protect against

- **Metadata.** The messenger still sees who talks to whom, when, and roughly how long the messages are.
- **No forward secrecy.** Messages are encrypted to long-term keys. If your private key **and** passphrase are stolen
  later, every message ever sent to you that the attacker stored can be decrypted. Messengers keep ciphertext forever.
- **No sender authentication.** Anyone who has your public key can send you a message that decrypts fine. The app shows a
  hint about this. Signatures are on the roadmap.
- **A compromised device** (malware, keylogger, screen recorder) can read messages before encryption / after decryption.
- **Weak passphrases.** scrypt slows down guessing, it does not make `123456` safe.
- **Group removal.** A message encrypted to a group can be read by everyone in the recipient list at that time. There is
  no group membership protocol (e.g. MLS); you choose recipients per message.
- **The web version** is only as trustworthy as the server that delivers it. Prefer the desktop app or the single-file
  HTML (which you can verify with the published SHA-256 checksums) for anything sensitive.

## Design decisions

- **No custom cryptography.** All primitives and the file format come from
  [typage](https://github.com/FiloSottile/typage), the reference TypeScript implementation of [age](https://age-encryption.org).
  3ncrypted only adds UI, key storage and tolerant parsing of messages that passed through messengers.
- **Standard formats.** Messages, files and backups are plain age files. Keys are standard age keys. You can always
  leave 3ncrypted and keep using your key with the `age` CLI.
- **Safety numbers** are derived from both public keys (sorted, SHA-256 iterated 1024 times, 12 groups of 5 digits),
  similar to Signal's safety numbers. Both parties see the same number.
- **Local storage layout** (`localStorage` in the browser / app webview):
  - `3ncrypted.v1.vault` – display name, public key, private key encrypted with the passphrase (armored age, scrypt)
  - `3ncrypted.v1.contacts` – contact list encrypted to your own public key
  - `3ncrypted.v1.settings` – language, auto-lock, encrypt-to-self (not sensitive)
- **Decrypted content is only kept in memory** and dropped when the app locks (manually or after inactivity).

## Status

This is an MVP. It has automated unit, interoperability and end-to-end tests, but **no independent security audit**.
