/* Ayvo Marketplace, Admin-Panel. Jeder Text wird vor dem Einsetzen entschärft (esc). */
(function () {
  'use strict';
  var W = document.documentElement, hell = 'dark'; try { hell = localStorage.getItem('ayvo.theme') || 'dark'; } catch (e) { } W.setAttribute('data-theme', hell === 'light' ? 'light' : 'dark');
  var D = null, seite = 'addons', offen = null, geaendert = false, app;
  var STATUS = { live: 'Live', entwurf: 'Entwurf', versteckt: 'Versteckt' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (D.icons[n] || D.icons.puzzle) + '</svg>'; };
  var bild = function (n) { return '/api/admin/bild/' + esc(n.slice(5)); };
  var kachel = function (a) { return a.icon ? '<img class="kachel" alt="" src="' + bild(a.icon) + '">' : '<span class="kachel f-' + esc(a.farbe) + '">' + ic(a.symbol) + '</span>'; };
  var zeit = function (s) { return new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); };

  function api(m, weg, body) {
    var roh = body instanceof Blob;
    return fetch('/api/admin/' + weg, { method: m, credentials: 'same-origin', headers: m === 'GET' ? {} : { 'x-ayvo': '1', 'Content-Type': 'application/octet-stream' }, body: m === 'GET' ? undefined : roh ? body : JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return { error: r.status === 413 ? 'Die Datei ist zu groß.' : 'Der Server antwortet gerade nicht.' }; }).then(function (o) { if (r.status === 401 && weg !== 'login' && D) { D = null; login('Bitte neu anmelden.'); } if (!o.ok) throw new Error(o.error || 'Fehler'); return o; }); });
  }
  var tt; function toast(t, schlecht) { var e = $('.toast') || document.body.appendChild(document.createElement('div')); e.className = 'toast' + (schlecht ? ' schlecht' : ''); e.setAttribute('role', 'status'); e.textContent = t; clearTimeout(tt); tt = setTimeout(function () { e.remove(); }, schlecht ? 6000 : 2800); }
  var fehler = function (e) { toast(e.message, true); };
  function frage(titel, text, ja) {
    return new Promise(function (ok) {
      var d = document.createElement('dialog'); d.innerHTML = '<h2>' + esc(titel) + '</h2><p>' + esc(text) + '</p><form method="dialog" class="reihe"><button class="knopf klein zweit" value="">Abbrechen</button><button class="knopf klein rot" value="ja">' + esc(ja) + '</button></form>';
      document.body.appendChild(d); d.onclose = function () { ok(d.returnValue === 'ja'); d.remove(); }; d.showModal();
    });
  }
  function warte(k, p) { k.disabled = true; return p.catch(fehler).then(function () { k.disabled = false; }); }
  function ersetze(a) { var i = D.addons.findIndex(function (x) { return x.id === a.id; }); if (a.empfohlen) D.addons.forEach(function (x) { x.empfohlen = false; }); i < 0 ? D.addons.unshift(a) : D.addons[i] = a; }

  function login(text) {
    app.innerHTML = '<div class="login"><form><img src="/geist.svg" alt="" width="84" height="84"><h1>Marketplace Admin</h1><p>' + esc(text || 'Melde dich mit dem Ayvo-Passwort an.') + '</p><label class="feld">Passwort<input type="password" name="pw" autocomplete="current-password" required maxlength="200"></label><label class="feld" hidden id="cf">Code aus deiner App<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label><p class="fehler" role="alert"></p><button class="knopf">Anmelden</button><a class="zurueck" href="/">Zum Marketplace</a></form></div>';
    var f = $('form', app); f.pw.focus();
    f.onsubmit = function (e) {
      e.preventDefault(); var k = $('button', f); k.disabled = true;
      api('POST', 'login', { passwort: f.pw.value, code: f.code.value }).then(function (o) { if (o.code) { $('#cf').hidden = false; f.code.focus(); k.disabled = false; } else lade(); }).catch(function (x) { $('.fehler', f).textContent = x.message; k.disabled = false; });
    };
  }
  function lade() { return api('GET', 'daten').then(function (o) { D = o; zeige(); }).catch(function (e) { if (!D) login(e.message === 'Bitte anmelden.' ? '' : e.message); }); }

  function gehe(s, id) { var los = function () { geaendert = false; seite = s; offen = id || null; zeige(); scrollTo(0, 0); }; if (!geaendert) return los(); frage('Nicht gespeichert', 'Deine Änderungen gehen verloren.', 'Verwerfen').then(function (j) { if (j) los(); }); }
  function zeige() {
    var tabs = [['addons', 'Add-ons'], ['einstellungen', 'Einstellungen'], ['sicherheit', 'Sicherheit'], ['protokoll', 'Protokoll']];
    app.innerHTML = '<div class="rahmen"><nav class="leiste" aria-label="Admin"><a class="marke" href="/" target="_blank" rel="noopener"><img src="/geist.svg" alt="" width="32" height="32"><b>AYVO</b><span>Admin</span></a>' + tabs.map(function (t) { return '<button data-s="' + t[0] + '"' + (t[0] === seite ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '<button class="ab" id="ab">Abmelden</button></nav><main id="m"></main></div>';
    $$('[data-s]').forEach(function (b) { b.onclick = function () { gehe(b.dataset.s); }; });
    $('#ab').onclick = function () { api('POST', 'logout').then(function () { D = null; login('Du bist abgemeldet.'); }).catch(fehler); };
    ({ addons: offen ? bearbeite : liste, einstellungen: einstellungen, sicherheit: sicherheit, protokoll: protokoll })[seite]($('#m'));
  }

  function liste(m) {
    var bsp = D.addons.some(function (a) { return a.beispiel && !a.versionen.length; });
    m.innerHTML = '<div class="oben"><div><h1>Add-ons</h1><p>' + D.addons.length + ' insgesamt, ' + D.addons.filter(function (a) { return a.status === 'live'; }).length + ' live</p></div>' + (bsp ? '<button class="knopf klein zweit" id="bsp">Beispiele löschen</button>' : '') + '<button class="knopf klein" id="neu">Neues Add-on</button></div>' +
      (D.addons.length ? '<div class="zeilen">' + D.addons.map(function (a) { return '<button class="zeile" data-id="' + esc(a.id) + '">' + kachel(a) + '<span><b>' + esc(a.name) + '</b><small>' + (a.versionen[0] ? 'Version ' + esc(a.versionen[0].version) + ', ' + a.downloads + ' Mal geladen' : a.beispiel ? 'Beispiel ohne Paket' : 'Noch kein Paket') + '</small></span><span class="marke-s s-' + esc(a.status) + '">' + STATUS[a.status] + '</span></button>'; }).join('') + '</div>' : '<p class="nichts">Noch nichts da. Leg dein erstes Add-on an.</p>');
    $$('.zeile', m).forEach(function (b) { b.onclick = function () { gehe('addons', b.dataset.id); }; });
    if (bsp) $('#bsp').onclick = function () { frage('Beispiele löschen?', 'Alle Beispiele ohne Paket verschwinden aus dem Marketplace.', 'Löschen').then(function (j) { if (j) api('DELETE', 'beispiele').then(lade).catch(fehler); }); };
    $('#neu').onclick = function () {
      var d = document.createElement('dialog'); d.innerHTML = '<h2>Neues Add-on</h2><form><label class="feld">Name<input name="n" maxlength="40" required></label><br><div class="reihe"><button type="button" class="knopf klein zweit">Abbrechen</button><button class="knopf klein">Anlegen</button></div></form>'; document.body.appendChild(d);
      d.onclose = function () { d.remove(); }; $('[type=button]', d).onclick = function () { d.close(); };
      $('form', d).onsubmit = function (e) { e.preventDefault(); warte($('.knopf:not(.zweit)', d), api('POST', 'addons', { name: e.target.n.value }).then(function (o) { ersetze(o.addon); d.close(); gehe('addons', o.addon.id); })); }; d.showModal();
    };
  }

  /* Bild im Browser verkleinern. Dabei fallen auch versteckte Angaben wie der Aufnahmeort weg. */
  function verkleinere(datei, max, quadrat) {
    return createImageBitmap(datei).then(function (b) {
      var c = document.createElement('canvas'), q = Math.min(b.width, b.height), w = quadrat ? q : b.width, h = quadrat ? q : b.height, f = Math.min(1, max / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * f)); c.height = Math.max(1, Math.round(h * f)); c.getContext('2d').drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, c.width, c.height);
      return new Promise(function (ok, nein) { c.toBlob(function (x) { x ? ok(x) : nein(new Error('Das Bild lässt sich nicht lesen.')); }, 'image/webp', .86); });
    }, function () { throw new Error('Das Bild lässt sich nicht lesen.'); });
  }

  function bearbeite(m) {
    var a = D.addons.find(function (x) { return x.id === offen; }); if (!a) return gehe('addons');
    var v = a.versionen, naechste = v[0] ? v[0].version.replace(/\d+$/, function (z) { return +z + 1; }) : '1.0';
    var radio = function (name, werte, wert, inhalt) { return '<div class="wahl">' + werte.map(function (w) { return '<label><input type="radio" name="' + name + '" value="' + esc(w) + '" aria-label="' + esc(w) + '"' + (w === wert ? ' checked' : '') + '>' + inhalt(w) + '</label>'; }).join('') + '</div>'; };
    m.innerHTML = '<a class="zurueck" href="#" id="zur">' + ic('zurueck') + 'Alle Add-ons</a><div class="oben">' + kachel(a) + '<div><h1>' + esc(a.name) + '</h1><p>' + STATUS[a.status] + '</p></div>' + (a.status === 'live' ? '<a class="knopf klein zweit" target="_blank" rel="noopener" href="/addon/' + esc(a.slug) + '">Ansehen</a><button class="knopf klein zweit" id="weg">Verstecken</button>' : '<button class="knopf klein" id="live">Live schalten</button>') + '</div><div class="spalten"><form class="kasten" id="f"><h2>Angaben</h2>' +
      '<label class="feld">Name<input name="name" maxlength="40" required value="' + esc(a.name) + '"></label><label class="feld">Kurz gesagt<input name="kurz" maxlength="80" value="' + esc(a.kurz) + '"><small>Ein Satz, steht auf der Karte.</small></label><label class="feld">Beschreibung<textarea name="text" maxlength="5000">' + esc(a.text) + '</textarea></label>' +
      '<div class="paar"><label class="feld">Kategorie<select name="kategorie">' + Object.keys(D.kategorien).map(function (k) { return '<option value="' + esc(k) + '"' + (k === a.kategorie ? ' selected' : '') + '>' + esc(D.kategorien[k]) + '</option>'; }).join('') + '</select></label><label class="feld">Entwickler<input name="entwickler" maxlength="40" value="' + esc(a.entwickler) + '"></label></div>' +
      '<div class="feld">Farbe' + radio('farbe', D.farben, a.farbe, function (w) { return '<span class="kachel f-' + esc(w) + '"></span>'; }) + '</div><div class="feld">Symbol' + radio('symbol', D.symbole, a.symbol, function (w) { return '<span class="kachel sym">' + ic(w) + '</span>'; }) + '</div>' +
      '<div class="feld">Das darf es' + Object.keys(D.rechte).map(function (r) { return '<label class="haken"><input type="checkbox" name="rechte" value="' + esc(r) + '"' + (a.rechte.indexOf(r) >= 0 ? ' checked' : '') + '>' + esc(D.rechte[r]) + '</label>'; }).join('') + '</div><label class="haken"><input type="checkbox" name="empfohlen"' + (a.empfohlen ? ' checked' : '') + '>Oben auf der Startseite zeigen</label><div class="reihe"><button class="knopf klein">Speichern</button></div></form>' +
      '<div class="stapel"><form class="kasten" id="up"><h2>Paket hochladen</h2><p>Eine ZIP-Datei bis 4 MB. Sie wird vor dem Speichern untersucht.</p><label class="feld">ZIP-Datei<input type="file" name="zip" accept=".zip" required></label><label class="feld">Version<input name="version" required maxlength="14" value="' + esc(naechste) + '"></label><label class="feld">Was ist neu?<textarea name="neu" maxlength="1000"></textarea></label><p class="fehler" role="alert"></p><div class="reihe"><button class="knopf klein">Prüfen und hochladen</button></div>' +
      (v.length ? '<div>' + v.map(function (x) { return '<div class="version"><div><b>' + esc(x.version) + '</b><small>' + zeit(x.am) + ', ' + x.anzahl + (x.anzahl === 1 ? ' Datei, ' : ' Dateien, ') + Math.ceil(x.groesse / 1000) + ' KB</small>' + (x.hinweise.length ? '<small class="warn">Bitte ansehen: ' + esc(x.hinweise.join(', ')) + '</small>' : '') + '</div><a class="link" href="/api/admin/addons/' + esc(a.id) + '/datei/' + esc(x.version) + '">Laden</a><button type="button" class="link" data-vweg="' + esc(x.version) + '">Löschen</button></div>'; }).join('') + '</div>' : '') + '</form>' +
      '<div class="kasten"><h2>Bilder</h2><label class="feld">Eigenes Icon<input type="file" id="icon" accept="image/png,image/jpeg,image/webp"><small>Wird quadratisch zugeschnitten.</small></label>' + (a.icon ? '<button class="link" id="iweg">Icon entfernen</button>' : '') + '<label class="feld">Screenshots<input type="file" id="shot" accept="image/png,image/jpeg,image/webp" multiple><small>Höchstens 6.</small></label>' + (a.bilder.length ? '<div class="vorschau">' + a.bilder.map(function (b, i) { return '<div><img alt="Screenshot ' + (i + 1) + '" src="' + bild(b) + '"><button class="link" data-bweg="' + esc(b.slice(5)) + '">Entfernen</button></div>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="kasten"><h2>Löschen</h2><p>Entfernt das Add-on mit allen Versionen für immer.</p><div class="reihe"><button class="knopf klein rot" id="del">Add-on löschen</button></div></div></div></div>';
    var f = $('#f'), weg = 'addons/' + a.id, neu = function (t) { return function (o) { ersetze(o.addon); geaendert = false; zeige(); if (t) toast(t); }; };
    var angaben = function () { var o = { empfohlen: f.empfohlen.checked, rechte: $$('[name=rechte]:checked', f).map(function (x) { return x.value; }) }; ['name', 'kurz', 'text', 'kategorie', 'entwickler', 'farbe', 'symbol'].forEach(function (k) { o[k] = f[k].value; }); return o; };
    /* Erst offene Eingaben sichern, dann die Aktion, damit nichts verloren geht */
    var sichere = function () { return geaendert ? api('PATCH', weg, angaben()).then(function (o) { ersetze(o.addon); geaendert = false; }) : Promise.resolve(); };
    var status = function (s, t) { return function () { warte(this, api('PATCH', weg, Object.assign(angaben(), { status: s })).then(neu(t))); }; };
    f.oninput = function () { geaendert = true; }; f.onsubmit = function (e) { e.preventDefault(); warte($('.knopf', f), api('PATCH', weg, angaben()).then(neu('Gespeichert. In etwa einer Minute auf der Website.'))); };
    $('#zur').onclick = function (e) { e.preventDefault(); gehe('addons'); };
    if ($('#live')) $('#live').onclick = status('live', 'Ist live. In etwa einer Minute auf der Website.'); if ($('#weg')) $('#weg').onclick = status('versteckt', 'Ist versteckt.');
    var u = $('#up'); u.onsubmit = function (e) {
      e.preventDefault(); var z = u.zip.files[0], aus = $('.fehler', u); aus.textContent = ''; if (z.size > 4194304) { aus.textContent = 'Das Paket ist größer als 4 MB.'; return; }
      var k = $('.knopf', u); k.disabled = true; k.textContent = 'Wird geprüft';
      sichere().then(function () { return api('POST', weg + '/datei?version=' + encodeURIComponent(u.version.value.trim()) + '&neu=' + encodeURIComponent(u.neu.value), z); }).then(function (o) { neu(o.hinweise.length ? 'Hochgeladen. Bitte die Hinweise bei der Version ansehen.' : 'Geprüft und hochgeladen.')(o); }).catch(function (x) { aus.textContent = x.message; k.disabled = false; k.textContent = 'Prüfen und hochladen'; });
    };
    $$('[data-vweg]').forEach(function (b) { b.onclick = function () { frage('Version ' + b.dataset.vweg + ' löschen?', 'Das Paket wird für immer gelöscht.', 'Löschen').then(function (j) { if (j) sichere().then(function () { return api('DELETE', weg + '/datei/' + b.dataset.vweg); }).then(neu('Gelöscht.')).catch(fehler); }); }; });
    $('#icon').onchange = function () { var d = this.files[0]; if (d) warte(this, sichere().then(function () { return verkleinere(d, 384, true); }).then(function (b) { return api('PUT', weg + '/icon', b); }).then(neu('Icon gespeichert.'))); };
    $('#shot').onchange = function () { var l = [].slice.call(this.files), o; warte(this, l.reduce(function (p, d) { return p.then(function () { return verkleinere(d, 1600); }).then(function (b) { return api('POST', weg + '/bilder', b); }).then(function (r) { o = r; ersetze(r.addon); }); }, sichere()).then(function () { if (o) neu('Bilder gespeichert.')(o); })); };
    if ($('#iweg')) $('#iweg').onclick = function () { sichere().then(function () { return api('DELETE', weg + '/icon'); }).then(neu('Icon entfernt.')).catch(fehler); };
    $$('[data-bweg]').forEach(function (b) { b.onclick = function () { sichere().then(function () { return api('DELETE', weg + '/bilder/' + b.dataset.bweg); }).then(neu('Bild entfernt.')).catch(fehler); }; });
    $('#del').onclick = function () { frage(a.name + ' löschen?', 'Das kann man nicht rückgängig machen.', 'Für immer löschen').then(function (j) { if (j) api('DELETE', weg).then(function () { D.addons = D.addons.filter(function (x) { return x !== a && x.id !== a.id; }); geaendert = false; gehe('addons'); toast('Gelöscht.'); }).catch(fehler); }); };
  }

  function einstellungen(m) {
    var e = D.einstellungen;
    m.innerHTML = '<div class="oben"><div><h1>Einstellungen</h1></div></div><form class="kasten"><label class="feld">Überschrift auf der Startseite<input name="titel" maxlength="60" placeholder="Mach mehr aus Ayvo." value="' + esc(e.titel) + '"></label><label class="feld">Text darunter<textarea name="text" maxlength="200">' + esc(e.text) + '</textarea></label><label class="feld">Hinweis ganz oben<input name="hinweis" maxlength="160" value="' + esc(e.hinweis) + '"><small>Leer lassen, wenn keiner da sein soll.</small></label><label class="haken"><input type="checkbox" name="wartung"' + (e.wartung ? ' checked' : '') + '>Wartung: Marketplace für alle sperren</label><div class="reihe"><button class="knopf klein">Speichern</button></div></form>';
    var f = $('form', m); f.oninput = function () { geaendert = true; };
    f.onsubmit = function (x) { x.preventDefault(); warte($('.knopf', f), api('PUT', 'einstellungen', { titel: f.titel.value, text: f.text.value, hinweis: f.hinweis.value, wartung: f.wartung.checked }).then(function (o) { D.einstellungen = o.einstellungen; geaendert = false; toast('Gespeichert. In etwa einer Minute auf der Website.'); })); };
  }

  function sicherheit(m) {
    var an = D.zweifaktor;
    m.innerHTML = '<div class="oben"><div><h1>Sicherheit</h1></div></div><div class="spalten"><form class="kasten" id="z"><h2>Zweiter Faktor ist ' + (an ? 'an' : 'aus') + '</h2><p>' + (an ? 'Zum Anmelden braucht man das Passwort und den Code aus deiner App.' : 'Mit dem zweiten Faktor reicht das Passwort allein nicht mehr. Du brauchst dafür eine App wie Google Authenticator oder die Passwörter-App auf dem iPhone.') + '</p><div id="neu"></div>' + (an ? '<label class="feld">Passwort<input type="password" name="pw" required autocomplete="current-password"></label><label class="feld">Code<input name="code" required inputmode="numeric" maxlength="7" autocomplete="one-time-code"></label><div class="reihe"><button class="knopf klein rot">Ausschalten</button></div>' : '<div class="reihe"><button type="button" class="knopf klein" id="los">Einrichten</button></div>') + '</form>' +
      '<div class="stapel"><div class="kasten"><h2>Alle Geräte abmelden</h2><p>Hilft, wenn du dich irgendwo angemeldet und es vergessen hast.</p><div class="reihe"><button class="knopf klein zweit" id="alle">Alle abmelden</button></div></div><div class="kasten"><h2>Zentrales Admin-Panel</h2><p>' + (D.zentrale ? 'Verbunden. Änderungen dort und hier sind immer gleich.' : 'Noch nicht verbunden.') + '</p></div></div></div>';
    var z = $('#z'), geheim = '';
    $('#alle').onclick = function () { api('POST', 'alle-abmelden').then(function () { D = null; login('Alle Geräte sind abgemeldet.'); }).catch(fehler); };
    if (!an) $('#los').onclick = function () {
      warte(this, api('POST', 'zweifaktor/neu').then(function (o) {
        geheim = o.geheim; $('#los').parentNode.remove(); var link = 'otpauth://totp/Ayvo%20Marketplace?secret=' + encodeURIComponent(o.schluessel) + '&issuer=Ayvo';
        $('#neu').innerHTML = '<div class="kasten"><p>1. Diesen Schlüssel in der App eingeben, oder am Handy <a href="' + link + '">direkt öffnen</a>.</p><code>' + esc(o.schluessel.replace(/(.{4})/g, '$1 ')) + '</code><p>2. Schreib dir den Schlüssel auf. Ohne ihn kommst du nach einem Handywechsel nicht mehr rein.</p><label class="feld">Passwort<input type="password" name="pw" required autocomplete="current-password"></label><label class="feld">Code aus der App<input name="code" required inputmode="numeric" maxlength="7" autocomplete="one-time-code"></label><div class="reihe"><button class="knopf klein">Einschalten</button></div></div>';
      }));
    };
    z.onsubmit = function (e) { e.preventDefault(); if (!an && !geheim) return; warte($('button:not([type=button])', z), api(an ? 'DELETE' : 'POST', 'zweifaktor', { passwort: z.pw.value, code: z.code.value, geheim: geheim }).then(function () { D.zweifaktor = !an; zeige(); toast(an ? 'Zweiter Faktor ist aus.' : 'Zweiter Faktor ist an.'); })); };
  }
  function protokoll(m) { m.innerHTML = '<div class="oben"><div><h1>Protokoll</h1><p>Wer wann was gemacht hat</p></div></div><ul class="log">' + D.log.map(function (l) { return '<li><time>' + zeit(l.am) + '</time><span>' + esc(l.was) + '</span><small>' + esc(l.wer) + '</small></li>'; }).join('') + '</ul>'; api('GET', 'daten').then(function (o) { var alt = JSON.stringify(D.log); D = o; if (seite === 'protokoll' && JSON.stringify(o.log) !== alt) zeige(); }).catch(fehler); }

  document.addEventListener('DOMContentLoaded', function () { app = document.getElementById('app'); lade(); });
  window.addEventListener('beforeunload', function (e) { if (geaendert) e.preventDefault(); });
})();
