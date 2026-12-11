/* Split-flap departures board. Each row is a stock token; flaps clatter to its current status. */
(function () {
  'use strict';
  const S = window.Sentra;
  const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WIDTH = 14;

  const PRIMARY = [ // first matching bit names the row
    [0, 'UNKNOWN TOKEN'], [4, 'HALTED'], [12, 'ORACLE PAUSED'], [9, 'SEQUENCER DOWN'], [1, 'INACTIVE'],
    [8, 'OFF REFERENCE'], [6, 'FEED STALE'], [2, 'MARKET CLOSED'], [5, 'CORP ACTION'], [3, 'EXTENDED HRS'],
    [10, 'STATUS STALE'], [11, 'CLOSING ONLY'],
  ];

  function label(res) {
    for (const [b, l] of PRIMARY) if (res.bits & (1 << b)) return l;
    return 'OPEN';
  }

  function flapRow(n) {
    const wrap = document.createElement('div');
    wrap.className = 'flaps';
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) {
      const f = document.createElement('span');
      f.className = 'flap'; f.textContent = ' ';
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
      let steps = 3 + Math.floor(Math.random() * 5) + Math.min(i, 8);
      clearInterval(f._t);
      f._t = setInterval(() => {
        steps--;
        f.textContent = steps <= 0 ? want : CHARS[(Math.random() * CHARS.length) | 0];
        f.classList.remove('flip'); void f.offsetWidth; f.classList.add('flip');
        if (steps <= 0) clearInterval(f._t);
      }, 55);
    });
  }

  function create(el) {
    el.innerHTML = '<div class="board-head"><span>TOKEN</span><span>PRICE</span><span>STATUS</span><span>REASON BITS</span><span>VERDICT</span></div>'
      + Array.from({ length: 6 }, () => '<div class="board-row board-skel"><span class="skel" style="width:120px"></span><span class="skel" style="width:70px"></span><span class="skel" style="width:160px"></span><span class="skel" style="width:90px"></span><span class="skel" style="width:70px"></span></div>').join('');
    const rows = new Map();
    let visibleRows = [];

    function rowFor(tok) {
      const key = tok.fake ? 'fake:' + tok.s : tok.s;
      if (rows.has(key)) return rows.get(key);
      const row = document.createElement('div');
      row.className = 'board-row';
        const logo = tok.fake ? '<span style="width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#3a1714;color:#ff8a7a;font:700 11px var(--mono)">?</span>'
        : `<img src="${window.SentraMarket.logo(tok.a)}" alt="" width="26" height="26" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">`;
      row.innerHTML = `<div class="board-tk">${logo}<div style="min-width:0"><b style="font:700 15px var(--sans);font-stretch:112%">${tok.s}</b><div class="addr">${tok.fake ? 'copycat · not registered' : (tok.n || '')}</div></div></div><div class="addr px"></div><div class="st"></div><div class="addr bits"></div><div class="vd"></div>`;
      const st = flapRow(WIDTH);
      row.querySelector('.st').replaceWith(st);
      const r = { tok, row, st, px: row.querySelector('.px'), bits: row.querySelector('.bits'), vd: row.querySelector('.vd'), last: '' };
      rows.set(key, r);
      return r;
    }

    return {
      render(tokens, condFor) {
        const counts = { Allow: 0, Warn: 0, Block: 0 };
        const frag = document.createDocumentFragment();
        visibleRows = tokens.map((t) => { const r = rowFor(t); r.tok = t; return r; });
        visibleRows.forEach((r, i) => {
          frag.append(r.row);
          const cond = condFor(r.tok);
          const res = S.check(cond);
          counts[res.verdict]++;
          const tone = res.verdict.toLowerCase();
          const key = res.verdict + res.bits;
          if (key !== r.last) { setTimeout(() => setFlaps(r.st, label(res), tone), Math.min(i, 20) * 50); r.last = key; }
          const mid = window.SentraMarket.mid(r.tok);
          r.px.textContent = r.tok.fake ? '—' : mid != null ? '$' + mid.toFixed(2) : '—';
          if (!r.tok.fake) window.SI.flash(r.px, mid);
          r.bits.textContent = res.bits ? `${res.bits} · ${res.reasons.map((b) => b.name).join(' ')}` : '0';
          r.bits.title = r.bits.textContent;
          if (r.vd.dataset.k !== tone) { r.vd.dataset.k = tone; r.vd.innerHTML = `<span class="vchip v-${tone} on-dark">${window.SI.fig(tone, 18)}<b>${res.verdict}</b></span>`; }
        });
        [...el.querySelectorAll('.board-row')].forEach((n) => n.remove());
        el.append(frag);
        return counts;
      },
    };
  }

  window.SentraBoard = { create, label };
})();
