/* Board page: live or time-travel clock, demo events, verdict counts. */
(function () {
  'use strict';
  const S = window.Sentra;
  const B = window.SentraBoard;
  const $ = (id) => document.getElementById(id);

  const board = B.create($('board'), B.TOKENS);
  const events = new Map(); // index → {halt, split, paused, feedH, devPct}

  // moments to time-travel to (ET), all in the week of 7 Dec 2026
  const MOMENTS = [
    ['live', 'Live', null],
    ['fri359', 'Fri 3:59 PM', Date.UTC(2026, 11, 11, 20, 59)],
    ['fri401', 'Fri 4:01 PM', Date.UTC(2026, 11, 11, 21, 1)],
    ['sat', 'Sat noon', Date.UTC(2026, 11, 12, 17, 0)],
    ['sun', 'Sun 8:01 PM', Date.UTC(2026, 11, 14, 1, 1)],
    ['mon', 'Mon 9:31 AM', Date.UTC(2026, 11, 14, 14, 31)],
    ['xmas', 'Christmas Day', Date.UTC(2026, 11, 25, 15, 0)],
  ];
  let moment = 'live';
  const seg = $('timeSeg');
  MOMENTS.forEach(([id, label]) => {
    const b = document.createElement('button');
    b.textContent = label; b.dataset.id = id;
    b.setAttribute('aria-pressed', id === moment);
    b.onclick = () => { moment = id; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); refresh(); };
    seg.append(b);
  });

  const sel = $('evToken');
  B.TOKENS.forEach((t, i) => { if (!t.fake) sel.add(new Option(t.tk, i)); });
  const EVENTS = [
    ['Halt', { halt: true }], ['Split pending', { split: true }], ['Pause oracle', { paused: true }],
    ['Quote −4%', { devPct: -4 }], ['Clear', null],
  ];
  EVENTS.forEach(([label, ev]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => {
      const i = +sel.value;
      if (!ev) events.delete(i); else events.set(i, Object.assign({}, events.get(i), ev));
      refresh();
    };
    $('evBtns').append(b);
  });

  function closedHours(date) {
    // hours since the market last left a live session (cap the search at 4 days)
    if (S.session(date).id !== 'Closed') return 0;
    for (let m = 1; m < 60 * 24 * 4; m += 15) {
      if (S.session(new Date(date.getTime() - m * 60000)).id !== 'Closed') return m / 60;
    }
    return 96;
  }

  function refresh() {
    const at = moment === 'live' ? new Date() : new Date(MOMENTS.find((m) => m[0] === moment)[2]);
    const s = S.session(at);
    const feedH = closedHours(at);
    const t = s.t;
    const h12 = ((t.h + 11) % 12) + 1;
    $('clockNote').textContent = `${moment === 'live' ? 'Now' : 'Showing'}: ${t.weekday} ${t.ymd} ${h12}:${String(t.m).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'} ET · ${s.label} · ${s.reason}${feedH ? ` · feed ${feedH.toFixed(1)} h old` : ''}`;
    const counts = { Allow: 0, Warn: 0, Block: 0 };
    board.update((tk) => {
      const i = B.TOKENS.indexOf(tk);
      const cond = Object.assign({ session: s.id, sessionLabel: s.label, feedH, registered: !tk.fake }, events.get(i) || {});
      counts[S.check(cond).verdict]++;
      return cond;
    });
    $('cAllow').textContent = counts.Allow; $('cWarn').textContent = counts.Warn; $('cBlock').textContent = counts.Block;
  }
  refresh();
  setInterval(() => { if (moment === 'live') refresh(); }, 15000);
})();
