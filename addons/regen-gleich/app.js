/* Regen gleich: Niederschlagsradar des Deutschen Wetterdienstes für deinen Ort, in Schritten von 5 Minuten. */
let punkte = [], am = 0;
/* Die Radarbilder kommen gepackt: Base64, darin zlib, darin 16-Bit-Zahlen in hundertstel Millimeter */
async function entpacke(t) { const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)), r = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), v = new DataView(r), l = []; for (let i = 0; i + 1 < r.byteLength; i += 2) l.push(v.getUint16(i, true)); return l; }
async function hol() {
  if (!z.ort) return; const d = await holeJson(`https://api.brightsky.dev/radar?lat=${z.ort.lat}&lon=${z.ort.lon}&distance=1000`), l = [];
  for (const r of d.radar || []) { const w = (await entpacke(r.precipitation_5)).filter(x => x < 60000); l.push({ t: +new Date(r.timestamp), mm: w.length ? w.reduce((a, b) => a + b, 0) / w.length / 100 * 12 : 0 }); }
  punkte = l.filter(p => p.t > Date.now() - 3e5).slice(0, 25); am = Date.now(); if (!punkte.length) throw new Error('Das Radar liefert gerade nichts. Versuch es in ein paar Minuten noch mal.');
}
const nass = p => p.mm >= .1, staerke = mm => mm < .1 ? 'trocken' : mm < 1 ? 'leichter Regen' : mm < 5 ? 'Regen' : mm < 10 ? 'kräftiger Regen' : 'Starkregen';
function satz() {
  const jetzt = nass(punkte[0]), w = punkte.find(p => nass(p) !== jetzt), max = Math.max(...punkte.map(p => p.mm));
  if (!w) return jetzt ? ['Es regnet weiter', `In den nächsten zwei Stunden hört es nicht auf. ${staerke(max)[0].toUpperCase() + staerke(max).slice(1)} ist das Stärkste.`] : ['Es bleibt trocken', 'In den nächsten zwei Stunden kommt kein Regen.'];
  const min = Math.max(1, Math.round((w.t - Date.now()) / 6e4)); return jetzt ? [`Noch etwa ${min} Minuten Regen`, `Ab ${uhrVon(w.t)} Uhr wird es trocken.`] : [`Regen in etwa ${min} Minuten`, `Ab ${uhrVon(w.t)} Uhr, ${staerke(max)}.`];
}
function zeig() {
  if (!z.ort) return male(leer('Für welchen Ort?', 'Das Radar deckt ganz Deutschland ab.', '<button class="pill blau" data-tu="ort">Ort eingeben</button>') + fehl()); if (!punkte.length) return male(fehl() + '<button class="pill" data-tu="neu">Noch mal versuchen</button>');
  const [a, b] = satz(), max = Math.max(2, ...punkte.map(p => p.mm));
  male(`<div class="kopf"><div><p class="riesig satz">${a}</p><p class="ruhig">${b}</p></div>${ortKnopf()}</div>${fehl()}<svg class="radar" viewBox="0 0 ${punkte.length * 40} 200" preserveAspectRatio="none" role="img" aria-label="${a}. ${b}">${punkte.map((p, i) => { const h = nass(p) ? Math.max(8, Math.sqrt(p.mm / max) * 196) : 3; return `<rect x="${i * 40 + 4}" y="${200 - h}" width="32" height="${h}" rx="6" class="${nass(p) ? 'n' : ''}"/>`; }).join('')}</svg><div class="zeiten">${punkte.filter((_, i) => i % 6 === 0).map((p, i) => `<span>${i ? uhrVon(p.t) : 'Jetzt'}</span>`).join('')}</div><p class="quelle">Stand ${uhrVon(am)} Uhr. Radar: Deutscher Wetterdienst über Bright Sky. Kurze Schauer können anders ziehen als vorhergesagt.</p>`);
}
app({ stand: { ort: null }, zeig, los: hol, tu: { async ort() { if (await frageOrt() === false) return false; punkte = []; await hol(); }, async neu() { await hol(); return false; } } }); regelmaessig(async () => { try { await hol(); fehler = ''; } catch (e) { fehler = e.message; } zeig(); }, 5);
