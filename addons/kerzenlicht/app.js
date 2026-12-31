/* Kerzenlicht: lässt Lampen warm und leicht unruhig brennen, solange das Add-on offen ist. */
let lampen = [], an = false, uhrwerk = 0; const TAKT = { ruhig: 5000, normal: 3200, lebhaft: 2000 }, TIEFE = { ruhig: 6, normal: 12, lebhaft: 20 };
const dabei = () => lampen.filter(l => z.mit.includes(l.id)).slice(0, 8);
async function hol() { lampen = (await ayvo.geraete()).geraete.filter(g => g.art === 'licht' && g.kann?.hell && !g.weg); }
const flamme = i => `<svg class="flamme" viewBox="0 0 60 120" data-v="${i * -.7}s"><path class="aussen" d="M30 4c4 22 20 34 20 60a20 20 0 0 1-40 0C10 44 26 30 30 4z"/><path class="innen" d="M30 44c3 12 10 17 10 28a10 10 0 0 1-20 0c0-10 8-16 10-28z"/><path class="docht" d="M30 82v14"/></svg>`;
function zeig() {
  if (!lampen.length) return male(fehl() || leer('Keine dimmbaren Lampen gefunden', 'Verbinde sie in der App Zuhause, dann kannst du sie hier auswählen.'));
  const n = dabei().length;
  male(`<div class="zwei"><section class="buehne${an ? ' an' : ''}"><div class="flammen">${[0, 1, 2].map(flamme).join('')}</div><p class="gross">${an ? `${n === 1 ? 'Eine Lampe flackert' : n + ' Lampen flackern'}` : 'Bereit für gemütlich'}</p><p class="ruhig">${an ? 'Läuft, solange diese Seite offen ist.' : n ? 'Danach ist alles wieder wie vorher.' : 'Such rechts mindestens eine Lampe aus.'}</p>${fehl()}
<div class="reihe">${an ? '<button class="pill" data-tu="aus">Ausblasen</button>' : `<button class="pill blau" data-tu="an" ${n ? '' : 'disabled'}>Anzünden</button>${z.vorher ? '<button class="pill" data-tu="aus">Wie vorher</button>' : ''}`}</div></section>
<aside class="stapel"><h2>Lampen</h2><div class="chips">${lampen.map(l => `<button data-tu="lampe" data-w="${s(l.id)}" aria-pressed="${z.mit.includes(l.id)}" class="${z.mit.includes(l.id) ? 'an' : ''}" ${an ? 'disabled' : ''}>${s(l.name)}</button>`).join('')}</div><p class="ruhig klein">Höchstens acht auf einmal.</p><h2>Flamme</h2>${wahl('art', [['ruhig', 'Ruhig'], ['normal', 'Normal'], ['lebhaft', 'Lebhaft']], z.art, 'Flamme')}</aside></div>`);
}
async function flacker() { if (!an) return; const t = TIEFE[z.art]; await Promise.allSettled(dabei().map(l => ayvo.schalte(l.id, { hell: Math.round(28 + (Math.random() * 2 - 1) * t) }))); if (an) uhrwerk = setTimeout(flacker, TAKT[z.art] * (.7 + Math.random() * .6)); }
app({ stand: { mit: [], art: 'normal', vorher: null }, zeig, los: hol, tu: {
  lampe(d) { if (z.mit.includes(d.w)) z.mit = z.mit.filter(x => x !== d.w); else if (dabei().length < 8) z.mit = [...z.mit, d.w]; }, art(d) { z.art = d.w; },
  async an() { await hol(); z.vorher = { ...Object.fromEntries(dabei().map(g => [g.id, { an: !!g.an, hell: g.hell, farbe: g.farbe, ct: g.ct }])), ...z.vorher }; await merk(); an = true; await Promise.allSettled(dabei().map(g => ayvo.schalte(g.id, { an: true, hell: 28, ...(g.kann.farbe ? { farbe: '#ff8a2b' } : g.kann.ct ? { ct: 100 } : {}) }))); clearTimeout(uhrwerk); uhrwerk = setTimeout(flacker, 1500); },
  async aus() { an = false; clearTimeout(uhrwerk); const v = z.vorher || {}; z.vorher = null; await Promise.allSettled(Object.entries(v).map(([id, w]) => ayvo.schalte(id, w.an ? { an: true, ...(w.hell && { hell: w.hell }), ...(w.farbe ? { farbe: w.farbe } : w.ct != null ? { ct: w.ct } : {}) } : { an: false }))); }
} });
