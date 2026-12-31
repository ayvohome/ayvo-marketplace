# Ayvo Marketplace 1.1

Store für Add-ons zum Ayvo-Gerät, mit eigenem Admin-Panel (`/admin`). Das zentrale Ayvo-Admin-Panel greift auf dieselben Daten zu, darum ist beides immer gleich.

## Aufbau
- `src/app.js` Routen, `src/seiten.js` Seiten, `src/addons.js` Felder, Kategorien und Rechte
- `src/zip.js` Prüfung der Pakete, `src/auth.js` Login, zweiter Faktor, Unterschrift
- `src/speicher.js` verschlüsselte Daten (Vercel Blob oder `data/`), `src/zentrale.js` Brücke zum zentralen Panel
- `public/` CSS und JS, kein Build
- `addons/` Quellcode der mitgelieferten Add-ons, `pakete/` die fertigen ZIPs, Symbole und Bilder daraus, `src/startpaket.js` trägt sie ein

## Paket
ZIP bis 4 MB, entpackt bis 40 MB, höchstens 500 Dateien. Erlaubt: Web-Dateien, Python, Texte, Bilder, Schriften, Töne. Freiwillig `ayvo-addon.json` mit `{ "version": "1.0", "rechte": ["geraete_lesen"] }`.
Nicht erlaubt: Programme, Archive im Archiv, Verknüpfungen, versteckte Dateien, Verschlüsselung. Die Prüfung ist kein Virenscanner: Hinweise wie `eval` bitte selbst ansehen.

## Mitgelieferte Add-ons
30 Add-ons in acht Kategorien sind dabei. Beim ersten Aufruf nach einem Update trägt der Server sie von allein ein und unterschreibt sie mit seinem eigenen Schlüssel. Was im Admin gelöscht wurde, kommt nicht wieder. Eigene Texte, Bilder und höhere Versionen bleiben.

Eins ändern oder dazubauen:
1. Code unter `addons/<name>/` (`app.js`, `stil.css`), gemeinsame Teile in `addons/_teile/`
2. Eintrag in `addons/katalog.js`, bei Änderungen `version` erhöhen und `neu` schreiben
3. `node scripts/bilder-bauen.js` für die Symbole (braucht Playwright), dann `node scripts/pakete-bauen.js`
4. `node scripts/pakete-bauen.js --pruefen` meldet, wenn Code und Pakete nicht zusammenpassen

Daten aus dem Internet: Wetter, Regenradar und Warnungen vom Deutschen Wetterdienst über Bright Sky, Ortssuche von Open-Meteo, Strommarkt von SMARD (Bundesnetzagentur). Alles nur für Deutschland. Der QR-Code nutzt `qrcode-generator` von Kazuhiko Arase (MIT).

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
- `DOMAIN=marketplace.ayvo-home.eu` für die Adressen in der API (ohne Angabe gilt genau diese)
- `HTTPS_AN=1`, damit das Login-Cookie nur über HTTPS geschickt wird
- `PROXY_AN=1`, wenn genau ein Proxy davor steht und `X-Forwarded-For` setzt. Ohne das zählen alle Besucher als einer und sperren sich gegenseitig aus. Ohne Proxy weglassen.
- `DATA_DIR` auf einen Ordner, der Updates übersteht. Sonst sind Add-ons und Einstellungen nach jedem Update weg.

Der Server startet mit eigenen, leeren Daten. Was auf Vercel hochgeladen wurde, kommt nicht von allein mit. Geheimnisse nie ins Repository, es ist öffentlich.

## Starten und prüfen
`npm install`, `npm start` (http://localhost:8099), `npm run check`, `npm test`
