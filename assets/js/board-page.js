/* Live board page: every stock token, live state, optional what-if clock, filter, counts. */
(function () {
  'use strict';
  const S = window.Sentra, M = window.SentraMarket;
  const $ = (id) => document.getElementById(id);
  const board = window.SentraBoard.create($('board'));

  // A what-if clock moves only the calendar; halts and corporate actions stay as they are right now.
  const now = new Date();
  const fri = new Date(now); fri.setUTCDate(now.getUTCDate() + ((5 - now.getUTCDay() + 7) % 7));
  const at = (dayOffset, h, m) => { const d = new Date(fri); d.setUTCDate(fri.getUTCDate() + dayOffset); d.setUTCHours(h, m, 0, 0); return d; };
  // ET is UTC-5 in winter, UTC-4 in summer; pick the offset that lands on the right ET wall time
  const et = (dayOffset, hh, mm) => { for (const off of [5, 4]) { const d = at(dayOffset, hh + off, mm); const t = S.etParts(d); if (t.h === hh % 24 && t.m === mm) return d; } return at(dayOffset, hh + 5, mm); };
  const MOMENTS = [
    ['live', 'Now', null],
    ['fri359', 'Fri 3:59 PM', () => et(0, 15, 59)],
    ['fri401', 'Fri 4:01 PM', () => et(0, 16, 1)],
    ['sat', 'Sat noon', () => et(1, 12, 0)],
    ['sun', 'Sun 8:01 PM', () => et(2, 20, 1)],
    ['mon', 'Mon 9:31 AM', () => et(3, 9, 31)],
  ];
  let moment = 'live', query = '', showAll = false;
  const seg = $('timeSeg');
  MOMENTS.forEach(([id, label]) => {
    let b = seg.querySelector(`[data-id="${id}"]`);
    if (!b) { b = document.createElement('button'); b.textContent = label; b.dataset.id = id; seg.append(b); }
    b.setAttribute('aria-pressed', id === moment);
    b.onclick = () => { moment = id; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); render(); };
  });
  $('boardSearch').addEventListener('input', (e) => { query = e.target.value.trim().toUpperCase(); render(); });
  $('moreBtn').addEventListener('click', () => { showAll = !showAll; $('moreBtn').querySelector('span').textContent = showAll ? 'Show top 20' : 'Show all tokens'; render(); });

  function render() {
    const d = M.data;
    const when = moment === 'live' ? new Date() : MOMENTS.find((m) => m[0] === moment)[2]();
    const s = S.session(when), t = s.t;
    const h12 = ((t.h + 11) % 12) + 1;
    const feedH = S.closedHours(when);
    $('clockNote').textContent = `${moment === 'live' ? 'Now' : 'What if it were'}: ${t.weekday} ${h12}:${String(t.m).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'} ET · ${s.label} · ${s.reason}${feedH ? ` · feed quiet ${feedH.toFixed(1)} h` : ''}${moment === 'live' ? '' : ' · halts and corporate actions shown as they are now'}`;
    if (!d) return;
    let list = d.tokens;
    if (query) list = list.filter((x) => x.s.includes(query) || (x.n || '').toUpperCase().includes(query));
    if (!showAll && !query) list = list.slice(0, 20);
    const counts = board.render(list, (tok) => Object.assign(S.fromMarket(tok, when), moment === 'live' ? {} : { statusStale: false }));
    // counts cover every token, not just the rows on screen
    const all = { Allow: 0, Warn: 0, Block: 0 };
    d.tokens.forEach((tok) => { all[S.check(Object.assign(S.fromMarket(tok, when), moment === 'live' ? {} : { statusStale: false })).verdict]++; });
    $('cAllow').textContent = all.Allow; $('cWarn').textContent = all.Warn; $('cBlock').textContent = all.Block;
    $('boardSource').textContent = `${list.length} of ${d.count} stock tokens shown · live from Robinhood Chain's pricing API · updated ${new Date(d.receivedAt).toLocaleTimeString()}`;
    void counts;
  }

  M.subscribe((d, status, err) => {
    if (!d) { $('boardSource').textContent = 'The price feed didn\u2019t answer (' + (err || status) + '). Trying again in a few seconds\u2026'; return; }
    render();
  }, { interval: 30000 });
  render();
  setTimeout(() => { if (!M.data && $('boardSource').textContent.startsWith('Connecting')) $('boardSource').textContent = 'Still connecting to the price feed\u2026 this can take a few seconds.'; }, 4000);
  setInterval(() => { if (moment === 'live') render(); }, 60000);
})();
