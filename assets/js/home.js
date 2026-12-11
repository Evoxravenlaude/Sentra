/* Home: live price + verdict hero, real-quote tape, clocks, closing-bell rings, exploded check(), scenarios, mini board. */
(function () {
  'use strict';
  const S = window.Sentra, M = window.SentraMarket;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fmt = (n) => n == null ? '—' : n >= 1000 ? n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : n.toFixed(2);
  const ago = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' h'; };

  /* ───────── hero: live chart + live verdict ───────── */
  const HERO_SYMS = ['NVDA', 'AAPL', 'TSLA', 'SPY', 'QQQ'];
  let sym = 'NVDA';
  try { sym = sessionStorage.getItem('sentra-sym') || 'NVDA'; } catch (e) { /* ignore */ }
  if (!HERO_SYMS.includes(sym)) sym = 'NVDA';
  const chart = window.SentraChart($('liveChart'), { windowMin: 30 });
  const tickers = $('tickers');
  tickers.innerHTML = HERO_SYMS.map((s) => `<button data-s="${s}" aria-pressed="${s === sym}"><img alt="" width="22" height="22" decoding="async">${s}</button>`).join('');
  tickers.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sym = b.dataset.s;
    try { sessionStorage.setItem('sentra-sym', sym); } catch (err) { /* ignore */ }
    tickers.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    renderHero(true);
  });

  let lastVerdictKey = '';
  function verdictFor(tok) {
    if (!tok) {
      const s = S.session();
      return { res: S.check({ session: s.id, feedH: S.closedHours() }), cond: { sessionLabel: s.label } };
    }
    const cond = S.fromMarket(tok);
    return { res: S.check(cond), cond };
  }

  function renderHero(fresh) {
    const d = M.data, st = M.status;
    const tok = d && d.bySym[sym];
    const s = S.session();
    const closed = s.id === 'Closed';
    // logos once data has addresses
    if (d) tickers.querySelectorAll('button').forEach((b) => { const t = d.bySym[b.dataset.s]; const im = b.querySelector('img'); if (t && !im.src) im.src = M.logo(t.a); });

    if (tok && tok.b != null) {
      const mid = M.mid(tok), spread = tok.k - tok.b;
      $('px').textContent = '$' + fmt(mid);
      window.SI.flash($('px'), mid);
      $('pxMeta').textContent = `${tok.n} · bid ${fmt(tok.b)} · ask ${fmt(tok.k)} · spread ${(spread / mid * 1e4).toFixed(1)} bps`;
      const pts = M.history(sym);
      chart.set(pts.length ? pts : [[Date.now(), mid, tok.b, tok.k]], closed, fresh);
      if (pts.length < 2) $('chartEmpty').textContent = 'Collecting live quotes';
      $('chartEmpty').style.opacity = pts.length < 2 ? 1 : 0;
    } else if (st === 'error') {
      $('chartEmpty').textContent = 'Live feed unavailable right now. Retrying…';
      $('pxMeta').textContent = 'live feed unavailable';
    }

    const { res, cond } = verdictFor(tok);
    const tone = res.verdict.toLowerCase();
    const stamp = $('heroStamp');
    window.setChip(stamp, tone, res.verdict, 46);
    const key = sym + res.verdict + res.bits;
    lastVerdictKey = key;
    const facts = [
      `${sym}`,
      cond.sessionLabel || s.label,
      tok ? (tok.h ? 'TRADING HALT' : 'no halt') : null,
      tok ? (tok.ca ? `${tok.ca.type.replace(/_/g, ' ')} in progress${tok.ca.date ? ' (' + tok.ca.date + ')' : ''}` : tok.pm ? 'multiplier change pending' : 'no corporate action') : null,
      closed ? `feed paused ${S.closedHours().toFixed(1)} h` : 'feed live',
    ].filter(Boolean);
    $('heroReasons').textContent = facts.join(' · ') + (res.reasons.length ? ' → ' + res.reasons.map((b) => b.name).join(' + ') : ' → no reasons set');
  }

  function tickAge() {
    const d = M.data, tok = d && d.bySym[sym];
    const ls = $('liveStatus');
    if (M.status === 'live' || M.status === 'stale') {
      const t = tok && tok.t ? Date.parse(tok.t) : d.receivedAt;
      const live = M.status === 'live';
      ls.innerHTML = `<span class="tag plain">${window.SI.live(live ? 'live' : 'stale', 18)}${live ? 'Live' : 'Reconnecting'}</span><span style="margin-left:10px">quote ${ago(Date.now() - t)} old</span>`;
    } else if (M.status === 'error') {
      ls.innerHTML = `<span class="tag plain">${window.SI.live('offline', 18)}Offline</span>`;
    }
  }
  setInterval(tickAge, 1000);

  /* ───────── tape: real quotes ───────── */
  function renderTape() {
    const d = M.data; if (!d) return;
    const items = d.tokens.filter((t) => t.b != null).slice(0, 28).map((t) => {
      const mid = M.mid(t);
      const flag = t.h ? window.SI.fig('block', 15) : t.ca ? window.SI.fig('warn', 15) : '';
      return `<span><b>${t.s}</b> $${fmt(mid)} <i>${((t.k - t.b) / mid * 1e4).toFixed(1)} bps</i>${flag}</span>`;
    }).join('');
    $('tape').innerHTML = items + items;
  }

  /* ───────── countdown to the next bell, in the visitor's own time ───────── */
  const cdTicks = $('cdTicks');
  if (cdTicks) {
    const N = 48;
    cdTicks.innerHTML = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const r1 = 46, r2 = 54;
      return `<line x1="${60 + Math.cos(a) * r1}" y1="${60 + Math.sin(a) * r1}" x2="${60 + Math.cos(a) * r2}" y2="${60 + Math.sin(a) * r2}"/>`;
    }).join('');
    const lines = [...cdTicks.children], dot = $('cdDot');
    let target = null, from = null;
    const step = 15 * 60000;
    function prevBell(now) {
      const open = S.session(now).id === 'Regular';
      let t = Math.floor(now.getTime() / step) * step;
      for (let i = 0; i < 4 * 24 * 6; i++, t -= step) if ((S.session(new Date(t - 1)).id === 'Regular') !== open) return new Date(t);
      return new Date(now.getTime() - 86400000);
    }
    function tickCd() {
      const now = new Date();
      if (!target || now >= target.at) { target = S.nextBell(now); from = prevBell(now); }
      if (!target) return;
      const ms = target.at - now;
      const hh = Math.floor(ms / 3600000), mm = Math.floor((ms % 3600000) / 60000), ss = Math.floor((ms % 60000) / 1000);
      $('cdLabel').textContent = `NYSE ${target.kind} in`;
      $('cdTime').textContent = hh >= 24 ? `${Math.floor(hh / 24)}d ${hh % 24}h ${String(mm).padStart(2, '0')}m` : `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
      $('cdLocal').textContent = target.at.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' your time';
      const frac = Math.min(1, Math.max(0, (now - from) / (target.at - from)));
      const lit = Math.round(frac * lines.length);
      lines.forEach((l, i) => l.classList.toggle('on', i < lit));
      const a = frac * Math.PI * 2 - Math.PI / 2;
      dot.setAttribute('cx', (60 + Math.cos(a) * 50).toFixed(2));
      dot.setAttribute('cy', (60 + Math.sin(a) * 50).toFixed(2));
    }
    tickCd();
    setInterval(tickCd, 1000);
  }

  /* ───────── hero photo follows the market: daylight NYSE while open, the night skyline otherwise ───────── */
  const hero = document.querySelector('.hero');
  if (hero) {
    const sky = () => {
      const open = S.session(new Date()).id === 'Regular';
      hero.classList.toggle('is-day', open);
      hero.classList.toggle('is-night', !open);
    };
    sky();
    setInterval(sky, 60000);
  }

  /* ───────── clocks ───────── */
  let nextChange = null, lastSessId = null;
  function findNext(from) {
    const cur = S.session(from).id;
    for (let m = 1; m < 60 * 24 * 5; m++) {
      const d = new Date(from.getTime() + m * 60000);
      if (S.session(d).id !== cur) return d;
    }
    return null;
  }
  function tickClocks() {
    const now = new Date();
    const s = S.session(now), t = s.t;
    const h12 = ((t.h + 11) % 12) + 1;
    $('nyseTime').textContent = `${h12}:${String(t.m).padStart(2, '0')}:${String(t.s).padStart(2, '0')}`;
    if (s.id !== lastSessId || !nextChange || now > nextChange) { nextChange = findNext(now); lastSessId = s.id; }
    let left = '';
    if (nextChange) {
      const mins = Math.round((nextChange - now) / 60000);
      left = ` · changes in ${Math.floor(mins / 60) ? Math.floor(mins / 60) + 'h ' : ''}${mins % 60}m`;
    }
    $('nyseSub').textContent = `${t.h < 12 ? 'AM' : 'PM'} ET · ${t.weekday} ${t.ymd} · ${s.reason}${left}`;
    const pill = $('nysePill');
    if (pill.dataset.s !== s.id) { pill.dataset.s = s.id; pill.innerHTML = window.SI.session(s.id, 18) + s.label; }
    $('nyseClock').classList.toggle('asleep', s.id === 'Closed');
    $('chainTime').textContent = now.toISOString().slice(11, 19);
  }
  tickClocks();
  setInterval(tickClocks, 1000);

  /* ───────── bell: rings expand from the clock as you scroll ───────── */
  const bell = $('bell'), stage = $('bellStage'), rings = [...stage.querySelectorAll('.ring')], bellTime = $('bellTime'), bellCopy = $('bellCopy');
  let bellOn = false, bellRaf = 0;
  new IntersectionObserver((e) => { bellOn = e[0].isIntersecting; if (bellOn) bellFrame(); }).observe(bell);
  function bellFrame() {
    if (bellRaf) return;
    bellRaf = requestAnimationFrame(() => {
      bellRaf = 0;
      const r = bell.getBoundingClientRect();
      const p = reduce ? 1 : clamp(-r.top / (r.height - innerHeight), 0, 1);
      stage.style.setProperty('--p', p.toFixed(3));
      const secs = Math.min(10, Math.floor(smooth(0, 0.4, p) * 10));
      bellTime.textContent = secs >= 10 ? '4:00:00' : `3:59:${String(50 + secs).padStart(2, '0')}`;
      rings.forEach((ring, i) => {
        const q = clamp((p - 0.4 - i * 0.06) / 0.4, 0, 1);
        ring.style.transform = `scale(${(0.25 + q * 2.6).toFixed(3)})`;
        ring.style.opacity = q > 0 ? ((1 - q) * 0.9).toFixed(3) : 0;
      });
      bellCopy.classList.toggle('on', p > 0.6);
    });
  }
  addEventListener('scroll', () => { if (bellOn) bellFrame(); }, { passive: true });

  /* ───────── exploded check() with live readings ───────── */
  const LAYERS = [
    ['Token registry', 'Is this the real token?'],
    ['NYSE calendar', 'Is the market open?'],
    ['Status & halts', 'Can it trade right now?'],
    ['Price feed · 24/5', 'Is the price fresh?'],
    ['Corporate actions', 'Is a split or dividend in flight?'],
    ['Sentinel quorum', 'Is the chain itself healthy?'],
  ];
  const stack = $('stack'), callouts = $('callouts');
  const plates = LAYERS.map(([n, q], i) => {
    const p = document.createElement('div');
    p.className = `plate p${i}`;
    p.innerHTML = '<div><div class="v">…</div><span class="k"></span></div>';
    p.querySelector('.k').textContent = n;
    stack.append(p);
    const c = document.createElement('div');
    c.className = 'callout';
    c.innerHTML = `<span class="ln"></span><div><b>${n}</b><small>${q}</small></div>`;
    callouts.append(c);
    return { p, c, v: p.querySelector('.v') };
  });
  const core = document.createElement('div');
  core.className = 'plate core';
  core.textContent = 'check(NVDA)';
  stack.append(core);
  $('explodeRail').innerHTML = '<span><i></i></span><span><i></i></span><span><i></i></span>';
  const railBars = [...document.querySelectorAll('#explodeRail i')];
  const explode = $('explode'), verdictEl = $('explodeVerdict');

  function explodeReadings() {
    const d = M.data, s = S.session();
    const tok = d && d.bySym.NVDA;
    plates[0].v.textContent = d ? `${d.count} tokens` : '—';
    plates[1].v.textContent = s.label;
    plates[2].v.textContent = d ? `${d.tokens.filter((t) => t.h).length} halted` : '—';
    plates[3].v.textContent = s.id === 'Closed' ? `${S.closedHours().toFixed(0)} h quiet` : 'Updating';
    plates[4].v.textContent = d ? `${d.tokens.filter((t) => t.ca || t.pm).length} in flight` : '—';
    plates[5].v.textContent = '2 of 3';
    const { res } = verdictFor(tok);
    window.setChip($('explodeStamp'), res.verdict, `NVDA · ${res.verdict}`, 40);
  }

  let exOn = false, exRaf = 0;
  new IntersectionObserver((e) => { exOn = e[0].isIntersecting; if (exOn) exFrame(); }).observe(explode);
  addEventListener('scroll', () => { if (exOn) exFrame(); }, { passive: true });
  addEventListener('resize', () => { if (exOn) exFrame(); });
  function exFrame() {
    if (exRaf) return;
    exRaf = requestAnimationFrame(() => {
      exRaf = 0;
      const r = explode.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
      const open = smooth(0.04, 0.3, p) * (1 - smooth(0.76, 0.94, p));
      const gap = Math.min(innerHeight * 0.05, 46);
      plates.forEach(({ p: el }, i) => { el.style.transform = `translateZ(${(i * (6 + gap * open)).toFixed(1)}px)`; });
      core.style.transform = `translateZ(${(LAYERS.length * (6 + gap * open) + 10 * open).toFixed(1)}px)`;
      const sceneR = callouts.getBoundingClientRect();
      let floor = Infinity;
      plates.forEach(({ p: el, c }, i) => {
        c.classList.toggle('on', p > 0.16 + i * 0.075 && p < 0.8);
        const pr = el.getBoundingClientRect();
        let top = Math.min(pr.top + pr.height * 0.5 - sceneR.top - 18, floor - 44);
        floor = top;
        c.style.right = (sceneR.right - pr.left + 8) + 'px';
        c.style.top = top + 'px';
      });
      verdictEl.classList.toggle('on', p > 0.9);
      railBars[0].style.transform = `scaleX(${smooth(0, 0.3, p)})`;
      railBars[1].style.transform = `scaleX(${smooth(0.3, 0.76, p)})`;
      railBars[2].style.transform = `scaleX(${smooth(0.76, 0.95, p)})`;
    });
  }

  /* ───────── scenarios ───────── */
  const SCEN = [
    ['regular', 'Regular hours', 'Bell to bell. Fresh feed, quote on reference.'],
    ['closed', 'Market closed', 'Friday night. The price is real, but nobody can trade the stock.'],
    ['stale', 'Weekend, 61-hour-old feed', 'The reference stopped on Friday. Your vault didn’t.'],
    ['halt', 'Trading halt', 'The exchange stops the stock. The keeper pings Telegram.'],
    ['split', 'Corporate action pending', 'A split or dividend is about to change what one token means.'],
    ['paused', 'Oracle paused', 'The issuer pauses the feed while a corporate action processes.'],
    ['sentinel', 'Two sentinels silent', 'Quorum lost. Every check flips to SEQUENCER_DOWN.'],
    ['copycat', 'Copycat NVDA', 'Same name, same ticker, wrong address. Not in the registry.'],
  ];
  // a deck: each case pins a little lower than the one before, and the ones underneath sink back as the next lands
  const deck = $('scenarios');
  deck.style.setProperty('--n', SCEN.length);
  deck.innerHTML = SCEN.map(([id, title, copy], i) => {
    const res = S.check(S.PRESETS[id]);
    const tone = res.verdict.toLowerCase();
    return `<a class="deck-card v-${tone}" href="/playground#${id}" style="--i:${i}">
      <div class="dc-side">${window.SI.fig(tone, 56)}<b class="dc-verdict">${res.verdict}</b><span class="dc-n mono">${String(i + 1).padStart(2, '0')} / ${String(SCEN.length).padStart(2, '0')}</span></div>
      <div class="dc-body"><h3>${title}</h3><p>${copy}</p>
        <p class="dc-foot mono"><span>bits ${res.bits}</span><span>${res.reasons.map((b) => b.name).join(' · ') || 'no reasons'}</span></p></div>
      <span class="dc-go" aria-hidden="true">Replay →</span></a>`;
  }).join('');
  const cards = [...deck.children];
  let deckOn = false, deckRaf = 0;
  function deckFrame() {
    deckRaf = 0;
    if (reduce) return;
    const tops = cards.map((c) => c.getBoundingClientRect().top);
    cards.forEach((c, i) => {
      // how far the next cards have slid over this one (0 → none, 1+ → covered)
      let cover = 0;
      for (let j = i + 1; j < cards.length; j++) {
        const gap = tops[j] - tops[i];
        cover += clamp(1 - (gap - 18 * (j - i)) / 220, 0, 1);
      }
      cover = Math.min(cover, 4);
      c.style.transform = `scale(${(1 - cover * 0.035).toFixed(4)})`;
      c.style.filter = cover > 0.02 ? `brightness(${(1 - cover * 0.12).toFixed(3)})` : '';
    });
  }
  new IntersectionObserver(([e]) => { deckOn = e.isIntersecting; if (deckOn && !deckRaf) deckRaf = requestAnimationFrame(deckFrame); }).observe(deck);
  addEventListener('scroll', () => { if (deckOn && !deckRaf) deckRaf = requestAnimationFrame(deckFrame); }, { passive: true });

  /* ───────── mini board ───────── */
  const mini = window.SentraBoard.create($('miniBoard'));
  let miniSeen = false;
  new IntersectionObserver((e) => { if (e[0].isIntersecting) { miniSeen = true; renderMini(); } }, { rootMargin: '200px' }).observe($('miniBoard'));
  function renderMini() {
    const d = M.data; if (!d || !miniSeen) return;
    const list = d.tokens.slice(0, 6);
    if (d.bySym.NVDA) list.push(Object.assign({}, d.bySym.NVDA, { fake: true, a: '0x0E80…58bF' }));
    mini.render(list, (t) => (t.fake ? { session: S.session().id, registered: false } : S.fromMarket(t)));
  }

  function liveLine() {
    const d = M.data; if (!d) return;
    const halted = d.tokens.filter((t) => t.h).length, ca = d.tokens.filter((t) => t.ca || t.pm).length;
    $('liveCatch').textContent = `Right now, across ${d.count} stock tokens: ${halted} halted, ${ca} with a corporate action in flight, market ${S.session().label.toLowerCase()}. Tap a case to replay it.`;
  }

  /* ───────── wire to the live store ───────── */
  M.subscribe(() => { renderHero(false); renderTape(); explodeReadings(); renderMini(); liveLine(); tickAge(); }, { interval: 15000 });
  renderHero(true); explodeReadings();
})();
