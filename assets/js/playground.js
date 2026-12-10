/* Playground: start from a token's live state, flip anything, watch check() answer. */
(function () {
  'use strict';
  const S = window.Sentra, M = window.SentraMarket;
  const $ = (id) => document.getElementById(id);

  const COPYCAT = { s: 'NVDA', n: 'Copycat', a: '0x0E80…58bF', fake: true };
  let picks = ['NVDA', 'AAPL', 'TSLA'];
  let tokenKey = 'NVDA'; // symbol, or 'fake'
  const SESSIONS = [['Regular', 'Regular'], ['PreMarket', 'Pre-market'], ['PostMarket', 'After hours'], ['Overnight', 'Overnight'], ['Closed', 'Closed']];
  const PRESET_NAMES = [['live', 'Live now'], ['regular', 'Regular hours'], ['closed', 'Market closed'], ['stale', 'Weekend + stale feed'], ['halt', 'Trading halt'], ['split', 'Corporate action'], ['paused', 'Oracle paused'], ['deviation', 'Quote −6%'], ['sentinel', 'Quorum lost'], ['copycat', 'Copycat NVDA']];

  const base = () => ({ session: 'Regular', halt: false, split: false, paused: false, closingOnly: false, statusStale: false, feedH: 0, devPct: 0, silent: [false, false, false] });
  let cond = base();
  let outKind = 'sol', lastKey = null;

  const tokenObj = () => (tokenKey === 'fake' ? COPYCAT : (M.data && M.data.bySym[tokenKey]) || { s: tokenKey, n: '', a: '' });

  // presets
  const presetsEl = $('presets');
  PRESET_NAMES.forEach(([id, name]) => {
    const b = document.createElement('button');
    b.textContent = name; b.dataset.id = id; b.setAttribute('aria-pressed', 'false');
    b.onclick = () => applyPreset(id);
    presetsEl.append(b);
  });
  function markPreset(id) {
    presetsEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.id === id));
    history.replaceState(null, '', id ? '#' + id : location.pathname);
  }
  function loadLive() {
    const tok = tokenObj();
    cond = base();
    if (tok.fake) { cond.session = S.session().id; }
    else if (M.data && M.data.bySym[tok.s]) {
      const live = S.fromMarket(M.data.bySym[tok.s]);
      Object.assign(cond, { session: live.session, halt: live.halt, split: live.split, feedH: Math.round(live.feedH), statusStale: live.statusStale });
    } else { cond.session = S.session().id; cond.feedH = Math.round(S.closedHours()); }
  }
  function applyPreset(id) {
    if (id === 'live') { loadLive(); markPreset('live'); syncControls(); run(); return; }
    const p = S.PRESETS[id] || {};
    cond = Object.assign(base(), p);
    if (p.silent) cond.silent = p.silent.slice();
    if (p.registered === false) tokenKey = 'fake'; else if (tokenKey === 'fake') tokenKey = 'NVDA';
    delete cond.registered;
    markPreset(id);
    renderTokens(); syncControls(); run();
  }

  // session
  const seg = $('segSession');
  SESSIONS.forEach(([id, label]) => {
    const b = document.createElement('button');
    b.textContent = label; b.dataset.id = id;
    b.onclick = () => { cond.session = id; markPreset(null); syncControls(); run(); };
    seg.append(b);
  });
  $('liveBtn').onclick = () => applyPreset('live');

  [['swHalt', 'halt'], ['swSplit', 'split'], ['swPaused', 'paused'], ['swClosing', 'closingOnly']].forEach(([id, key]) => {
    $(id).onclick = () => { cond[key] = !cond[key]; markPreset(null); syncControls(); run(); };
  });
  $('rFeed').oninput = (e) => { cond.feedH = +e.target.value; markPreset(null); syncControls(); run(); };
  $('rDev').oninput = (e) => { cond.devPct = +e.target.value; markPreset(null); syncControls(); run(); };

  const sentEl = $('sentinels');
  const HEART = 'M0 11 H14 l4 -8 l4 16 l4 -8 H44 l4 -8 l4 16 l4 -8 H64';
  ['Host A', 'Host B', 'Host C'].forEach((n, i) => {
    const b = document.createElement('button');
    b.className = 'sent';
    b.innerHTML = `<svg viewBox="0 0 64 22"><path fill="none" stroke-width="2" stroke-linejoin="round" d="${HEART}"/></svg><span>${n}</span>`;
    b.onclick = () => { cond.silent[i] = !cond.silent[i]; markPreset(null); syncControls(); run(); };
    sentEl.append(b);
  });

  // tokens
  const tokEl = $('tokens');
  function renderTokens() {
    const d = M.data;
    const list = picks.map((s) => (d && d.bySym[s]) || { s, n: '', a: '' }).concat([COPYCAT]);
    tokEl.innerHTML = list.map((t) => {
      const key = t.fake ? 'fake' : t.s;
      const icon = t.fake ? '<span class="fake">?</span>' : `<img src="${t.a ? M.logo(t.a) : ''}" alt="" width="30" height="30" decoding="async" onerror="this.style.visibility='hidden'">`;
      const addr = t.a ? (t.fake ? t.a : t.a.slice(0, 6) + '…' + t.a.slice(-4)) : '';
      return `<button class="tok" data-k="${key}" aria-pressed="${key === tokenKey}">${icon}<span style="min-width:0"><b>${t.s}</b><small>${t.fake ? 'copycat · ' + addr : addr || 'loading…'}</small></span></button>`;
    }).join('');
  }
  tokEl.addEventListener('click', (e) => {
    const b = e.target.closest('.tok'); if (!b) return;
    tokenKey = b.dataset.k;
    renderTokens(); markPreset(null); run();
  });
  const search = $('tokSearch');
  search.addEventListener('change', pickSearch);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickSearch(); });
  function pickSearch() {
    const q = search.value.trim().toUpperCase().split(' ')[0];
    if (!M.data || !M.data.bySym[q]) return;
    if (!picks.includes(q)) picks = [q].concat(picks).slice(0, 3);
    tokenKey = q; search.value = '';
    renderTokens(); applyPreset('live');
  }

  // bit grid
  const grid = $('bitgrid');
  S.BITS.forEach((b) => {
    const d = document.createElement('div');
    d.className = 'bitcell ' + (b.hard ? 'hard' : 'soft');
    d.title = b.plain;
    d.innerHTML = `<span class="n">bit ${b.bit} · ${b.hard ? 'hard' : 'soft'}</span>${b.name}`;
    grid.append(d);
  });

  $('outTabs').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { outKind = b.dataset.k; $('outTabs').querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', x === b)); run(); };
  });

  function syncControls() {
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === cond.session));
    [['swHalt', 'halt'], ['swSplit', 'split'], ['swPaused', 'paused'], ['swClosing', 'closingOnly']].forEach(([id, k]) => $(id).setAttribute('aria-checked', !!cond[k]));
    $('rFeed').value = cond.feedH; $('nFeed').textContent = cond.feedH + ' h';
    $('rDev').value = cond.devPct; $('nDev').textContent = (cond.devPct > 0 ? '+' : '') + (+cond.devPct).toFixed(1) + ' %';
    [...sentEl.children].forEach((b, i) => {
      b.className = 'sent ' + (cond.silent[i] ? 'silent' : '');
      b.querySelector('path').setAttribute('d', cond.silent[i] ? 'M0 11 H64' : HEART);
    });
  }

  function sentence(res, tk) {
    if (res.verdict === 'Allow') return `${tk.s} is clear. Trade, lend or settle as normal.`;
    const first = res.reasons[0].plain;
    return `${res.verdict === 'Block' ? 'Stop.' : 'Careful.'} ${first}${res.reasons.length > 1 ? `, plus ${res.reasons.length - 1} more` : ''}.`;
  }
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function solidity(res, tk) {
    const head = `<span class="c">// GuardedVault.withdraw(), trimmed</span>
(<span class="k">Verdict</span> v, <span class="k">uint256</span> reasons) = sentra.<span class="f">check</span>(${tk.fake ? 'copycatNvda' : tk.s.toLowerCase() + 'Token'}, quote, <span class="n">150</span>);
<span class="c">// v = ${res.verdict}, reasons = ${res.bits}</span>
`;
    if (res.verdict === 'Block') return head + `<span class="k">if</span> (v == <span class="k">Verdict</span>.Block) <span class="k">revert</span> <span class="f">GuardBlocked</span>(reasons);   <span class="c">// ← reverts here</span>`;
    if (res.verdict === 'Warn') return head + `<span class="k">if</span> (v == <span class="k">Verdict</span>.Warn) {
    <span class="c">// your policy: smaller size, wider spread, or wait</span>
    maxOut = maxOut / <span class="n">4</span>;
}
<span class="f">_payout</span>(to, amount);   <span class="c">// ← proceeds with care</span>`;
    return head + `<span class="f">_payout</span>(to, amount);   <span class="c">// ← proceeds</span>`;
  }
  function json(res, tk) {
    const obj = { token: tk.s + (tk.fake ? ' (copycat)' : ''), address: tk.a || null, verdict: res.verdict, reasons: res.bits, decoded: res.reasons.map((b) => b.name), session: cond.session, feedAgeHours: cond.feedH };
    return esc(JSON.stringify(obj, null, 2)).replace(/"([^"]+)":/g, '<span class="k">"$1"</span>:').replace(/: "([^"]*)"/g, ': <span class="s">"$1"</span>');
  }

  function run() {
    const tk = tokenObj();
    const res = S.check(Object.assign({}, cond, { registered: !tk.fake }));
    const stamp = $('stamp');
    stamp.textContent = `${res.verdict.toUpperCase()}`;
    stamp.className = 'stamp ' + res.verdict.toLowerCase();
    const key = res.verdict + res.bits + tokenKey;
    if (lastKey !== null && lastKey !== key) { void stamp.offsetWidth; stamp.classList.add('stamp-in'); }
    lastKey = key;
    $('callTk').textContent = tk.s + (tk.fake ? '*' : '');
    $('plain').textContent = sentence(res, tk);
    $('oDec').textContent = res.bits;
    $('oHex').textContent = '0x' + res.bits.toString(16).toUpperCase();
    $('oBin').textContent = res.bits.toString(2).padStart(13, '0').replace(/(\d)(?=(\d{4})+$)/g, '$1 ');
    [...grid.children].forEach((c, i) => c.classList.toggle('on', !!(res.bits & (1 << i))));
    $('outCode').innerHTML = outKind === 'sol' ? solidity(res, tk) : json(res, tk);
  }

  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'live' || S.PRESETS[h]) applyPreset(h); });
  let first = true;
  M.subscribe((d) => {
    if (d) {
      $('tokCount').textContent = `${d.count} live tokens`;
      $('tokList').innerHTML = d.tokens.map((t) => `<option value="${t.s} · ${t.n.replace(/"/g, '')}">`).join('');
      $('tokSearch').disabled = false;
    }
    renderTokens();
    if (first) {
      first = false;
      const h = location.hash.slice(1);
      if (S.PRESETS[h]) applyPreset(h); else applyPreset('live');
    }
  }, { interval: 30000 });
  renderTokens();
  const h = location.hash.slice(1);
  if (S.PRESETS[h]) applyPreset(h); else { loadLive(); syncControls(); run(); }
})();
