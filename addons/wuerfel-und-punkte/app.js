/* Würfel und Punkte: bis zu sechs Würfel und ein Zähler für acht Leute. Braucht keine Rechte. */
const $ = q => document.querySelector(q), s = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), AUGEN = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
let z = { teil: 'wuerfel', n: 2, leute: [] }, wurf = [], rollt = false;
/* Echter Zufall vom Gerät, jede Seite gleich wahrscheinlich */
const zufall = () => { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 252); return b[0] % 6 + 1; };
const wuerfel = a => `<span class="w">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i class="${AUGEN[a].includes(i) ? 'an' : ''}"></i>`).join('')}</span>`;
function zeig() {
  const beste = Math.max(...z.leute.map(p => p.punkte));
  $('#app').innerHTML = `<div class="oben"><div class="wahl"><button data-tu="teil" data-w="wuerfel" class="${z.teil === 'wuerfel' ? 'an' : ''}">Würfel</button><button data-tu="teil" data-w="punkte" class="${z.teil === 'punkte' ? 'an' : ''}">Punkte</button></div>${z.teil === 'wuerfel' ? `<div class="wahl">${[1, 2, 3, 4, 5, 6].map(n => `<button data-tu="n" data-w="${n}" class="${z.n === n ? 'an' : ''}" aria-label="${n} Würfel">${n}</button>`).join('')}</div>` : z.leute.length ? '<button class="pill" data-tu="null">Auf null</button>' : ''}</div>` + (z.teil === 'wuerfel'
    ? `<button class="tisch${rollt ? ' rollt' : ''}" data-tu="los" aria-label="Würfeln">${wurf.map(wuerfel).join('')}</button><p class="summe" aria-live="polite">${rollt ? '&nbsp;' : z.n > 1 ? `Zusammen <b>${wurf.reduce((a, b) => a + b, 0)}</b>` : 'Tipp auf den Würfel'}</p>`
    : `<div class="leute">${z.leute.map((p, i) => `<div class="p${p.punkte === beste && beste > 0 && z.leute.length > 1 ? ' vorn' : ''}"><button class="na" data-tu="name" data-i="${i}">${s(p.name)}</button><button class="kn" data-tu="punkt" data-i="${i}" data-w="-1" aria-label="Ein Punkt weniger für ${s(p.name)}">−</button><b>${p.punkte}</b><button class="kn" data-tu="punkt" data-i="${i}" data-w="1" aria-label="Ein Punkt mehr für ${s(p.name)}">+</button><button class="kn f" data-tu="punkt" data-i="${i}" data-w="10" aria-label="Zehn Punkte mehr für ${s(p.name)}">+10</button></div>`).join('')}</div>${z.leute.length < 8 ? `<button class="pill${z.leute.length ? '' : ' blau'}" data-tu="dazu">${z.leute.length ? 'Noch jemand' : 'Wer spielt mit?'}</button>` : ''}`);
}
const merk = () => ayvo.schreib({ ...z, teil: 'wuerfel', teilZuletzt: z.teil }).catch(() => {});
const TU = {
  teil(d) { z.teil = d.w; merk(); }, n(d) { z.n = +d.w; wurf = Array.from({ length: z.n }, zufall); merk(); },
  los() { if (rollt) return; rollt = true; let i = 0; const u = setInterval(() => { wurf = Array.from({ length: z.n }, zufall); if (++i > 7) { clearInterval(u); rollt = false; } zeig(); }, 85); },
  async dazu() { const n = await ayvo.frag({ titel: 'Wer spielt mit?', was: 'Name' }); if (n) { z.leute.push({ name: n.slice(0, 20), punkte: 0 }); merk(); } },
  async name(d) { const p = z.leute[d.i], n = await ayvo.frag({ titel: 'Name ändern', was: 'Name, oder "weg" zum Entfernen', wert: p.name }); if (n) { if (n.trim().toLowerCase() === 'weg') z.leute.splice(d.i, 1); else p.name = n.slice(0, 20); merk(); } },
  punkt(d) { z.leute[d.i].punkte += +d.w; merk(); }, null() { z.leute.forEach(p => p.punkte = 0); merk(); }
};
document.addEventListener('click', async e => { const k = e.target.closest('[data-tu]'); if (k) { await TU[k.dataset.tu](k.dataset); zeig(); } });
(async () => { await ayvo.start(); const d = await ayvo.lies(); if (d) z = { ...z, ...d, teil: d.teilZuletzt || 'wuerfel' }; wurf = Array.from({ length: z.n }, zufall); zeig(); })();
