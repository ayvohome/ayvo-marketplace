/* Gemeinsame Helfer der Ayvo-Add-ons. Der Packer legt diese Datei in jedes Paket. */
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const s = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const zahl = (n, st = 0) => (+n).toLocaleString('de-DE', { maximumFractionDigits: st });
const euro = n => (+n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const zwei = n => String(n).padStart(2, '0'), uhr = m => `${Math.floor(m / 60)}:${zwei(m % 60)}`, uhrVon = d => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const heute = (d = new Date()) => d.toLocaleDateString('sv'), klemm = (n, a, b) => Math.max(a, Math.min(b, n));
const tageZwischen = (a, b) => Math.round((Date.UTC(...teile(b)) - Date.UTC(...teile(a))) / 864e5), teile = t => { const [j, m, d] = t.split('-').map(Number); return [j, m - 1, d]; };
const datum = (t, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(...teile(t)).toLocaleDateString('de-DE', o);

let z = {}, fehler = '';
const merk = () => ayvo.schreib(z).catch(e => { fehler = e.message; });

/* Bausteine */
const wahl = (tu, liste, an, name = '') => `<div class="wahl" role="group" aria-label="${s(name)}">${liste.map(([w, n]) => `<button data-tu="${tu}" data-w="${s(w)}" aria-pressed="${w === an}" class="${w === an ? 'an' : ''}">${s(n)}</button>`).join('')}</div>`;
const schalter = (an, tu, name, w = '') => `<button class="schalt${an ? ' an' : ''}" role="switch" aria-checked="${!!an}" aria-label="${s(name)}" data-tu="${tu}" data-w="${s(w)}"><i></i></button>`;
const plusminus = (tu, wert, name, schritt = 1) => `<span class="plus"><button data-tu="${tu}" data-w="${-schritt}" aria-label="${s(name)} weniger">−</button><b>${wert}</b><button data-tu="${tu}" data-w="${schritt}" aria-label="${s(name)} mehr">+</button></span>`;
const leer = (titel, text = '', knopf = '') => `<div class="leer"><b>${titel}</b>${text ? `<p>${text}</p>` : ''}${knopf}</div>`;
const fehl = () => fehler ? `<p class="fehl" role="alert">${s(fehler)}</p>` : '';
const weg = (tu, w, name) => `<button class="weg" data-tu="${tu}" data-w="${s(w)}" aria-label="${s(name)} entfernen"><svg viewBox="0 0 24 24" width="22" height="22"><path d="m6 6 12 12M18 6 6 18"/></svg></button>`;

/* Neu zeichnen. data-v und data-f werden zu den CSS-Werten --v und --f. */
function werte(o = document) { for (const e of o.querySelectorAll('[data-v],[data-f]')) { if (e.dataset.v) e.style.setProperty('--v', e.dataset.v); if (e.dataset.f) e.style.setProperty('--f', e.dataset.f); } }
function male(html) {
  const a = document.activeElement, d = a?.dataset || {}, ziel = d.tu && `[data-tu="${CSS.escape(d.tu)}"]${d.w != null ? `[data-w="${CSS.escape(d.w)}"]` : ''}`;
  $('#app').innerHTML = html; werte(); if (ziel) $(ziel)?.focus({ preventScroll: true });
}
/* Start: Stand laden, Knöpfe verbinden. Gibt ein Knopf false zurück, wird nichts gespeichert. */
async function app({ stand = {}, tu = {}, zeig, los }) {
  document.addEventListener('click', async e => {
    const k = e.target.closest('[data-tu]'), f = k && !k.disabled && Object.hasOwn(tu, k.dataset.tu) && tu[k.dataset.tu]; if (!f) return;
    fehler = ''; try { if (await f(k.dataset, k) !== false) await merk(); } catch (x) { fehler = x.message; } zeig();
  });
  z = structuredClone(stand); const uhrwerk = setTimeout(() => { $('#app').innerHTML = '<p class="lad ruhig">Einen Moment</p>'; }, 500);
  try { await ayvo.start(); z = { ...z, ...await ayvo.lies() }; await los?.(); } catch (e) { fehler = e.message; } clearTimeout(uhrwerk); zeig();
}
const holeJson = async url => { const r = await ayvo.hole(url); try { return JSON.parse(r.text); } catch { throw new Error('Die Antwort war nicht lesbar. Versuch es später noch mal.'); } };
/* Ort erfragen. Gespeichert wird er grob gerundet, das reicht fürs Wetter. */
async function frageOrt() {
  const n = await ayvo.frag({ titel: 'Dein Ort', was: 'Stadt oder Gemeinde', wert: z.ort?.name || '' }); if (!n) return false;
  const o = (await holeJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(n)}&count=1&language=de&countryCode=DE`)).results?.[0]; if (!o) throw new Error(`„${n}“ finde ich in Deutschland nicht.`);
  z.ort = { name: o.name, lat: +o.latitude.toFixed(2), lon: +o.longitude.toFixed(2) };
}
const ortKnopf = () => `<button class="pill ortk" data-tu="ort"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 21s7-6.300 7-11.500a7 7 0 0 0-14 0C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>${s(z.ort.name)}</button>`;
/* Alle 10 Minuten neu holen, solange das Add-on offen ist */
const regelmaessig = (f, min = 10) => setInterval(() => { if (!document.hidden) f(); }, min * 6e4);
