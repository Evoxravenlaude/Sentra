/* Sentra store: live market polling, per-visitor preferences (watchlist, alerts), quote history, verdict-change events. */
(function () {
  'use strict';
  const S = window.Sentra;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or private mode */ } },
  };

  const prefs = {
    watch: LS.get('sentra-watch', ['NVDA', 'AAPL', 'TSLA', 'SPY', 'QQQ']),
    alerts: LS.get('sentra-alerts', {}), // sym → 'any' | 'block'
    log: LS.get('sentra-log', []), // [{t, sym, from, to, bits}]
    seen: LS.get('sentra-seen', 0), // last time the alerts page was opened
  };
  const save = () => { LS.set('sentra-watch', prefs.watch); LS.set('sentra-alerts', prefs.alerts); LS.set('sentra-log', prefs.log.slice(0, 200)); LS.set('sentra-seen', prefs.seen); };

  let hist = LS.get('sentra-hist-v2', {});
  let focus = null; // symbol whose history we're also keeping (token page)
  const histSyms = () => new Set(prefs.watch.concat(focus ? [focus] : []));

  let data = null, status = 'loading', lastError = null, timer = null, lastVerdicts = null, lastSession = null;
  const subs = new Set();
  const emit = () => subs.forEach((fn) => { try { fn(data, status); } catch (e) { console.error(e); } });

  function record(d) {
    const keep = histSyms();
    const cutoff = Date.now() - 6 * 3600 * 1000;
    for (const k of Object.keys(hist)) if (!keep.has(k)) delete hist[k];
    for (const s of keep) {
      const t = d.bySym[s];
      if (!t || t.b == null || t.k == null) continue;
      const at = t.t ? Date.parse(t.t) : Date.now();
      const arr = (hist[s] = (hist[s] || []).filter((p) => p[0] > cutoff));
      const last = arr[arr.length - 1];
      if (last && last[0] >= at) continue;
      arr.push([at, +((t.b + t.k) / 2).toFixed(4), t.b, t.k]);
      if (arr.length > 1440) arr.splice(0, arr.length - 1440);
    }
    LS.set('sentra-hist-v2', hist);
  }

  function verdicts(d) {
    const out = {};
    for (const t of d.tokens) { const r = S.check(S.fromMarket(t)); out[t.s] = { v: r.verdict, bits: r.bits }; }
    return out;
  }

  const listeners = new Set(); // change events for toasts / notifications
  function diff(d) {
    const now = verdicts(d);
    const sess = S.session().id;
    const events = [];
    if (lastVerdicts) {
      for (const [sym, rule] of Object.entries(prefs.alerts)) {
        const a = lastVerdicts[sym], b = now[sym];
        if (!a || !b || (a.v === b.v && a.bits === b.bits)) continue;
        if (rule === 'block' && b.v !== 'Block' && a.v !== 'Block') continue;
        events.push({ t: Date.now(), sym, from: a.v, to: b.v, bits: b.bits });
      }
    }
    if (lastSession && lastSession !== sess) events.push({ t: Date.now(), sym: null, session: sess });
    lastVerdicts = now; lastSession = sess;
    if (events.length) {
      prefs.log = events.concat(prefs.log).slice(0, 200);
      save();
      listeners.forEach((fn) => events.forEach((e) => fn(e)));
    }
  }

  async function poll() {
    clearTimeout(timer);
    if (document.hidden && Object.keys(prefs.alerts).length === 0) return; // background tabs only poll when alerts are on
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 9000);
      const r = await fetch('/api/market', { headers: { accept: 'application/json' }, signal: ctrl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!Array.isArray(d.tokens)) throw new Error('bad payload');
      d.receivedAt = Date.now();
      d.bySym = Object.fromEntries(d.tokens.map((t) => [t.s, t]));
      data = d; status = 'live'; lastError = null;
      record(d);
      diff(d);
    } catch (e) {
      status = data ? 'stale' : 'offline'; lastError = String(e.message || e);
    }
    emit();
    timer = setTimeout(poll, document.hidden ? 60000 : 15000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  window.Store = {
    start: poll,
    refresh: poll,
    subscribe(fn) { subs.add(fn); fn(data, status); return () => subs.delete(fn); },
    onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get data() { return data; },
    get status() { return status; },
    get error() { return lastError; },
    token(sym) { return data && data.bySym[sym]; },
    verdictOf(tok, at) { return tok ? S.check(S.fromMarket(tok, at)) : null; },
    history(sym) { return (hist[sym] || []).slice(); },
    focus(sym) { focus = sym; if (data) record(data); },
    logo(addr) { return addr ? 'https://cdn.robinhood.com/ncw_assets/logos/' + addr.toLowerCase() + '.png' : ''; },
    mid(t) { return t && t.b != null && t.k != null ? (t.b + t.k) / 2 : null; },
    prefs,
    isWatched: (s) => prefs.watch.includes(s),
    toggleWatch(s) { prefs.watch = prefs.watch.includes(s) ? prefs.watch.filter((x) => x !== s) : prefs.watch.concat(s); save(); if (data) record(data); emit(); },
    alertRule: (s) => prefs.alerts[s] || null,
    setAlert(s, rule) { if (rule) prefs.alerts[s] = rule; else delete prefs.alerts[s]; save(); emit(); },
    clearLog() { prefs.log = []; save(); emit(); },
    markSeen() { prefs.seen = Date.now(); save(); },
    unseen() { return prefs.log.filter((e) => e.t > prefs.seen).length; },
  };
})();
