/* Farbstudio: verteilt eine Farbstimmung auf mehrere Lampen und merkt sich, wie es vorher war. */
const STIMMUNG = [['Abendrot', '#ff5a3c', '#ff8a3d', '#ffb457', '#e0447c'], ['Nordlicht', '#1fd1a0', '#2bb3ff', '#6a5cff', '#17e0c5'], ['Ozean', '#0a84ff', '#18b6d9', '#2f5bff', '#6fd3ff'], ['Wald', '#2fae5a', '#9ccc3c', '#0f8f6f', '#d6c94a'], ['Beere', '#d81b60', '#8e24aa', '#ff4f81', '#5e35b1'], ['Kerzenschein', '#ff8a1f', '#ffa94d', '#ff7a2f', '#ffbe73'], ['Neon', '#ff1fb4', '#00e5ff', '#7a2bff', '#29ff8a'], ['Sommer', '#ffd23f', '#ff7b54', '#3ec1d3', '#ff5d8f']];
let lampen = [], laeuft = false;
const gewaehlt = () => lampen.filter(l => !z.ohne.includes(l.id));
async function hol() { lampen = (await ayvo.geraete()).geraete.filter(g => g.art === 'licht' && g.kann?.farbe && !g.weg); }
function zeig() {
  if (!lampen.length) return male(fehl() || leer('Keine Farblampen gefunden', 'Das Farbstudio braucht Lampen, die Farben können. Verbinde sie in der App Zuhause, dann erscheinen sie hier von selbst.'));
  male(`<div class="zwei"><section><div class="stimmen">${STIMMUNG.map(([n, ...f]) => `<button data-tu="male" data-w="${n}" class="${z.an === n ? 'an' : ''}" ${laeuft || !gewaehlt().length ? 'disabled' : ''}><span class="f">${f.map(x => `<i data-f="${x}"></i>`).join('')}</span>${n}</button>`).join('')}</div>${fehl()}</section>
<aside class="stapel"><h2>Welche Lampen?</h2><div class="chips">${lampen.map(l => `<button data-tu="lampe" data-w="${s(l.id)}" aria-pressed="${!z.ohne.includes(l.id)}" class="${z.ohne.includes(l.id) ? '' : 'an'}">${s(l.name)}</button>`).join('')}</div><h2>Helligkeit</h2>${wahl('hell', [['25', 'Sanft'], ['60', 'Mittel'], ['100', 'Hell']], z.hell, 'Helligkeit')}${z.vorher ? '<button class="pill" data-tu="zurueck">Wie vorher</button>' : ''}</aside></div>`);
}
const alle = async (l, f) => { laeuft = true; zeig(); try { const r = await Promise.allSettled(l.map(f)), n = r.filter(x => x.status === 'rejected').length; if (n) throw new Error(n === 1 ? 'Eine Lampe hat nicht reagiert.' : `${n} Lampen haben nicht reagiert.`); } finally { laeuft = false; } };
app({ stand: { ohne: [], hell: '60', an: '', vorher: null }, zeig, los: hol, tu: {
  async male(d) {
    const l = gewaehlt(), f = STIMMUNG.find(x => x[0] === d.w).slice(1); await hol();
    z.vorher = { ...Object.fromEntries(lampen.filter(g => l.some(x => x.id === g.id)).map(g => [g.id, { an: !!g.an, hell: g.hell, farbe: g.farbe, ct: g.ct }])), ...z.vorher };
    z.an = d.w; await merk(); await alle(l, (g, i) => ayvo.schalte(g.id, { an: true, farbe: f[i % f.length], hell: +z.hell }));
  },
  async hell(d) { z.hell = d.w; if (z.an) await alle(gewaehlt(), g => ayvo.schalte(g.id, { hell: +z.hell })); },
  lampe(d) { z.ohne = z.ohne.includes(d.w) ? z.ohne.filter(x => x !== d.w) : [...z.ohne, d.w]; },
  async zurueck() { const v = z.vorher; z.vorher = null; z.an = ''; await merk(); await alle(Object.entries(v).filter(([id]) => lampen.some(l => l.id === id)), async ([id, w]) => { if (!w.an) return ayvo.schalte(id, { an: false }); await ayvo.schalte(id, { an: true, ...(w.farbe ? { farbe: w.farbe } : w.ct != null ? { ct: w.ct } : {}), ...(w.hell && { hell: w.hell }) }); }); }
} });
let warte; ayvo.bei('geraete', () => { if (laeuft) return; clearTimeout(warte); warte = setTimeout(async () => { try { await hol(); zeig(); } catch { } }, 400); });
