/* Lichtuhr: Zeitschaltuhr für Lampen und Steckdosen. Jede Schaltzeit wird zu zwei Abläufen in Ayvo OS, darum läuft sie auch, wenn das Add-on zu ist. */
const TAGE = { alle: ['Jeden Tag', []], woche: ['Mo bis Fr', [1, 2, 3, 4, 5]], ende: ['Sa und So', [6, 0]] }, GEHT = ['licht', 'dose', 'ventilator']; let geraete = [], neu = null, da = [];
const name = id => geraete.find(g => g.id === id)?.name || 'Gerät fehlt';
async function hol() { geraete = (await ayvo.geraete()).geraete.filter(g => GEHT.includes(g.art)); da = (await ayvo.ablaeufe()).map(a => a.id); z.zeiten = z.zeiten.filter(x => x.ids.some(i => da.includes(i))); }
function zeig() {
  if (!geraete.length) return male(fehl() || leer('Noch nichts zum Schalten da', 'Verbinde Lampen oder Steckdosen in der App Zuhause.'));
  if (neu) return male(`<div class="zwei"><section class="stapel"><h2>Was soll geschaltet werden?</h2><div class="chips">${geraete.map(g => `<button data-tu="was" data-w="${s(g.id)}" aria-pressed="${neu.id === g.id}" class="${neu.id === g.id ? 'an' : ''}">${s(g.name)}${g.raum ? `, ${s(g.raum)}` : ''}</button>`).join('')}</div></section>
<aside class="stapel"><div class="z"><h2>An um</h2>${plusminus('von', uhr(neu.von), 'Einschaltzeit', 15)}</div><div class="z"><h2>Aus um</h2>${plusminus('bis', uhr(neu.bis), 'Ausschaltzeit', 15)}</div>${wahl('tage', Object.entries(TAGE).map(([k, [n]]) => [k, n]), neu.tage, 'Tage')}${fehl()}<div class="reihe"><button class="pill" data-tu="abbruch">Abbrechen</button><button class="pill blau" data-tu="fertig" ${neu.id && neu.von !== neu.bis ? '' : 'disabled'}>Speichern</button></div></aside></div>`);
  if (!z.zeiten.length) return male(leer('Noch keine Schaltzeit', 'Zum Beispiel: Gartenlicht jeden Tag von 17 bis 23 Uhr.', '<button class="pill blau" data-tu="neu">Erste Schaltzeit anlegen</button>') + fehl());
  male(`<div class="kopf"><p>${z.zeiten.length === 1 ? 'Eine Schaltzeit' : z.zeiten.length + ' Schaltzeiten'}</p>${z.zeiten.length < 5 ? '<button class="pill blau" data-tu="neu">Neue Schaltzeit</button>' : '<p class="ruhig">Mehr als fünf gehen nicht.</p>'}</div>${fehl()}<div class="liste">${z.zeiten.map((x, i) => `<div><div class="t"><b>${s(name(x.id))}</b><small>${uhr(x.von)} bis ${uhr(x.bis)} Uhr, ${TAGE[x.tage][0]}</small></div>${schalter(x.an, 'an', name(x.id), i)}${weg('weg', i, name(x.id))}</div>`).join('')}</div>`);
}
/* Geht das Aus über Mitternacht, gehört es zum nächsten Tag */
async function schreib(x) {
  const t = TAGE[x.tage][1], spaeter = x.bis < x.von ? t.map(d => (d + 1) % 7) : t, ids = [...x.ids], n = name(x.id).slice(0, 12);
  const a = await ayvo.ablauf({ id: ids[0], name: `${n} an`, an: x.an, wenn: { art: 'zeit', h: Math.floor(x.von / 60), m: x.von % 60, tage: t }, tu: [['geraet.setzen', { id: x.id, an: true }]] }); ids[0] = a.id;
  try { ids[1] = (await ayvo.ablauf({ id: ids[1], name: `${n} aus`, an: x.an, wenn: { art: 'zeit', h: Math.floor(x.bis / 60), m: x.bis % 60, tage: spaeter }, tu: [['geraet.setzen', { id: x.id, an: false }]] })).id; } catch (e) { if (!x.ids.length) await ayvo.ablaufWeg(a.id).catch(() => { }); throw e; }
  x.ids = ids;
}
app({ stand: { zeiten: [] }, zeig, los: hol, tu: {
  neu() { neu = { id: '', von: 17 * 60, bis: 23 * 60, tage: 'alle', an: true, ids: [] }; return false; }, abbruch() { neu = null; return false; }, was(d) { neu.id = d.w; return false; }, tage(d) { neu.tage = d.w; return false; },
  von(d) { neu.von = (neu.von + +d.w + 1440) % 1440; return false; }, bis(d) { neu.bis = (neu.bis + +d.w + 1440) % 1440; return false; },
  async fertig() { const x = neu; await schreib(x); z.zeiten.push(x); neu = null; },
  async an(d) { const x = z.zeiten[d.w]; x.an = !x.an; try { await schreib(x); } catch (e) { x.an = !x.an; throw e; } },
  async weg(d) { const [x] = z.zeiten.splice(+d.w, 1); for (const i of x.ids) await ayvo.ablaufWeg(i).catch(() => { }); }
} });
