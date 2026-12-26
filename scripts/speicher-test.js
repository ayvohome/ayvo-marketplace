'use strict';
/* Beim ersten Bauen: prüft, ob der echte Speicher neu anlegen und überschreiben kann. Ändert keine Inhalte. */
const S = require('../src/speicher');
(async () => {
  const notiz = was => S.aendere(d => { d.log.push({ am: new Date().toISOString(), wer: 'system', was }); });
  await notiz('Speicher geprüft, Schritt 1'); await notiz('Speicher geprüft, Schritt 2');
  const d = await S.hole(true); if (d.log.at(-1).was !== 'Speicher geprüft, Schritt 2') throw new Error('Stand passt nicht');
  console.log('[speicher-test] OK, Add-ons: ' + d.addons.length + ', Einträge im Protokoll: ' + d.log.length);
})().catch(e => { console.error('[speicher-test] FEHLER', e.name, e.message); process.exit(1); });
