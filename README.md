# Ayvo Marketplace 1.0

Store für Add-ons zum Ayvo-Gerät, mit eigenem Admin-Panel (`/admin`). Das zentrale Ayvo-Admin-Panel greift auf dieselben Daten zu, darum ist beides immer gleich.

## Aufbau
- `src/app.js` Routen, `src/seiten.js` Seiten, `src/addons.js` Felder, Kategorien und Rechte
- `src/zip.js` Prüfung der Pakete, `src/auth.js` Login, zweiter Faktor, Unterschrift
- `src/speicher.js` verschlüsselte Daten (Vercel Blob oder `data/`), `src/zentrale.js` Brücke zum zentralen Panel
- `public/` CSS und JS, kein Build

## Paket
ZIP bis 4 MB, entpackt bis 40 MB, höchstens 500 Dateien. Erlaubt: Web-Dateien, Python, Texte, Bilder, Schriften, Töne. Freiwillig `ayvo-addon.json` mit `{ "version": "1.0", "rechte": ["geraete_lesen"] }`.
Nicht erlaubt: Programme, Archive im Archiv, Verknüpfungen, versteckte Dateien, Verschlüsselung. Die Prüfung ist kein Virenscanner: Hinweise wie `eval` bitte selbst ansehen.

## API für das Gerät
- `GET /api/v1/addons`, `GET /api/v1/addons/<slug>`, `GET /api/v1/addons/<slug>/download`
- `GET /api/v1/schluessel` öffentlicher Ed25519-Schlüssel. Unterschrieben ist (mit Zeilenumbruch verbunden): `ayvo-addon`, slug, version, sha256, groesse. Das Gerät sollte vor dem Installieren Prüfsumme und Unterschrift prüfen und den Schlüssel fest eingebaut haben.

## Variablen
- `APP_SECRET` nie ändern, sonst sind Daten und Unterschriften ungültig
- `ADMIN_PASSWORD_HASH` von `node scripts/passwort.js "Passwort"`
- `AYVO_PANEL_KEY` öffentliche Schlüssel weiterer Panels, mehrere mit Komma. Gilt zusätzlich zu `panel-schluessel.json`, dort steht das zentrale Ayvo-Panel. Jedes eingetragene Panel darf alles verwalten. Einen Zugang sperren: Schlüssel entfernen und neu starten.
- `ZWEIFAKTOR_AUS=1` Notausgang, wenn das Handy mit den Codes weg ist
- `BLOB_READ_WRITE_TOKEN` setzt Vercel

## Auf dem Ayvo-Server (marketplace.ayvo-home.eu)
Live bringen: auf `main` pushen, dann in der Server-Verwaltung beim System `marketplace.ayvo-home.eu` unter GitHub auf **Jetzt aktualisieren**. Gestartet wird mit `npm start`, der Port kommt aus `PORT`.

Vorher dort eintragen:
- `APP_SECRET` und `ADMIN_PASSWORD_HASH` (siehe oben), für ein weiteres Panel dessen Schlüssel als `AYVO_PANEL_KEY`
- `DOMAIN=marketplace.ayvo-home.eu` für die Download-Adressen in der API
- `HTTPS_AN=1`, damit das Login-Cookie nur über HTTPS geschickt wird
- `PROXY_AN=1`, wenn genau ein Proxy davor steht und `X-Forwarded-For` setzt. Ohne das zählen alle Besucher als einer und sperren sich gegenseitig aus. Ohne Proxy weglassen.
- `DATA_DIR` auf einen Ordner, der Updates übersteht. Sonst sind Add-ons und Einstellungen nach jedem Update weg.

Der Server startet mit eigenen, leeren Daten. Was auf Vercel hochgeladen wurde, kommt nicht von allein mit. Geheimnisse nie ins Repository, es ist öffentlich.

## Starten und prüfen
`npm install`, `npm start` (http://localhost:8099), `npm run check`, `npm test`
