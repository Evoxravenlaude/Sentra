/* Sentra app shell: layout, router, theme picker, search palette, toasts, splash. */
(function () {
  'use strict';
  const S = window.Sentra, SI = window.SI, Store = window.Store;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, el) => (el || document).querySelector(sel);

  /* ───────── helpers shared by views ───────── */
  const U = {
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    px: (n) => n == null ? '—' : '$' + (n >= 1000 ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toFixed(2)),
    ago(ms) { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + 's' : s < 3600 ? Math.round(s / 60) + 'm' : s < 86400 ? (s / 3600).toFixed(1) + 'h' : Math.round(s / 86400) + 'd'; },
    bps: (t) => t && t.b && t.k ? ((t.k - t.b) / ((t.b + t.k) / 2) * 1e4).toFixed(1) + ' bps' : '—',
    logo: (t, size) => `<img class="logo" src="${Store.logo(t && t.a)}" alt="" width="${size || 32}" height="${size || 32}" style="--s:${size || 32}px" loading="lazy" decoding="async" onerror="this.removeAttribute('src')">`,
    plain(res) {
      if (!res) return 'Checking…';
      if (res.verdict === 'Allow') return 'Clear to trade, lend or settle.';
      const r = res.reasons[0].plain;
      return r + (res.reasons.length > 1 ? ` (+${res.reasons.length - 1} more)` : '') + '.';
    },
    sessionLine(at) {
      const s = S.session(at), t = s.t;
      return { s, time: `${((t.h + 11) % 12) + 1}:${String(t.m).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'} ET` };
    },
    nextChange(from) {
      const cur = S.session(from).id;
      for (let m = 1; m < 60 * 24 * 5; m++) { const d = new Date(from.getTime() + m * 60000); if (S.session(d).id !== cur) return d; }
      return null;
    },
    go: (path) => navigate(path),
    toast,
  };
  window.U = U;

  /* ───────── themes: six options built on the Sentra brand, each with night and day ───────── */
  const PALETTES = {"sentra": {"name": "Sentra", "note": "Black and violet, straight from the logo. The default.", "dark": {"bar": "#050409", "accent": "#6b4bff"}, "light": {"bar": "#f4f2fb", "accent": "#5b3df5"}}, "midnight": {"name": "Midnight", "note": "Deep navy under an indigo glow. Calm for long sessions.", "dark": {"bar": "#04060e", "accent": "#4a52f0"}, "light": {"bar": "#eef1fb", "accent": "#3d49e8"}}, "graphite": {"name": "Graphite", "note": "Neutral charcoal with a violet edge. The quietest.", "dark": {"bar": "#0b0b0d", "accent": "#6b4bff"}, "light": {"bar": "#f2f2f4", "accent": "#5b3df5"}}, "aurora": {"name": "Aurora", "note": "Violet with a teal glow, like a northern sky over the skyline.", "dark": {"bar": "#04070a", "accent": "#6b4bff"}, "light": {"bar": "#eef7f8", "accent": "#5b3df5"}}, "ultraviolet": {"name": "Ultraviolet", "note": "Electric purple on black. The loudest.", "dark": {"bar": "#07030c", "accent": "#8b2be2"}, "light": {"bar": "#f8f1fc", "accent": "#7e22ce"}}, "lavender": {"name": "Lavender", "note": "Soft lilac on plum, with dark lettering on the buttons.", "dark": {"bar": "#0d0a14", "accent": "#b4a5ff"}, "light": {"bar": "#f7f4ff", "accent": "#6b4bff"}}};
  function applyTheme(p, t, save) {
    if (!PALETTES[p]) p = 'sentra';
    if (t !== 'light' && t !== 'dark') t = 'dark';
    root.dataset.palette = p; root.dataset.theme = t;
    $('meta[name="theme-color"]').content = PALETTES[p][t].bar;
    if (save) { try { localStorage.setItem('sentra-theme', JSON.stringify({ p, t })); } catch (e) { /* ignore */ } }
    document.dispatchEvent(new CustomEvent('sentra:theme'));
    syncTheme();
  }
  function setTheme(p, t) {
    const go = () => applyTheme(p, t, true);
    if (document.startViewTransition && !reduce) document.startViewTransition(go); else go();
  }

  /* ───────── shell ───────── */
  const NAV = [
    ['overview', '/app', 'Overview', SI.I.overview],
    ['markets', '/app/markets', 'Markets', SI.I.markets],
    ['check', '/app/check', 'Check', SI.I.check],
    ['alerts', '/app/alerts', 'Alerts', SI.I.alerts],
    ['docs', '/app/docs', 'Docs', SI.I.docs],
  ];
  const app = $('#app');
  app.innerHTML = `
    <aside class="side" aria-label="Main">
      <a class="brand" href="/app">${SI.MARK}<span>SENTRA</span></a>
      <nav style="display:grid;gap:2px">${NAV.map(([id, href, label, ic]) => `<a class="nav-item" data-nav="${id}" href="${href}">${ic}<span>${label}</span>${id === 'alerts' ? '<span class="count" data-unseen hidden></span>' : ''}</a>`).join('')}</nav>
      <div class="side-foot">
        <a class="site-link" href="/">${SI.I.back}<span>Back to the website</span></a>
        <div class="side-session" id="sideSession"></div>
        <div class="theme-row">
          <button class="icon-btn" data-mode aria-label="Switch day or night"></button>
          <button class="icon-btn" data-paint aria-label="Choose colours" aria-haspopup="dialog">${SI.I.paint}</button>
          <span style="margin-left:auto;align-self:center" id="sideLive"></span>
        </div>
      </div>
    </aside>
    <header class="topbar">
      <a class="brand" href="/app">${SI.MARK}<span>SENTRA</span></a>
      <button class="search-btn" data-search aria-label="Search stock tokens">${SI.I.search}<span>Search 200+ stock tokens</span><kbd>⌘K</kbd></button>
      <div class="top-right">
        <span id="topLive"></span>
        <a class="icon-btn site-btn" href="/" aria-label="Back to the website">${SI.MARK}</a>
        <button class="icon-btn" data-mode aria-label="Switch day or night"></button>
        <button class="icon-btn" data-paint aria-label="Choose colours" aria-haspopup="dialog">${SI.I.paint}</button>
      </div>
    </header>
    <main class="view" id="view" tabindex="-1"></main>
    <nav class="tabbar" aria-label="Main">${NAV.map(([id, href, label, ic]) => `<a data-nav="${id}" href="${href}">${ic}<span>${label}</span>${id === 'alerts' ? '<span class="count" data-unseen hidden></span>' : ''}</a>`).join('')}</nav>`;
  // on small screens the sidebar is hidden, so drop the duplicate theme buttons from the sidebar and keep top ones; on desktop hide top ones
  const mqDesk = matchMedia('(min-width: 861px)');
  function placeTheme() {
    app.querySelectorAll('.topbar [data-mode], .topbar [data-paint]').forEach((b) => { b.hidden = mqDesk.matches; });
  }
  mqDesk.addEventListener('change', placeTheme); placeTheme();

  /* theme popover */
  const pop = document.createElement('div');
  pop.className = 'pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Colours');
  pop.innerHTML = `<div class="label">Setting</div><div class="daynight"><button data-t="light">Day</button><button data-t="dark">Night</button></div><div class="label" style="margin-bottom:6px">Colour</div>${Object.entries(PALETTES).map(([id, p]) => `<button class="swatch" data-p="${id}"><span class="c"><i></i></span><span><b>${p.name}</b><small>${p.note}</small></span></button>`).join('')}`;
  document.body.append(pop);
  function syncTheme() {
    app.querySelectorAll('[data-mode]').forEach((b) => { b.innerHTML = root.dataset.theme === 'dark' ? SI.I.sun : SI.I.moon; });
    pop.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === root.dataset.theme));
    pop.querySelectorAll('[data-p]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.p === root.dataset.palette);
      const pal = PALETTES[b.dataset.p][root.dataset.theme];
      b.querySelector('.c').style.background = pal.bar; b.querySelector('.c i').style.background = pal.accent;
    });
  }
  app.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mode]'); const p = e.target.closest('[data-paint]'); const s = e.target.closest('[data-search]');
    if (m) setTheme(root.dataset.palette, root.dataset.theme === 'dark' ? 'light' : 'dark');
    if (p) {
      e.stopPropagation();
      const r = p.getBoundingClientRect();
      const w = Math.min(330, innerWidth - 24);
      pop.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px';
      const below = r.top < innerHeight / 2;
      pop.style.top = below ? (r.bottom + 8) + 'px' : '';
      pop.style.bottom = below ? '' : (innerHeight - r.top + 8) + 'px';
      pop.classList.toggle('open');
    }
    if (s) openPalette();
  });
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target.closest('[data-t]'); const p = e.target.closest('[data-p]');
    if (t) setTheme(root.dataset.palette, t.dataset.t);
    if (p) setTheme(p.dataset.p, root.dataset.theme);
  });
  document.addEventListener('click', () => pop.classList.remove('open'));
  applyTheme(root.dataset.palette, root.dataset.theme, false);

  /* ───────── search palette (⌘K) ───────── */
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="palette" role="dialog" aria-label="Search stock tokens"><input type="search" placeholder="Search by symbol or name…" aria-label="Search" autocomplete="off"><ul role="listbox" aria-label="Stock tokens"></ul></div>`;
  document.body.append(scrim);
  const pin = $('input', scrim), plist = $('ul', scrim);
  let psel = 0;
  function paletteResults() {
    const d = Store.data; const q = pin.value.trim().toUpperCase();
    if (!d) { plist.innerHTML = '<li class="empty">Loading tokens…</li>'; return; }
    let list = d.tokens;
    if (q) list = list.filter((t) => t.s.startsWith(q) || t.n.toUpperCase().includes(q)).sort((a, b) => (b.s === q) - (a.s === q) || (b.s.startsWith(q)) - (a.s.startsWith(q)));
    list = list.slice(0, 12);
    psel = Math.min(psel, Math.max(0, list.length - 1));
    plist.innerHTML = list.length ? list.map((t, i) => {
      const r = Store.verdictOf(t);
      return `<li><a href="${location.pathname.startsWith('/app/check') ? '/app/check?s=' + t.s : '/app/t/' + t.s}" role="option" aria-selected="${i === psel}">${U.logo(t, 30)}<span><b>${t.s}</b> <span class="faint">${U.esc(t.n)}</span></span><span class="price">${U.px(Store.mid(t))}</span>${SI.fig(r.verdict, 18)}</a></li>`;
    }).join('') : '<li class="empty">No stock token matches.</li>';
  }
  function openPalette() { scrim.classList.add('open'); pin.value = ''; psel = 0; paletteResults(); setTimeout(() => pin.focus(), 30); }
  function closePalette() { scrim.classList.remove('open'); }
  pin.addEventListener('input', () => { psel = 0; paletteResults(); });
  pin.addEventListener('keydown', (e) => {
    const n = plist.querySelectorAll('a').length;
    if (e.key === 'ArrowDown') { psel = Math.min(n - 1, psel + 1); paletteResults(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { psel = Math.max(0, psel - 1); paletteResults(); e.preventDefault(); }
    if (e.key === 'Enter') { const a = plist.querySelectorAll('a')[psel]; if (a) { closePalette(); navigate(a.getAttribute('href')); } }
  });
  scrim.addEventListener('click', (e) => { if (e.target === scrim) closePalette(); const a = e.target.closest('a'); if (a) closePalette(); });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); scrim.classList.contains('open') ? closePalette() : openPalette(); }
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); }
    if (e.key === 'Escape') { closePalette(); pop.classList.remove('open'); }
  });

  /* ───────── toasts + notifications ───────── */
  const toasts = document.createElement('div');
  toasts.id = 'toasts'; toasts.setAttribute('aria-live', 'polite');
  document.body.append(toasts);
  function toast(html, href) {
    const t = document.createElement(href ? 'a' : 'div');
    t.className = 'toast'; t.innerHTML = html;
    if (href) t.href = href;
    toasts.append(t);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 5200);
  }
  Store.onEvent((e) => {
    if (e.session) {
      toast(`${SI.session(e.session, 22)}<span>NYSE is now <b>${S.session().label.toLowerCase()}</b>.</span>`);
      return;
    }
    toast(`${SI.fig(e.to, 22)}<span><b>${e.sym}</b> changed from ${e.from} to <b>${e.to}</b></span>`, '/app/t/' + e.sym);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      const title = `${e.sym}: ${e.from} → ${e.to}`;
      const opts = { body: 'Sentra verdict changed. Reason bits ' + e.bits + '.', icon: '/assets/icon-192.png', badge: '/assets/icon-192.png', tag: 'sentra-' + e.sym, data: { url: '/app/t/' + e.sym } };
      const viaSW = navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)) : Promise.reject();
      viaSW.catch(() => { try { new Notification(title, opts); } catch (err) { /* not supported */ } });
    }
    syncUnseen();
  });
  function syncUnseen() {
    const n = Store.unseen();
    app.querySelectorAll('[data-unseen]').forEach((el) => { el.hidden = !n; el.textContent = n > 9 ? '9+' : n; });
  }

  /* ───────── live status + session in the chrome ───────── */
  function chrome() {
    const { s, time } = U.sessionLine();
    const nx = U.nextChange(new Date());
    let left = '';
    if (nx) { const m = Math.round((nx - Date.now()) / 60000); left = m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; }
    $('#sideSession').innerHTML = `${SI.session(s.id, 26)}<div><b>NYSE · ${s.label}</b><small>${time}${left ? ' · next change in ' + left : ''}</small></div>`;
    const st = Store.status === 'loading' ? 'stale' : Store.status;
    const label = Store.status === 'live' ? 'Live' : Store.status === 'stale' ? 'Reconnecting' : Store.status === 'loading' ? 'Connecting' : 'Offline';
    const html = `<span style="display:inline-flex;align-items:center;gap:6px;font:600 12px var(--sans);color:var(--muted)" title="Market feed: ${label}">${SI.live(st, 20)}<span class="live-word">${label}</span></span>`;
    $('#sideLive').innerHTML = html;
    $('#topLive').innerHTML = mqDesk.matches ? html : SI.live(st, 22);
  }
  setInterval(chrome, 15000);

  /* ───────── router ───────── */
  const BASE = '/app';
  const REDIRECT = { '/app/index.html': '/app', '/app/': '/app' };
  let cleanup = null, current = '';
  const view = $('#view');
  function match(path) {
    path = path.startsWith(BASE) ? path.slice(BASE.length) : path;
    if (path === '/' || path === '') return ['overview', {}];
    let m;
    if ((m = path.match(/^\/t\/([A-Za-z0-9.\-]+)\/?$/))) return ['token', { sym: decodeURIComponent(m[1]).toUpperCase() }];
    const id = path.replace(/^\/|\/$/g, '');
    if (window.Views[id]) return [id, {}];
    return ['notfound', {}];
  }
  function render() {
    let path = location.pathname;
    if (REDIRECT[path]) { const to = REDIRECT[path]; history.replaceState(null, '', to); path = location.pathname; }
    const [id, params] = match(path);
    params.query = new URLSearchParams(location.search);
    params.hash = location.hash.slice(1);
    const key = path + location.search;
    if (key === current && cleanup) { if (params.hash && window.Views[id].onHash) window.Views[id].onHash(params.hash); return; }
    current = key;
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const navId = id === 'token' ? 'markets' : id;
    app.querySelectorAll('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === navId ? 'page' : 'false'));
    view.innerHTML = '';
    view.classList.remove('view-in'); void view.offsetWidth; view.classList.add('view-in');
    const V = window.Views[id] || window.Views.notfound;
    document.title = (typeof V.title === 'function' ? V.title(params) : V.title) + ' · Sentra';
    cleanup = V.render(view, params) || null;
    if (!params.hash) window.scrollTo(0, 0);
    if (id === 'alerts') { Store.markSeen(); syncUnseen(); }
  }
  function navigate(path, replace) {
    if (path === location.pathname + location.search + location.hash) return;
    history[replace ? 'replaceState' : 'pushState'](null, '', path);
    render();
    view.focus({ preventScroll: true });
  }
  U.navigate = navigate;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !(url.pathname === BASE || url.pathname.startsWith(BASE + '/'))) return;
    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });
  addEventListener('popstate', render);

  /* ───────── boot: splash shows real progress, then the app ───────── */
  const splash = $('#splash'), step = $('#splashStep');
  const t0 = performance.now();
  let booted = false;
  function boot() {
    if (booted) return; booted = true;
    const wait = Math.max(0, 380 - (performance.now() - t0));
    setTimeout(() => { splash.classList.add('done'); setTimeout(() => splash.remove(), 500); }, wait);
  }
  step.textContent = 'Reading the NYSE calendar';
  render(); chrome(); syncUnseen();
  setTimeout(() => { if (!booted) step.textContent = 'Connecting to the live feed'; }, 250);
  Store.subscribe((d, status) => {
    chrome();
    if (d && !booted) { step.textContent = `Checking ${d.count} stock tokens`; boot(); }
    if (!d && status === 'offline') boot();
  });
  setTimeout(boot, 4000); // never hold the app hostage to the network
  Store.start();
})();
