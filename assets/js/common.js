/* Sentra · shared chrome and effects: nav, footer, live session pill, venom buttons,
   liquid page transitions, reveal-on-scroll. */
(function () {
  'use strict';
  const S = window.Sentra;
  const REPO = 'https://github.com/Evoxravenlaude/Stock-Hours-Guard';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = document.body.dataset.page || 'home';

  const MARK = `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 1.5a10.5 10.5 0 0 0 0 21z" fill="currentColor"/><circle cx="16.2" cy="10.4" r="2.1" fill="currentColor"/></svg>`;
  window.SentraMark = MARK;

  const LINKS = [
    ['home', '/', 'Home'],
    ['how', '/how', 'How it works'],
    ['playground', '/playground', 'Playground'],
    ['board', '/board', 'Board'],
    ['developers', '/developers', 'Developers'],
  ];

  /* ── nav ── */
  const nav = document.createElement('nav');
  nav.className = 'nav';
  nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = `
    <a class="brand" href="/" aria-label="Sentra home">${MARK}<span>Sentra</span></a>
    <ul class="nav-links">${LINKS.map(([id, href, label]) => `<li><a href="${href}"${id === page ? ' aria-current="page"' : ''}>${label}</a></li>`).join('')}</ul>
    <span class="nav-status" title="NYSE session, Eastern Time"><span class="dot" id="navDot"></span><span class="label">NYSE&nbsp;·&nbsp;</span><span id="navSession">…</span></span>
    <button class="menu-btn" aria-label="Menu" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M2 6h14M2 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;
  document.body.prepend(nav);
  const menuBtn = nav.querySelector('.menu-btn');
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });

  function tickSession() {
    const s = S.session();
    const dot = document.getElementById('navDot');
    dot.className = 'dot ' + (s.id === 'Regular' ? 'allow' : s.id === 'Closed' ? 'block' : 'warn');
    document.getElementById('navSession').textContent = s.label;
  }
  tickSession();
  setInterval(tickSession, 15000);

  // nav colour flips over dark sections
  const darkEls = () => [...document.querySelectorAll('.dark, [data-nav-dark]')];
  function navTone() {
    const y = 40;
    const onDark = darkEls().some((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= y && r.bottom >= y && getComputedStyle(el).visibility !== 'hidden';
    });
    nav.classList.toggle('on-dark', onDark);
  }
  addEventListener('scroll', navTone, { passive: true });
  addEventListener('resize', navTone);
  window.SentraNavTone = navTone;

  /* ── footer ── */
  const foot = document.createElement('footer');
  foot.className = 'foot';
  foot.innerHTML = `
    <div class="wrap">
      <div class="foot-cta">
        <div>
          <p class="eyebrow">One call before you touch a stock token</p>
          <h2 class="display" style="margin-top:16px">The chain never sleeps.<br><em>Your contract shouldn't trade blind.</em></h2>
        </div>
        <a class="btn acid" data-venom href="/playground">Run a check <span class="arrow">→</span></a>
      </div>
      <div class="foot-word" aria-hidden="true">sentra</div>
      <div class="foot-bottom">
        <div>Sentra (formerly Stock-Hours Guard). Live on Robinhood Chain testnet, chain 46630.<br>Independent project. Not affiliated with or endorsed by Robinhood Markets, Inc. Nothing here is investment advice.</div>
        <div class="foot-links">${LINKS.map(([, href, label]) => `<a href="${href}">${label}</a>`).join('')}<a href="${REPO}" target="_blank" rel="noopener">GitHub ↗</a></div>
      </div>
    </div>`;
  document.body.append(foot);

  /* ── reveal on scroll ── */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal, .split-line, [data-reveal]').forEach((el) => io.observe(el));

  /* ── venom buttons: a gooey tendril reaches from the button to the cursor ── */
  const NS = 'http://www.w3.org/2000/svg';
  const layer = document.createElementNS(NS, 'svg');
  layer.id = 'venom-layer';
  layer.innerHTML = `<defs><filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9"/></filter></defs><g filter="url(#goo)"></g>`;
  document.body.append(layer);
  const gLayer = layer.querySelector('g');
  const venoms = [];
  const mouse = { x: -999, y: -999, seen: false };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = -999; mouse.y = -999; });

  function registerVenom(btn) {
    const path = document.createElementNS(NS, 'path');
    const tip = document.createElementNS(NS, 'circle');
    gLayer.append(path, tip);
    venoms.push({ btn, path, tip, x: 0, y: 0, vx: 0, vy: 0, reach: 0, init: false });
  }
  document.querySelectorAll('[data-venom]').forEach(registerVenom);
  window.SentraVenom = registerVenom;

  const R = 190;
  let t0 = performance.now();
  function venomFrame(now) {
    const t = (now - t0) / 1000;
    for (const v of venoms) {
      const r = v.btn.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50 || !mouse.seen || reduce) {
        v.path.setAttribute('d', ''); v.tip.setAttribute('r', 0); v.init = false; continue;
      }
      // closest point on the rounded button to the cursor, pulled 3px inside
      const cx = Math.max(r.left + r.height / 2, Math.min(mouse.x, r.right - r.height / 2));
      const cy = r.top + r.height / 2;
      const ang = Math.atan2(mouse.y - cy, mouse.x - cx);
      const ax = cx + Math.cos(ang) * (r.height / 2 - 3);
      const ay = cy + Math.sin(ang) * (r.height / 2 - 3);
      const inside = mouse.x > r.left && mouse.x < r.right && mouse.y > r.top && mouse.y < r.bottom;
      const d = Math.hypot(mouse.x - ax, mouse.y - ay);
      const want = !inside && d < R;
      if (!v.init) { v.x = ax; v.y = ay; v.vx = v.vy = 0; v.init = true; }
      const tx = want ? mouse.x : ax;
      const ty = want ? mouse.y : ay;
      // spring towards target: soft when reaching, snappy when letting go
      const k = want ? 0.09 : 0.22, damp = want ? 0.72 : 0.62;
      v.vx = (v.vx + (tx - v.x) * k) * damp;
      v.vy = (v.vy + (ty - v.y) * k) * damp;
      v.x += v.vx; v.y += v.vy;
      v.reach += ((want ? 1 : 0) - v.reach) * 0.15;
      const len = Math.hypot(v.x - ax, v.y - ay);
      if (len < 2 && v.reach < 0.05) { v.path.setAttribute('d', ''); v.tip.setAttribute('r', 0); continue; }
      const col = getComputedStyle(v.btn).backgroundColor;
      v.path.setAttribute('fill', col); v.tip.setAttribute('fill', col);
      // tapered tendril along a wobbling quadratic curve
      const nx = -(v.y - ay) / (len || 1), ny = (v.x - ax) / (len || 1);
      const wob = Math.sin(t * 6 + len * 0.02) * Math.min(26, len * 0.25);
      const qx = (ax + v.x) / 2 + nx * wob, qy = (ay + v.y) / 2 + ny * wob;
      const w0 = Math.min(r.height * 0.42, 22) * (0.6 + 0.4 * v.reach);
      const w1 = 4 + 3 * v.reach;
      const N = 18, left = [], right = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * qx + u * u * v.x;
        const py = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * qy + u * u * v.y;
        const dx = 2 * (1 - u) * (qx - ax) + 2 * u * (v.x - qx);
        const dy = 2 * (1 - u) * (qy - ay) + 2 * u * (v.y - qy);
        const dl = Math.hypot(dx, dy) || 1;
        // flared neck near the button, thin in the middle, a bulb at the tip
        const w = w1 + (w0 - w1) * Math.pow(1 - u, 2.4);
        left.push([px + (-dy / dl) * w, py + (dx / dl) * w]);
        right.push([px - (-dy / dl) * w, py - (dx / dl) * w]);
      }
      const pts = left.concat(right.reverse());
      v.path.setAttribute('d', 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z');
      v.tip.setAttribute('cx', v.x); v.tip.setAttribute('cy', v.y);
      v.tip.setAttribute('r', (6 + 5 * v.reach).toFixed(1));
    }
    requestAnimationFrame(venomFrame);
  }
  requestAnimationFrame(venomFrame);

  /* ── liquid page transitions ── */
  const curtain = document.createElement('div');
  curtain.id = 'curtain';
  curtain.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path fill="#121211" d=""/></svg>`;
  document.body.append(curtain);
  const cPath = curtain.querySelector('path');

  function wave(p, fromTop) {
    // p: 0 → none covered, 1 → fully covered. Edge is a liquid sine that bulges in the middle.
    const edge = fromTop ? p * 120 - 10 : 100 - p * 120 + 10;
    const amp = Math.sin(p * Math.PI) * 14;
    let d = fromTop ? 'M0 0 L100 0 ' : 'M0 100 L100 100 ';
    for (let x = 100; x >= 0; x -= 5) {
      const y = edge + (fromTop ? 1 : -1) * amp * Math.sin((x / 100) * Math.PI) + Math.sin(x * 0.18 + p * 9) * amp * 0.18;
      d += `L${x} ${y.toFixed(2)} `;
    }
    return d + 'Z';
  }

  function animate(dur, fn, done) {
    const st = performance.now();
    function f(now) {
      const p = Math.min(1, (now - st) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      fn(e);
      if (p < 1) requestAnimationFrame(f); else if (done) done();
    }
    requestAnimationFrame(f);
  }

  if (sessionStorage.getItem('sentra-nav') && !reduce) {
    sessionStorage.removeItem('sentra-nav');
    cPath.setAttribute('d', wave(1, false));
    animate(750, (p) => cPath.setAttribute('d', wave(1 - p, true)), () => cPath.setAttribute('d', ''));
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || reduce || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.hash && url.pathname === location.pathname) return;
    e.preventDefault();
    nav.classList.remove('open');
    sessionStorage.setItem('sentra-nav', '1');
    animate(620, (p) => cPath.setAttribute('d', wave(p, false)), () => { location.href = url.href; });
  });
  addEventListener('pageshow', (e) => { if (e.persisted) cPath.setAttribute('d', ''); });

  navTone();
})();
