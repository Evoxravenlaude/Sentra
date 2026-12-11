/* Check: start from a token's live state, change anything, watch the verdict answer. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const S = window.Sentra, SI = window.SI, Store = window.Store;

  const SCENARIOS = [
    ['live', 'Live now'], ['closed', 'Market closed'], ['stale', 'Weekend'], ['halt', 'Halt'],
    ['split', 'Corporate action'], ['paused', 'Oracle paused'], ['deviation', 'Quote −6%'], ['sentinel', 'Quorum lost'], ['copycat', 'Copycat'],
  ];
  const SESSIONS = [['Regular', 'Regular'], ['PreMarket', 'Pre'], ['PostMarket', 'After'], ['Overnight', 'Overnight'], ['Closed', 'Closed']];
  const TOGGLES = [['halt', 'Trading halt'], ['split', 'Corporate action'], ['paused', 'Oracle paused'], ['closingOnly', 'Closing only'], ['copycat', 'Copycat token'], ['statusStale', 'Status stale']];

  Views.check = {
    title: 'Check',
    render(el, params) {
      const U = window.U;
      let sym = (params.query.get('s') || Store.prefs.watch[0] || 'NVDA').toUpperCase();
      let scenario = params.hash || 'live';
      const base = () => ({ session: 'Regular', halt: false, split: false, paused: false, closingOnly: false, statusStale: false, copycat: false, feedH: 0, devPct: 0, silent: [false, false, false] });
      let cond = base();
      let lastKey = '', codeKind = 'sol';

      el.innerHTML = `
        <div class="page-title">
          <div><div class="label">Check</div><h1>What would Sentra say?</h1></div>
          <button class="btn ghost sm" id="ckToken" aria-label="Choose a token">${SI.I.search}<span id="ckSym">${U.esc(sym)}</span></button>
        </div>
        <div class="chips scroll-x" id="ckScen" role="group" aria-label="Scenarios" style="margin-bottom:14px">${SCENARIOS.map(([id, l]) => `<button class="chip" data-scen="${id}">${l}</button>`).join('')}</div>
        <div class="sim">
          <div class="card" style="display:grid;gap:14px">
            <div>
              <div class="label" style="margin-bottom:8px">Session</div>
              <div class="chips" id="ckSess" role="group" aria-label="Session">${SESSIONS.map(([id, l]) => `<button class="chip" data-sess="${id}">${SI.session(id, 16)}${l}</button>`).join('')}</div>
            </div>
            <div class="toggles" id="ckToggles">${TOGGLES.map(([k, l]) => `<button class="toggle" data-tog="${k}" aria-pressed="false">${l}<span class="sw"></span></button>`).join('')}</div>
            <div class="slider"><div class="slider-top"><label for="ckFeed">Feed age</label><output id="ckFeedV">0 h</output></div><input type="range" id="ckFeed" min="0" max="72" step="1" value="0"></div>
            <div class="slider"><div class="slider-top"><label for="ckDev">Quote vs reference</label><output id="ckDevV">0.0%</output></div><input type="range" id="ckDev" min="-10" max="10" step="0.1" value="0"></div>
            <div>
              <div class="label" style="margin-bottom:8px">Sentinels · 2 of 3 must be up</div>
              <div class="toggles" style="grid-template-columns:repeat(3,minmax(0,1fr))" id="ckSent">${[0, 1, 2].map((i) => `<button class="toggle" data-sent="${i}" aria-pressed="true">${String.fromCharCode(65 + i)}<span class="sw"></span></button>`).join('')}</div>
            </div>
          </div>
          <div class="card result" aria-live="polite">
            <div class="verdict-hero" id="ckVerdict"></div>
            <details class="more" open><summary>${SI.I.chevron}Reason bits <span class="mono faint" id="ckBits" style="font-weight:500;margin-left:auto"></span></summary><div class="bits" id="ckBitGrid"></div></details>
            <details class="more"><summary>${SI.I.chevron}What your contract does</summary>
              <div class="chips" style="margin-top:10px"><button class="chip" data-code="sol" aria-pressed="true">Solidity</button><button class="chip" data-code="json" aria-pressed="false">JSON</button></div>
              <pre class="code" id="ckCode"></pre>
            </details>
          </div>
        </div>`;
      const $ = (id) => el.querySelector('#' + id);
      $('ckBitGrid').innerHTML = S.BITS.map((b) => `<div class="bit" data-bit="${b.bit}" title="${U.esc(b.plain)}">${SI.fig(b.hard ? 'block' : 'warn', 14)}<span>${b.name}</span></div>`).join('');

      function loadLive() {
        cond = base();
        const t = Store.token(sym);
        if (t) {
          const live = S.fromMarket(t);
          Object.assign(cond, { session: live.session, halt: live.halt, split: live.split, statusStale: live.statusStale, feedH: Math.round(live.feedH) });
        } else { cond.session = S.session().id; cond.feedH = Math.round(S.closedHours()); }
      }
      function setScenario(id) {
        scenario = id;
        if (id === 'live') loadLive();
        else {
          const p = S.PRESETS[id] || {};
          cond = Object.assign(base(), p, { copycat: p.registered === false });
          delete cond.registered;
          if (p.silent) cond.silent = p.silent.slice();
        }
        history.replaceState(null, '', `/app/check?s=${encodeURIComponent(sym)}${id && id !== 'live' ? '#' + id : ''}`);
        sync(); run();
      }
      function custom() { scenario = null; history.replaceState(null, '', `/app/check?s=${encodeURIComponent(sym)}`); sync(); run(); }

      function sync() {
        el.querySelectorAll('[data-scen]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scen === scenario));
        el.querySelectorAll('[data-sess]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sess === cond.session));
        el.querySelectorAll('[data-tog]').forEach((b) => b.setAttribute('aria-pressed', !!cond[b.dataset.tog]));
        el.querySelectorAll('[data-sent]').forEach((b) => b.setAttribute('aria-pressed', !cond.silent[+b.dataset.sent]));
        $('ckFeed').value = cond.feedH; $('ckFeedV').textContent = cond.feedH + ' h';
        $('ckDev').value = cond.devPct; $('ckDevV').textContent = (cond.devPct > 0 ? '+' : '') + (+cond.devPct).toFixed(1) + '%';
        $('ckSym').textContent = cond.copycat ? sym + ' (copycat)' : sym;
      }

      function run() {
        const r = S.check(Object.assign({}, cond, { registered: !cond.copycat }));
        const k = r.verdict.toLowerCase();
        const key = r.verdict + r.bits;
        $('ckVerdict').innerHTML = `${SI.fig(k, 72, key !== lastKey ? 'pop-in' : '')}<div><b>${r.verdict}</b><p>${U.plain(r)}</p></div>`;
        lastKey = key;
        $('ckBits').textContent = `${r.bits} · 0x${r.bits.toString(16).toUpperCase()}`;
        el.querySelectorAll('[data-bit]').forEach((b) => b.classList.toggle('on', !!(r.bits & (1 << +b.dataset.bit))));
        const tokVar = cond.copycat ? 'copycatNvda' : sym.toLowerCase() + 'Token';
        $('ckCode').innerHTML = codeKind === 'sol'
          ? `(<span class="k">Verdict</span> v, <span class="k">uint256</span> reasons) = sentra.<span class="f">check</span>(${tokVar}, quote, <span class="n">150</span>);
<span class="c">// v = ${r.verdict}, reasons = ${r.bits}</span>
${r.verdict === 'Block' ? `<span class="k">revert</span> <span class="f">GuardBlocked</span>(reasons);   <span class="c">// stops here</span>` : r.verdict === 'Warn' ? `maxOut = maxOut / <span class="n">4</span>;   <span class="c">// your Warn policy</span>
<span class="f">_payout</span>(to, amount);` : `<span class="f">_payout</span>(to, amount);   <span class="c">// clear</span>`}`
          : U.esc(JSON.stringify({ token: sym + (cond.copycat ? ' (copycat)' : ''), verdict: r.verdict, reasons: r.bits, decoded: r.reasons.map((b) => b.name) }, null, 2));
      }

      el.addEventListener('click', (e) => {
        const sc = e.target.closest('[data-scen]'); if (sc) return setScenario(sc.dataset.scen);
        const ss = e.target.closest('[data-sess]'); if (ss) { cond.session = ss.dataset.sess; return custom(); }
        const tg = e.target.closest('[data-tog]'); if (tg) { cond[tg.dataset.tog] = !cond[tg.dataset.tog]; return custom(); }
        const se = e.target.closest('[data-sent]'); if (se) { const i = +se.dataset.sent; cond.silent[i] = !cond.silent[i]; return custom(); }
        const cd = e.target.closest('[data-code]');
        if (cd) { codeKind = cd.dataset.code; el.querySelectorAll('[data-code]').forEach((b) => b.setAttribute('aria-pressed', b === cd)); run(); }
        if (e.target.closest('#ckToken')) document.querySelector('[data-search]').click();
      });
      $('ckFeed').addEventListener('input', (e) => { cond.feedH = +e.target.value; custom(); });
      $('ckDev').addEventListener('input', (e) => { cond.devPct = +e.target.value; custom(); });

      let waiting = scenario === 'live';
      setScenario(scenario in S.PRESETS ? scenario : 'live');
      const unsub = Store.subscribe((d) => { if (d && waiting) { waiting = false; if (scenario === 'live') setScenario('live'); } });
      return unsub;
    },
    onHash(h) { /* scenario hashes are handled on render */ },
  };
})();
