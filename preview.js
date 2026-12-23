// Lebende Vorschau eines .astron-Designs. Freie Formen genau wie in der App, Loch und Galaxie vereinfacht.
// Zeichnet nur, solange die Fläche zu sehen ist.
window.astronPreview = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function points(d) {
    if (d.form === 'frei') return astronForm.build(d);
    const n = 9000, g = d.gestalt, out = { n, position: new Float32Array(n * 3), shade: new Float32Array(n), birth: new Float32Array(n), glow: new Float32Array(n).fill(1) };
    for (let i = 0; i < n; i++) {
      const u = Math.random(), core = d.form === 'galaxie' && u < g.kern;
      let r = core ? Math.random() * 0.2 : d.form === 'galaxie' ? Math.random() ** 0.7 : 0.35 + Math.random() ** 2 * 0.75;
      if (g.ringe && !core) r += ((Math.floor(r * g.ringe) + 0.5) / g.ringe - r) * 0.8;
      const a = core || d.form === 'loch' ? Math.random() * 7 : (i % g.arme) * (2 * Math.PI / g.arme) + r * g.windung + (Math.random() + Math.random() - 1) * (0.3 + 0.5 * r) * g.streuung;
      out.position.set([Math.cos(a) * r * 1.2, (Math.random() + Math.random() - 1) * 0.07 * g.dicke * (core ? 2.5 : 1), Math.sin(a) * r * 1.2], i * 3);
      out.shade[i] = Math.min(1, r); out.birth[i] = Math.random();
    }
    return out;
  }
  const running = new WeakMap();
  // clear: ohne Hintergrundfarbe zeichnen; zoom: Größe; turn: Startwinkel; max: höchste Punktzahl
  return (canvas, d, { clear = false, zoom = 1, turn = 0, max = 14000 } = {}) => {
    running.get(canvas)?.();
    const ctx = canvas.getContext('2d'), p = points(d), step = Math.max(1, Math.ceil(p.n / max)), [a, b, c] = d.farben.map(rgb);
    const shades = [...Array(16)].map((_, i) => { const t = i / 15, [x, y, k] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1]; return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k))})`; });
    const tilt = d.gestalt.neigung ?? (d.form === 'frei' ? 0.1 : 0.5), ct = Math.cos(tilt), st = Math.sin(tilt), dur = Math.min(9, (d.aufbau?.dauer ?? 3) / 2.5), pulse = d.bewegung?.impulse || 0;
    let raf = 0, last = 0, time = 0, seen = false;
    function fit() {
      const k = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
      if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    }
    function draw() {
      const W = canvas.width, H = canvas.height, grown = calm || !dur ? 1 : Math.min(1, time / dur), rot = turn + time * (d.bewegung?.drehung ?? 0.15 * (d.gestalt.tempo ?? 1)), cr = Math.cos(rot), sr = Math.sin(rot), S = Math.min(W, H * 1.35) * 0.36 * zoom, dot = Math.max(1.3, S / 190);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (clear) ctx.clearRect(0, 0, W, H); else { ctx.fillStyle = d.hintergrund; ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < p.n; i += step) {
        if (p.birth[i] > grown) continue;
        const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2], X = x * cr + z * sr, z1 = z * cr - x * sr, Y = y * ct - z1 * st, f = 3.4 / (3.4 - (y * st + z1 * ct));
        // frisch gewachsene Punkte leuchten, danach laufen Lichtwellen in Wuchsrichtung
        const fresh = grown < 1 && grown - p.birth[i] < 0.05, wave = pulse && grown === 1 ? Math.max(0, 1 - Math.abs(((p.birth[i] - time * 0.22) % 1 + 1) % 1 - 0.5) * 14) * pulse : 0;
        ctx.globalAlpha = Math.min(1, 0.55 * p.glow[i] * f + wave * 0.5 + (fresh ? 0.6 : 0)); ctx.fillStyle = fresh || wave > 0.7 ? shades[0] : shades[Math.round(p.shade[i] * 15)];
        const s = dot * f * (fresh ? 1.5 : 1);
        ctx.fillRect(W / 2 + X * f * S, H / 2 - Y * f * S, s, s);
      }
      if (d.form === 'loch') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(W / 2, H / 2, S * 0.33, 0, 7); ctx.fill(); }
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
    const stop = () => { cancelAnimationFrame(raf); eye.disconnect(); size.disconnect(); };
    running.set(canvas, stop);
    return stop;
  };
})();
