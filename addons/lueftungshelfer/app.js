/* Lüftungshelfer: vergleicht, wie viel Wasser in der Luft drinnen und draußen steckt. Nur wenn es draußen trockener ist, hilft Lüften gegen Feuchte. */
let raeume = [], aussen = null;
/* Wasserdampf in Gramm je Kubikmeter Luft (Magnus-Formel) */
const gramm = (t, f) => 216.7 * (f / 100 * 6.112 * Math.exp(17.62 * t / (243.12 + t))) / (273.15 + t);
const wert = g => g && !isNaN(parseFloat(g.wert)) ? parseFloat(g.wert) : null;
async function hol() {
  const d = await ayvo.geraete(), g = d.geraete.filter(x => !x.weg && x.raum && x.raum !== 'Draußen');
  raeume = [...new Set(g.map(x => x.raum))].map(r => { const l = g.filter(x => x.raum === r); return { name: r, t: wert(l.find(x => x.sorte === 'temperature')) ?? l.find(x => x.ist != null)?.ist ?? null, f: wert(l.find(x => x.sorte === 'humidity')) }; }).filter(r => r.t != null && r.f != null);
  if (z.ort) { const w = (await holeJson(`https://api.brightsky.dev/current_weather?lat=${z.ort.lat}&lon=${z.ort.lon}`)).weather; if (w?.temperature == null || w.relative_humidity == null) throw new Error('Für deinen Ort gibt es gerade keine Messwerte.'); aussen = { t: w.temperature, f: w.relative_humidity }; }
}
const dauer = t => t < 5 ? '5 Minuten' : t < 10 ? '10 Minuten' : t < 15 ? '15 Minuten' : '25 Minuten';
function rat(r) {
  const plus = gramm(r.t, r.f) - gramm(aussen.t, aussen.f);
  if (r.f < 40) return ['', 'Eher trocken', 'Lüfte nur kurz für frische Luft.']; if (plus < .5) return r.f > 60 ? ['warn', 'Jetzt nicht lüften', 'Draußen ist es genauso feucht. Warte, bis es kühler oder trockener ist.'] : ['', 'Lüften bringt gerade nichts', 'Die Luft draußen ist nicht trockener.'];
  return r.f > 60 ? ['warn', `Jetzt lüften, ${dauer(aussen.t)}`, 'Es ist zu feucht. Mach das Fenster ganz auf, nicht nur auf Kipp.'] : r.f > 50 ? ['gut', `Lüften lohnt sich, ${dauer(aussen.t)}`, 'Danach ist die Luft spürbar trockener.'] : ['gut', 'Alles gut', 'Die Feuchte passt. Lüfte einfach, wenn dir danach ist.'];
}
function zeig() {
  if (!z.ort) return male(leer('Wo wohnst du?', 'Der Lüftungshelfer vergleicht die Luft bei dir mit der Luft draußen. Dafür braucht er deinen Ort.', '<button class="pill blau" data-tu="ort">Ort eingeben</button>') + fehl()); if (!aussen) return male(fehl() + `<button class="pill" data-tu="neu">Noch mal versuchen</button>`);
  const l = raeume.length ? raeume : [{ name: 'Dein Raum', ...z.selbst }];
  male(`<div class="kopf"><p>Draußen ${zahl(aussen.t, 1)}° und ${zahl(aussen.f)} % Feuchte</p>${ortKnopf()}</div>${fehl()}<div class="liste">${l.map(r => { const [k, t, u] = rat(r); return `<div><div class="t"><b>${s(r.name)}</b><small class="${k}">${t}</small><small>${u}</small></div><span class="werte"><b>${zahl(r.f)} %</b><small>${zahl(r.t, 1)}°</small></span></div>`; }).join('')}</div>
${raeume.length ? '' : `<div class="selbst"><p class="ruhig">Kein Raum hat einen Fühler für Feuchte. Stell ein, was dein Thermometer zeigt.</p><div class="z"><span>Temperatur</span>${plusminus('t', zahl(z.selbst.t, 1) + '°', 'Temperatur', .5)}</div><div class="z"><span>Feuchte</span>${plusminus('f', z.selbst.f + ' %', 'Feuchte', 2)}</div></div>`}<p class="quelle">Wetterdaten: Deutscher Wetterdienst über Bright Sky</p>`);
}
app({ stand: { ort: null, selbst: { t: 21, f: 58 } }, zeig, los: hol, tu: { async ort() { if (await frageOrt() === false) return false; aussen = null; await hol(); }, async neu() { await hol(); return false; }, t(d) { z.selbst.t = klemm(z.selbst.t + +d.w, 5, 35); }, f(d) { z.selbst.f = klemm(z.selbst.f + +d.w, 10, 100); } } });
const auffrischen = async () => { try { await hol(); fehler = ''; } catch (e) { fehler = e.message; } zeig(); }; regelmaessig(auffrischen); let warte; ayvo.bei('geraete', () => { clearTimeout(warte); warte = setTimeout(auffrischen, 30000); });
