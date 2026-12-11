/* Live price chart: mid line with a bid/ask band, scrolling in real time. Draws only while on screen. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function LiveChart(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    let pts = [], closed = false, W = 0, H = 0, dpr = 1, visible = true, raf = 0;
    let col = {};
    let anim = null; // {from, to, start}
    const WINDOW_MAX = (opts.windowMin || 30) * 60000, WINDOW_MIN = 3 * 60000;

    function colours() {
      col = { line: css('--accent-ink'), band: css('--accent-soft'), grid: css('--line-soft'), text: css('--faint'), ink: css('--ink'), dot: css('--accent') };
    }
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    }

    function draw(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!pts.length) return;
      const tNow = Date.now();
      const span = Math.min(WINDOW_MAX, Math.max(WINDOW_MIN, tNow - pts[0][0] + 30000));
      const t0 = tNow - span;
      const vis = pts.filter((p) => p[0] >= t0 - 60000);
      const series = vis.length ? vis : [pts[pts.length - 1]];
      // animated last value
      let lastMid = series[series.length - 1][1];
      if (anim) {
        const k = Math.min(1, (now - anim.start) / 700);
        const e = 1 - Math.pow(1 - k, 3);
        lastMid = anim.from + (anim.to - anim.from) * e;
        if (k >= 1) anim = null;
      }
      let lo = Infinity, hi = -Infinity;
      for (const p of series) { lo = Math.min(lo, p[2] ?? p[1], p[1]); hi = Math.max(hi, p[3] ?? p[1], p[1]); }
      const pad = Math.max((hi - lo) * 0.25, lastMid * 0.0006);
      lo -= pad; hi += pad;
      const L = 8, R = W - 76, T = 14, B = H - 22;
      const X = (t) => L + ((t - t0) / span) * (R - L);
      const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T);

      // grid + price labels
      ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 3; i++) {
        const v = lo + ((hi - lo) * i) / 3, y = Y(v);
        ctx.strokeStyle = col.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(L, Math.round(y) + 0.5); ctx.lineTo(R, Math.round(y) + 0.5); ctx.stroke();
        ctx.fillStyle = col.text; ctx.fillText(v.toFixed(2), R + 10, y);
      }
      // time labels
      ctx.textBaseline = 'alphabetic';
      const mins = span / 60000;
      const step = mins > 20 ? 10 : mins > 8 ? 5 : 1;
      const first = Math.ceil(t0 / (step * 60000)) * step * 60000;
      for (let t = first; t < tNow; t += step * 60000) {
        const d = new Date(t);
        ctx.fillStyle = col.text;
        ctx.fillText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), X(t) - 16, H - 4);
      }

      // build path: steps between ticks are real quote updates; extend the last value to now
      const path = series.map((p, i) => [X(Math.max(p[0], t0)), i === series.length - 1 ? lastMid : p[1], p[2], p[3]]);
      const xNow = X(tNow);
      // band
      ctx.beginPath();
      path.forEach((p, i) => { const y = Y(p[3] ?? p[1]); i ? ctx.lineTo(p[0], y) : ctx.moveTo(p[0], y); });
      ctx.lineTo(xNow, Y(path[path.length - 1][3] ?? lastMid));
      ctx.lineTo(xNow, Y(path[path.length - 1][2] ?? lastMid));
      for (let i = path.length - 1; i >= 0; i--) ctx.lineTo(path[i][0], Y(path[i][2] ?? path[i][1]));
      ctx.closePath();
      ctx.fillStyle = col.band; ctx.fill();
      // mid line
      ctx.strokeStyle = col.line; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((p, i) => (i ? ctx.lineTo(p[0], Y(p[1])) : ctx.moveTo(p[0], Y(p[1]))));
      const lastX = path[path.length - 1][0];
      ctx.stroke();
      // extension to now: solid while trading, dashed while closed
      ctx.setLineDash(closed ? [4, 5] : []);
      ctx.beginPath(); ctx.moveTo(lastX, Y(lastMid)); ctx.lineTo(xNow, Y(lastMid)); ctx.stroke();
      ctx.setLineDash([]);
      // live dot
      const pulse = reduce ? 0 : (Math.sin(now / 320) + 1) / 2;
      ctx.fillStyle = col.dot;
      ctx.globalAlpha = 0.25 + 0.25 * (1 - pulse);
      ctx.beginPath(); ctx.arc(xNow, Y(lastMid), 7 + pulse * 6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(xNow, Y(lastMid), 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.stroke();
      // price tag
      const tag = lastMid.toFixed(2);
      ctx.font = '600 12px "Geist Mono", ui-monospace, monospace';
      const tw = ctx.measureText(tag).width + 14;
      const ty = Math.min(Math.max(Y(lastMid), T + 9), B - 9);
      ctx.fillStyle = col.line;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(R + 4, ty - 10, tw, 20, 6) : ctx.rect(R + 4, ty - 10, tw, 20); ctx.fill();
      ctx.fillStyle = css('--paper'); ctx.textBaseline = 'middle';
      ctx.fillText(tag, R + 11, ty + 0.5);
    }

    function loop(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      draw(now);
      // a scrolling time axis only needs ~20 fps; keep it cheap on phones
      setTimeout(() => { if (!raf) raf = requestAnimationFrame(loop); }, reduce ? 1000 : 45);
    }
    function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }

    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; kick(); });
    io.observe(canvas);
    document.addEventListener('visibilitychange', kick);
    const ro = new ResizeObserver(() => { size(); kick(); });
    ro.observe(canvas);
    document.addEventListener('sentra:theme', () => { colours(); kick(); });
    colours(); size();

    return {
      set(points, isClosed, fresh) {
        const prev = pts.length ? pts[pts.length - 1][1] : null;
        pts = points.slice();
        closed = !!isClosed;
        const last = pts.length ? pts[pts.length - 1][1] : null;
        anim = !fresh && prev != null && last != null && prev !== last && !reduce ? { from: prev, to: last, start: performance.now() } : null;
        kick();
      },
    };
  }

  window.SentraChart = LiveChart;
})();

/* Sparkline for cards: draws once per data update, no animation loop. */
(function () {
  'use strict';
  function spark(canvas, pts) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, r.width, r.height);
    const cs = getComputedStyle(document.documentElement);
    if (!pts || pts.length < 2) {
      c.strokeStyle = cs.getPropertyValue('--line').trim(); c.setLineDash([3, 4]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, r.height / 2); c.lineTo(r.width, r.height / 2); c.stroke();
      return;
    }
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    if (hi - lo < 1e-9) { hi += 0.5; lo -= 0.5; }
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0] || t0 + 1;
    const X = (t) => ((t - t0) / Math.max(1, t1 - t0)) * (r.width - 4) + 2;
    const Y = (v) => r.height - 3 - ((v - lo) / (hi - lo)) * (r.height - 6);
    const line = cs.getPropertyValue('--accent-ink').trim();
    const g = c.createLinearGradient(0, 0, 0, r.height);
    g.addColorStop(0, cs.getPropertyValue('--accent-soft').trim()); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
    c.lineTo(X(t1), r.height); c.lineTo(X(t0), r.height); c.closePath();
    c.fillStyle = g; c.fill();
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
    c.strokeStyle = line; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke();
  }
  window.SentraSpark = spark;
})();
