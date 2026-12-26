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
- `AYVO_PANEL_KEY` öffentlicher Schlüssel des zentralen Panels (leer = Brücke aus)
- `ZWEIFAKTOR_AUS=1` Notausgang, wenn das Handy mit den Codes weg ist
- `BLOB_READ_WRITE_TOKEN` setzt Vercel

## Starten und prüfen
`npm install`, `npm start` (http://localhost:8099), `npm run check`, `npm test`
