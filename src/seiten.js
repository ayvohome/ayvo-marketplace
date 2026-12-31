'use strict';
/* Baut die Seiten auf dem Server. Jeder Text geht durch esc(). Kein Inline-CSS, kein Inline-JS. */
const { icon } = require('./icons'), { KATEGORIEN, RECHTE } = require('./addons'), V = require('../package.json').version;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const absaetze = s => esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
const mb = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(1).replace('.', ',') + ' MB';
const tag = s => new Date(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
const kachel = (a, k = '') => a.icon ? `<img class="kachel zeichen ${k}" src="/bild/${a.icon.slice(5)}" alt="" width="128" height="128" loading="lazy">` : `<span class="kachel f-${a.farbe} ${k}">${icon(a.symbol)}</span>`;

const seite = (titel, text, inhalt, { skript = 'store', klasse = '', bots = true } = {}) => `<!doctype html>
<html lang="de" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titel)}</title><meta name="description" content="${esc(text)}">${bots ? '' : '<meta name="robots" content="noindex, nofollow">'}
<meta property="og:title" content="${esc(titel)}"><meta property="og:description" content="${esc(text)}"><meta name="theme-color" content="#000000">
<link rel="icon" href="/geist.svg" type="image/svg+xml"><link rel="stylesheet" href="/store.css?v=${V}">${skript === 'admin' ? `<link rel="stylesheet" href="/admin.css?v=${V}">` : ''}
<script src="/${skript}.js?v=${V}"></script></head><body class="${klasse}">${inhalt}</body></html>`;

const kopf = () => `<a class="skip" href="#inhalt">Zum Inhalt</a><header class="kopf"><div class="kopf-in"><a class="marke" href="/"><img src="/geist.svg" alt="" width="34" height="34"><b>AYVO</b><span>Marketplace</span></a>
<nav aria-label="Hauptmenü"><a href="/#entdecken">Entdecken</a><a href="/#sicherheit">Sicherheit</a><a href="https://ayvo-home.eu">Ayvo</a></nav>
<button class="rund" type="button" data-hell aria-label="Hell oder dunkel">${icon('sonne')}</button></div></header>`;
const fuss = () => `<footer class="fuss"><div class="fuss-in"><div class="fuss-reihe"><p>Add-ons für dein Zuhause mit Ayvo.</p><div><a href="https://ayvo-home.eu">Website</a><a href="https://shop.ayvo-home.eu">Shop</a><a href="https://ayvo-home.eu/impressum">Impressum</a><a href="https://ayvo-home.eu/datenschutz">Datenschutz</a><a href="/admin" rel="nofollow">Team-Login</a></div></div><p class="riesig" aria-hidden="true">AYVO</p></div></footer>`;

const karte = a => `<a class="karte" href="/addon/${a.slug}" data-karte data-k="${a.kategorie}" data-t="${esc((a.name + ' ' + a.kurz + ' ' + a.entwickler + ' ' + KATEGORIEN[a.kategorie]).toLowerCase())}">${kachel(a)}<span class="karte-text"><b>${esc(a.name)}</b><span>${esc(a.kurz)}</span></span><span class="holen${a.versionen.length ? '' : ' leise'}">${a.versionen.length ? 'Ansehen' : a.beispiel ? 'Beispiel' : 'Bald'}</span></a>`;

function start(d) {
  const live = d.addons.filter(a => a.status === 'live'), e = d.einstellungen, top = live.find(a => a.empfohlen) || live[0], da = Object.keys(KATEGORIEN).filter(k => live.some(a => a.kategorie === k));
  const liste = [...live].sort((x, y) => !!y.versionen.length - !!x.versionen.length || y.geaendert.localeCompare(x.geaendert));
  return seite(e.titel ? `${e.titel} | Ayvo Marketplace` : 'Ayvo Marketplace | Add-ons für dein Zuhause', e.text || 'Add-ons für Ayvo entdecken und laden.', `${e.hinweis ? `<p class="hinweis">${esc(e.hinweis)}</p>` : ''}${kopf()}<main id="inhalt">
<section class="held"><div class="held-in"><div><h1>${esc(e.titel || 'Mach mehr aus Ayvo.')}</h1><p>${esc(e.text || 'Kleine Erweiterungen für Licht, Klima, Energie und Alltag. Aussuchen, laden, fertig.')}</p>
<label class="suche">${icon('suche')}<input type="search" id="suche" placeholder="Add-ons suchen" aria-label="Add-ons suchen" autocomplete="off" maxlength="60"></label></div>
${top ? `<a class="top" href="/addon/${top.slug}"><small>Empfohlen</small>${kachel(top, 'gross')}<b>${esc(top.name)}</b><span>${esc(top.kurz)}</span></a>` : ''}<img class="held-geist" src="/geist.svg" alt="" width="150" height="150"></div></section>
<section class="teil" id="entdecken"><h2>Entdecken</h2>${live.length ? `<p class="unter">${live.length === 1 ? 'Ein Add-on' : `${live.length} Add-ons`} für dein Ayvo-Gerät.</p>` : ''}${live.length ? `<div class="chips" role="group" aria-label="Kategorien"><button type="button" aria-pressed="true" data-kat="">Alle</button>${da.map(k => `<button type="button" aria-pressed="false" data-kat="${k}">${KATEGORIEN[k]}</button>`).join('')}</div>
${da.map(k => `<section class="regal" data-regal="${k}" aria-labelledby="r-${k}"><h3 id="r-${k}">${KATEGORIEN[k]}</h3><div class="karten">${liste.filter(a => a.kategorie === k).map(karte).join('')}</div></section>`).join('')}<p class="nichts" id="nichts" role="status" hidden>Dazu gibt es noch kein Add-on.</p>` : '<p class="nichts">Die ersten Add-ons kommen bald.</p>'}</section>
<section class="teil" id="sicherheit"><h2>Geprüft, bevor es online geht</h2><div class="drei">
<article>${icon('schild')}<h3>Jedes Paket wird untersucht</h3><p>Programme, versteckte Dateien und beschädigte Pakete kommen gar nicht erst rein.</p></article>
<article>${icon('schloss')}<h3>Mit Unterschrift</h3><p>Jede Version ist digital unterschrieben. So lässt sich prüfen, dass niemand etwas verändert hat.</p></article>
<article>${icon('check')}<h3>Rechte auf einen Blick</h3><p>Du siehst vor dem Laden, was ein Add-on in deinem Zuhause darf.</p></article></div></section></main>${fuss()}`);
}

function addon(a) {
  const v = a.versionen[0];
  return seite(`${a.name} | Ayvo Marketplace`, a.kurz || a.name, `${kopf()}<main id="inhalt" class="detail"><a class="zurueck" href="/#entdecken">${icon('zurueck')}Alle Add-ons</a>
<div class="detail-kopf">${kachel(a, 'gross')}<div><h1>${esc(a.name)}</h1><p>${esc(a.kurz)}</p><p class="von">Von ${esc(a.entwickler)}</p></div>${v ? `<a class="knopf" href="/api/v1/addons/${a.slug}/download" download>${icon('laden')}Paket laden</a>` : `<span class="knopf aus">${a.beispiel ? 'Beispiel' : 'Kommt bald'}</span>`}</div>
${v ? `<p class="weg">${icon('puzzle')}<span><b>So kommt es auf dein Gerät:</b> Öffne auf dem Ayvo-Gerät die App Add-ons, such nach „${esc(a.name)}“ und tippe auf Laden.</span></p>` : ''}<dl class="daten"><div><dt>Kategorie</dt><dd>${KATEGORIEN[a.kategorie]}</dd></div>${v ? `<div><dt>Version</dt><dd>${v.version}</dd></div><div><dt>Größe</dt><dd>${mb(v.groesse)}</dd></div><div><dt>Geladen</dt><dd>${a.downloads.toLocaleString('de-DE')} Mal</dd></div>` : ''}</dl>
${a.bilder.length ? `<div class="bilder" tabindex="0" aria-label="Bilder">${a.bilder.map((b, i) => `<img src="/bild/${b.slice(5)}" alt="Bild ${i + 1} von ${esc(a.name)}" loading="lazy">`).join('')}</div>` : ''}
<div class="zwei"><section><h2>Über dieses Add-on</h2><div class="lang">${absaetze(a.text || a.kurz)}</div>${v?.neu ? `<h2>Neu in ${v.version}</h2><p class="wann">${tag(v.am)}</p><div class="lang">${absaetze(v.neu)}</div>` : ''}</section>
<aside><h2>Das darf es</h2>${a.rechte.length ? `<ul class="rechte">${a.rechte.map(r => `<li>${icon('check')}${RECHTE[r]}</li>`).join('')}</ul>` : '<p>Braucht keine besonderen Rechte.</p>'}
${v ? `<details><summary>Technische Angaben</summary><p>SHA-256</p><code>${v.sha256}</code><p>Unterschrift (Ed25519)</p><code>${v.unterschrift}</code><p><a href="/api/v1/schluessel">Öffentlicher Schlüssel</a></p></details>` : ''}</aside></div></main>${fuss()}`);
}
const meldung = (titel, text, knopf = true) => seite(titel + ' | Ayvo Marketplace', text, `<main id="inhalt" class="meldung"><img src="/geist.svg" alt="" width="120" height="120"><h1>${esc(titel)}</h1><p>${esc(text)}</p>${knopf ? '<a class="knopf" href="/">Zum Marketplace</a>' : '<a class="zurueck" href="/admin">Team-Login</a>'}</main>`, { bots: false });
const admin = () => seite('Admin | Ayvo Marketplace', 'Admin-Panel', '<div id="app"><p class="lade">Lädt</p></div><noscript>Bitte JavaScript einschalten.</noscript>', { skript: 'admin', klasse: 'p-admin', bots: false });
const weiter = () => '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/admin"><title>Einen Moment</title></head><body><p><a href="/admin">Weiter zum Admin-Panel</a></p></body></html>';
module.exports = { start, addon, meldung, admin, weiter };
