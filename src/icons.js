'use strict';
/* Linien-Icons (24 x 24). Keine Emojis. */
const P = {
  puzzle: '<path d="M9 4.5a2 2 0 0 1 4 0V6h4a1 1 0 0 1 1 1v4h1.5a2 2 0 0 1 0 4H18v4a1 1 0 0 1-1 1h-4v-1.5a2 2 0 0 0-4 0V20H5a1 1 0 0 1-1-1v-4h1.5a2 2 0 0 0 0-4H4V7a1 1 0 0 1 1-1h4z"/>',
  licht: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  klima: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  energie: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  schild: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  musik: '<path d="M9 18V5.5L20 3v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>',
  uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  kalender: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.5V7M16 2.5V7"/>',
  wolke: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18z"/>',
  design: '<path d="M12 3c5 0 9 3.4 9 7.7 0 2.8-2.2 4.3-4.6 4.3H14c-1.6 0-2 1.6-1.2 2.6.9 1.2.2 3.4-1.6 3.4A8.8 8.8 0 0 1 3 12a9 9 0 0 1 9-9z"/><path d="M7.5 11h.01M11 7.5h.01M16 9h.01"/>',
  werkzeug: '<path d="M14.5 6.5a4 4 0 0 1 5-1l-2.6 2.6 1.9 1.9L21 7.6a4 4 0 0 1-5.5 4.6L8 19.7a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1 2-2.7z"/>',
  suche: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  laden: '<path d="M12 3.5v12M7 11l5 5 5-5M4 20.5h16"/>',
  zurueck: '<path d="m14.5 5-7 7 7 7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  schloss: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
};
const icon = (n, k = 'ic') => `<svg class="${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.puzzle}</svg>`;
module.exports = { P, icon };
