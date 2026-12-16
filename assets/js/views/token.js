/* Token: live price, the verdict, each check that went into it, and the contract facts. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const S = window.Sentra, SI = window.SI, Store = window.Store;

  Views.token = {
    title: (p) => p.sym,
    render(el, params) {
      const U = window.U;
      const sym = params.sym;
      Store.focus(sym);
      el.innerHTML = `
        <a class="back" href="/app/markets">${SI.I.back}Markets</a>
        <div class="tok-head" id="tkHead">
          <div class="skel" style="width:48px;height:48px;border-radius:50%"></div>
          <div><h1>${U.esc(sym)}</h1><div class="name" id="tkName">Loading…</div></div>
          <div class="acts">
            <button class="btn ghost sm" id="tkWatch"></button>
            <button class="btn ghost sm" id="tkAlert"></button>
          </div>
        </div>
        <div class="tok-grid">
          <div class="card">
            <div class="quote-line"><span class="px" id="tkPx">—</span><span class="faint mono" style="font-size:12.5px" id="tkQuote"></span></div>
            <div class="chart-box"><canvas id="tkChart" aria-label="Live price chart" role="img"></canvas><div class="chart-note" id="tkNote">Collecting live quotes…</div></div>
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;font:500 12px var(--mono);color:var(--faint)">
              <span id="tkAge"></span><span>bid/ask mid · Robinhood Chain pricing API</span>
            </div>
          </div>
          <div class="card">
            <div class="verdict-hero" id="tkVerdict">${SI.fig("unknown", 56)}<div><b>Checking</b><p>Reading the market…</p></div></div>
            <div class="checks" id="tkChecks"></div>
            <a class="btn accent" style="width:100%;margin-top:16px;justify-content:center" href="/app/check?s=${encodeURIComponent(sym)}">Simulate ${U.esc(sym)} ${SI.I.chevron}</a>
            <details class="more" style="margin-top:16px"><summary>${SI.I.chevron}Contract details</summary><dl class="kv" id="tkKv" style="margin-top:12px"></dl></details>
          </div>
        </div>`;
      const $ = (id) => el.querySelector('#' + id);
      const chart = window.SentraChart($('tkChart'), { windowMin: 60 });
      let first = true;

      function acts() {
        const w = Store.isWatched(sym), a = Store.alertRule(sym);
        $('tkWatch').innerHTML = `${w ? SI.I.starOn : SI.I.star}${w ? 'Watching' : 'Watch'}`;
        $('tkWatch').setAttribute('aria-pressed', w);
        $('tkAlert').innerHTML = `${a ? SI.I.bellOn : SI.I.bell}${a ? 'Alert on' : 'Alert me'}`;
        $('tkAlert').setAttribute('aria-pressed', !!a);
      }
      $('tkWatch').onclick = () => { Store.toggleWatch(sym); acts(); U.toast(`${SI.I.starOn.replace('<svg', '<svg style="width:20px;height:20px;color:var(--accent-ink)"')}<span>${Store.isWatched(sym) ? 'Added' : 'Removed'} <b>${sym}</b> ${Store.isWatched(sym) ? 'to' : 'from'} your watchlist</span>`); };
      $('tkAlert').onclick = async () => {
        const on = !Store.alertRule(sym);
        Store.setAlert(sym, on ? 'any' : null);
        acts();
        if (on && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* ignore */ } }
        U.toast(`${(on ? SI.I.bellOn : SI.I.bell).replace('<svg', '<svg style="width:20px;height:20px;color:var(--accent-ink)"')}<span>${on ? `You'll hear when <b>${sym}</b> changes verdict` : `Alerts off for <b>${sym}</b>`}</span>`);
      };
      acts();

      function checkRow(kind, title, detail) {
        return `<div class="check">${SI.fig(kind, 20)}<div class="t"><b>${title}</b><small>${detail}</small></div></div>`;
      }

      function draw(d) {
        if (!d) return;
        const t = d.bySym[sym];
        if (!t) {
          $('tkHead').innerHTML = `<div><h1>${U.esc(sym)}</h1><div class="name">Not a registered stock token</div></div>`;
          $('tkVerdict').innerHTML = `${SI.fig('block', 56)}<div><b>Block · 1</b><p>Not in the registry. Sentra answers UNKNOWN_TOKEN for addresses it doesn't know.</p></div>`;
          $('tkChecks').innerHTML = ''; $('tkNote').textContent = 'No live quote for unknown tokens.';
          return;
        }
        if (first) {
          first = false;
          $('tkHead').firstElementChild.outerHTML = U.logo(t, 48);
          $('tkName').textContent = t.n;
          document.title = `${sym} · ${t.n} · Sentra`;
        }
        const mid = Store.mid(t);
        $('tkPx').textContent = U.px(mid);
        SI.flash($('tkPx'), mid);
        $('tkQuote').textContent = t.b != null ? `bid ${t.b.toFixed(2)} · ask ${t.k.toFixed(2)} · ${U.bps(t)}` : 'no quote';
        const pts = Store.history(sym);
        const closed = S.session().id === 'Closed';
        if (mid != null) chart.set(pts.length ? pts : [[Date.now(), mid, t.b, t.k]], closed);
        $('tkNote').textContent = pts.length < 2 ? 'Collecting live quotes · the line grows every 15 s' : '';

        const cond = S.fromMarket(t);
        const r = S.check(cond);
        const k = r.verdict.toLowerCase();
        $('tkVerdict').innerHTML = `${SI.fig(k, 56, 'pop-in')}<div><b>${r.verdict}${r.bits ? ' · ' + r.bits : ''}</b><p>${U.plain(r)}</p></div>`;
        const s = S.session();
        const sk = s.id === 'Regular' ? 'allow' : 'warn';
        const fh = cond.feedH;
        $('tkChecks').innerHTML = [
          checkRow('allow', 'Official token', 'In the stock-token registry'),
          checkRow(sk, s.label, s.id === 'Regular' ? 'Market open, bell to bell' : s.reason),
          checkRow(t.h ? 'block' : 'allow', t.h ? 'Trading halt' : 'Trading', t.h ? 'The exchange has halted this stock' : 'No halt on the stock'),
          checkRow(fh > S.LIMITS.maxFeedHours ? 'block' : 'allow', fh ? `Feed quiet ${fh.toFixed(1)} h` : 'Price feed live', fh ? 'Feeds stop while the market is closed' : 'Reference updates 24/5'),
          checkRow(t.ca || t.pm ? 'warn' : 'allow', t.ca ? t.ca.type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) + ' in progress' : t.pm ? 'Multiplier change pending' : 'No corporate action', t.ca && t.ca.date ? 'Processing ' + t.ca.date : t.pm ? 'New multiplier ' + (+t.pm).toFixed(4) : 'Balances keep their meaning'),
          checkRow(t.on === false ? 'block' : 'allow', t.on === false ? 'Asset inactive' : 'Asset active', 'Issuer status'),
        ].join('');
        const age = t.t ? Date.now() - Date.parse(t.t) : null;
        $('tkAge').textContent = age != null ? `Quote ${U.ago(age)} old` : '';
        const tr = t.tr || {};
        const yes = (v) => (v === false ? 'no' : v ? 'yes' : '—');
        $('tkKv').innerHTML = `
          <dt>Contract</dt><dd><button class="copy" data-copy="${t.a}">${t.a.slice(0, 8)}…${t.a.slice(-6)}${SI.I.copy}</button></dd>
          <dt>Chain</dt><dd>Robinhood Chain mainnet · 4663</dd>
          <dt>Shares per token</dt><dd class="mono">${t.m ? (+t.m).toFixed(6) : '—'}</dd>
          ${t.pm ? `<dt>Pending multiplier</dt><dd class="mono">${(+t.pm).toFixed(6)}${t.pt ? ' · ' + new Date(t.pt).toLocaleString() : ''}</dd>` : ''}
          <dt>Tradable · regular</dt><dd>${yes(tr.regular)}</dd>
          <dt>Tradable · extended</dt><dd>${yes(tr.extended)}</dd>
          <dt>Tradable · overnight</dt><dd>${yes(tr.overnight)}</dd>
          <dt>Daily volume</dt><dd class="mono">${t.v != null ? Math.round(t.v).toLocaleString() + ' sh' : '—'}</dd>`;
      }
      el.addEventListener('click', async (e) => {
        const c = e.target.closest('[data-copy]');
        if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); U.toast(`${SI.fig('allow', 20)}<span>Contract address copied</span>`); } catch (err) { /* ignore */ } }
      });
      const unsub = Store.subscribe(draw);
      const tick = setInterval(() => { const t = Store.token(sym); if (t && t.t) $('tkAge').textContent = `Quote ${U.ago(Date.now() - Date.parse(t.t))} old`; }, 1000);
      return () => { unsub(); clearInterval(tick); Store.focus(null); };
    },
  };
})();
