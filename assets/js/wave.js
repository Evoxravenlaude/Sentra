/* Sentra hero: the banner's violet wireframe wave, drawn on a canvas. Runs only while on screen, at up to 30 fps;
   a single still frame for reduced motion. */
(function () {
  'use strict';
  const c = document.getElementById('heroWave');
  if (!c) return;
  const ctx = c.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLS = 46, ROWS = 22;
  let w = 0, h = 0, dpr = 1, on = false, raf = 0, last = 0, t0 = performance.now();
  let col = '123,92,255', glow = '74,36,255';

  // the wave takes the palette's accent: violet for Sentra, lime or brass or gold for the others
  function rgbOf(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const x = document.createElement('canvas').getContext('2d');
    x.fillStyle = fallback; x.fillStyle = v || fallback;
    const m = x.fillStyle.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; }
    const r = x.fillStyle.match(/[\d.]+/g);
    return r ? r.slice(0, 3).join(',') : '123,92,255';
  }
  function readColours() {
    col = rgbOf('--accent', '#7b5cff');
    glow = col;
  }

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    const r = c.getBoundingClientRect();
    w = r.width; h = r.height;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // a sheet of points rolling like the banner's dunes, seen from slightly above; v = 0 is nearest the viewer
  function point(i, j, t) {
    const u = i / (COLS - 1), v = j / (ROWS - 1);
    const X = (u - 0.5) * 6, Z = 1 + v * 4;
    const Y = 0.34 * Math.sin(X * 1.25 + t * 0.4) * Math.cos(Z * 0.9 - t * 0.25)
      + 0.22 * Math.sin(X * 0.6 - Z * 0.7 + t * 0.3) + 0.32 * Math.exp(-((X + 0.9) ** 2) / 1.4);
    const H = h * 0.78, top = h - H; // the wave lives in the lower part of the hero
    return [w * 0.5 + (X / Z) * w * 0.62, top + H * 0.2 + ((0.95 - Y) / Z) * H * 0.78];
  }

  function draw(now) {
    const t = reduce ? 3 : (now - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    const pts = [];
    for (let j = 0; j < ROWS; j++) { const row = []; for (let i = 0; i < COLS; i++) row.push(point(i, j, t)); pts.push(row); }
    ctx.lineWidth = 1.15;
    for (let j = 0; j < ROWS; j++) {
      const a = 0.1 + 0.75 * (1 - j / ROWS) ** 1.3;
      ctx.strokeStyle = `rgba(${col},${a.toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < COLS; i++) { const p = pts[j][i]; i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
    }
    for (let i = 0; i < COLS; i++) {
      const edge = Math.abs(i / (COLS - 1) - 0.5) * 2;
      ctx.strokeStyle = `rgba(${col},${(0.08 + 0.34 * (1 - edge)).toFixed(3)})`;
      ctx.beginPath();
      for (let j = 0; j < ROWS; j++) { const p = pts[j][i]; j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
    }
    // a soft fade at the top so the wave sinks into black
    const g = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.22 + h * 0.78 * 0.45);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * 0.22 + h * 0.78 * 0.45);
    ctx.globalCompositeOperation = 'source-over';
  }

  function loop(now) {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 33) return;
    last = now;
    draw(now);
  }

  function start() {
    if (on || reduce) return;
    on = true; raf = requestAnimationFrame(loop);
  }
  function stop() { on = false; cancelAnimationFrame(raf); }

  // the first frame waits for the page to settle, so the wave never competes with the content for the main thread
  let primed = false;
  const prime = () => { if (primed) return; primed = true; readColours(); size(); draw(performance.now()); if (seen) start(); };
  let seen = false;
  addEventListener('load', () => (window.requestIdleCallback ? requestIdleCallback(prime, { timeout: 1500 }) : setTimeout(prime, 300)), { once: true });
  addEventListener('resize', () => { if (primed) { size(); draw(performance.now()); } }, { passive: true });
  document.addEventListener('sentra:theme', () => { if (primed) { readColours(); draw(performance.now()); } });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!primed) return; if (seen && !document.hidden) start(); else stop(); }).observe(c);
  document.addEventListener('visibilitychange', () => { if (!primed) return; if (document.hidden) stop(); else if (seen) start(); });
})();
