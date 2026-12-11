/* Sentra figures and icons. Verdicts are shapes as well as colours, so they read without colour too:
   Allow = circle with a tick, Warn = triangle with a bar, Block = octagon (stop sign) with a bar. */
(function () {
  'use strict';
  const svg = (body, vb) => `<svg viewBox="${vb || '0 0 24 24'}" aria-hidden="true" focusable="false">${body}</svg>`;
  const stroke = (d) => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);

  const SHAPES = {
    allow: '<circle cx="12" cy="12" r="10.5" fill="var(--allow)"/><path d="M7.4 12.4l3.1 3.1 6.1-6.6" fill="none" stroke="var(--paper)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    warn: '<path d="M12 2.6c.6 0 1.2.3 1.5.9l8.6 15.3c.7 1.2-.2 2.7-1.5 2.7H3.4c-1.3 0-2.2-1.5-1.5-2.7L10.5 3.5c.3-.6.9-.9 1.5-.9z" fill="var(--warn)"/><path d="M12 9v4.6" stroke="var(--paper)" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.4" fill="var(--paper)"/>',
    block: '<path d="M8.1 1.8h7.8l5.5 5.5v7.8l-5.5 5.5H8.1l-5.5-5.5V7.3z" fill="var(--block)" transform="translate(0 0.6)"/><path d="M7.2 12.6h9.6" stroke="var(--paper)" stroke-width="2.6" stroke-linecap="round"/>',
    unknown: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--field)" stroke-width="2" stroke-dasharray="3 3"/>',
  };
  const WORD = { allow: 'Allow', warn: 'Warn', block: 'Block', unknown: 'Checking' };

  function fig(kind, size, extraClass) {
    kind = String(kind || 'unknown').toLowerCase();
    if (!SHAPES[kind]) kind = 'unknown';
    return `<span class="fig ${extraClass || ''}" style="--s:${size || 20}px" role="img" aria-label="${WORD[kind]}">${svg(SHAPES[kind])}</span>`;
  }

  // verdict figure with its word
  function verdict(kind, size, word) {
    const k = String(kind || 'unknown').toLowerCase();
    return `<span class="verdict v-${k}">${fig(k, size)}<span class="vt">${word || WORD[k] || k}</span></span>`;
  }

  // live feed figure: a mast with signal arcs. live = arcs lit, stale = one arc, offline = struck through
  function live(state, size) {
    const c = state === 'live' ? 'var(--allow)' : state === 'stale' ? 'var(--warn)' : 'var(--faint)';
    const arcs = state === 'live'
      ? '<path class="arc a1" d="M8.2 8.6a5.4 5.4 0 0 0 0 6.8M15.8 8.6a5.4 5.4 0 0 1 0 6.8"/><path class="arc a2" d="M5.4 5.8a9.4 9.4 0 0 0 0 12.4M18.6 5.8a9.4 9.4 0 0 1 0 12.4"/>'
      : state === 'stale' ? '<path d="M8.2 8.6a5.4 5.4 0 0 0 0 6.8M15.8 8.6a5.4 5.4 0 0 1 0 6.8"/>' : '<path d="M5 5l14 14"/>';
    const label = state === 'live' ? 'Live' : state === 'stale' ? 'Reconnecting' : 'Offline';
    return `<span class="fig live-fig" style="--s:${size || 20}px;color:${c}" role="img" aria-label="${label}">${svg(`<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${arcs}</g><circle cx="12" cy="12" r="2.4" fill="currentColor"/>`)}</span>`;
  }

  // session figure: sun for regular hours, horizon for pre/after, moon overnight, moon with a bar when closed
  function session(id, size) {
    const s = size || 20;
    const k = { Regular: 'reg', PreMarket: 'pre', PostMarket: 'post', Overnight: 'night', Closed: 'closed' }[id] || 'closed';
    const c = k === 'reg' ? 'var(--allow)' : k === 'closed' ? 'var(--faint)' : 'var(--warn)';
    const body = {
      reg: '<circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M5.4 18.6l1.5-1.5M17.1 6.9l1.5-1.5"/></g>',
      pre: '<path d="M6.5 16a5.5 5.5 0 0 1 11 0z" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 19.5h18M12 5v2.4M5.6 8.6l1.6 1.6M18.4 8.6l-1.6 1.6"/></g>',
      post: '<path d="M6.5 16a5.5 5.5 0 0 1 11 0z" fill="currentColor" opacity=".55"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 19.5h18M12 4.4v3.2M10.4 6.2L12 7.8l1.6-1.6"/></g>',
      night: '<path d="M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z" fill="currentColor"/>',
      closed: '<path d="M18 14.6A7.2 7.2 0 0 1 9.4 6a7.2 7.2 0 1 0 8.6 8.6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 20L20 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    }[k];
    return `<span class="fig" style="--s:${s}px;color:${c}" aria-hidden="true">${svg(body)}</span>`;
  }

  const I = {
    overview: stroke('M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z'),
    markets: stroke('M4 18l5-6 4 3 7-9M4 21h16'),
    check: stroke('M12 3l7.5 3v5.5c0 4.4-3.2 8.4-7.5 9.5-4.3-1.1-7.5-5.1-7.5-9.5V6zM8.6 12l2.4 2.4 4.4-4.8'),
    alerts: stroke('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0'),
    docs: stroke('M5 4.5h9l5 5V19.5H5zM14 4.5v5h5M8.5 13h7M8.5 16.5h7'),
    search: stroke('M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4zM16 16l4.5 4.5'),
    sun: stroke('M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'),
    moon: stroke('M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'),
    paint: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="10" r="1.6" fill="currentColor"/><circle cx="12" cy="7.5" r="1.6" fill="currentColor"/><circle cx="15.5" cy="10" r="1.6" fill="currentColor"/><path d="M12 21c-1.5 0-2-1-2-2s1-2 2.5-2H15a6 6 0 0 0 6-6" fill="none" stroke="currentColor" stroke-width="1.8"/>'),
    star: stroke('M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z'),
    starOn: svg('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'),
    bell: stroke('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0'),
    bellOn: svg('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" fill="currentColor"/><path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
    back: stroke('M15 5l-7 7 7 7'),
    chevron: stroke('M9 5l7 7-7 7'),
    copy: stroke('M9 9h10v11H9zM5 15V4h10'),
    plus: stroke('M12 5v14M5 12h14'),
    close: stroke('M6 6l12 12M18 6L6 18'),
    reset: stroke('M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5'),
    ext: stroke('M14 5h5v5M19 5l-8 8M18 14v5H5V6h5'),
  };

  const MARK = '<svg class="mark" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path class="s1" d="M54 8H94L73 29H50L37 42L49 54H8Z"/><path class="s2" d="M46 92H6L27 71H50L63 58L51 46H92Z"/></g></svg>';

  /* Price flash: a cell tints green or red for a moment when its number moves. */
  const last = new WeakMap();
  function flash(el, value) {
    if (!el || value == null || !isFinite(value)) return;
    const prev = last.get(el);
    last.set(el, value);
    if (prev == null || prev === value || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.classList.remove('flash-up', 'flash-down');
    void el.offsetWidth;
    el.classList.add(value > prev ? 'flash-up' : 'flash-down');
  }

  window.SI = { fig, verdict, live, session, I, MARK, flash };
})();
