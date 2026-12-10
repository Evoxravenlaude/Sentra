/* Home page: before/after hero, live clocks, liquid melt, exploded check(), scenarios, mini board. */
(function () {
  'use strict';
  const S = window.Sentra;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ───────── 1 · before / after hero ───────── */
  // one weekend on one x-axis: Fri 2 PM → Mon 10 AM
  const W = 1200, H = 420;
  const zones = [ // x ranges
    { a: 0, b: 190, id: 'allow', label: 'ALLOW', sub: 'Fri · regular hours' },
    { a: 190, b: 300, id: 'warn', label: 'WARN', sub: 'EXTENDED_HOURS' },
    { a: 300, b: 1060, id: 'block', label: 'BLOCK', sub: 'MARKET_CLOSED · FEED_STALE' },
    { a: 1060, b: 1200, id: 'warn', label: 'WARN', sub: 'Sun overnight' },
  ];
  function series(seed) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
    const ref = [], amm = [];
    let p = 230, q = 230, drift = 0;
    for (let x = 0; x <= W; x += 10) {
      if (x < 190) { p += rnd() * 9; q = p + rnd() * 3; }
      else {
        drift += 0.11 + rnd() * 0.5;
        q = p + drift + rnd() * 6;
      }
      ref.push([x, x < 190 ? p : ref[ref.length - 1][1]]);
      amm.push([x, q]);
    }
    return { ref, amm };
  }
  const { ref, amm } = series(42);
  const toD = (pts) => 'M' + pts.map((p) => `${p[0]} ${p[1].toFixed(1)}`).join(' L');

  function drawBefore() {
    const svg = $('chartBefore');
    svg.innerHTML = `
      <defs><filter id="pencil"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter></defs>
      <g filter="url(#pencil)" fill="none" stroke="#2a2825" stroke-linecap="round">
        <path d="M0 400 H1200" stroke-width="1.4" opacity=".5"/>
        <path d="${toD(ref)}" stroke-width="2.6"/>
        <path d="${toD(amm)}" stroke-width="1.6" stroke-dasharray="7 7" opacity=".75"/>
        <path d="M190 60 V400" stroke-width="1.2" stroke-dasharray="3 6" opacity=".6"/>
        <path d="M640 120 C 610 150, 600 175, 610 ${ref[64][1] - 14}" stroke-width="1.4"/>
        <path d="M600 ${ref[60][1] - 22} l10 8 l4 -12" stroke-width="1.4"/>
        <ellipse cx="880" cy="${amm[88][1]}" rx="46" ry="24" stroke-width="1.3" opacity=".8"/>
      </g>
      <g fill="#2a2825" font-size="26">
        <text x="200" y="80">Fri 4:00 PM</text>
        <text x="560" y="108">price looks fine…</text>
        <text x="830" y="${amm[88][1] + 58}">AMM wanders off</text>
        <text x="1000" y="${ref[100][1] - 22}" opacity=".7">vault pays at this</text>
      </g>`;
  }

  function drawAfter() {
    const svg = $('chartAfter');
    const col = { allow: '#1f9d55', warn: '#e0a000', block: '#d6402f' };
    const gap = toD(ref.slice(19)) + ' L' + amm.slice(19).reverse().map((p) => `${p[0]} ${p[1].toFixed(1)}`).join(' L') + 'Z';
    svg.innerHTML = `
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="8" fill="#d6402f" opacity=".55"/></pattern>
      </defs>
      ${zones.map((z) => `<rect x="${z.a}" y="40" width="${z.b - z.a}" height="360" fill="${col[z.id]}" opacity=".09"/>
        <rect x="${z.a}" y="40" width="${z.b - z.a}" height="3" fill="${col[z.id]}"/>
        <text x="${z.a + 10}" y="70" fill="${col[z.id]}" font-family="JetBrains Mono" font-weight="700" font-size="18">${z.label}</text>
        <text x="${z.a + 10}" y="92" fill="rgba(238,231,218,.5)" font-family="JetBrains Mono" font-size="12">${z.sub}</text>`).join('')}
      <path d="${gap}" fill="url(#hatch)"/>
      <path d="M0 400 H1200" stroke="rgba(238,231,218,.2)"/>
      <path d="${toD(ref)}" fill="none" stroke="#a796ff" stroke-width="2.6"/>
      <path d="${toD(amm)}" fill="none" stroke="#eee7da" stroke-width="1.8"/>
      <circle cx="190" cy="${ref[19][1]}" r="6" fill="#a796ff"/>
      <text x="200" y="${ref[19][1] + 34}" fill="#a796ff" font-family="JetBrains Mono" font-size="13">reference frozen · feed age climbing</text>
      <text x="${W - 300}" y="${amm[115][1] + 36}" fill="#eee7da" font-family="JetBrains Mono" font-size="13">AMM −6% off reference</text>`;
  }
  drawBefore(); drawAfter();

  const hero = $('hero');
  let split = 100, target = 52, dragging = false;
  function setSplit(v) {
    split = clamp(v, 0, 100);
    hero.style.setProperty('--split', split + '%');
  }
  setSplit(reduce ? 52 : 100);
  if (!reduce) {
    // intro sweep: reveal the "after" side from the right
    const st = performance.now();
    (function intro(now) {
      const p = clamp((now - st - 500) / 1400, 0, 1);
      const e = 1 - Math.pow(1 - p, 4);
      if (!dragging) setSplit(100 - (100 - target) * e);
      if (p < 1) requestAnimationFrame(intro);
    })(st);
  }
  const knob = $('baKnob');
  function pointerTo(e) {
    const r = hero.getBoundingClientRect();
    setSplit(((e.clientX - r.left) / r.width) * 100);
  }
  const startDrag = (e) => { dragging = true; knob.setPointerCapture?.(e.pointerId); pointerTo(e); e.preventDefault(); };
  knob.addEventListener('pointerdown', startDrag);
  $('baHandle').addEventListener('pointerdown', startDrag);
  addEventListener('pointermove', (e) => { if (dragging) pointerTo(e); });
  addEventListener('pointerup', () => { dragging = false; });
  knob.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') setSplit(split - 4);
    if (e.key === 'ArrowRight') setSplit(split + 4);
  });

  /* ───────── 2 · marquee ───────── */
  const items = ['Market closed', 'Trading halt', 'Split pending', 'Feed stale', 'Copycat token', 'Oracle paused', 'Sequencer down', 'Off-reference quote'];
  const one = items.map((t) => `<span>${t} <svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#d6402f"/></svg></span>`).join('');
  $('marquee').innerHTML = one + one;

  /* ───────── 3 · clocks ───────── */
  let nextChange = null, lastSessId = null;
  function findNext(from) {
    const cur = S.session(from).id;
    for (let m = 1; m < 60 * 24 * 5; m++) {
      const d = new Date(from.getTime() + m * 60000);
      if (S.session(d).id !== cur) return d;
    }
    return null;
  }
  const blockBase = 123600000, blockEpoch = Date.UTC(2026, 11, 1);
  function tickClocks() {
    const now = new Date();
    const s = S.session(now);
    const t = s.t;
    const h12 = ((t.h + 11) % 12) + 1;
    $('nyseTime').textContent = `${h12}:${String(t.m).padStart(2, '0')}:${String(t.s).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'}`;
    if (s.id !== lastSessId || !nextChange || now > nextChange) { nextChange = findNext(now); lastSessId = s.id; }
    let left = '';
    if (nextChange) {
      const mins = Math.round((nextChange - now) / 60000);
      const hh = Math.floor(mins / 60), mm = mins % 60;
      left = ` · changes in ${hh ? hh + 'h ' : ''}${mm}m`;
    }
    $('nyseSub').textContent = `${t.weekday} ${t.ymd} · ${s.reason}${left}`;
    const pill = $('nysePill');
    pill.className = 'pill ' + (s.id === 'Regular' ? 'allow' : s.id === 'Closed' ? 'block' : 'warn');
    pill.textContent = s.label;
    $('nyseClock').classList.toggle('asleep', s.id === 'Closed');
  }
  tickClocks();
  setInterval(tickClocks, 1000);
  (function blocks() {
    const n = blockBase + Math.floor((Date.now() - blockEpoch) / 250);
    $('blockNo').textContent = '#' + n.toLocaleString('en-US');
    setTimeout(blocks, 250);
  })();

  /* ───────── 4 · liquid melt ───────── */
  const cv = $('bellCanvas');
  function drawBell() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const w = r.width, h = r.height;
    c.fillStyle = '#121211'; c.fillRect(0, 0, w, h);
    // glow
    const g = c.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, w * 0.6);
    g.addColorStop(0, 'rgba(167,150,255,.28)'); g.addColorStop(1, 'rgba(167,150,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eee7da';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = Math.min(w * 0.34, h * 0.62);
    c.font = `400 ${fs}px "Instrument Serif", serif`;
    c.fillText('4:00', w / 2, h * 0.44);
    c.font = `500 ${Math.max(11, w * 0.011)}px "JetBrains Mono", monospace`;
    c.fillStyle = 'rgba(238,231,218,.6)';
    c.fillText('CLOSING BELL · NYSE · FRIDAY', w / 2, h * 0.44 + fs * 0.52);
    // price line that flatlines
    c.strokeStyle = '#a796ff'; c.lineWidth = 3; c.beginPath();
    let y = h * 0.84;
    for (let x = 0; x <= w; x += 6) {
      if (x < w * 0.5) y += Math.sin(x * 0.07) * 3 + Math.sin(x * 0.019) * 2;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = '#a796ff'; c.beginPath(); c.arc(w * 0.5, y, 6, 0, 7); c.fill();
  }
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(drawBell);
  addEventListener('resize', () => { drawBell(); });

  const liquid = $('liquid'), art = $('liquidArt'), next = $('liquidNext');
  const meltMap = $('meltMap'), meltTurb = $('meltTurb'), formMap = $('formMap'), formTurb = $('formTurb');
  let hoverBoost = 0;
  liquid.addEventListener('pointermove', () => { hoverBoost = Math.min(hoverBoost + 6, 40); }, { passive: true });
  let liquidVisible = false;
  new IntersectionObserver((e) => { liquidVisible = e[0].isIntersecting; }).observe(liquid);
  (function liquidFrame(now) {
    if (liquidVisible) {
      const r = liquid.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
      const t = now / 1000;
      hoverBoost *= 0.93;
      const melt = reduce ? 0 : smooth(0.08, 0.6, p) * 260 + hoverBoost;
      meltMap.setAttribute('scale', melt.toFixed(1));
      meltTurb.setAttribute('baseFrequency', `${(0.004 + Math.sin(t * 0.4) * 0.0012).toFixed(4)} ${(0.012 + p * 0.02).toFixed(4)}`);
      art.style.opacity = (1 - smooth(0.4, 0.66, p)).toFixed(3);
      art.style.transform = `translateY(${(smooth(0.1, 0.66, p) * 12).toFixed(2)}vh) scale(${1 + smooth(0.1, 0.66, p) * 0.08})`;
      const form = reduce ? 0 : (1 - smooth(0.48, 0.86, p)) * 220;
      formMap.setAttribute('scale', form.toFixed(1));
      formTurb.setAttribute('baseFrequency', `${(0.006 + Math.cos(t * 0.5) * 0.0015).toFixed(4)} 0.016`);
      next.style.opacity = smooth(0.46, 0.74, p).toFixed(3);
    }
    requestAnimationFrame(liquidFrame);
  })(0);

  /* ───────── 5 · exploded check() ───────── */
  const LAYERS = [
    { n: 'Token registry', q: 'Is this the real token?', bits: 'UNKNOWN_TOKEN · ASSET_INACTIVE', g: '<rect x="8" y="10" width="32" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M15 24l6 6 12-13" fill="none" stroke="currentColor" stroke-width="2.5"/>' },
    { n: 'NYSE calendar', q: 'Is the market open?', bits: 'MARKET_CLOSED · EXTENDED_HOURS', g: '<circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M24 14v10l7 5" fill="none" stroke="currentColor" stroke-width="2.5"/>' },
    { n: 'Status & halts', q: 'Is it halted?', bits: 'TRADING_HALT · CLOSING_ONLY · STATUS_STALE', g: '<rect x="13" y="12" width="7" height="24" rx="2" fill="currentColor"/><rect x="28" y="12" width="7" height="24" rx="2" fill="currentColor"/>' },
    { n: 'Price feed', q: 'Is the price fresh and close?', bits: 'FEED_STALE · FEED_INVALID · PRICE_DEVIATION · ORACLE_PAUSED', g: '<path d="M6 34l9-10 8 6 9-14 10 8" fill="none" stroke="currentColor" stroke-width="2.5"/>' },
    { n: 'Corporate actions', q: 'Is a split coming?', bits: 'PENDING_CORP_ACT · ERC-8056', g: '<path d="M24 8v32M8 24h32" stroke="currentColor" stroke-width="2.5"/><circle cx="24" cy="24" r="8" fill="none" stroke="currentColor" stroke-width="2.5"/>' },
    { n: 'Sentinel quorum', q: 'Is the chain itself healthy?', bits: 'SEQUENCER_DOWN · 2 of 3', g: '<circle cx="12" cy="30" r="5" fill="currentColor"/><circle cx="24" cy="16" r="5" fill="currentColor"/><circle cx="36" cy="30" r="5" fill="currentColor"/><path d="M12 30L24 16 36 30z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  ];
  const stack = $('stack'), callouts = $('callouts');
  const plates = LAYERS.map((L, i) => {
    const p = document.createElement('div');
    p.className = `plate p${i}`;
    p.innerHTML = `<svg class="glyph" viewBox="0 0 48 48">${L.g}</svg>`;
    stack.append(p);
    const c = document.createElement('div');
    c.className = 'callout';
    c.innerHTML = `<span class="ln"></span><div><b>${L.n}</b><small>${L.q}</small></div>`;
    callouts.append(c);
    return { p, c };
  });
  const core = document.createElement('div');
  core.className = 'plate core';
  core.innerHTML = '<span>check()</span>';
  stack.append(core);
  $('explodeRail').innerHTML = '<span><i></i></span><span><i></i></span><span><i></i></span>';
  const railBars = [...document.querySelectorAll('#explodeRail i')];
  const explode = $('explode'), verdict = $('explodeVerdict');

  function explodeFrame() {
    const r = explode.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) {
      const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
      const open = smooth(0.04, 0.3, p) * (1 - smooth(0.76, 0.94, p));
      const gap = Math.min(innerHeight * 0.05, 46);
      plates.forEach(({ p: el }, i) => {
        el.style.transform = `translateZ(${(i * (6 + gap * open)).toFixed(1)}px)`;
      });
      core.style.transform = `translateZ(${(LAYERS.length * (6 + gap * open) + 10 * open).toFixed(1)}px)`;
      const sceneR = callouts.getBoundingClientRect();
      // labels sit left of their plate; walk bottom-up and keep at least 46px between them
      let floor = Infinity;
      plates.forEach(({ p: el, c }, i) => {
        const on = p > 0.16 + i * 0.075 && p < 0.8;
        c.classList.toggle('on', on);
        const pr = el.getBoundingClientRect();
        let top = pr.top + pr.height * 0.5 - sceneR.top - 18;
        top = Math.min(top, floor - 46);
        floor = top;
        c.style.right = (sceneR.right - pr.left + 8) + 'px';
        c.style.top = top + 'px';
      });
      verdict.classList.toggle('on', p > 0.9);
      railBars[0].style.transform = `scaleX(${smooth(0, 0.3, p)})`;
      railBars[1].style.transform = `scaleX(${smooth(0.3, 0.76, p)})`;
      railBars[2].style.transform = `scaleX(${smooth(0.76, 0.95, p)})`;
    }
    requestAnimationFrame(explodeFrame);
  }
  requestAnimationFrame(explodeFrame);

  /* ───────── 6 · scenarios ───────── */
  const SCEN = [
    ['regular', 'Regular hours', 'Bell to bell. Fresh feed, quote on reference.'],
    ['closed', 'Market closed', 'Friday night. The price is real but nobody can trade the stock.'],
    ['stale', 'Weekend, 61-hour-old feed', 'The reference stopped updating on Friday. Your vault didn’t.'],
    ['halt', 'Trading halt', 'The exchange stops the stock. The keeper pings Telegram.'],
    ['split', '4-for-1 split, six hours out', 'Balances are about to change meaning. Warn before they do.'],
    ['paused', 'Oracle paused', 'The issuer pauses the feed during a corporate action.'],
    ['sentinel', 'Two sentinels silent', 'Quorum lost. Every check flips to SEQUENCER_DOWN.'],
    ['copycat', 'Copycat NVDA', 'Same name, same ticker, wrong address. Not in the registry.'],
  ];
  const PRESETS = S.PRESETS;
  const grid = $('scenarios');
  grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(240px, 1fr))';
  grid.innerHTML = SCEN.map(([id, title, copy]) => {
    const res = S.check(PRESETS[id]);
    const tone = res.verdict.toLowerCase();
    return `<a class="card reveal" href="/playground#${id}" style="text-decoration:none;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="pill ${tone}">${res.verdict}</span><span class="mono" style="font-size:12px;opacity:.6">bits ${res.bits}</span></div>
      <h3 style="margin:14px 0 4px">${title}</h3>
      <p>${copy}</p>
      <p class="mono" style="font-size:11px;margin-top:auto;padding-top:12px;color:${tone === 'block' ? '#ff8a7a' : tone === 'warn' ? '#ffd36a' : '#7be0a4'}">${res.reasons.map((b) => b.name).join(' · ') || 'no reasons'}</p>
    </a>`;
  }).join('');
  const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { threshold: 0.1 });
  grid.querySelectorAll('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; rio.observe(el); });

  /* ───────── 7 · mini board ───────── */
  const mini = window.SentraBoard.create($('miniBoard'), window.SentraBoard.TOKENS.filter((t, i) => i < 5 || t.fake));
  function miniUpdate() {
    const s = S.session();
    const closedHours = s.id === 'Closed' ? 2 : 0; // a weekend feed is stale by definition
    mini.update((tk) => ({ session: s.id, sessionLabel: s.label, feedH: closedHours, registered: !tk.fake }));
  }
  const bio = new IntersectionObserver((e) => { if (e[0].isIntersecting) { miniUpdate(); bio.disconnect(); } }, { threshold: 0.3 });
  bio.observe($('miniBoard'));
  setInterval(miniUpdate, 30000);
})();
