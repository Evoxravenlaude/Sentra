/* Split-flap departures board. Each row is a stock token; flaps clatter to its current status. */
(function () {
  'use strict';
  const S = window.Sentra;
  const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-·';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PRIMARY = [ // first matching bit names the row
    [0, 'UNKNOWN TOKEN'], [4, 'HALTED'], [12, 'ORACLE PAUSED'], [9, 'SEQUENCER DOWN'], [1, 'INACTIVE'],
    [8, 'OFF REFERENCE'], [6, 'FEED STALE'], [2, 'MARKET CLOSED'], [5, 'SPLIT PENDING'], [3, 'EXTENDED HRS'], [11, 'CLOSING ONLY'],
  ];
  const WIDTH = 14;

  function label(res) {
    for (const [b, l] of PRIMARY) if (res.bits & (1 << b)) return l;
    return 'OPEN';
  }

  function flapRow(n) {
    const wrap = document.createElement('div');
    wrap.className = 'flaps';
    for (let i = 0; i < n; i++) {
      const f = document.createElement('span');
      f.className = 'flap';
      f.textContent = ' ';
      wrap.append(f);
    }
    return wrap;
  }

  function setFlaps(wrap, text, tone) {
    wrap.className = 'flaps ' + tone;
    const target = text.toUpperCase().padEnd(wrap.children.length).slice(0, wrap.children.length);
    [...wrap.children].forEach((f, i) => {
      const want = target[i];
      if (f.dataset.v === want) return;
      f.dataset.v = want;
      if (reduce) { f.textContent = want; return; }
      let steps = 4 + Math.floor(Math.random() * 6) + i;
      clearInterval(f._t);
      f._t = setInterval(() => {
        steps--;
        f.textContent = steps <= 0 ? want : CHARS[Math.floor(Math.random() * CHARS.length)];
        f.classList.remove('flip'); void f.offsetWidth; f.classList.add('flip');
        if (steps <= 0) clearInterval(f._t);
      }, 55);
    });
  }

  function create(el, tokens) {
    el.innerHTML = `<div class="board-head"><span>TOKEN</span><span>SESSION</span><span>STATUS</span><span>REASON BITS</span><span>VERDICT</span></div>`;
    const rows = tokens.map((tk) => {
      const row = document.createElement('div');
      row.className = 'board-row';
      const name = flapRow(5);
      const sess = document.createElement('div');
      sess.className = 'addr';
      const status = flapRow(WIDTH);
      const bits = document.createElement('div');
      bits.className = 'addr';
      const verdict = document.createElement('div');
      row.append(name, sess, status, bits, verdict);
      el.append(row);
      setTimeout(() => setFlaps(name, tk.tk, tk.fake ? 'block' : ''), 80);
      return { tk, name, sess, status, bits, verdict };
    });
    return {
      rows,
      update(condFor) {
        rows.forEach((r, i) => {
          const cond = condFor(r.tk);
          const res = S.check(cond);
          const tone = res.verdict.toLowerCase();
          setTimeout(() => setFlaps(r.status, label(res), tone), i * 70);
          r.sess.textContent = r.tk.fake ? 'not registered' : (cond.sessionLabel || cond.session);
          r.bits.textContent = res.bits ? `${res.bits} · ${res.reasons.map((b) => b.name).join(' ')}` : '0';
          r.verdict.innerHTML = `<span class="pill ${tone}">${res.verdict}</span>`;
        });
      },
    };
  }

  const TOKENS = [
    { tk: 'NVDA' }, { tk: 'AAPL' }, { tk: 'TSLA' }, { tk: 'SPY' }, { tk: 'GOOGL' }, { tk: 'AMZN' },
    { tk: 'MSFT' }, { tk: 'META' }, { tk: 'QQQ' }, { tk: 'AMD' }, { tk: 'PLTR' }, { tk: 'NVDA', fake: true },
  ];

  window.SentraBoard = { create, TOKENS, label };
})();
