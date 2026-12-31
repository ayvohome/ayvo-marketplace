/* Hell/Dunkel sofort setzen, danach Suche und Kategorien */
(function () {
  'use strict';
  var W = document.documentElement, t = 'dark';
  try { t = localStorage.getItem('ayvo.theme') || 'dark'; } catch (e) { }
  W.setAttribute('data-theme', t === 'light' ? 'light' : 'dark');
  document.addEventListener('DOMContentLoaded', function () {
    var k = document.querySelector('[data-hell]');
    if (k) k.onclick = function () { var n = W.getAttribute('data-theme') === 'light' ? 'dark' : 'light'; W.setAttribute('data-theme', n); try { localStorage.setItem('ayvo.theme', n); } catch (e) { } };
    var s = document.getElementById('suche'), karten = [].slice.call(document.querySelectorAll('[data-karte]')), regale = [].slice.call(document.querySelectorAll('[data-regal]')), chips = [].slice.call(document.querySelectorAll('[data-kat]')), leer = document.getElementById('nichts'), kat = '';
    if (!s || !leer) return;
    function zeige() {
      var w = s.value.toLowerCase().trim().split(/\s+/), n = 0;
      karten.forEach(function (x) { var ja = (!kat || x.dataset.k === kat) && w.every(function (y) { return x.dataset.t.indexOf(y) >= 0; }); x.hidden = !ja; if (ja) n++; });
      regale.forEach(function (r) { r.hidden = !r.querySelector('[data-karte]:not([hidden])'); });
      leer.hidden = n > 0;
    }
    s.oninput = zeige;
    s.onkeydown = function (e) { if (e.key === 'Enter') { s.blur(); document.getElementById('entdecken').scrollIntoView(); } };
    chips.forEach(function (c) { c.onclick = function () { kat = c.dataset.kat; chips.forEach(function (y) { y.setAttribute('aria-pressed', y === c); }); zeige(); }; });
    zeige();
  });
})();
