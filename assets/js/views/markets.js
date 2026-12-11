/* Markets: every stock token with its live verdict. Filter, sort, star. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const S = window.Sentra, SI = window.SI, Store = window.Store;

  Views.markets = {
    title: 'Markets',
    render(el, params) {
      const U = window.U;
      let filter = (params.query.get('f') || 'all').toLowerCase();
      let q = params.query.get('q') || '';
      let sort = 'vol', limit = 40;
      const FILTERS = [['all', 'All'], ['allow', 'Allow'], ['warn', 'Warn'], ['block', 'Block'], ['watch', 'Watchlist']];

      el.innerHTML = `
        <div class="page-title">
          <div><div class="label">Markets</div><h1 id="mkH">Stock tokens</h1></div>
        </div>
        <div class="toolbar">
          <input class="field" type="search" id="mkQ" placeholder="Filter by symbol or name" aria-label="Filter stock tokens" value="${U.esc(q)}">
          <div class="chips scroll-x" role="group" aria-label="Show">${FILTERS.map(([id, l]) => `<button class="chip" data-f="${id}" aria-pressed="${id === filter}">${['allow', 'warn', 'block'].includes(id) ? SI.fig(id, 16) : id === 'watch' ? SI.I.star.replace('<svg', '<svg style="width:15px;height:15px"') : ''}${l}<span class="mono" data-n="${id}"></span></button>`).join('')}</div>
        </div>
        <div class="rows" id="mkRows" role="table" aria-label="Stock tokens">
          <div class="row head" role="row">
            <button data-sort="sym" role="columnheader">Token</button>
            <button data-sort="px" role="columnheader">Price</button>
            <button data-sort="spread" class="h-spread" role="columnheader">Spread</button>
            <button data-sort="verdict" role="columnheader">Verdict</button>
            <span role="columnheader"><span class="sr">Watch</span></span>
          </div>
          <div id="mkBody" role="rowgroup">${Array.from({ length: 8 }, () => '<div class="row"><div class="skel" style="height:30px;grid-column:1/-1"></div></div>').join('')}</div>
        </div>
        <div style="display:flex;justify-content:center;margin-top:14px"><button class="btn ghost sm" id="mkMore" hidden>Show more</button></div>`;
      const $ = (id) => el.querySelector('#' + id);
      const rank = { Block: 0, Warn: 1, Allow: 2 };

      function rows() {
        const d = Store.data;
        if (!d) return;
        const all = d.tokens.map((t) => ({ t, r: Store.verdictOf(t) }));
        const counts = { all: all.length, allow: 0, warn: 0, block: 0, watch: Store.prefs.watch.length };
        all.forEach(({ r }) => counts[r.verdict.toLowerCase()]++);
        el.querySelectorAll('[data-n]').forEach((s) => { s.textContent = counts[s.dataset.n]; });
        $('mkH').textContent = `${d.count} stock tokens`;
        let list = all;
        if (filter === 'watch') list = list.filter(({ t }) => Store.isWatched(t.s));
        else if (filter !== 'all') list = list.filter(({ r }) => r.verdict.toLowerCase() === filter);
        const qq = q.trim().toUpperCase();
        if (qq) list = list.filter(({ t }) => t.s.includes(qq) || t.n.toUpperCase().includes(qq));
        if (sort === 'sym') list.sort((a, b) => a.t.s.localeCompare(b.t.s));
        if (sort === 'px') list.sort((a, b) => (Store.mid(b.t) || 0) - (Store.mid(a.t) || 0));
        if (sort === 'spread') list.sort((a, b) => spreadOf(a.t) - spreadOf(b.t));
        if (sort === 'verdict') list.sort((a, b) => rank[a.r.verdict] - rank[b.r.verdict]);
        const shown = list.slice(0, limit);
        $('mkMore').hidden = list.length <= limit;
        $('mkBody').innerHTML = shown.length ? shown.map(({ t, r }) => `
          <a class="row" role="row" href="/app/t/${t.s}">
            <span class="tk" role="cell">${U.logo(t, 32)}<span style="min-width:0"><b>${t.s}</b><small>${U.esc(t.n)}</small></span></span>
            <span class="price" role="cell" data-px="${t.s}">${U.px(Store.mid(t))}</span>
            <span class="spread" role="cell">${U.bps(t)}</span>
            <span role="cell">${SI.verdict(r.verdict, 18)}</span>
            <span role="cell"><button class="star" data-star="${t.s}" aria-pressed="${Store.isWatched(t.s)}" aria-label="${Store.isWatched(t.s) ? 'Remove ' + t.s + ' from' : 'Add ' + t.s + ' to'} watchlist">${Store.isWatched(t.s) ? SI.I.starOn : SI.I.star}</button></span>
          </a>`).join('')
          : `<div class="empty" style="padding:40px 16px">${SI.fig('unknown', 28)}<p style="margin:10px 0 0">Nothing matches. Try another filter.</p></div>`;
        // prices that moved since the last poll flash green or red
        el.querySelectorAll('[data-px]').forEach((c) => {
          const m = Store.mid(d.bySym ? d.bySym[c.dataset.px] : d.tokens.find((x) => x.s === c.dataset.px));
          const before = prevPx[c.dataset.px];
          prevPx[c.dataset.px] = m;
          if (before != null && m != null && before !== m && !reduceMotion) c.classList.add(m > before ? 'flash-up' : 'flash-down');
        });
      }
      const prevPx = {};
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const spreadOf = (t) => (t.b && t.k ? (t.k - t.b) / ((t.b + t.k) / 2) : 1);

      $('mkQ').addEventListener('input', (e) => { q = e.target.value; limit = 40; rows(); });
      el.addEventListener('click', (e) => {
        const f = e.target.closest('[data-f]');
        if (f) {
          filter = f.dataset.f; limit = 40;
          el.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', b === f));
          history.replaceState(null, '', filter === 'all' ? '/app/markets' : '/app/markets?f=' + filter);
          rows();
        }
        const st = e.target.closest('[data-sort]');
        if (st) { sort = sort === st.dataset.sort ? 'vol' : st.dataset.sort; rows(); }
        const star = e.target.closest('[data-star]');
        if (star) { e.preventDefault(); Store.toggleWatch(star.dataset.star); }
        if (e.target.closest('#mkMore')) { limit += 40; rows(); }
      });
      return Store.subscribe(rows);
    },
  };
})();
