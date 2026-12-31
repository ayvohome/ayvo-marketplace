/* Was kostet das: rechnet Watt und Stunden in Euro um, mit gemessenen Werten deiner Steckdosen oder typischen Werten. */
const TYPISCH = [['Fernseher', 100, 4], ['Spielekonsole', 160, 2], ['Gaming-PC', 400, 3], ['Laptop', 45, 6], ['WLAN-Router', 10, 24], ['Kühlschrank', 15, 24], ['Heizlüfter', 2000, 2], ['Föhn', 1800, .25], ['Backofen', 1200, 1], ['LED-Lampe', 8, 5], ['Alte Glühbirne', 60, 5], ['Aquarium', 60, 24]]; let gemessen = [];
async function hol() { gemessen = (await ayvo.geraete()).geraete.filter(g => !g.weg && +g.watt >= 1).map(g => [g.name, Math.round(g.watt), null]); }
const jahr = () => z.watt * z.std / 1000 * 365, stufen = [.25, .5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24], dauer = h => h < 1 ? Math.round(h * 60) + ' Min' : zahl(h, 1) + ' Std';
function zeig() {
  const k = jahr() * z.preis / 100, chip = (l, art) => l.map(([n, w], i) => `<button data-tu="nimm" data-w="${art}${i}" class="${z.name === n ? 'an' : ''}">${s(n)}</button>`).join('');
  male(`<div class="zwei"><section><p class="ruhig">${s(z.name)}, ${zahl(z.watt)} Watt, ${dauer(z.std)} am Tag</p><p class="riesig">${euro(k)}</p><p class="gross">im Jahr</p><div class="mini"><div><b>${euro(k / 365)}</b><small>am Tag</small></div><div><b>${euro(k / 12)}</b><small>im Monat</small></div><div><b>${zahl(jahr())} kWh</b><small>im Jahr</small></div></div>${gemessen.length ? `<h2>Bei dir gerade gemessen</h2><div class="chips">${chip(gemessen, 'g')}</div>` : ''}<h2>Typische Geräte</h2><div class="chips">${chip(TYPISCH, 't')}</div>${fehl()}</section>
<aside class="stapel"><div class="z"><h2>Leistung</h2><button class="pill" data-tu="watt">${zahl(z.watt)} W</button></div><div class="z"><h2>Am Tag</h2>${plusminus('std', dauer(z.std), 'Stunden')}</div><div class="z"><h2>Strompreis</h2>${plusminus('preis', zahl(z.preis) + ' ct', 'Preis')}</div><p class="ruhig klein">Deinen Preis je Kilowattstunde findest du auf der Stromrechnung. Typische Geräte sind Richtwerte, deins kann abweichen.</p></aside></div>`);
}
app({ stand: { name: 'Fernseher', watt: 100, std: 4, preis: 35 }, zeig, los: hol, tu: {
  nimm(d) { const [n, w, h] = (d.w[0] === 'g' ? gemessen : TYPISCH)[+d.w.slice(1)]; z.name = n; z.watt = w; if (h) z.std = h; }, preis(d) { z.preis = klemm(z.preis + +d.w, 5, 90); },
  std(d) { let i = stufen.findIndex(x => x >= z.std); if (i < 0) i = stufen.length - 1; z.std = stufen[klemm(i + +d.w, 0, stufen.length - 1)]; },
  async watt() { const t = await ayvo.frag({ titel: 'Leistung', was: 'Watt (steht auf dem Gerät)', wert: String(z.watt) }); if (t == null) return false; const n = parseFloat(t.replace(/\./g, '').replace(',', '.')); if (!(n > 0 && n <= 30000)) throw new Error('Bitte eine Zahl zwischen 1 und 30000 eingeben.'); z.watt = n; z.name = 'Dein Gerät'; }
} });
