/* Sentra engine: NYSE session calendar + the guard's check() rules, in the browser.
   Mirrors the on-chain contract's reason bits. Thresholds are demo values; the contract's are configurable. */
(function (global) {
  'use strict';

  const BITS = [
    { bit: 0, name: 'UNKNOWN_TOKEN', hard: true, plain: 'Address is not a registered stock token' },
    { bit: 1, name: 'ASSET_INACTIVE', hard: true, plain: 'Asset is delisted or switched off' },
    { bit: 2, name: 'MARKET_CLOSED', hard: false, plain: 'The underlying market is closed' },
    { bit: 3, name: 'EXTENDED_HOURS', hard: false, plain: 'Pre-market, after-hours or overnight session' },
    { bit: 4, name: 'TRADING_HALT', hard: true, plain: 'The stock is halted' },
    { bit: 5, name: 'PENDING_CORP_ACT', hard: false, plain: 'A split or dividend is scheduled' },
    { bit: 6, name: 'FEED_STALE', hard: true, plain: 'The price feed is too old' },
    { bit: 7, name: 'FEED_INVALID', hard: true, plain: 'The price feed returned a bad answer' },
    { bit: 8, name: 'PRICE_DEVIATION', hard: true, plain: 'Quote is too far from the reference price' },
    { bit: 9, name: 'SEQUENCER_DOWN', hard: true, plain: 'Sentinel quorum lost' },
    { bit: 10, name: 'STATUS_STALE', hard: false, plain: 'Status has not been refreshed recently' },
    { bit: 11, name: 'CLOSING_ONLY', hard: false, plain: 'Only position-reducing trades allowed' },
    { bit: 12, name: 'ORACLE_PAUSED', hard: true, plain: 'The issuer paused the oracle' },
  ];

  const LIMITS = { maxFeedHours: 1, maxDeviationBps: 150, quorum: 2, sentinels: 3 };

  // NYSE full-day closures and 1 PM early closes, 2026–2027 (ET dates).
  const HOLIDAYS = new Set([
    '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19',
    '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
    '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18',
    '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
  ]);
  const EARLY = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);

  const fmtParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hour12: false,
  });

  function etParts(date) {
    const o = {};
    for (const p of fmtParts.formatToParts(date)) o[p.type] = p.value;
    const hour = +o.hour === 24 ? 0 : +o.hour;
    return {
      ymd: `${o.year}-${o.month}-${o.day}`, weekday: o.weekday,
      h: hour, m: +o.minute, s: +o.second, mins: hour * 60 + +o.minute,
    };
  }

  /* Sessions follow the 24/5 schedule stock tokens reference:
     Overnight Sun 20:00 → Fri 04:00 (between days), Pre 04:00–09:30, Regular 09:30–16:00, Post 16:00–20:00. */
  function session(date) {
    const t = etParts(date || new Date());
    const day = t.weekday;
    const weekend = day === 'Sat' || (day === 'Sun' && t.mins < 20 * 60) || (day === 'Fri' && t.mins >= 20 * 60);
    if (weekend) return { id: 'Closed', label: 'Closed', reason: 'Weekend', t };
    if (HOLIDAYS.has(t.ymd)) return { id: 'Closed', label: 'Closed', reason: 'Market holiday', t };
    const close = EARLY.has(t.ymd) ? 13 * 60 : 16 * 60;
    if (t.mins >= 9 * 60 + 30 && t.mins < close) return { id: 'Regular', label: 'Regular hours', reason: EARLY.has(t.ymd) ? 'Early close 1:00 PM' : 'Bell to bell', t };
    if (t.mins >= 4 * 60 && t.mins < 9 * 60 + 30) return { id: 'PreMarket', label: 'Pre-market', reason: 'Opens 9:30 AM ET', t };
    if (t.mins >= close && t.mins < 20 * 60) return { id: 'PostMarket', label: 'After hours', reason: 'Until 8:00 PM ET', t };
    return { id: 'Overnight', label: 'Overnight', reason: 'Thin liquidity', t };
  }

  /* cond: { session, halt, paused, split, feedH, devPct, silent:[bool,bool,bool], registered, inactive, closingOnly } */
  function check(cond) {
    let r = 0;
    if (cond.registered === false) r |= 1 << 0;
    else {
      if (cond.inactive) r |= 1 << 1;
      if (cond.session === 'Closed') r |= 1 << 2;
      else if (cond.session && cond.session !== 'Regular') r |= 1 << 3;
      if (cond.halt) r |= 1 << 4;
      if (cond.split) r |= 1 << 5;
      if ((cond.feedH || 0) > LIMITS.maxFeedHours) r |= 1 << 6;
      if (Math.abs(cond.devPct || 0) * 100 > LIMITS.maxDeviationBps) r |= 1 << 8;
      if ((cond.silent || []).filter(Boolean).length >= LIMITS.quorum) r |= 1 << 9;
      if (cond.statusStale) r |= 1 << 10;
      if (cond.closingOnly) r |= 1 << 11;
      if (cond.paused) r |= 1 << 12;
    }
    return decode(r);
  }

  function decode(r) {
    const reasons = BITS.filter((b) => r & (1 << b.bit));
    const hard = reasons.some((b) => b.hard);
    return { verdict: hard ? 'Block' : r ? 'Warn' : 'Allow', bits: r, reasons };
  }

  // Scenarios from the testnet demo run; bit values match what the contract returned.
  const PRESETS = {
    regular: { session: 'Regular' },
    closed: { session: 'Closed' },
    stale: { session: 'Closed', feedH: 61 },
    halt: { session: 'Regular', halt: true },
    split: { session: 'Regular', split: true },
    paused: { session: 'Regular', paused: true },
    sentinel: { session: 'Regular', silent: [true, true, false] },
    copycat: { session: 'Regular', registered: false },
    deviation: { session: 'Regular', devPct: -6 },
  };

  // Hours since the market last left a live session. Stock-token price feeds update 24/5,
  // so a closed market means the reference price has stopped moving.
  function closedHours(date) {
    date = date || new Date();
    if (session(date).id !== 'Closed') return 0;
    for (let m = 15; m < 60 * 24 * 5; m += 15) {
      if (session(new Date(date.getTime() - m * 60000)).id !== 'Closed') return m / 60;
    }
    return 120;
  }

  /* Conditions for one token from the live market payload (/api/market).
     Halts, corporate actions, multipliers and asset status are real; feed age follows the calendar.
     Quote deviation, oracle pauses and sentinel quorum are on-chain reads the contract does itself. */
  function fromMarket(tok, now) {
    now = now || new Date();
    const s = session(now);
    const age = tok.t ? (now - new Date(tok.t)) / 60000 : Infinity;
    return {
      registered: true,
      inactive: tok.on === false,
      session: s.id,
      sessionLabel: s.label,
      halt: !!tok.h,
      split: !!(tok.pm || tok.ca),
      feedH: closedHours(now),
      statusStale: s.id !== 'Closed' && age > 10,
      quoteAgeMin: age,
    };
  }

  /* The next opening or closing bell. Sessions change on a 15-minute grid, so stepping in 15 minutes finds it exactly. */
  function nextBell(now) {
    now = now || new Date();
    const open = session(now).id === 'Regular';
    const step = 15 * 60000;
    let t = Math.ceil((now.getTime() + 1) / step) * step;
    for (let i = 0; i < 4 * 24 * 6; i++, t += step) {
      if ((session(new Date(t)).id === 'Regular') !== open) return { kind: open ? 'closes' : 'opens', at: new Date(t) };
    }
    return null;
  }

  /* One week in half-hour slots, Monday 00:00 ET onward, with the verdict a healthy stock token would get in each:
     Allow in regular hours, Warn in extended sessions and the first hour after close, Block once the feed goes stale. */
  function weekProfile() {
    const start = Date.UTC(2027, 0, 4, 5, 0); // Mon 4 Jan 2027, 00:00 ET, an ordinary week
    const slots = [];
    let liveUntil = null; // end of the last half-hour the market was in a live session
    for (let i = 0; i < 336; i++) {
      const d = new Date(start + i * 1800000);
      const s = session(d);
      let feedH = 0;
      if (s.id === 'Closed') feedH = liveUntil == null ? closedHours(d) : (d - liveUntil) / 3600000;
      else liveUntil = new Date(d.getTime() + 1800000);
      const r = check({ session: s.id, feedH });
      slots.push({ at: d, session: s.id, verdict: r.verdict });
    }
    return slots;
  }

  global.Sentra = { BITS, LIMITS, PRESETS, session, etParts, check, decode, HOLIDAYS, closedHours, fromMarket, nextBell, weekProfile };
})(window);
