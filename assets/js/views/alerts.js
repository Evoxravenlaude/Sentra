/* Alerts: which tokens to watch for verdict changes, browser notifications, and the activity log. */
(function () {
  'use strict';
  const Views = (window.Views = window.Views || {});
  const SI = window.SI, Store = window.Store;

  Views.alerts = {
    title: 'Alerts',
    render(el) {
      const U = window.U;
      el.innerHTML = `
        <div class="page-title"><div><div class="label">Alerts</div><h1>Hear it first</h1></div></div>
        <div class="card notice" id="alPerm" style="margin-bottom:14px"></div>
        <div class="ov-bottom" style="margin-top:0">
          <div class="card">
            <div class="card-h"><h2>Watching</h2><button class="btn ghost sm" id="alAddAll">Alert on watchlist</button></div>
            <div class="events" id="alRules"></div>
          </div>
          <div class="card">
            <div class="card-h"><h2>Activity</h2><button class="btn ghost sm" id="alClear">Clear</button></div>
            <div class="events" id="alLog"></div>
          </div>
        </div>`;
      const $ = (id) => el.querySelector('#' + id);

      function perm() {
        const has = 'Notification' in window;
        const p = has ? Notification.permission : 'unsupported';
        $('alPerm').innerHTML = `${SI.I.bellOn.replace('<svg', '<svg style="width:28px;height:28px;color:var(--accent-ink);flex:none"')}
          <p>${p === 'granted' ? 'Notifications are on. You’ll get a ping even when Sentra is in a background tab. Keep a tab open: checks run every 15 s while visible and every minute in the background.'
            : p === 'denied' ? 'Notifications are blocked in this browser. Alerts still show inside the app. Allow notifications for this site in your browser settings to get pings.'
              : p === 'unsupported' ? 'This browser can’t show notifications. Alerts still show inside the app while it’s open.'
                : 'Turn on notifications to get a ping when a token you watch moves between Allow, Warn and Block.'}</p>
          ${p === 'default' ? '<button class="btn accent sm" id="alAsk">Turn on notifications</button>' : ''}`;
        const ask = $('alAsk');
        if (ask) ask.onclick = async () => { try { await Notification.requestPermission(); } catch (e) { /* ignore */ } perm(); };
      }

      function rules() {
        const d = Store.data;
        const syms = Object.keys(Store.prefs.alerts);
        $('alRules').innerHTML = syms.length ? syms.map((s) => {
          const t = d && d.bySym[s];
          const r = t ? Store.verdictOf(t) : null;
          const rule = Store.prefs.alerts[s];
          return `<div class="event">${r ? SI.fig(r.verdict, 20) : SI.fig('unknown', 20)}${t ? U.logo(t, 28) : ''}
            <a class="txt" href="/app/t/${s}"><b>${s}</b><small>${t ? U.esc(t.n) + ' · now ' + r.verdict : 'Loading…'}</small></a>
            <select class="field" style="width:auto;padding:8px 10px;font-size:13px" data-rule="${s}" aria-label="Alert rule for ${s}">
              <option value="any"${rule === 'any' ? ' selected' : ''}>Any change</option>
              <option value="block"${rule === 'block' ? ' selected' : ''}>Block only</option>
              <option value="">Off</option>
            </select></div>`;
        }).join('') : `<div class="empty">${SI.I.bell.replace('<svg', '<svg style="width:28px;height:28px;margin:0 auto"')}<p style="margin:10px 0 0">No alerts yet. Open any token and tap <b>Alert me</b>, or alert on your whole watchlist.</p></div>`;
      }

      function log() {
        const items = Store.prefs.log;
        $('alLog').innerHTML = items.length ? items.slice(0, 40).map((e) => e.sym
          ? `<a class="event" href="/app/t/${e.sym}">${SI.fig(e.to, 20)}<div class="txt"><b>${e.sym}</b> ${e.from} → ${e.to}<small>bits ${e.bits} · ${new Date(e.t).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small></div><time>${U.ago(Date.now() - e.t)}</time></a>`
          : `<div class="event">${SI.session(e.session, 20)}<div class="txt">NYSE session changed<small>${new Date(e.t).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small></div><time>${U.ago(Date.now() - e.t)}</time></div>`).join('')
          : `<div class="empty">${SI.fig('allow', 28)}<p style="margin:10px 0 0">Quiet so far. Changes land here as they happen.</p></div>`;
      }

      el.addEventListener('change', (e) => {
        const s = e.target.closest('[data-rule]');
        if (s) { Store.setAlert(s.dataset.rule, s.value || null); rules(); }
      });
      $('alAddAll').onclick = () => {
        Store.prefs.watch.forEach((s) => { if (!Store.alertRule(s)) Store.setAlert(s, 'any'); });
        rules();
        U.toast(`${SI.I.bellOn.replace('<svg', '<svg style="width:20px;height:20px;color:var(--accent-ink)"')}<span>Alerts on for ${Store.prefs.watch.length} watchlist tokens</span>`);
      };
      $('alClear').onclick = () => { Store.clearLog(); log(); };
      perm();
      const unsub = Store.subscribe(() => { rules(); log(); });
      const unev = Store.onEvent(() => log());
      return () => { unsub(); unev(); };
    },
  };

  Views.notfound = {
    title: 'Not found',
    render(el) {
      el.innerHTML = `<div class="empty" style="padding:80px 16px">${SI.fig('block', 56)}<h1 class="h-wide" style="font-size:32px;margin-top:18px">Unknown page</h1><p class="muted">Not in the registry.</p><a class="btn accent" href="/app" style="margin-top:12px">Back to overview</a></div>`;
    },
  };
})();
