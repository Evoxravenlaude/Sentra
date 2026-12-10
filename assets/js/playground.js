/* Playground: flip conditions, watch check() answer. */
(function () {
  'use strict';
  const S = window.Sentra;
  const $ = (id) => document.getElementById(id);

  const TOKENS = [
    { tk: 'NVDA', ad: '0x19d4…3017', note: 'testnet', registered: true },
    { tk: 'AAPL', ad: '0x7123…e2d9', note: 'testnet', registered: true },
    { tk: 'TSLA', ad: '0x6f76…94b7', note: 'testnet', registered: true },
    { tk: 'NVDA', ad: '0x0E80…58bF', note: 'copycat', registered: false },
  ];
  const SESSIONS = [['Regular', 'Regular'], ['PreMarket', 'Pre-market'], ['PostMarket', 'After hours'], ['Overnight', 'Overnight'], ['Closed', 'Closed']];
  const PRESET_NAMES = [['regular', 'Regular hours'], ['closed', 'Market closed'], ['stale', 'Weekend + stale feed'], ['halt', 'Trading halt'], ['split', 'Split pending'], ['paused', 'Oracle paused'], ['deviation', 'Quote −6%'], ['sentinel', 'Quorum lost'], ['copycat', 'Copycat NVDA']];

  const base = () => ({ session: 'Regular', halt: false, split: false, paused: false, closingOnly: false, feedH: 0, devPct: 0, silent: [false, false, false] });
  let cond = base();
  let tokenIdx = 0;
  let outKind = 'sol';
  let lastVerdict = null;

  // presets
  const presetsEl = $('presets');
  PRESET_NAMES.forEach(([id, name]) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.dataset.id = id;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => applyPreset(id);
    presetsEl.append(b);
  });
  function applyPreset(id) {
    const p = S.PRESETS[id] || {};
    cond = Object.assign(base(), p);
    if (p.silent) cond.silent = p.silent.slice();
    tokenIdx = p.registered === false ? 3 : 0;
    delete cond.registered;
    presetsEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.id === id));
    history.replaceState(null, '', '#' + id);
    syncControls();
    run();
  }

  // session segment
  const seg = $('segSession');
  SESSIONS.forEach(([id, label]) => {
    const b = document.createElement('button');
    b.textContent = label; b.dataset.id = id;
    b.onclick = () => { cond.session = id; clearPreset(); syncControls(); run(); };
    seg.append(b);
  });
  $('liveBtn').onclick = () => { cond.session = S.session().id; clearPreset(); syncControls(); run(); };

  // switches
  [['swHalt', 'halt'], ['swSplit', 'split'], ['swPaused', 'paused'], ['swClosing', 'closingOnly']].forEach(([id, key]) => {
    $(id).onclick = () => { cond[key] = !cond[key]; clearPreset(); syncControls(); run(); };
  });
  $('rFeed').oninput = (e) => { cond.feedH = +e.target.value; clearPreset(); syncControls(); run(); };
  $('rDev').oninput = (e) => { cond.devPct = +e.target.value; clearPreset(); syncControls(); run(); };

  // sentinels
  const sentEl = $('sentinels');
  const HEART = 'M0 11 H14 l4 -8 l4 16 l4 -8 H44 l4 -8 l4 16 l4 -8 H64';
  ['Railway', 'Mac', 'Phone'].forEach((n, i) => {
    const b = document.createElement('button');
    b.className = 'sent';
    b.innerHTML = `<svg viewBox="0 0 64 22"><path fill="none" stroke-width="2" stroke-linejoin="round" d="${HEART}"/></svg><span>${n}</span>`;
    b.onclick = () => { cond.silent[i] = !cond.silent[i]; clearPreset(); syncControls(); run(); };
    sentEl.append(b);
  });

  // tokens
  const tokEl = $('tokens');
  TOKENS.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'tok';
    b.innerHTML = `<b>${t.tk}</b><small>${t.ad}<br>${t.note}</small>`;
    b.onclick = () => { tokenIdx = i; clearPreset(); syncControls(); run(); };
    tokEl.append(b);
  });

  // bit grid
  const grid = $('bitgrid');
  S.BITS.forEach((b) => {
    const d = document.createElement('div');
    d.className = 'bitcell ' + (b.hard ? 'hard' : 'soft');
    d.title = b.plain;
    d.innerHTML = `<span class="n">bit ${b.bit} · ${b.hard ? 'hard' : 'soft'}</span>${b.name}`;
    grid.append(d);
  });

  // output tabs
  $('outTabs').querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      outKind = b.dataset.k;
      $('outTabs').querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', x === b));
      run();
    };
  });

  function clearPreset() {
    presetsEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    history.replaceState(null, '', location.pathname);
  }

  function syncControls() {
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === cond.session));
    [['swHalt', 'halt'], ['swSplit', 'split'], ['swPaused', 'paused'], ['swClosing', 'closingOnly']].forEach(([id, k]) => $(id).setAttribute('aria-checked', !!cond[k]));
    $('rFeed').value = cond.feedH; $('nFeed').textContent = cond.feedH + ' h';
    $('rDev').value = cond.devPct; $('nDev').textContent = (cond.devPct > 0 ? '+' : '') + (+cond.devPct).toFixed(1) + ' %';
    [...sentEl.children].forEach((b, i) => {
      b.className = 'sent ' + (cond.silent[i] ? 'silent' : '');
      b.querySelector('path').setAttribute('d', cond.silent[i] ? 'M0 11 H64' : HEART);
    });
    [...tokEl.children].forEach((b, i) => b.setAttribute('aria-pressed', i === tokenIdx));
  }

  function sentence(res, tk) {
    if (res.verdict === 'Allow') return `${tk.tk} is clear. Trade, lend or settle as normal.`;
    const names = res.reasons.map((b) => b.plain.toLowerCase());
    const lead = res.verdict === 'Block' ? 'Stop.' : 'Careful.';
    return `${lead} ${names[0].charAt(0).toUpperCase() + names[0].slice(1)}${names.length > 1 ? `, plus ${names.length - 1} more` : ''}.`;
  }

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function solidity(res, tk) {
    const head = `<span class="c">// GuardedVault.withdraw(), simplified</span>
(<span class="k">Verdict</span> v, <span class="k">uint256</span> reasons) = guard.<span class="f">check</span>(${tk.tk.toLowerCase()}Token, quote, <span class="n">150</span>);
<span class="c">// v = ${res.verdict}, reasons = ${res.bits}</span>
`;
    if (res.verdict === 'Block') return head + `<span class="k">if</span> (v == <span class="k">Verdict</span>.Block) <span class="k">revert</span> <span class="f">GuardBlocked</span>(reasons);   <span class="c">// ← reverts here</span>`;
    if (res.verdict === 'Warn') return head + `<span class="k">if</span> (v == <span class="k">Verdict</span>.Warn) {
    <span class="c">// your policy: widen spreads, cap size, or require a fresh quote</span>
    maxOut = maxOut / <span class="n">4</span>;
}
<span class="f">_payout</span>(to, amount);   <span class="c">// ← proceeds with care</span>`;
    return head + `<span class="f">_payout</span>(to, amount);   <span class="c">// ← proceeds</span>`;
  }
  function json(res, tk) {
    const obj = {
      token: tk.tk + (tk.registered ? '' : ' (copycat)'), address: tk.ad,
      verdict: res.verdict, reasons: res.bits,
      decoded: res.reasons.map((b) => b.name),
      session: cond.session, feedAgeHours: cond.feedH, deviationPct: +(+cond.devPct).toFixed(1),
    };
    return esc(JSON.stringify(obj, null, 2)).replace(/"([^"]+)":/g, '<span class="k">"$1"</span>:').replace(/: "([^"]*)"/g, ': <span class="s">"$1"</span>');
  }

  function run() {
    const tk = TOKENS[tokenIdx];
    const res = S.check(Object.assign({}, cond, { registered: tk.registered }));
    const tone = res.verdict.toLowerCase();
    const stamp = $('stamp');
    stamp.textContent = res.verdict.toUpperCase();
    stamp.className = 'verdict-stamp ' + tone;
    if (lastVerdict !== null && lastVerdict !== res.verdict + res.bits) { void stamp.offsetWidth; stamp.classList.add('stamp-in'); }
    lastVerdict = res.verdict + res.bits;
    $('callTk').textContent = tk.tk + (tk.registered ? '' : '*');
    $('plain').textContent = sentence(res, tk);
    $('oDec').textContent = res.bits;
    $('oHex').textContent = '0x' + res.bits.toString(16).toUpperCase();
    $('oBin').textContent = res.bits.toString(2).padStart(13, '0').replace(/(\d)(?=(\d{4})+$)/g, '$1 ');
    [...grid.children].forEach((c, i) => c.classList.toggle('on', !!(res.bits & (1 << i))));
    $('outCode').innerHTML = outKind === 'sol' ? solidity(res, tk) : json(res, tk);
  }

  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.PRESETS[h]) applyPreset(h); });
  const start = location.hash.slice(1);
  if (S.PRESETS[start]) applyPreset(start);
  else { cond.session = S.session().id; syncControls(); run(); }
})();
