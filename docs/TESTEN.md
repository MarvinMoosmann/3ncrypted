# 3ncrypted testen (MacBook M3 + Windows)

Ziel: Auf beiden Geräten je einen Schlüssel anlegen, Schlüssel tauschen, Nachrichten und eine Datei hin und her
schicken. Dauer: ca. 15 Minuten.

## 1. Downloads holen

Alle Builds entstehen automatisch bei jedem Push (GitHub Actions).

1. Repo auf GitHub öffnen → Tab **Actions**.
2. Workflow **Desktop builds** → neuesten grünen Lauf öffnen → ganz unten **Artifacts**:
   - `3ncrypted-macos-universal` → enthält die `.dmg`
   - `3ncrypted-windows-x64` → enthält Installer `.exe` (und `.msi`)
3. Workflow **CI** → neuester grüner Lauf → Artifact `3ncrypted-single-file-html` → `3ncrypted.html`
   (läuft in jedem Browser, auch offline, ohne Installation).

> Artifacts sind ZIP-Dateien – erst entpacken.

## 2. macOS (M3)

1. `.dmg` öffnen → 3ncrypted in **Programme** ziehen.
2. Erster Start: Die App ist **nicht signiert** (kostet 99 $/Jahr bei Apple). Deshalb:
   - Rechtsklick auf die App → **Öffnen** → **Öffnen**.
   - Falls macOS sagt, die App sei „beschädigt“ oder lässt sich gar nicht öffnen: Terminal öffnen und
     `xattr -cr /Applications/3ncrypted.app` ausführen, dann normal starten.
   - Alternativ: Systemeinstellungen → Datenschutz & Sicherheit → ganz unten **Dennoch öffnen**.

## 3. Windows

1. `3ncrypted_0.1.0_x64-setup.exe` ausführen.
2. SmartScreen warnt (unsigniert): **Weitere Informationen → Trotzdem ausführen**.
3. Installiert sich nur für deinen Benutzer, keine Admin-Rechte nötig.

## 4. Testablauf

| #   | Mac                                                                  | Windows                                                       | Erwartung                                                            |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | „Neuen Schlüssel erstellen“, Name `Marvin-Mac`                       | dasselbe mit `Marvin-Win`                                     | Landet auf „Mein Schlüssel“, Hinweis auf Backup                      |
| 2   | „Einladung kopieren“ → dir selbst per WhatsApp/Mail/Discord schicken | Einladung vom Mac im Messenger kopieren → Kontakte → einfügen | Name wird automatisch erkannt → „Hinzufügen“                         |
| 3   | dasselbe umgekehrt                                                   |                                                               | Beide haben sich als Kontakt                                         |
| 4   | Kontakte → Verifizieren                                              | Kontakte → Verifizieren                                       | **Gleiche 60-stellige Nummer** auf beiden Geräten → „Stimmt überein“ |
| 5   | Verschlüsseln → Kontakt wählen → Text → Verschlüsseln                |                                                               | Wird automatisch kopiert → im Messenger senden                       |
| 6   |                                                                      | Nachricht im Messenger kopieren → Entschlüsseln → einfügen    | Klartext erscheint sofort                                            |
| 7   | Datei (z. B. Foto) verschlüsseln → `.age` per Mail/Cloud             |                                                               |                                                                      |
| 8   |                                                                      | `.age` unter Entschlüsseln → Datei ablegen                    | Speichern-Dialog, Datei identisch                                    |
| 9   | Sperren → falsches Passwort → richtiges                              |                                                               | Fehlermeldung, dann wieder entsperrt inkl. Kontakte                  |
| 10  | Einstellungen → Backup exportieren                                   |                                                               | `.age`-Datei wird gespeichert                                        |
| 11  | Discord: Nachricht > 2000 Zeichen?                                   |                                                               | Warnung „zu lang für Discord“                                        |

**Messenger-Härtetest:** Schick die verschlüsselte Nachricht über WhatsApp, Discord, Telegram und Mail (auch als
weitergeleitete/zitierte Nachricht). 3ncrypted sollte sie trotzdem entschlüsseln – Zeilenumbrüche, Leerzeichen,
`>`-Zitatzeichen und „smarte“ Bindestriche werden toleriert. Wenn etwas **nicht** klappt: Screenshot + welcher
Messenger → Issue anlegen.

## 5. Bekannte Einschränkungen im MVP

- Apps sind **nicht signiert** → Warnungen beim ersten Start (siehe oben).
- Keine Mobile-App (Android/iOS) – am Handy geht vorerst nur die Web-Version bzw. die HTML-Datei.
- Absender wird nicht kryptografisch bestätigt (siehe SECURITY.md).
- Web-Version unter `marvinmoosmann.github.io/3ncrypted` gibt es erst, wenn GitHub Pages aktiviert und `main` aktualisiert ist.

## 6. Mit dem age-CLI gegenprüfen (optional, für Nerds)

```sh
brew install age          # macOS
# Schlüssel: Einstellungen → Backup exportieren, dann:
age -d 3ncrypted-backup-*.age   # Passphrase eingeben → JSON mit "identity": "AGE-SECRET-KEY-1…"
```

Damit lässt sich jede 3ncrypted-Nachricht auch ohne die App entschlüsseln – kein Lock-in.
