/* Sentra · shared chrome: nav with theme picker, footer, magnetic buttons, reveal-on-scroll, live market store. */
(function () {
  'use strict';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const page = document.body.dataset.page || 'home';
  const CONFIG = window.SENTRA_CONFIG || {};
  const REPO = CONFIG.repo || 'https://github.com/Evoxravenlaude/Stock-Hours-Guard';
  const CONTACT = CONFIG.contact || '';

  /* ── themes (Hood Names palettes) ── */
  const PALETTES = {"slate":{"name":"Slate","note":"Cool slate with a neon edge. The default.","dark":{"bar":"#14171c","accent":"#ccff00"},"light":{"bar":"#e7e9ec","accent":"#ccff00"}},"brass":{"name":"Brass","note":"Ivory and brass on oat by day, espresso by night. The quietest.","dark":{"bar":"#1b1511","accent":"#d9b98a"},"light":{"bar":"#efe8dc","accent":"#2b1f17"}},"enamel":{"name":"Enamel blue","note":"Blue enamel, like an old European street sign.","dark":{"bar":"#0b1030","accent":"#ccff00"},"light":{"bar":"#e9eef7","accent":"#ccff00"}},"claret":{"name":"Claret","note":"Deep claret with gold lettering, like an old shopfront.","dark":{"bar":"#180c10","accent":"#e2c27e"},"light":{"bar":"#f2ece5","accent":"#5c1f2c"}},"onyx":{"name":"Onyx","note":"Black, white and neon. The loudest.","dark":{"bar":"#050505","accent":"#ccff00"},"light":{"bar":"#f2f2f2","accent":"#ccff00"}}};

  function applyTheme(p, t, save) {
    if (!PALETTES[p]) p = 'slate';
    if (t !== 'light' && t !== 'dark') t = 'dark';
    root.dataset.palette = p;
    root.dataset.theme = t;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    meta.content = PALETTES[p][t].bar;
    if (save) { try { localStorage.setItem('sentra-theme', JSON.stringify({ p, t })); } catch (e) { /* private mode */ } }
    document.dispatchEvent(new CustomEvent('sentra:theme', { detail: { p, t } }));
  }
  applyTheme(root.dataset.palette, root.dataset.theme, false);

  const MARK = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 1.6a10.4 10.4 0 0 0 0 20.8z" fill="currentColor"/><circle class="eye" cx="16.2" cy="10.4" r="2.3"/></svg>';
  window.SentraMark = MARK;
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const PAINT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.6" fill="currentColor"/><circle cx="12" cy="7.5" r="1.6" fill="currentColor"/><circle cx="15.5" cy="10" r="1.6" fill="currentColor"/><path d="M12 21c-1.5 0-2-1-2-2s1-2 2.5-2H15a6 6 0 0 0 6-6"/></svg>';

  const LINKS = [
    ['home', '/', 'Home'],
    ['how', '/how', 'How it works'],
    ['playground', '/playground', 'Playground'],
    ['board', '/board', 'Live board'],
    ['developers', '/developers', 'Docs'],
  ];
  const TITLES = { '/': 'Home', '/how': 'How it works', '/playground': 'Playground', '/board': 'Live board', '/developers': 'Docs', '/app': 'Sentra app' };

  /* ── nav ── */
  const nav = document.createElement('nav');
  nav.className = 'nav';
  nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = `
    <a class="brand" href="/" aria-label="Sentra home">${MARK}<span>Sentra</span></a>
    <ul class="nav-links">${LINKS.map(([id, href, label]) => `<li><a href="${href}"${id === page ? ' aria-current="page"' : ''}>${label}</a></li>`).join('')}<li class="menu-only"><a href="/app">Open the app →</a></li></ul>
    <button class="icon-btn" id="modeBtn" aria-label="Switch day or night"></button>
    <button class="icon-btn" id="paintBtn" aria-label="Choose colours" aria-expanded="false" aria-controls="themePop">${PAINT}</button>
    <a class="btn accent nav-app" href="/app"><span>Open app</span></a>
    <button class="icon-btn menu-btn" aria-label="Menu" aria-expanded="false"><svg viewBox="0 0 18 18"><path d="M2 6h14M2 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
    <div class="theme-pop" id="themePop" role="dialog" aria-label="Colours">
      <h4 class="eyebrow">Setting</h4>
      <div class="daynight"><button data-t="light">${'Day'}</button><button data-t="dark">Night</button></div>
      <h4 class="eyebrow">Colour</h4>
      <div class="swatches">${Object.entries(PALETTES).map(([id, p]) => `<button class="swatch" data-p="${id}"><span class="chip" style="background:${p.dark.bar}"><i style="background:${p.dark.accent}"></i></span><span><b>${p.name}</b><small>${p.note}</small></span></button>`).join('')}</div>
    </div>`;
  document.body.prepend(nav);
  const skip = document.createElement('a');
  skip.className = 'skip'; skip.href = '#main'; skip.textContent = 'Skip to content';
  document.body.prepend(skip);

  const menuBtn = nav.querySelector('.menu-btn');
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
    pop.classList.remove('open');
  });
  const pop = nav.querySelector('#themePop');
  const paintBtn = nav.querySelector('#paintBtn');
  const modeBtn = nav.querySelector('#modeBtn');
  function syncThemeUI() {
    modeBtn.innerHTML = root.dataset.theme === 'dark' ? SUN : MOON;
    pop.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === root.dataset.theme));
    pop.querySelectorAll('[data-p]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.p === root.dataset.palette);
      const pal = PALETTES[b.dataset.p][root.dataset.theme];
      b.querySelector('.chip').style.background = pal.bar;
      b.querySelector('.chip i').style.background = pal.accent;
    });
  }
  syncThemeUI();
  function setTheme(p, t) {
    const go = () => { applyTheme(p, t, true); syncThemeUI(); };
    if (document.startViewTransition && !reduce) document.startViewTransition(go); else go();
  }
  modeBtn.addEventListener('click', () => setTheme(root.dataset.palette, root.dataset.theme === 'dark' ? 'light' : 'dark'));
  paintBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = pop.classList.toggle('open');
    paintBtn.setAttribute('aria-expanded', open);
    nav.classList.remove('open');
  });
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target.closest('[data-t]'); const p = e.target.closest('[data-p]');
    if (t) setTheme(root.dataset.palette, t.dataset.t);
    if (p) setTheme(p.dataset.p, root.dataset.theme);
  });
  document.addEventListener('click', () => { pop.classList.remove('open'); paintBtn.setAttribute('aria-expanded', 'false'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pop.classList.remove('open'); nav.classList.remove('open'); } });

  /* ── footer: a closing call to action and links; the details live in the docs ── */
  const foot = document.createElement('footer');
  foot.className = 'foot';
  foot.innerHTML = `
    <div class="wrap">
      <div class="foot-cta">
        <div>
          <h2 class="wide lg">The chain never sleeps.</h2>
          <p class="thin lg" style="margin-top:6px">Your contract shouldn't trade blind.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn accent" href="/playground"><span>Run a check <span class="arrow">→</span></span></a>
          <a class="btn ghost" href="/app"><span>Open the app</span></a>
        </div>
      </div>
      <div class="foot-word" aria-hidden="true">sentra<span>.</span></div>
      <div class="foot-row">
        <nav aria-label="Footer">${LINKS.map(([, href, label]) => `<a href="${href}">${label}</a>`).join('')}<a href="/app">App</a><a href="/developers#legal">Legal</a><a href="${REPO}" target="_blank" rel="noopener">GitHub ↗</a></nav>
        <small>© ${new Date().getFullYear()} Sentra</small>
      </div>
    </div>`;
  document.body.append(foot);

  /* ── reveal on scroll ── */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  function watchReveal(scope) { (scope || document).querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el)); }
  watchReveal();
  window.SentraReveal = watchReveal;

  /* ── magnetic buttons: the button leans toward the pointer; a fill grows from where it enters ── */
  function magnet(btn) {
    if (btn._mag) return; btn._mag = true;
    btn.addEventListener('pointerenter', (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--fx', (e.clientX - r.left) + 'px');
      btn.style.setProperty('--fy', (e.clientY - r.top) + 'px');
    });
    if (!finePointer || reduce) return;
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      btn.style.setProperty('--mx', (dx * 14).toFixed(1) + 'px');
      btn.style.setProperty('--my', (dy * 10).toFixed(1) + 'px');
    });
    btn.addEventListener('pointerleave', () => { btn.style.setProperty('--mx', '0px'); btn.style.setProperty('--my', '0px'); });
  }
  document.querySelectorAll('.btn').forEach(magnet);
  window.SentraMagnet = magnet;

  /* ── live market store: one poller shared by every component on the page ── */
  const subs = new Set();
  let timer = null, interval = 30000, query = '', data = null, status = 'idle', lastError = null;
  const HIST_KEY = 'sentra-hist-v1';
  const HIST_SYMS = ['NVDA', 'AAPL', 'TSLA', 'SPY', 'QQQ'];
  let hist = {};
  try { hist = JSON.parse(localStorage.getItem(HIST_KEY) || '{}'); } catch (e) { hist = {}; }

  function record(d) {
    const cutoff = Date.now() - 6 * 3600 * 1000;
    for (const t of d.tokens) {
      if (!HIST_SYMS.includes(t.s) || t.b == null || t.k == null) continue;
      const at = t.t ? Date.parse(t.t) : Date.now();
      const arr = (hist[t.s] = (hist[t.s] || []).filter((p) => p[0] > cutoff));
      const mid = +((t.b + t.k) / 2).toFixed(4);
      const last = arr[arr.length - 1];
      if (last && last[0] >= at) continue;
      arr.push([at, mid, t.b, t.k]);
      if (arr.length > 1500) arr.splice(0, arr.length - 1500);
    }
    try { localStorage.setItem(HIST_KEY, JSON.stringify(hist)); } catch (e) { /* full */ }
  }

  async function poll() {
    clearTimeout(timer);
    if (document.hidden) return;
    try {
      const r = await fetch('/api/market' + query, { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d.tokens) throw new Error('bad payload');
      d.receivedAt = Date.now();
      d.bySym = Object.fromEntries(d.tokens.map((t) => [t.s, t]));
      data = d; status = 'live'; lastError = null;
      record(d);
    } catch (e) {
      status = data ? 'stale' : 'error'; lastError = String(e.message || e);
    }
    subs.forEach((fn) => { try { fn(data, status, lastError); } catch (e) { console.error(e); } });
    timer = setTimeout(poll, interval);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && subs.size) poll(); });

  window.SentraMarket = {
    subscribe(fn, opts) {
      opts = opts || {};
      if (opts.interval) interval = Math.min(interval, opts.interval);
      if (opts.symbols && !query) query = '';
      subs.add(fn);
      if (data) fn(data, status, lastError);
      if (subs.size === 1) poll();
      return () => subs.delete(fn);
    },
    get data() { return data; },
    get status() { return status; },
    history(sym) { return (hist[sym] || []).slice(); },
    logo(addr) { return addr ? 'https://cdn.robinhood.com/ncw_assets/logos/' + addr.toLowerCase() + '.png' : ''; },
    mid(t) { return t && t.b != null && t.k != null ? (t.b + t.k) / 2 : null; },
  };

  /* ── figures: verdicts, live feed and session as shapes, not glowing pills ── */
  const SI = window.SI;
  window.Chip = function (kind, text, size) {
    const k = String(kind || 'unknown').toLowerCase();
    return `${SI.fig(k, size || 22, 'pop-in')}<b>${text}</b>`;
  };
  window.setChip = function (el, kind, text, size) {
    if (!el) return;
    const key = kind + '|' + text;
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    el.className = el.className.replace(/\bv-\w+/g, '').trim() + ' v-' + String(kind).toLowerCase();
    el.innerHTML = window.Chip(kind, text, size);
  };
  function figs(scope) {
    (scope || document).querySelectorAll('[data-fig]').forEach((el) => { el.outerHTML = SI.fig(el.dataset.fig, +el.dataset.size || 20); });
  }
  figs();
  window.SentraFigs = figs;

  /* ── intro: once per visit, the mark turns while the market loads ── */
  const firstVisit = !sessionStorage.getItem('sentra-seen');
  try { sessionStorage.setItem('sentra-seen', '1'); } catch (e) { /* ignore */ }
  if (firstVisit && !reduce && !document.prerendering) {
    const intro = document.createElement('div');
    intro.id = 'intro';
    intro.setAttribute('aria-hidden', 'true');
    intro.innerHTML = `<div><svg class="intro-mark" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path class="half" d="M12 1.6a10.4 10.4 0 0 0 0 20.8z" fill="currentColor"/><circle class="eye" cx="16.2" cy="10.4" r="2.3"/></svg><div class="intro-word"><span>Sentra</span></div><div class="intro-count" id="introCount">reading the market</div></div>`;
    document.body.append(intro);
    const t0 = performance.now();
    let gone = false;
    const end = () => {
      if (gone) return; gone = true;
      setTimeout(() => { intro.classList.add('out'); setTimeout(() => intro.remove(), 900); }, Math.max(0, 750 - (performance.now() - t0)));
    };
    setTimeout(end, 1800);
    window.SentraMarket.subscribe((d, st) => { if (d) { const c = intro.querySelector('#introCount'); if (c) c.textContent = d.count + ' stock tokens checked'; } if (d || st === 'error') end(); });
  }

  /* ── page transitions: a panel sweeps up with the next page's name, then lifts off the new page ── */
  const tx = document.createElement('div');
  tx.id = 'tx';
  tx.setAttribute('aria-hidden', 'true');
  tx.innerHTML = `<div class="tx-in"><span class="tx-mark">${MARK}</span><span class="tx-title"></span><span class="tx-bar"><i></i></span></div>`;
  document.body.append(tx);
  const txTitle = tx.querySelector('.tx-title');
  function reveal() {
    let from = null;
    try { from = sessionStorage.getItem('sentra-tx'); sessionStorage.removeItem('sentra-tx'); } catch (e) { /* ignore */ }
    if (!from || reduce) return;
    txTitle.textContent = TITLES[location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/'] || '';
    tx.className = 'cover';
    requestAnimationFrame(() => requestAnimationFrame(() => { tx.className = 'leave'; setTimeout(() => { tx.className = ''; }, 700); }));
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', reveal, { once: true }); else reveal();
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || reduce || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/assets/')) return;
    const here = location.pathname.replace(/\.html$/, '') || '/';
    const there = url.pathname.replace(/\.html$/, '') || '/';
    if (there === here) return; // same-page anchors scroll normally
    e.preventDefault();
    nav.classList.remove('open');
    txTitle.textContent = TITLES[there.startsWith('/app') ? '/app' : there] || '';
    try { sessionStorage.setItem('sentra-tx', here); } catch (err) { /* ignore */ }
    tx.className = 'enter';
    setTimeout(() => { location.href = url.href; }, 420);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) tx.className = ''; });
})();
