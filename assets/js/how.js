/* How it works: weekend scrubber, sources, sentinel quorum, copycat scan. */
(function () {
  'use strict';
  const S = window.Sentra;
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ───────── weekend scrubber ───────── */
  const START = Date.UTC(2026, 11, 11, 20, 30); // Fri 11 Dec 2026, 3:30 PM ET
  const END = Date.UTC(2026, 11, 14, 14, 45); // Mon 14 Dec 2026, 9:45 AM ET
  const STEP = 5 * 60000;
  const N = Math.floor((END - START) / STEP);
  // illustrative prices: reference updates while the feed runs (24/5), the AMM wanders when it stops
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const pts = [];
  let ref = 100, amm = 100, lastRefAt = START;
  for (let i = 0; i <= N; i++) {
    const at = START + i * STEP;
    const d = new Date(at);
    const sess = S.session(d);
    const feedLive = sess.id !== 'Closed';
    if (feedLive) {
      if (pts.length && pts[pts.length - 1].sess === 'Closed') ref = ref * 0.975; // Sunday night: reference reprices
      else ref += rnd() * (sess.id === 'Regular' ? 0.5 : 0.25);
      lastRefAt = at;
      amm += (ref - amm) * 0.03 + rnd() * 0.25; // arbitrage slowly pulls the AMM back
    } else {
      amm += -0.022 + rnd() * 0.3; // nobody to arbitrage against: the AMM wanders
    }
    const feedH = (at - lastRefAt) / 3600000;
    const devPct = (amm / ref - 1) * 100;
    const res = S.check({ session: sess.id, feedH, devPct });
    pts.push({ at, ref, amm, sess: sess.id, label: sess.label, feedH, devPct, res, t: sess.t });
  }

  let scale = 1;
  const cv = $('scrubCanvas'), range = $('scrubRange');
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let C = {};
  const colours = () => { C = { ref: css('--accent-ink'), amm: css('--ink'), grid: css('--line-soft'), text: css('--faint'), Allow: css('--allow'), Warn: css('--warn'), Block: css('--block'), shade: css('--sunken') }; };
  colours();
  document.addEventListener('sentra:theme', () => { colours(); draw(); });
  let W = 0, H = 0, dpr = 1;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    draw();
  }
  function draw() {
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const padX = 32, top = 24, bot = H - 30;
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p.ref, p.amm); hi = Math.max(hi, p.ref, p.amm); }
    lo -= 1; hi += 1;
    const X = (i) => padX + (i / N) * (W - padX * 2);
    const Y = (v) => bot - ((v - lo) / (hi - lo)) * (bot - top);
    // verdict band along the bottom
    for (let i = 0; i < N; i++) {
      c.fillStyle = C[pts[i].res.verdict];
      c.fillRect(X(i), bot + 10, X(i + 1) - X(i) + 0.5, 6);
      if (pts[i].sess === 'Closed') { c.fillStyle = C.shade; c.fillRect(X(i), top, X(i + 1) - X(i) + 0.5, bot - top); }
    }
    c.globalAlpha = 1;
    const line = (key, color, w, dash) => {
      c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash || []);
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(X(i), Y(p[key])) : c.moveTo(X(i), Y(p[key]))));
      c.stroke(); c.setLineDash([]);
    };
    line('ref', C.ref, 2.4);
    line('amm', C.amm, 1.4);
    // labels
    c.font = '500 11px "Geist Mono", monospace';
    c.fillStyle = C.ref; c.fillText('REFERENCE FEED', padX, top + 4);
    c.fillStyle = C.amm; c.fillText('POOL PRICE', padX + 130, top + 4);
    // cursor
    const i = Math.round((+range.value / 1000) * N);
    const p = pts[i];
    c.strokeStyle = C.text; c.lineWidth = 1;
    c.beginPath(); c.moveTo(X(i), top); c.lineTo(X(i), bot + 16); c.stroke();
    [['ref', C.ref], ['amm', C.amm]].forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); c.arc(X(i), Y(p[k]), 5, 0, 7); c.fill(); });
    c.fillStyle = C.text; c.textAlign = 'right';
    if (W > 600) c.fillText('$' + (p.ref * scale).toFixed(2) + ' ref · $' + (p.amm * scale).toFixed(2) + ' pool', W - padX, top + 4);
    c.textAlign = 'left';
  }

  let lastKey = '';
  function update() {
    const i = Math.round((+range.value / 1000) * N);
    const p = pts[i];
    const t = p.t;
    const h12 = ((t.h + 11) % 12) + 1;
    $('scrubWhen').textContent = `${t.weekday} ${h12}:${String(t.m).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'} ET · ${p.label} · feed ${p.feedH < 0.1 ? 'live' : p.feedH.toFixed(1) + ' h old'} · pool ${p.devPct >= 0 ? '+' : ''}${p.devPct.toFixed(1)}%`;
    const r = p.res;
    const say = r.verdict === 'Allow' ? 'Bell to bell. Trade as normal.'
      : r.bits & (1 << 8) && r.bits & (1 << 6) ? 'Stale feed, and the pool price has wandered off it.'
        : r.bits & (1 << 8) ? 'The reference is back. The AMM hasn’t caught up.'
          : r.bits & (1 << 6) ? 'The feed stopped. Nobody told your vault.'
            : r.bits & (1 << 2) ? 'The market just closed.'
              : 'Extended hours. Thin books, wider spreads.';
    $('scrubSay').textContent = say;
    const key = r.verdict + r.bits;
    const st = $('scrubStamp');
    window.setChip(st, r.verdict, r.verdict, 40);
    lastKey = key;
    $('scrubBits').textContent = `bits ${r.bits}${r.reasons.length ? ' · ' + r.reasons.map((b) => b.name).join(' · ') : ''}`;
    draw();
  }
  range.addEventListener('input', update);
  addEventListener('resize', size);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { size(); update(); });
  size(); update();

  window.SentraMarket.subscribe((d) => {
    const t = d && d.bySym.NVDA;
    if (t && t.b != null) { scale = window.SentraMarket.mid(t) / 100; $('scrubBase').textContent = 'NVDA\u2019s live price ($' + (scale * 100).toFixed(2) + ')'; draw(); }
  }, { interval: 60000 });

  let playing = null;
  const playLabel = (t) => { $('scrubPlay').querySelector('span').textContent = t; };
  $('scrubPlay').onclick = () => {
    if (playing) { cancelAnimationFrame(playing); playing = null; playLabel('▶ Play the weekend'); return; }
    if (+range.value >= 1000) range.value = 0;
    playLabel('❚❚ Pause');
    let last = performance.now();
    const step = (now) => {
      const dt = now - last; last = now;
      range.value = Math.min(1000, +range.value + dt * 0.08);
      update();
      if (+range.value < 1000) playing = requestAnimationFrame(step);
      else { playing = null; playLabel('↺ Play again'); }
    };
    playing = requestAnimationFrame(step);
  };

  /* ───────── sources ───────── */
  const SOURCES = [
    ['Token registry', 'Is this the real token?', 'Only registered stock-token addresses get an answer. Anything else is a copycat.', [0, 1]],
    ['NYSE calendar keeper', 'Is the market open?', 'Regular, pre-market, after hours, overnight or closed, with holidays and early closes.', [2, 3]],
    ['Status and halts', 'Can this stock trade right now?', 'Halts, closing-only states and how fresh the status itself is.', [4, 11, 10]],
    ['Price feed', 'Is the price fresh and close?', 'Feed age, bad answers, issuer pauses, and how far your quote sits from the reference.', [6, 7, 8, 12]],
    ['Corporate actions', 'Is a split coming?', 'Reads the scheduled multiplier change so balances don’t change meaning mid-trade.', [5]],
    ['Sentinel quorum', 'Is the chain itself healthy?', 'Three heartbeats on three hosts. Two silent means stop.', [9]],
  ];
  $('sources').innerHTML = SOURCES.map(([n, q, d, bits], i) => `
    <article class="card reveal" style="transition-delay:${(i % 3) * 80}ms">
      <span class="eyebrow">0${i + 1}</span>
      <h3>${q}</h3>
      <p>${d}</p>
      <p class="foot" style="margin-top:6px;padding-top:0;color:var(--ink-2)">${n}</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${bits.map((b) => { const B = S.BITS[b]; return `<span class="bitname">${window.SI.fig(B.hard ? 'block' : 'warn', 14)}${B.name}</span>`; }).join('')}</div>
    </article>`).join('');
  window.SentraReveal($('sources'));

  /* ───────── sentinel quorum ───────── */
  const svg = $('quorum');
  const NODES = [{ n: 'Sentinel A', x: 80, y: 80 }, { n: 'Sentinel B', x: 260, y: 56 }, { n: 'Sentinel C', x: 440, y: 80 }];
  const G = { x: 260, y: 330 };
  const state = NODES.map(() => ({ s: 'ok', graceUntil: 0 }));
  svg.innerHTML = `
    ${NODES.map((n, i) => `<path id="ln${i}" d="M${n.x} ${n.y + 30} Q ${(n.x + G.x) / 2} ${(n.y + G.y) / 2 - 10} ${G.x} ${G.y - 46}" fill="none" stroke="rgba(244,245,247,.3)" stroke-width="2" stroke-dasharray="4 6"/>`).join('')}
    ${NODES.map((n, i) => `<circle id="pulse${i}" r="5" fill="#1f9d55"/>`).join('')}
    ${NODES.map((n, i) => `<g class="qnode" id="qn${i}" style="cursor:pointer" tabindex="0" role="button">
       <circle cx="${n.x}" cy="${n.y}" r="30" fill="#0d0b16" stroke="#1f9d55" stroke-width="2.5" id="qc${i}"/>
      <path d="M${n.x - 18} ${n.y} h8 l4 -9 l5 18 l4 -9 h15" fill="none" stroke="#1f9d55" stroke-width="2" id="qh${i}"/>
      <text x="${n.x}" y="${n.y + 54}" text-anchor="middle" fill="#f4f5f7" font-family="Geist Mono" font-size="13">${n.n}</text>
      <text x="${n.x}" y="${n.y + 72}" text-anchor="middle" fill="rgba(244,245,247,.6)" font-family="Geist Mono" font-size="11" id="qs${i}">alive</text>
    </g>`).join('')}
    <rect x="${G.x - 110}" y="${G.y - 46}" width="220" height="92" rx="22" fill="#f5f3ff"/>
    <text x="${G.x}" y="${G.y - 12}" text-anchor="middle" fill="#050409" font-family="Geist Mono" font-size="13" font-weight="600">SENTRA</text>
    <text x="${G.x}" y="${G.y + 20}" text-anchor="middle" fill="#050409" font-family="Plus Jakarta Sans" font-weight="800" font-size="26" id="qVerdict">Allow · 3/3</text>`;
  const len = NODES.map((_, i) => $('ln' + i).getTotalLength());
  NODES.forEach((_, i) => {
    const g = $('qn' + i);
    const toggle = () => {
      const st = state[i];
      if (st.s === 'ok' || st.s === 'grace') { st.s = 'silent'; }
      else { st.s = 'grace'; st.graceUntil = performance.now() + 4000; }
      paint();
    };
    g.addEventListener('click', toggle);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  function paint() {
    const now = performance.now();
    state.forEach((st, i) => {
      if (st.s === 'grace' && now > st.graceUntil) st.s = 'ok';
      const col = st.s === 'ok' ? '#1f9d55' : st.s === 'grace' ? '#e0a000' : '#d6402f';
      $('qc' + i).setAttribute('stroke', col);
      $('qh' + i).setAttribute('stroke', col);
      $('qh' + i).setAttribute('d', st.s === 'silent' ? `M${NODES[i].x - 18} ${NODES[i].y} h36` : `M${NODES[i].x - 18} ${NODES[i].y} h8 l4 -9 l5 18 l4 -9 h15`);
      $('qs' + i).textContent = st.s === 'ok' ? 'alive' : st.s === 'grace' ? 'grace · 30 min' : 'silent';
      $('pulse' + i).setAttribute('fill', col);
    });
    const silent = state.map((st) => st.s !== 'ok');
    const res = S.check({ session: 'Regular', silent });
    const alive = silent.filter((x) => !x).length;
    const v = $('qVerdict');
    v.textContent = `${res.verdict} · ${alive}/3`;
    v.setAttribute('fill', res.verdict === 'Block' ? '#c0261a' : '#050409');
  }
  paint();
  (function pulses(now) {
    state.forEach((st, i) => {
      const p = $('pulse' + i);
      if (st.s === 'silent' || reduce) { p.setAttribute('r', 0); return; }
      const u = ((now / 1400) + i * 0.33) % 1;
      const pt = $('ln' + i).getPointAtLength(u * len[i]);
      p.setAttribute('cx', pt.x); p.setAttribute('cy', pt.y); p.setAttribute('r', 5);
    });
    if (state.some((s) => s.s === 'grace')) paint();
    requestAnimationFrame(pulses);
  })(0);

  /* ───────── copycat ───────── */
  const CARDS = [
    { ad: '0xd060…9EEC', real: true },
    { ad: '0x0E80…58bF', real: false },
  ];
  if (Math.random() > 0.5) CARDS.reverse();
  $('copycat').innerHTML = CARDS.map((c, i) => `
    <div class="cc-card" data-i="${i}" tabindex="0" role="button">
      <div class="scan"></div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="eyebrow">Stock token</span>
        <span class="pill">ERC-20 · 18 dp</span>
      </div>
      <div class="tk" style="margin-top:20px">NVDA</div>
      <p class="mono" style="font-size:13px;color:var(--muted);margin:6px 0 0">NVIDIA · ${c.ad}</p>
      <div class="res"><span class="pill">Tap to scan</span></div>
    </div>`).join('');
  document.querySelectorAll('.cc-card').forEach((el) => {
    const go = () => {
      const c = CARDS[+el.dataset.i];
      el.classList.remove('scanning'); void el.offsetWidth; el.classList.add('scanning');
      el.querySelector('.res').innerHTML = '<span class="pill">Scanning registry…</span>';
      setTimeout(() => {
        const res = S.check({ session: S.session().id, registered: c.real });
        el.querySelector('.res').innerHTML = c.real
          ? `<span class="vchip v-allow">${window.SI.fig('allow', 26, 'pop-in')}<b>Official token</b></span><span class="mono" style="font-size:12px;margin-left:10px;color:var(--faint)">normal rules apply</span>`
          : `<span class="vchip v-block">${window.SI.fig('block', 26, 'pop-in')}<b>Block · copy</b></span><span class="mono" style="font-size:12px;margin-left:10px;color:var(--faint)">UNKNOWN_TOKEN</span>`;
      }, 900);
    };
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  /* ───────── pinned scroll scenes: the page plays them as you scroll, and rewinds when you scroll back ───────── */
  const scenes = [];
  function progress(el) {
    const r = el.getBoundingClientRect();
    const span = r.height - innerHeight;
    return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 1;
  }

  // one week as a clock face: 336 half-hour ticks, Monday at the top, coloured by the verdict a healthy token gets
  const weekSvg = $('weekSvg');
  if (weekSvg) {
    const slots = S.weekProfile();
    const hours = { Allow: 0, Warn: 0, Block: 0 };
    slots.forEach((x) => { hours[x.verdict] += 0.5; });
    const half = (n) => (n % 1 ? `${Math.floor(n)}½` : String(n));
    const C = 200, R1 = 160, R2 = 190;
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    weekSvg.innerHTML = slots.map((x, i) => {
      const a = (i / slots.length) * Math.PI * 2 - Math.PI / 2;
      const day = i % 48 === 0;
      const r1 = day ? R1 - 10 : R1;
      return `<line x1="${(C + Math.cos(a) * r1).toFixed(1)}" y1="${(C + Math.sin(a) * r1).toFixed(1)}" x2="${(C + Math.cos(a) * R2).toFixed(1)}" y2="${(C + Math.sin(a) * R2).toFixed(1)}"/>`;
    }).join('') + DAYS.map((d, k) => {
      const a = ((k + 0.5) / 7) * Math.PI * 2 - Math.PI / 2;
      return `<text x="${(C + Math.cos(a) * 132).toFixed(1)}" y="${(C + Math.sin(a) * 132 + 4).toFixed(1)}" text-anchor="middle">${d}</text>`;
    }).join('');
    const lines = [...weekSvg.querySelectorAll('line')];
    const COL = { Allow: 'var(--allow)', Warn: 'var(--warn)', Block: 'var(--block)' };
    $('weekLegend').innerHTML = [['Allow', 'regular hours'], ['Warn', 'extended hours'], ['Block', 'feed gone stale']]
      .map(([v, why]) => `<li><i style="background:${COL[v]}"></i>${v} · ${half(hours[v])} h · ${why}</li>`).join('');
    let lastQ = -1;
    scenes.push({
      el: $('week'),
      draw(p) {
        // first 15% holds on Wall Street's hours; then the rest of the week fills in clockwise
        const q = reduce ? 1 : Math.min(1, Math.max(0, (p - 0.15) / 0.7));
        if (Math.abs(q - lastQ) < 0.002) return;
        lastQ = q;
        const upto = Math.round(q * slots.length);
        let extra = 0;
        slots.forEach((x, i) => {
          const shown = x.verdict === 'Allow' || i < upto;
          lines[i].style.stroke = shown ? COL[x.verdict] : 'var(--line)';
          if (i < upto && x.verdict !== 'Allow') extra += 0.5;
        });
        $('weekNum').textContent = half(Math.round((hours.Allow + extra) * 2) / 2);
        $('weekPre').textContent = q > 0 ? 'Sentra answers' : 'Wall Street is open';
      },
    });
  }

  // three answers light up one at a time
  const answers = [...document.querySelectorAll('.answer')];
  if (answers.length) {
    scenes.push({
      el: $('answers'),
      draw(p) {
        const n = reduce ? 3 : Math.min(3, 1 + Math.floor(p * 3.2));
        answers.forEach((a, i) => a.classList.toggle('on', i < n));
      },
    });
  }

  let ticking = false;
  function frame() {
    ticking = false;
    for (const sc of scenes) {
      const r = sc.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) continue;
      sc.draw(progress(sc.el));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  scenes.forEach((sc) => sc.draw(progress(sc.el)));
})();
