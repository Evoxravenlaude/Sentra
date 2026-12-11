/* Developers: code tabs with light highlighting, bit calculator. */
(function () {
  'use strict';
  const S = window.Sentra;
  const $ = (id) => document.getElementById(id);

  const SNIPPETS = {
    'Solidity': `// Ask before you touch a stock token
interface ISentra {
    enum Verdict { Allow, Warn, Block }

    function check(address token, uint256 quotedPrice, uint256 maxDeviationBps)
        external view returns (Verdict verdict, uint256 reasons);
}

error GuardBlocked(uint256 reasons);

function price(address token, uint256 quote) internal view returns (uint256) {
    (ISentra.Verdict v, uint256 reasons) = sentra.check(token, quote, 150);
    if (v == ISentra.Verdict.Block) revert GuardBlocked(reasons);
    if (v == ISentra.Verdict.Warn) {
        // your policy: smaller size, wider spread, or wait for the open
    }
    return quote;
}`,
    'Vault': `// GuardedVault: withdrawals priced off a frozen feed revert
function withdraw(uint256 shares, address to) external {
    uint256 quote = _quote(stockToken);
    (ISentra.Verdict v, uint256 reasons) = sentra.check(stockToken, quote, maxDeviationBps);
    if (v == ISentra.Verdict.Block) revert GuardBlocked(reasons);

    uint256 assets = _convertToAssets(shares, quote);
    if (v == ISentra.Verdict.Warn) {
        require(assets <= warnCap, "warn cap"); // e.g. after hours
    }
    _burn(msg.sender, shares);
    _send(to, assets);
}`,
    'Uniswap v4': `// Hook: a pool can't trade a halted or copycat stock token
function beforeSwap(
    address,
    PoolKey calldata key,
    SwapParams calldata params,
    bytes calldata
) external override returns (bytes4, BeforeSwapDelta, uint24) {
    address stock = _stockSide(key);
    uint256 quote = _poolPrice(key);
    (ISentra.Verdict v, uint256 reasons) = sentra.check(stock, quote, 150);
    if (v == ISentra.Verdict.Block) revert GuardBlocked(reasons);
    return (this.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
}`,
    'TypeScript': `// Read the verdict from a bot or front end (viem)
import { createPublicClient, http } from 'viem';

const client = createPublicClient({ transport: http(RPC_URL) });

const [verdict, reasons] = await client.readContract({
  address: SENTRA_ADDRESS,
  abi: sentraAbi,
  functionName: 'check',
  args: ['0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC', quote, 150n], // NVDA on Robinhood Chain
});

const VERDICT = ['Allow', 'Warn', 'Block'];
const names = BITS.filter((b) => reasons & (1n << BigInt(b.bit))).map((b) => b.name);
console.log(VERDICT[verdict], names); // Block [ 'MARKET_CLOSED', 'FEED_STALE' ]`,
    'Market API': `// Live state behind this site: GET /api/market?s=NVDA
// (proxies Robinhood Chain's public pricing API, cached 10 s)
{
  "s": "NVDA", "n": "NVIDIA",
  "a": "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC",
  "b": 127.11, "k": 127.13,          // bid / ask
  "h": false,                        // trading halt
  "m": "1.001881931119260730",       // shares per token
  "ca": null,                        // corporate action in progress
  "tr": { "regular": true, "extended": true, "overnight": true }
}`,
    'Keeper JSON': `// The keeper decodes every bit by name
{
  "token": "NVDA",
  "verdict": "Block",
  "reasons": 68,
  "decoded": ["MARKET_CLOSED", "FEED_STALE"],
  "session": "Closed",
  "feedAgeHours": 61
}`,
  };

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const TOKEN = /(\/\/[^\n]*)|("[^"\n]*"|'[^'\n]*')|\b(interface|enum|function|external|internal|view|returns|uint256|address|bytes4|bytes|uint24|error|if|revert|require|return|const|await|import|from|override|calldata)\b|\b(check|withdraw|beforeSwap|price|readContract|createPublicClient|_quote|_burn|_send|_convertToAssets|_stockSide|_poolPrice)\b|\b(\d+n?)\b/g;
  function hl(src) {
    let out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'f' : 'n';
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = TOKEN.lastIndex;
    }
    return out + esc(src.slice(last));
  }

  const tabs = $('codeTabs'), box = $('codeBox');
  let current = 'Solidity';
  Object.keys(SNIPPETS).forEach((k) => {
    const b = document.createElement('button');
    b.textContent = k; b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', k === current);
    b.onclick = () => { current = k; tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', x === b)); show(); };
    tabs.append(b);
  });
  function show() {
    box.innerHTML = hl(SNIPPETS[current]);
  }
  show();
  $('copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText(SNIPPETS[current]); $('copyBtn').textContent = 'Copied'; }
    catch { $('copyBtn').textContent = 'Select & copy'; }
    setTimeout(() => { $('copyBtn').textContent = 'Copy'; }, 1400);
  };

  // bit calculator
  const rows = $('bitRows'), input = $('bitsIn');
  S.BITS.forEach((b) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td class="mono">${b.bit}<br><span style="color:var(--muted);font-size:11px">${1 << b.bit}</span></td><td><code>${b.name}</code><div style="color:var(--muted);font-size:13px;margin-top:4px">${b.plain}</div></td><td><span class="bitname">${window.SI.fig(b.hard ? 'block' : 'warn', 16)}${b.hard ? 'hard' : 'soft'}</span></td>`;
    tr.onclick = () => { input.value = (parseInt(input.value, 10) || 0) ^ (1 << b.bit); paint(); };
    rows.append(tr);
  });
  function paint() {
    let v = parseInt(String(input.value).trim(), input.value.trim().startsWith('0x') ? 16 : 10);
    if (!Number.isFinite(v) || v < 0) v = 0;
    v &= (1 << 13) - 1;
    const res = S.decode(v);
    [...rows.children].forEach((tr, i) => tr.classList.toggle('on', !!(v & (1 << i))));
    const p = $('bitsVerdict');
    window.setChip(p, res.verdict, res.verdict, 22);
    $('bitsHex').textContent = '0x' + v.toString(16).toUpperCase();
  }
  input.addEventListener('input', paint);
  paint();

  // live registry from the market API
  const M = window.SentraMarket;
  const mq = matchMedia('(max-width: 900px)');
  const lay = () => { $('devGrid').style.gridTemplateColumns = mq.matches ? 'minmax(0,1fr)' : 'minmax(0,1.25fr) minmax(0,1fr)'; };
  mq.addEventListener('change', lay); lay();
  M.subscribe((d, status) => {
    const tb = document.querySelector('#regTable tbody');
    if (!d) { tb.innerHTML = '<tr><td colspan="4" class="mono" style="color:var(--faint)">Live registry unavailable right now. Retrying…</td></tr>'; return; }
    $('devCount').textContent = d.count;
    tb.innerHTML = d.tokens.slice(0, 24).map((t) => `<tr>
      <td><div style="display:flex;gap:10px;align-items:center"><img src="${M.logo(t.a)}" alt="" width="24" height="24" loading="lazy" decoding="async" style="border-radius:50%;background:var(--sunken)" onerror="this.style.visibility='hidden'"><div><b>${t.s}</b><div style="font-size:12px;color:var(--faint)">${t.n}</div></div></div></td>
      <td class="addr-cell">${t.a}</td>
      <td class="mono" style="font-size:12.5px">${t.m ? (+t.m).toFixed(6) : '—'}${t.pm ? ' → ' + (+t.pm).toFixed(6) : ''}</td>
      <td>${t.ca ? `<span class="bitname">${window.SI.fig('warn', 16)}${t.ca.type.replace(/_/g, ' ')}${t.ca.date ? ' · ' + t.ca.date : ''}</span>` : '<span style="color:var(--faint)">none</span>'}</td></tr>`).join('') +
      `<tr><td colspan="4" class="mono" style="color:var(--faint);font-size:12px">Showing 24 of ${d.count} by daily volume. Full list: GET /api/market</td></tr>`;
  }, { interval: 60000 });
})();
