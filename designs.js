// Prüft eine .astron-Datei im Browser (dieselben Regeln wie in der App) und zeigt eine einfache Vorschau. Nichts wird hochgeladen.
(() => {
  const drop = document.querySelector('#drop'), title = document.querySelector('#dropTitle'), text = document.querySelector('#dropText'), canvas = document.querySelector('#preview'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // Loch und Galaxie vereinfacht als Punkte, freie Formen genau wie in der App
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
  function show(d) {
    cancelAnimationFrame(raf);
    canvas.hidden = false;
    const p = points(d), step = Math.max(1, Math.ceil(p.n / 12000)), [a, b, c] = d.farben.map(rgb), W = canvas.width, H = canvas.height;
    const shades = [...Array(16)].map((_, i) => { const t = i / 15, [x, y, k] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1]; return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k))})`; });
    const tilt = d.gestalt.neigung ?? (d.form === 'frei' ? 0 : 0.5), ct = Math.cos(tilt), st = Math.sin(tilt), start = performance.now(), dur = (d.aufbau?.dauer ?? 3) * 1000 / 3;
    let last = 0;
    (function draw(now) {
      raf = calm ? 0 : requestAnimationFrame(draw);
      if (now - last < 32 && !calm) return;
      last = now;
      const grown = calm ? 1 : Math.min(1, (now - start) / dur), rot = calm ? 0.4 : (now - start) / 1000 * (d.bewegung?.drehung ?? 0.15 * d.gestalt.tempo), cr = Math.cos(rot), sr = Math.sin(rot);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = d.hintergrund; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < p.n; i += step) {
        if (p.birth[i] > grown) continue;
        const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2], X = x * cr + z * sr, z1 = z * cr - x * sr, Y = y * ct - z1 * st, f = 3.4 / (3.4 - (y * st + z1 * ct)) * H * 0.36;
        ctx.globalAlpha = Math.min(1, 0.6 * p.glow[i]); ctx.fillStyle = shades[Math.round(p.shade[i] * 15)];
        ctx.fillRect(W / 2 + X * f, H / 2 - Y * f, 1.6, 1.6);
      }
      if (d.form === 'loch') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(W / 2, H / 2, H * 0.12, 0, 7); ctx.fill(); }
    })(start);
  }
  async function check(file) {
    if (!file) return;
    try {
      if (file.size > 64 * 1024) throw new Error('.astron-Datei ist zu groß (höchstens 64 KB).');
      const d = astron.parse(await file.text());
      title.textContent = d.name;
      text.textContent = `Die Datei ist in Ordnung${d.autor ? ` (von ${d.autor})` : ''}. Zieh sie in Astromind auf die Karte. Die Vorschau hier ist vereinfacht.`;
      show(d);
    } catch (err) {
      cancelAnimationFrame(raf); canvas.hidden = true;
      title.textContent = 'Die Datei passt noch nicht';
      text.textContent = err.message.replace(/^\.astron: /, '');
    }
  }
  document.querySelector('#file').addEventListener('change', e => { check(e.target.files[0]); e.target.value = ''; });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); check(e.dataTransfer.files[0]); });
})();
