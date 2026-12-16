/* Docs: everything a builder or reader needs, in one place. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const S = window.Sentra, SI = window.SI, Store = window.Store;
  const REPO = 'https://github.com/Evoxravenlaude/Stock-Hours-Guard';

  const SECTIONS = [
    ['start', 'Getting started'],
    ['verdicts', 'Verdicts'],
    ['how', 'How a check works'],
    ['bits', 'Reason bits'],
    ['integrate', 'Integrate'],
    ['api', 'Market data API'],
    ['sentinels', 'Sentinels'],
    ['networks', 'Networks & status'],
    ['faq', 'FAQ'],
    ['legal', 'Legal & credits'],
  ];

  const CODE = {
    Solidity: `interface ISentra {
    enum Verdict { Allow, Warn, Block }
    function check(address token, uint256 quotedPrice, uint256 maxDeviationBps)
        external view returns (Verdict verdict, uint256 reasons);
}

error GuardBlocked(uint256 reasons);

(ISentra.Verdict v, uint256 reasons) = sentra.check(token, quote, 150);
if (v == ISentra.Verdict.Block) revert GuardBlocked(reasons);
if (v == ISentra.Verdict.Warn) {
    // your policy: smaller size, wider spread, or wait for the open
}`,
    'Uniswap v4': `function beforeSwap(address, PoolKey calldata key, SwapParams calldata, bytes calldata)
    external override returns (bytes4, BeforeSwapDelta, uint24)
{
    (ISentra.Verdict v, uint256 reasons) = sentra.check(_stockSide(key), _poolPrice(key), 150);
    if (v == ISentra.Verdict.Block) revert GuardBlocked(reasons);
    return (this.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
}`,
    viem: `const [verdict, reasons] = await client.readContract({
  address: SENTRA_ADDRESS,
  abi: sentraAbi,
  functionName: 'check',
  args: ['0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC', quote, 150n], // NVDA
});
const names = BITS.filter((b) => reasons & (1n << BigInt(b.bit))).map((b) => b.name);`,
  };

  Views.docs = {
    title: 'Docs',
    render(el, params) {
      const U = window.U;
      el.innerHTML = `
        <div class="page-title"><div><div class="label">Docs</div><h1>Sentra docs</h1></div><a class="btn ghost sm" href="${REPO}" target="_blank" rel="noopener">GitHub ${SI.I.ext}</a></div>
        <div class="docs">
          <nav class="docs-nav" aria-label="Docs sections">${SECTIONS.map(([id, l]) => `<a href="#${id}" data-sec="${id}">${l}</a>`).join('')}</nav>
          <select class="field docs-select" aria-label="Jump to section">${SECTIONS.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select>
          <article class="doc">
            <section id="start">
              <h2>Getting started</h2>
              <p>Stock tokens trade around the clock. The stocks behind them trade on the NYSE calendar. Between those two clocks, prices go quiet, stocks get halted and corporate actions change what one token means. Sentra reads all of that and answers one question for any contract or person: is it safe to act on this price right now?</p>
              <p>In the app, <a href="/app">Overview</a> shows where the market is and how every token stands. <a href="/app/markets">Markets</a> lists every stock token with its live verdict. <a href="/app/check">Check</a> lets you change conditions and see the answer change. <a href="/app/alerts">Alerts</a> pings you when a token you watch changes verdict.</p>
            </section>
            <section id="verdicts">
              <h2>Verdicts</h2>
              <div class="table-wrap"><table class="table"><tbody>
                <tr><td>${SI.verdict('allow', 20)}</td><td>No reasons set. The market is open, the feed is fresh and the quote sits on the reference.</td></tr>
                <tr><td>${SI.verdict('warn', 20)}</td><td>Only soft reasons: market closed, extended hours, a pending corporate action or a stale status. You decide what Warn means: smaller size, wider spread, or wait.</td></tr>
                <tr><td>${SI.verdict('block', 20)}</td><td>Any hard reason: halt, stale or invalid feed, paused oracle, off-reference quote, lost quorum, inactive asset or unknown token. Guarded contracts revert.</td></tr>
              </tbody></table></div>
            </section>
            <section id="how">
              <h2>How a check works</h2>
              <p>Every call reads six sources and folds them into one 13-bit <code>reasons</code> value.</p>
              <div class="table-wrap"><table class="table"><thead><tr><th>Source</th><th>Question</th><th>Bits</th></tr></thead><tbody>
                <tr><td>Token registry</td><td>Is this the official token?</td><td><code>UNKNOWN_TOKEN</code> <code>ASSET_INACTIVE</code></td></tr>
                <tr><td>NYSE calendar</td><td>Is the market open? Includes holidays and 1 PM early closes.</td><td><code>MARKET_CLOSED</code> <code>EXTENDED_HOURS</code></td></tr>
                <tr><td>Status & halts</td><td>Can this stock trade right now?</td><td><code>TRADING_HALT</code> <code>CLOSING_ONLY</code> <code>STATUS_STALE</code></td></tr>
                <tr><td>Price feed</td><td>Is the price fresh, valid, unpaused and close to the quote?</td><td><code>FEED_STALE</code> <code>FEED_INVALID</code> <code>PRICE_DEVIATION</code> <code>ORACLE_PAUSED</code></td></tr>
                <tr><td>Corporate actions</td><td>Is a split or dividend about to change the multiplier?</td><td><code>PENDING_CORP_ACT</code></td></tr>
                <tr><td>Sentinel quorum</td><td>Is the chain itself healthy?</td><td><code>SEQUENCER_DOWN</code></td></tr>
              </tbody></table></div>
              <p>Stock-token price feeds update 24/5, so on a weekend the reference price is real but frozen. A contract that keeps pricing off it all weekend can pay out against a number the market has already moved past.</p>
            </section>
            <section id="bits">
              <h2>Reason bits</h2>
              <p>Type a <code>reasons</code> value to decode it, or tap rows to build one.</p>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0">
                <input class="field mono" id="dcIn" inputmode="numeric" value="68" aria-label="Reasons value" style="width:140px;font-size:18px">
                <span id="dcOut"></span>
              </div>
              <div class="table-wrap"><table class="table" id="dcTable"><thead><tr><th>Bit</th><th>Name</th><th>Meaning</th></tr></thead><tbody>${S.BITS.map((b) => `<tr data-bit="${b.bit}" style="cursor:pointer"><td class="mono">${b.bit}<br><span class="faint">${1 << b.bit}</span></td><td>${SI.fig(b.hard ? 'block' : 'warn', 14)} <code>${b.name}</code></td><td>${b.plain}</td></tr>`).join('')}</tbody></table></div>
            </section>
            <section id="integrate">
              <h2>Integrate</h2>
              <p>One view call. Branch on the verdict, or read the bits and write your own policy. Wrappers exist for a guarded vault, a guarded Uniswap V3 router and a Uniswap v4 hook.</p>
              <div class="chips" id="dcTabs">${Object.keys(CODE).map((k, i) => `<button class="chip" data-tab="${k}" aria-pressed="${i === 0}">${k}</button>`).join('')}</div>
              <pre class="code" id="dcCode"></pre>
              <h3>Before mainnet</h3>
              <ul>
                <li><b>Pick a Warn policy</b> per action: cap size, widen spreads, or wait for the open.</li>
                <li><b>Set your deviation.</b> Liquidations usually want a tighter <code>maxDeviationBps</code> than swaps.</li>
                <li><b>Geofence your front end.</b> Stock tokens are not offered to US persons and are restricted in some regions. Sentra checks markets, not people.</li>
              </ul>
            </section>
            <section id="api">
              <h2>Market data API</h2>
              <p><code>GET /api/market</code> returns every stock token on Robinhood Chain mainnet (chain 4663) with its live state. Add <code>?s=NVDA,AAPL</code> for specific symbols. Responses are cached for 10 seconds. The data comes from Robinhood Chain's public, read-only pricing API.</p>
              <div class="table-wrap"><table class="table"><thead><tr><th>Field</th><th>Meaning</th></tr></thead><tbody>
                <tr><td><code>s</code> <code>n</code> <code>a</code></td><td>Symbol, name, official contract address</td></tr>
                <tr><td><code>b</code> <code>k</code></td><td>Bid and ask of the underlying stock (not multiplier-adjusted)</td></tr>
                <tr><td><code>h</code></td><td>Trading halt</td></tr>
                <tr><td><code>m</code> <code>pm</code> <code>pt</code></td><td>Shares per token, pending multiplier and when it takes effect</td></tr>
                <tr><td><code>ca</code></td><td>Corporate action in progress, with type and processing date</td></tr>
                <tr><td><code>on</code> <code>tr</code></td><td>Asset active, and tradability per session (regular, extended, overnight)</td></tr>
                <tr><td><code>t</code></td><td>When the quote was generated</td></tr>
              </tbody></table></div>
              <p>Quote deviation, oracle pauses and sentinel quorum are on-chain reads the contract makes itself, so the app shows them only in <a href="/app/check">Check</a>.</p>
            </section>
            <section id="sentinels">
              <h2>Sentinels</h2>
              <p>Robinhood Chain recommends checking sequencer uptime before trusting a price. Sentra runs its own check: three heartbeats on three different hosts. One silent sentinel changes nothing. Two silent at once and every check returns <code>SEQUENCER_DOWN</code>. A sentinel that comes back waits out a 30-minute grace period before it counts again.</p>
            </section>
            <section id="networks">
              <h2>Networks & status</h2>
              <div class="table-wrap"><table class="table"><tbody>
                <tr><td>Contracts</td><td>Robinhood Chain testnet · chain 46630</td></tr>
                <tr><td>Mainnet</td><td>Next. Stock tokens live on Robinhood Chain · chain 4663</td></tr>
                <tr><td>Live feed</td><td id="dcFeed">Checking…</td></tr>
                <tr><td>Stock tokens tracked</td><td id="dcCount">—</td></tr>
              </tbody></table></div>
            </section>
            <section id="faq">
              <h2>FAQ</h2>
              <h3>Why not just read the price feed?</h3>
              <p>The feed tells you a price. It doesn't tell you the market behind it is closed, the stock is halted, a split lands tonight or the token you were handed is a copy.</p>
              <h3>Do alerts work when the app is closed?</h3>
              <p>Alerts run in your browser. Keep a Sentra tab open, even in the background, and turn on notifications. Your watchlist and alerts stay on this device.</p>
              <h3>Is this investment advice?</h3>
              <p>No. Sentra reports market status. What you do with it is your call.</p>
            </section>
            <section id="legal" style="border-bottom:0">
              <h2>Legal & credits</h2>
              <p>Sentra is an independent product. It is not affiliated with or endorsed by Robinhood Markets, Inc. Stock tokens are not offered to US persons and are restricted in some regions. Nothing in Sentra is investment advice.</p>
              <p>Market data: Robinhood Chain's public pricing API. Token logos are served from Robinhood's public CDN as returned by that API.</p>
              <p>Photography from <a href="https://unsplash.com/?utm_source=sentra&utm_medium=referral" target="_blank" rel="noopener">Unsplash</a>: Aditya Vyas, Tomas Eidsvold, Paul Hanaoka, Timo Wagner, María Pelaez, selcuk sarikoz. Type: Archivo and Geist Mono, under the SIL Open Font License.</p>
            </section>
          </article>
        </div>`;
      const $ = (id) => el.querySelector('#' + id);

      // bits calculator
      function decode() {
        let v = parseInt(String($('dcIn').value).trim(), String($('dcIn').value).trim().startsWith('0x') ? 16 : 10);
        if (!Number.isFinite(v) || v < 0) v = 0;
        v &= (1 << 13) - 1;
        const r = S.decode(v);
        $('dcOut').innerHTML = `${SI.verdict(r.verdict, 18)} <span class="mono faint" style="font-size:13px;margin-left:6px">0x${v.toString(16).toUpperCase()}</span>`;
        el.querySelectorAll('#dcTable tr[data-bit]').forEach((tr) => { tr.style.background = v & (1 << +tr.dataset.bit) ? 'var(--accent-wash)' : ''; });
      }
      $('dcIn').addEventListener('input', decode);
      $('dcTable').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-bit]'); if (!tr) return; $('dcIn').value = (parseInt($('dcIn').value, 10) || 0) ^ (1 << +tr.dataset.bit); decode(); });
      decode();

      // code tabs
      const hl = (src) => U.esc(src).replace(/(\/\/[^\n]*)/g, '<span class="c">$1</span>');
      const showCode = (k) => { $('dcCode').innerHTML = hl(CODE[k]); el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === k)); };
      $('dcTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showCode(b.dataset.tab); });
      showCode('Solidity');

      // section nav: smooth jumps and scroll spy
      const go = (id, smooth) => { const s = $(id); if (s) s.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); history.replaceState(null, '', '/app/docs#' + id); };
      el.querySelector('.docs-nav').addEventListener('click', (e) => { const a = e.target.closest('a[data-sec]'); if (a) { e.preventDefault(); go(a.dataset.sec, true); } });
      el.querySelector('.docs-select').addEventListener('change', (e) => go(e.target.value, true));
      const io = new IntersectionObserver((es) => {
        es.forEach((x) => {
          if (!x.isIntersecting) return;
          el.querySelectorAll('[data-sec]').forEach((a) => a.setAttribute('aria-current', a.dataset.sec === x.target.id));
          el.querySelector('.docs-select').value = x.target.id;
        });
      }, { rootMargin: '-20% 0px -70% 0px' });
      el.querySelectorAll('.doc section').forEach((s) => io.observe(s));
      if (params.hash) setTimeout(() => go(params.hash, false), 30);

      const unsub = Store.subscribe((d, status) => {
        $('dcFeed').innerHTML = `${SI.live(status === 'loading' ? 'stale' : status, 18)} ${status === 'live' ? 'Live' : status === 'stale' ? 'Reconnecting' : status === 'loading' ? 'Connecting' : 'Offline'}`;
        if (d) $('dcCount').textContent = d.count;
      });
      return () => { unsub(); io.disconnect(); };
    },
    onHash(h) { const s = document.getElementById(h); if (s) s.scrollIntoView({ behavior: 'smooth' }); },
  };
})();
