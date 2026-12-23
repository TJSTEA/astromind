// Lebende Vorschau eines .astron-Designs auf der Grafikkarte. Freie Formen genau wie in der App, Loch und Galaxie vereinfacht.
// Zeichnet nur, solange die Fläche zu sehen ist. Ohne WebGL gibt astronPreview null zurück.
window.astronPreview = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // Punkte wachsen, funkeln und tragen Lichtwellen wie FREE_VERT in renderer/cosmos.js; uDisc zeichnet das Loch in der Mitte
  const VERT = `attribute vec3 aPos, aColor; attribute vec4 aData; uniform vec2 uView; uniform vec2 uTilt, uRot, uPulse; uniform float uDot, uDim, uTime, uGrown, uTwinkle, uDisc;
  varying vec3 vColor; varying float vLit;
  void main() {
    if (uDisc > 0.0) { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = uDisc; return; }
    float X = aPos.x * uRot.x + aPos.z * uRot.y, z = aPos.z * uRot.x - aPos.x * uRot.y, f = 3.4 / max(0.3, 3.4 - (aPos.y * uTilt.y + z * uTilt.x));
    float birth = aData.x, seed = aData.w, fresh = smoothstep(uGrown - 0.05, uGrown, birth) * step(uGrown, 0.999);
    float wave = pow(max(0.0, sin((birth * 9.0 - uTime * uPulse.y) * 2.2 + floor(seed * 3.0) * 0.12)), 14.0) * uPulse.x;
    vLit = (1.0 + wave * 2.2 + fresh * 1.6) * (1.0 - uTwinkle * 0.5 + uTwinkle * 0.5 * sin(uTime * 1.7 + seed * 53.0)) * aData.z * uDim;
    vColor = pow(aColor, vec3(2.2)); // rechnet Farben wie die App
    gl_Position = birth > uGrown ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(X * f * uView.x, (aPos.y * uTilt.x - z * uTilt.y) * f * uView.y, 0.0, 1.0);
    gl_PointSize = max(1.0, uDot * aData.y * (0.45 + seed) * f * (1.0 + wave * 0.5 + fresh * 0.5));
  }`;
  const FRAG = `precision mediump float; varying vec3 vColor; varying float vLit; uniform float uDisc2;
  void main() {
    float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
    if (uDisc2 > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 c = vColor * vLit * pow(1.0 - d * 2.0, 1.6) * 0.8;
    gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
  }`;
  function points(d) {
    if (d.form === 'frei') return astronForm.build(d);
    const n = 16000, g = d.gestalt, [a0, b0, c0] = d.farben.map(rgb), out = { n, position: new Float32Array(n * 3), color: new Float32Array(n * 3), birth: new Float32Array(n), size: new Float32Array(n).fill(1), glow: new Float32Array(n).fill(0.8), seed: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      const u = Math.random(), core = d.form === 'galaxie' && u < g.kern;
      let r = core ? Math.random() * 0.2 : d.form === 'galaxie' ? Math.random() ** 0.7 : 0.35 + Math.random() ** 2 * 0.75;
      if (g.ringe && !core) r += ((Math.floor(r * g.ringe) + 0.5) / g.ringe - r) * 0.8;
      const a = core || d.form === 'loch' ? Math.random() * 7 : (i % g.arme) * (2 * Math.PI / g.arme) + r * g.windung + (Math.random() + Math.random() - 1) * (0.3 + 0.5 * r) * g.streuung;
      out.position.set([Math.cos(a) * r * 1.2, (Math.random() + Math.random() - 1) * 0.07 * g.dicke * (core ? 2.5 : 1), Math.sin(a) * r * 1.2], i * 3);
      const k = Math.min(1, r) * 2;
      out.color.set(k < 1 ? a0.map((x, j) => x + (b0[j] - x) * k) : b0.map((x, j) => x + (c0[j] - x) * (k - 1)), i * 3);
      out.birth[i] = Math.random(); out.seed[i] = Math.random();
    }
    return out;
  }
  function program(gl) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  const running = new WeakMap();
  // clear: ohne Hintergrundfarbe zeichnen; zoom: Größe; turn: Startwinkel; light: Helligkeit
  return (canvas, d, { clear = false, zoom = 1, turn = 0, light = 1 } = {}) => {
    running.get(canvas)?.();
    const gl = canvas.getContext('webgl', { antialias: false }), prog = gl && program(gl);
    if (!prog) return null;
    const p = points(d), at = Object.fromEntries(['uView', 'uTilt', 'uRot', 'uPulse', 'uDot', 'uDim', 'uTime', 'uGrown', 'uTwinkle', 'uDisc', 'uDisc2'].map(k => [k, gl.getUniformLocation(prog, k)]));
    const data = new Float32Array(p.n * 4), glow = light * (d.gestalt.leuchten ?? 1), bufs = [];
    for (let i = 0; i < p.n; i++) { data[i * 4] = p.birth[i]; data[i * 4 + 1] = p.size[i]; data[i * 4 + 2] = p.glow[i] * glow; data[i * 4 + 3] = p.seed[i]; }
    gl.useProgram(prog); gl.enable(gl.BLEND);
    for (const [name, arr, k] of [['aPos', p.position, 3], ['aColor', p.color, 3], ['aData', data, 4]]) {
      const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name); bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, k, gl.FLOAT, false, 0, 0);
    }
    const tilt = d.gestalt.neigung ?? (d.form === 'frei' ? 0.1 : 0.5), dur = Math.min(15, (d.aufbau?.dauer ?? 3) / 2.5), m = d.bewegung || {}, back = clear ? [0, 0, 0, 0] : [...rgb(d.hintergrund), 1];
    let raf = 0, last = 0, time = 0, seen = false;
    function fit() {
      const k = Math.min(document.documentElement.classList.contains('leicht') ? 1 : 2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
      if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    }
    function draw() {
      const W = canvas.width, H = canvas.height, grown = calm || !dur ? 1 : Math.min(1, time / dur), rot = turn + time * (m.drehung ?? 0.15 * (d.gestalt.tempo ?? 1));
      // Mit „voll“ fängt die Form wie in der App klein an
      const S = Math.min(W, H * 1.35) * 0.36 * zoom * (d.aufbau?.voll ? 0.4 + 0.6 * grown : 1) * (1 + (m.atmen || 0) * Math.sin(time * 1.1));
      gl.viewport(0, 0, W, H);
      gl.clearColor(...back); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform2f(at.uView, S * 2 / W, S * 2 / H); gl.uniform2f(at.uTilt, Math.cos(tilt), Math.sin(tilt)); gl.uniform2f(at.uRot, Math.cos(rot), Math.sin(rot));
      gl.uniform2f(at.uPulse, m.impulse || 0, m.impulstempo ?? 1); gl.uniform1f(at.uDot, Math.max(1.4, S / 147)); gl.uniform1f(at.uDim, Math.max(0.35, Math.min(1, S / 147 / 1.4) ** 2)); // gleiches Verhältnis wie in der App; kleine Flächen dunkler statt überstrahlt
      gl.uniform1f(at.uTime, time); gl.uniform1f(at.uGrown, grown); gl.uniform1f(at.uTwinkle, m.funkeln || 0);
      gl.uniform1f(at.uDisc, 0); gl.uniform1f(at.uDisc2, 0);
      gl.drawArrays(gl.POINTS, 0, p.n);
      if (d.form === 'loch') { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(at.uDisc, S * 0.66); gl.uniform1f(at.uDisc2, 1); gl.drawArrays(gl.POINTS, 0, 1); }
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      if (now - last < 32) return;
      time += Math.min(0.1, (now - last) / 1000); last = now;
      draw();
    }
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting; cancelAnimationFrame(raf);
      if (!seen) return;
      fit(); last = performance.now(); draw();
      if (!calm) raf = requestAnimationFrame(tick);
    });
    const size = new ResizeObserver(() => { fit(); if (seen) draw(); });
    eye.observe(canvas); size.observe(canvas);
    const stop = () => { cancelAnimationFrame(raf); eye.disconnect(); size.disconnect(); bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteProgram(prog); };
    running.set(canvas, stop);
    return stop;
  };
})();
