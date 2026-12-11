/* Overview: where the market is, how every token stands, your watchlist, what's unusual right now. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const S = window.Sentra, SI = window.SI, Store = window.Store;
  const IMG = (id, w) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=65`;
  const DAY = '1631216166880-9e9b51577962', NIGHT = '1786323476291-719128712ace';

  Views.overview = {
    title: 'Overview',
    render(el) {
      const U = window.U;
      el.innerHTML = `
        <div class="page-title">
          <div><div class="label">Overview</div><h1>Market right now</h1></div>
          <a class="btn ghost sm" href="/app/markets">All stock tokens ${SI.I.chevron}</a>
        </div>
        <div class="ov-grid">
          <div class="card market-card" id="ovMarket"></div>
          <div class="card">
            <div class="card-h"><h2 id="ovTallyH">Every stock token</h2><span class="faint mono" style="font-size:12px" id="ovAge"></span></div>
            <div class="tally" id="ovTally">${[0, 1, 2].map(() => '<div class="skel" style="height:104px"></div>').join('')}</div>
          </div>
        </div>
        <div class="card-h" style="margin:26px 0 12px"><h2 style="font-size:17px">Watchlist</h2><span class="faint" style="font-size:13px">Tap a card for the full check</span></div>
        <div class="watch" id="ovWatch"></div>
        <div class="ov-bottom">
          <div class="card"><div class="card-h"><h2>Happening now</h2></div><div class="events" id="ovNow"></div></div>
          <div class="card" id="ovAlerts"></div>
        </div>`;

      const $ = (id) => el.querySelector('#' + id);
      let sessionId = null;

      function market() {
        const { s, time } = U.sessionLine();
        const nx = U.nextChange(new Date());
        let left = '';
        if (nx) { const m = Math.round((nx - Date.now()) / 60000); left = m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; }
        const closed = s.id === 'Closed' || s.id === 'Overnight';
        if (sessionId !== s.id) {
          sessionId = s.id;
          const src = closed ? NIGHT : DAY;
          $('ovMarket').innerHTML = `
            <img class="bg" src="${IMG(src, 900)}" srcset="${IMG(src, 600)} 600w, ${IMG(src, 900)} 900w, ${IMG(src, 1400)} 1400w" sizes="(max-width:1100px) 100vw, 45vw" alt="" decoding="async">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div class="label">NYSE · New York</div>${SI.session(s.id, 30)}</div>
            <div><div class="big" id="ovSess"></div><div class="muted" id="ovSessSub" style="font-size:14px"></div></div>`;
        }
        $('ovSess').textContent = s.label;
        $('ovSessSub').textContent = `${time}${left ? ' · changes in ' + left : ''} · ${s.reason}`;
      }

      function tally(d) {
        if (!d) return;
        const c = { Allow: 0, Warn: 0, Block: 0 };
        d.tokens.forEach((t) => { c[Store.verdictOf(t).verdict]++; });
        $('ovTallyH').textContent = `All ${d.count} stock tokens`;
        $('ovTally').innerHTML = ['Allow', 'Warn', 'Block'].map((v) => `
          <a href="/app/markets?f=${v.toLowerCase()}">${SI.fig(v, 28)}<b>${c[v]}</b><span>${v === 'Allow' ? 'clear to trade' : v === 'Warn' ? 'trade with care' : 'blocked'}</span></a>`).join('');
      }

      function watch(d) {
        const list = Store.prefs.watch;
        const box = $('ovWatch');
        if (!d) { box.innerHTML = list.map(() => '<div class="skel" style="height:150px;border-radius:18px"></div>').join(''); return; }
        box.innerHTML = list.map((sym) => {
          const t = d.bySym[sym];
          if (!t) return '';
          const r = Store.verdictOf(t);
          return `<a class="wcard" href="/app/t/${sym}">
            <div class="wcard-top">${U.logo(t, 34)}<div style="min-width:0"><b>${sym}</b><small>${U.esc(t.n)}</small></div>${SI.fig(r.verdict, 22)}</div>
            <canvas data-spark="${sym}" aria-hidden="true"></canvas>
            <div class="wcard-bot"><span class="price">${U.px(Store.mid(t))}</span><span class="verdict v-${r.verdict.toLowerCase()}" style="font-size:12.5px">${r.verdict}</span></div>
          </a>`;
        }).join('') + '<button class="wcard add" data-add>' + SI.I.plus.replace('<svg', '<svg style="width:22px;height:22px"') + '<span>Add a token</span></button>';
        box.querySelectorAll('canvas[data-spark]').forEach((cv) => window.SentraSpark(cv, Store.history(cv.dataset.spark)));
      }

      function now(d) {
        const box = $('ovNow');
        if (!d) { box.innerHTML = '<div class="skel" style="height:120px"></div>'; return; }
        const items = [];
        d.tokens.filter((t) => t.h).forEach((t) => items.push(['block', t, 'Trading halt']));
        d.tokens.filter((t) => !t.on).forEach((t) => items.push(['block', t, 'Asset inactive']));
        d.tokens.filter((t) => t.ca || t.pm).forEach((t) => items.push(['warn', t, t.ca ? `${t.ca.type.replace(/_/g, ' ')} in progress${t.ca.date ? ' · ' + t.ca.date : ''}` : 'Multiplier change pending']));
        box.innerHTML = items.length ? items.slice(0, 7).map(([k, t, why]) => `
          <a class="event" href="/app/t/${t.s}">${SI.fig(k, 20)}${U.logo(t, 28)}<div class="txt"><b>${t.s}</b> <span class="faint">${U.esc(t.n)}</span><small>${U.esc(why)}</small></div>${SI.I.chevron.replace('<svg', '<svg style="width:16px;height:16px;color:var(--faint)"')}</a>`).join('')
          + (items.length > 7 ? `<a class="event" href="/app/markets?f=warn" style="color:var(--muted);font-size:13.5px">See ${items.length - 7} more</a>` : '')
          : `<div class="empty">${SI.fig('allow', 28)}<p style="margin:10px 0 0">No halts, inactive assets or corporate actions right now.</p></div>`;
      }

      function alerts() {
        const rules = Object.keys(Store.prefs.alerts);
        const last = Store.prefs.log.find((e) => e.sym);
        $('ovAlerts').innerHTML = `
          <div class="card-h"><h2>Your alerts</h2>${SI.I.bell.replace('<svg', '<svg style="width:18px;height:18px;color:var(--faint)"')}</div>
          <p class="muted" style="margin:0 0 14px;font-size:14px">${rules.length ? `Watching ${rules.length} token${rules.length > 1 ? 's' : ''} for verdict changes.` : 'Get a ping when a token moves between Allow, Warn and Block.'}</p>
          ${last ? `<div class="event" style="padding:0 0 14px">${SI.fig(last.to, 20)}<div class="txt"><b>${last.sym}</b> ${last.from} → ${last.to}<small>${U.ago(Date.now() - last.t)} ago</small></div></div>` : ''}
          <a class="btn ${rules.length ? 'ghost' : 'accent'} sm" href="/app/alerts">${rules.length ? 'Manage alerts' : 'Set up alerts'}</a>`;
      }

      el.addEventListener('click', (e) => { if (e.target.closest('[data-add]')) document.querySelector('[data-search]').click(); });

      market(); alerts();
      const unsub = Store.subscribe((d) => {
        tally(d); watch(d); now(d); alerts();
        if (d) $('ovAge').textContent = 'updated ' + new Date(d.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      });
      const tick = setInterval(market, 15000);
      const onTheme = () => { if (Store.data) watch(Store.data); };
      document.addEventListener('sentra:theme', onTheme);
      return () => { unsub(); clearInterval(tick); document.removeEventListener('sentra:theme', onTheme); };
    },
  };
})();
