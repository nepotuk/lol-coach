# Gankmaster

Private Lern-App für League of Legends: Analyse **nach** dem Spiel, Ziele, Meta-Übersicht und Konter-Trainer. Hier liegt nur der App-Code. Spiele, Notizen und Schlüssel liegen in einem getrennten, privaten Repo.

- `src/kern` Regeln, Ziele, Konter, Trainer (ohne Oberfläche, voll getestet)
- `src/abgleich` Abgleich mehrerer Geräte über die GitHub-API, auch offline
- `src/ui` Oberfläche. Alle Farben, Schriften und Formen: `src/ui/stil/token.css` und `designs.css`
- `aktion` Skripte der GitHub Actions, `vorlage-daten` Vorlage fürs private Repo
- `public/scriptable` iPhone-Skript mit Widget und Kamera

`npm test` · `npm run dev` · `npm run build` · `npm run paket` (bündelt die Action-Skripte ins Daten-Repo nebenan)

Browser-Prüfungen gegen `npx vite preview`: `node tests/browser/ansichten.mjs ios hell`

Gankmaster isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Cockpit für den Mac

`cockpit/` enthält eine kleine Mac-App um dieselbe Oberfläche. Bauen mit `cockpit/app/bauen.sh`, sie landet in `~/Applications`. Der Server darin ist nur auf diesem Mac und nur für dieses Fenster erreichbar. Er nutzt die Anmeldung von `gh` und reicht nur Anfragen an das eigene Daten-Repo weiter.
