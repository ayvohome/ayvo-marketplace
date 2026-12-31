/* Trink-Erinnerer: zählt Gläser und meldet sich. Die Erinnerung läuft in Ayvo OS weiter, auch wenn das Add-on zu ist. */
const $ = q => document.querySelector(q), heute = () => new Date().toLocaleDateString('sv'), uhr = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
let z = { tag: heute(), n: 0, ziel: 8, ml: 250, an: false, jede: 90, von: 540, bis: 1260, ansagen: false }, fehler = '';
const wahl = (t, l, an) => `<div class="wahl">${l.map(([w, n]) => `<button data-tu="${t}" data-w="${w}" class="${w === an ? 'an' : ''}">${n}</button>`).join('')}</div>`, liter = ml => (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 });
const glas = (voll, i) => `<button class="glas${voll ? ' voll' : ''}" data-tu="glas" data-w="${i + 1}" aria-label="Glas ${i + 1}${voll ? ', getrunken' : ''}"><svg viewBox="0 0 40 52"><path class="in" d="M7.600 17h24.800l-2.300 26.500a3.500 3.500 0 0 1-3.500 3.200H13.400a3.500 3.500 0 0 1-3.500-3.200z"/><path d="M4 4h32l-3.600 40.300A5 5 0 0 1 27.400 49H12.600a5 5 0 0 1-5-4.700z"/></svg></button>`;
function zeig() {
  const rest = z.ziel - z.n;
  $('#app').innerHTML = `<section class="heute"><p class="gr"><b>${liter(z.n * z.ml)}</b> von ${liter(z.ziel * z.ml)} Liter</p><p class="ruhig">${rest > 0 ? `Noch ${rest === 1 ? 'ein Glas' : rest + ' Gläser'} bis zu deinem Ziel.` : 'Ziel erreicht. Stark!'}</p><div class="glaeser">${Array.from({ length: Math.max(z.ziel, z.n) }, (_, i) => glas(i < z.n, i)).join('')}</div><button class="pill blau" data-tu="dazu">Ein Glas getrunken</button></section>
<section class="ein"><div class="z"><h2>Erinnern</h2><button class="schalt${z.an ? ' an' : ''}" role="switch" aria-checked="${z.an}" aria-label="Erinnern" data-tu="an"><i></i></button></div>${fehler ? `<p class="fehl">${fehler}</p>` : ''}${z.an ? `<p class="ruhig">Von ${uhr(z.von)} bis ${uhr(z.bis)} Uhr</p>${wahl('jede', [[60, '1 Std'], [90, '1½'], [120, '2'], [180, '3']], z.jede)}${wahl('ansagen', [[0, 'Nur zeigen'], [1, 'Auch ansagen']], +z.ansagen)}` : '<p class="ruhig">Ayvo sagt Bescheid, wenn es Zeit für ein Glas ist.</p>'}<div class="z"><h2>Ziel</h2><span class="plus"><button data-tu="ziel" data-w="-1" aria-label="Ein Glas weniger">−</button><b>${z.ziel}</b><button data-tu="ziel" data-w="1" aria-label="Ein Glas mehr">+</button></span></div>${wahl('ml', [[200, '0,2 l'], [250, '0,25 l'], [300, '0,3 l'], [500, '0,5 l']], z.ml)}</section>`;
}
const merk = () => ayvo.schreib(z).catch(() => {});
async function plane() { fehler = ''; try { await ayvo.plane(z.an ? [{ text: 'Zeit für ein Glas Wasser.', von: z.von, bis: z.bis, jede: z.jede, ansagen: z.ansagen }] : []); } catch (e) { z.an = false; fehler = 'Ayvo OS lässt die Erinnerung nicht zu.'; } }
const TU = {
  dazu() { z.n = Math.min(z.n + 1, 20); }, glas(d) { z.n = z.n === +d.w ? z.n - 1 : +d.w; }, ziel(d) { z.ziel = Math.max(1, Math.min(16, z.ziel + +d.w)); }, ml(d) { z.ml = +d.w; },
  an() { z.an = !z.an; return plane(); }, jede(d) { z.jede = +d.w; return plane(); }, ansagen(d) { z.ansagen = d.w === '1'; return plane(); }
};
const neuerTag = () => { if (z.tag !== heute()) { z.tag = heute(); z.n = 0; merk(); return true; } };
document.addEventListener('click', async e => { const k = e.target.closest('[data-tu]'); if (!k) return; neuerTag(); await TU[k.dataset.tu](k.dataset); merk(); zeig(); });
setInterval(() => { if (neuerTag()) zeig(); }, 30000);
(async () => { await ayvo.start(); z = { ...z, ...await ayvo.lies() }; neuerTag(); zeig(); })();
