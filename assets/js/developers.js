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
  args: [NVDA_TOKEN, quote, 150n],
});

const VERDICT = ['Allow', 'Warn', 'Block'];
const names = BITS.filter((b) => reasons & (1n << BigInt(b.bit))).map((b) => b.name);
console.log(VERDICT[verdict], names); // Block [ 'MARKET_CLOSED', 'FEED_STALE' ]`,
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
    tr.innerHTML = `<td class="mono">${b.bit}<br><span style="color:var(--muted);font-size:11px">${1 << b.bit}</span></td><td><code>${b.name}</code><div style="color:var(--muted);font-size:13px;margin-top:4px">${b.plain}</div></td><td><span class="pill ${b.hard ? 'block' : 'warn'}" style="font-size:10px">${b.hard ? 'hard' : 'soft'}</span></td>`;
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
    p.className = 'pill ' + res.verdict.toLowerCase();
    p.textContent = res.verdict;
    $('bitsHex').textContent = '0x' + v.toString(16).toUpperCase();
  }
  input.addEventListener('input', paint);
  paint();
})();
