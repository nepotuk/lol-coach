# Gankmaster: private Daten

Dieses Repo ist privat und bleibt es. Der App-Code liegt in `lol-coach`.

| Ordner | Inhalt | Wer schreibt |
|---|---|---|
| `spiele/` | ein Spiel pro Datei | Action, App (von Hand) |
| `notizen/`, `ziele/`, `lernen/`, `einstellungen/` | je eine Datei pro Eintrag | App |
| `meta/`, `konter/` | Zahlen aus der Riot-API, Champion-Texte aus Data Dragon | Action |
| `rang/`, `status/`, `ki/`, `entwuerfe/`, `widget.json` | Rang, Ladestand, Erklärungen, Foto-Entwürfe | Action |
| `inbox/` | Aufträge der App. Jeder Push hier startet die Action | App |
| `werkzeug/` | gebündelter Code aus `lol-coach`, nicht von Hand ändern | `npm run paket` |

Der Zweig `sammler` enthält nur den Zählstand der Konter-Daten.

**Schlüssel** nur unter Settings → Secrets and variables → Actions: `RIOT_API_KEY`, optional `ANTHROPIC_API_KEY`.

Gankmaster isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
