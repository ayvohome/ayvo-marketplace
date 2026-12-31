/* Passwort-Würfel: erzeugt Passwörter mit dem sicheren Zufall des Geräts. Es wird nichts gespeichert und nichts gesendet. */
const zufall = n => { const g = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= g); return a[0] % n; }, aus = l => l[zufall(l.length)];
const K = 'bdfghklmnprstwz'.split(''), V = 'aeiou'.split(''), ZEICHEN = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', EXTRA = '!?#%+-=*';
let art = 'merk', wort = '', bit = 0;
const LANG = { merk: [3, 6], stark: [12, 32], pin: [4, 10] }, NAME = { merk: ['Wörter', 'Zum Merken'], stark: ['Zeichen', 'Sehr stark'], pin: ['Ziffern', 'PIN'] }; const lang = { merk: 4, stark: 20, pin: 6 };
function wuerfle() {
  const n = lang[art];
  if (art === 'merk') { wort = Array.from({ length: n }, () => { const w = Array.from({ length: 3 }, () => aus(K) + aus(V)).join(''); return w[0].toUpperCase() + w.slice(1); }).join('-'); bit = n * 3 * Math.log2(K.length * V.length); }
  else if (art === 'pin') { wort = Array.from({ length: n }, () => zufall(10)).join(''); bit = n * Math.log2(10); } else { const l = [...ZEICHEN + EXTRA]; do wort = Array.from({ length: n }, () => aus(l)).join(''); while (!/\d/.test(wort) || !/[A-Z]/.test(wort) || !/[a-z]/.test(wort) || ![...wort].some(c => EXTRA.includes(c))); bit = n * Math.log2(l.length); }
}
const bunt = t => [...t].map(c => /\d/.test(c) ? `<i class="zi">${c}</i>` : /[a-z]/i.test(c) ? s(c) : `<i class="so">${s(c)}</i>`).join('');
function zeig() {
  const g = art === 'pin' ? ['ruhig', 'Eine PIN schützt nur, wo nach wenigen Versuchen gesperrt wird.'] : bit >= 90 ? ['gut', 'Sehr stark, auch für dein E-Mail-Konto.'] : bit >= 65 ? ['gut', 'Stark. Gut für die meisten Konten.'] : ['warn', 'Mittel. Nimm lieber mehr.'];
  male(`<div class="mitte">${wahl('art', Object.entries(NAME).map(([k, [, n]]) => [k, n]), art, 'Art')}<p class="wort" aria-live="polite">${bunt(wort)}</p><p class="${g[0]}">${g[1]}</p><div class="reihe">${plusminus('lang', `${lang[art]} ${NAME[art][0]}`, NAME[art][0])}<button class="pill blau" data-tu="neu">Neu würfeln</button></div><p class="ruhig klein">Nimm für jedes Konto ein anderes Passwort. Sobald du das Add-on schließt, ist dieses hier weg.</p></div>`);
}
app({ zeig, los: wuerfle, tu: { neu() { wuerfle(); return false; }, art(d) { art = d.w; wuerfle(); return false; }, lang(d) { lang[art] = klemm(lang[art] + +d.w, ...LANG[art]); wuerfle(); return false; } } });
