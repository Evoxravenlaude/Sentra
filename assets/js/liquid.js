/* Closing bell, liquid: the NYSE by day ripples when the bell rings, melts into Manhattan at dusk, then into the night skyline as you scroll.
   Moving or tapping over it sends ripples through the picture. WebGL with a plain crossfade as the fallback;
   draws only while on screen, and not at all for reduced motion. */
(function () {
  'use strict';
  const stage = document.getElementById('bellStage');
  const canvas = document.getElementById('bellGL');
  const bell = document.getElementById('bell');
  if (!stage || !canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;
varying vec2 v;
uniform sampler2D tDay, tDusk, tNight;
uniform vec2 uRes, uDay, uDusk, uNight;
uniform float uP, uT, uRing;
uniform vec4 uRip[8];
uniform vec3 uGlow;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.6+n(p*2.1+3.7)*.3+n(p*4.3-1.3)*.1;}
vec2 cover(vec2 uv, vec2 img){
  float ra=uRes.x/uRes.y, ri=img.x/img.y;
  vec2 s=ra>ri?vec2(1.,ri/ra):vec2(ra/ri,1.);
  return (uv-.5)*s+.5;
}
void main(){
  vec2 uv=vec2(v.x,1.-v.y);
  float asp=uRes.x/uRes.y;
  vec2 q=vec2((uv.x-.5)*asp,uv.y-.5);
  vec2 off=vec2(0.);
  // the bell: rings travel out from the clock
  float d=length(q);
  for(int i=0;i<4;i++){
    float r=uRing*1.6-float(i)*.16;
    if(r>0.){
      float w=exp(-pow((d-r)*14.,2.))*(1.-clamp(r/1.6,0.,1.));
      off+=normalize(q+1e-4)*w*.035*sin((d-r)*60.);
    }
  }
  // pointer ripples
  for(int i=0;i<8;i++){
    vec4 R=uRip[i];
    float age=uT-R.z;
    if(R.w>0.&&age>0.&&age<2.4){
      vec2 c=vec2((R.x-.5)*asp,R.y-.5);
      vec2 dq=q-c; float dd=length(dq);
      float front=age*.42;
      float w=exp(-pow((dd-front)*10.,2.))*(1.-age/2.4)*R.w;
      off+=normalize(dq+1e-4)*w*.03*sin((dd-front)*70.);
    }
  }
  // melt: the picture runs downward as the evening comes in
  float melt=smoothstep(.40,.70,uP)*(1.-.8*smoothstep(.88,1.,uP));
  float drip=fbm(vec2(uv.x*6.,uT*.15))*melt;
  off.y-=drip*.22*uv.y;
  off+=(vec2(fbm(uv*3.+uT*.07),fbm(uv*3.-uT*.05))-.5)*melt*.08;
  vec2 u2=uv+off;
  vec3 day=texture2D(tDay,clamp(cover(u2,uDay),.001,.999)).rgb;
  vec3 dusk=texture2D(tDusk,clamp(cover(uv+off*.6,uDusk),.001,.999)).rgb;
  vec3 night=texture2D(tNight,clamp(cover(uv+off*.35,uNight),.001,.999)).rgb;
  // two liquid edges, each lit in the brand violet: day gives way to dusk, then dusk to night
  float field=fbm(uv*vec2(3.,2.)+vec2(0.,-uT*.05))*.55+(1.-uv.y)*.45;
  float field2=fbm(uv*vec2(2.4,1.7)+vec2(4.1,uT*.04))*.55+uv.y*.45;
  float e1=smoothstep(.40,.66,uP)*1.3-.15;
  float e2=smoothstep(.64,.92,uP)*1.3-.15;
  float k1=smoothstep(e1-.05,e1+.05,field);
  float k2=smoothstep(e2-.05,e2+.05,field2);
  vec3 col=mix(dusk,day,k1);
  col=mix(night,col,k2);
  float on1=step(.02,smoothstep(.40,.66,uP))*step(smoothstep(.40,.66,uP),.98);
  float on2=step(.02,smoothstep(.64,.92,uP))*step(smoothstep(.64,.92,uP),.98);
  col+=uGlow*exp(-pow((field-e1)*26.,2.))*on1*.9;
  col+=uGlow*exp(-pow((field2-e2)*26.,2.))*on2*.9;
  // a cool evening grade as the bell rings
  col=mix(col,col*vec3(.86,.84,1.08),smoothstep(.3,.6,uP)*.5);
  gl_FragColor=vec4(col,1.);
}`;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['tDay', 'tDusk', 'tNight', 'uRes', 'uDay', 'uDusk', 'uNight', 'uP', 'uT', 'uRing', 'uRip', 'uGlow'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
  gl.uniform1i(U.tDay, 0); gl.uniform1i(U.tDusk, 1); gl.uniform1i(U.tNight, 2);

  function texFrom(img, unit) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    return t;
  }

  const dayImg = document.getElementById('bellDay'), duskImg = document.getElementById('bellDusk'), nightImg = document.getElementById('bellNight');
  let ready = false;
  function whenLoaded(img) {
    if (img.loading === 'lazy') img.loading = 'eager';
    return img.complete && img.naturalWidth ? Promise.resolve(img) : new Promise((res, rej) => { img.addEventListener('load', () => res(img), { once: true }); img.addEventListener('error', rej, { once: true }); });
  }
  function load() {
    Promise.all([whenLoaded(dayImg), whenLoaded(duskImg), whenLoaded(nightImg)]).then(([d, k, n]) => {
      try {
        texFrom(d, 0); texFrom(k, 1); texFrom(n, 2);
      } catch (e) { return; } // a photo without CORS can't be drawn; the plain crossfade stays
      gl.uniform2f(U.uDay, d.naturalWidth, d.naturalHeight);
      gl.uniform2f(U.uDusk, k.naturalWidth, k.naturalHeight);
      gl.uniform2f(U.uNight, n.naturalWidth, n.naturalHeight);
      ready = true;
      stage.classList.add('gl');
      size(); kick();
    }).catch(() => { /* fallback stays */ });
  }

  let w = 0, h = 0;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const r = stage.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width * dpr)); h = Math.max(1, Math.round(r.height * dpr));
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h);
  }

  // the melting edge is lit in the palette's accent
  let glowRGB = [0.42, 0.26, 1.0];
  function readGlow() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const x = document.createElement('canvas').getContext('2d');
    x.fillStyle = '#7b5cff'; x.fillStyle = v || '#7b5cff';
    const m = x.fillStyle.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); glowRGB = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  }
  readGlow();
  document.addEventListener('sentra:theme', readGlow);
  function glow() { return glowRGB; }

  // ripples: a ring buffer of eight
  const rips = new Float32Array(32);
  let ri = 0, lastX = -1, lastY = -1, lastRip = 0;
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  function ripple(x, y, s) {
    rips.set([x, y, now(), s], ri * 4);
    ri = (ri + 1) % 8;
    kick();
  }
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const t = now();
    if (Math.hypot(x - lastX, y - lastY) > 0.06 || t - lastRip > 0.35) {
      if (t - lastRip > 0.09) { ripple(x, y, 0.6); lastRip = t; lastX = x; lastY = y; }
    }
  }, { passive: true });
  stage.addEventListener('pointerdown', (e) => {
    const r = stage.getBoundingClientRect();
    ripple((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 1.2);
  }, { passive: true });

  let visible = false, raf = 0, idleUntil = 0;
  function progress() {
    const r = bell.getBoundingClientRect();
    return Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
  }
  function frame() {
    raf = 0;
    if (!visible || !ready) return;
    const t = now();
    const p = progress();
    const ring = Math.max(0, Math.min(1, (p - 0.38) / 0.4));
    gl.uniform1f(U.uP, p);
    gl.uniform1f(U.uT, t);
    gl.uniform1f(U.uRing, ring);
    gl.uniform4fv(U.uRip, rips);
    gl.uniform3fv(U.uGlow, glow());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // keep animating while ripples are alive or the melt is moving; otherwise rest until something changes
    const live = t < idleUntil || (p > 0.4 && p < 0.95);
    if (live) raf = requestAnimationFrame(frame);
  }
  function kick() {
    idleUntil = now() + 2.5;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { if (!ready && !load.started) { load.started = true; load(); } kick(); }
  }, { rootMargin: '300px 0px' }).observe(bell);
  addEventListener('scroll', () => { if (visible) kick(); }, { passive: true });
  addEventListener('resize', () => { if (ready) { size(); kick(); } }, { passive: true });
  document.addEventListener('sentra:theme', kick);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; stage.classList.remove('gl'); });
})();
