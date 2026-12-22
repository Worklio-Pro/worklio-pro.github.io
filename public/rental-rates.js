'use strict';
// Rentals: dates and rates, shared by the server (lib/rentals.js) and the app (public/rentals.js) so both always show the same price.
(function (root) {
  const UNITS = { day: 1, week: 7, month: 28 }; // a rental month is 28 days (4 weeks), as is usual for equipment
  const MAX_DAYS = 730;
  const round2 = (n) => Math.round(n * 100) / 100;
  const ms = (s) => Date.parse(`${s}T12:00:00Z`);
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(ms(s)) && new Date(ms(s)).toISOString().slice(0, 10) === s;
  const addDays = (s, n) => new Date(ms(s) + n * 864e5).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
  const daysOf = (len, unit) => Math.max(1, Math.round(Number(len) || 1)) * (UNITS[unit] || 1);
  // the lowest price for that many days from the day, week and 4-week rates (6 days can cost less as a week); { price, how: '1 week + 2 days' }, or null without a rate
  function bestRate(days, rates) {
    const R = Object.keys(UNITS).map((u) => [u, UNITS[u], Number(rates && rates[u]) || 0]).filter((r) => r[2] > 0); if (!R.length) return null;
    const n = Math.min(MAX_DAYS, Math.max(1, Math.ceil(days))); const best = [{ price: 0, use: {} }];
    for (let d = 1; d <= n; d++) for (const [u, len, price] of R) {
      const from = best[Math.max(0, d - len)]; const p = from.price + price;
      if (!best[d] || p < best[d].price - 0.004) best[d] = { price: p, use: { ...from.use, [u]: (from.use[u] || 0) + 1 } };
    }
    const b = best[n]; const word = { month: 'rental month', week: 'week', day: 'day' };
    return { price: round2(b.price), how: ['month', 'week', 'day'].filter((u) => b.use[u]).map((u) => `${b.use[u]} ${word[u]}${b.use[u] === 1 ? '' : 's'}`).join(' + ') };
  }
  const api = { UNITS, MAX_DAYS, round2, isDate, addDays, daysBetween, daysOf, bestRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RentalRates = api;
})(typeof window === 'undefined' ? globalThis : window);
