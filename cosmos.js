(() => {
  const panel = document.querySelector('.space');
  const object = panel.querySelector('.object');
  const select = document.querySelector('.form-select select');
  const motion = document.querySelector('#motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.querySelector('#stars');
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;
  const swatches = document.querySelectorAll('[data-theme]');
  const themes = {
    mono: ['#ffffff', '#cfcfcf', '#4a4a4a'],
    glut: ['#fff3dc', '#ffae4a', '#a8340e'],
    eis: ['#ffffff', '#93ccff', '#2448d8'],
    nebula: ['#fff0fb', '#ff6ad5', '#7b2ff7'],
    aurora: ['#eafff7', '#4dffc3', '#8457ff']
  };
  const rgb = hex => hex.slice(1).match(/../g).map(s => parseInt(s, 16));

  // Map the pre-rendered ice-blue light to the three stops of each app palette.
  // An SVG transfer curve also works on local files without reading image pixels.
  const svg = document.querySelector('.symbols');
  const ns = svg.namespaceURI;
  for (const [name, palette] of Object.entries(themes)) {
    if (name === 'eis') continue;
    const filter = document.createElementNS(ns, 'filter');
    filter.id = name;
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const gray = document.createElementNS(ns, 'feColorMatrix');
    gray.setAttribute('type', 'saturate');
    gray.setAttribute('values', '0');
    filter.append(gray);
    const transfer = document.createElementNS(ns, 'feComponentTransfer');
    const [white, mid, dark] = palette.map(rgb);
    ['R','G','B'].forEach((channel, i) => {
      const curve = document.createElementNS(ns, 'feFunc' + channel);
      const values = [0, dark[i]*.56, dark[i]*.88, (mid[i]+dark[i])/2, mid[i],
        (mid[i]+white[i])/2, white[i]*.95, white[i], 255];
      curve.setAttribute('type', 'table');
      curve.setAttribute('tableValues', values.map(value => value / 255).join(' '));
      transfer.append(curve);
    });
    filter.append(transfer);
    svg.append(filter);
  }

  let width, height, radius, cx, cy, background, lean = false; // lean: langsamer Rechner (siehe app.js), Loch steht fest im Hintergrundbild
  let theme = 'eis', galaxy = false, playing = !reduced.matches, visible = true;
  let time = 0, last = 0, frame = 0, pointerX = 0, pointerY = 0, dx = 0, dy = 0;
  let seed = 126;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const tau = Math.PI * 2;
  const stars = Array.from({length: 4600}, () => ({
    x:random(), y:random(), size:random() ** 5, phase:random()*tau
  }));
  const particles = Array.from({length: 720}, () => ({
    r:1.55 + random()*2.58, phase:random()*tau, strength:random()**3,
    height:(random()+random()-1)*.18
  }));

  function resize() {
    lean = root.classList.contains('leicht') && 'filter' in ctx;
    const dpr = Math.min(lean ? 1 : 2, devicePixelRatio || 1);
    width = panel.clientWidth;
    height = panel.clientHeight;
    canvas.width = width*dpr;
    canvas.height = height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    radius = object.offsetWidth/9;
    cx = object.offsetLeft + object.offsetWidth/2;
    cy = object.offsetTop + object.offsetHeight/2;
    // Keep the dim stars in a separate bitmap. Only the brighter stars twinkle.
    background = document.createElement('canvas');
    background.width = canvas.width;
    background.height = canvas.height;
    const bg = background.getContext('2d');
    bg.scale(dpr,dpr);
    bg.fillStyle = '#d2deff';
    for (const s of stars.slice(0, Math.min(4300, width*height*.0033))) {
      bg.globalAlpha = .1 + .55*s.size;
      bg.fillRect(width*s.x,height*s.y,.6+s.size,.6+s.size);
    }
    if (lean) paintObject(bg);
    object.style.visibility = lean ? 'hidden' : '';
    draw();
  }

  // Bild samt weichem Rand, Farbe und Drehung unter die Sterne malen: gedrehte Ebenen bei jedem Bild neu zu mischen ist ohne schnelle Grafik zu teuer
  function paintObject(bg) {
    const img = object.children[galaxy ? 1 : 0], w = object.offsetWidth, h = object.offsetHeight;
    if (!img.complete) { img.addEventListener('load', resize, { once:true }); return; }
    const soft = document.createElement('canvas'); soft.width = w; soft.height = h;
    const g = soft.getContext('2d');
    if (theme !== 'eis') g.filter = 'url(#'+theme+')';
    g.drawImage(img,0,0,w,h);
    g.filter = 'none';
    g.globalCompositeOperation = 'destination-in';
    g.scale(w/2,h/2);
    const edge = g.createRadialGradient(1,1,0,1,1,1);
    edge.addColorStop(galaxy ? .55 : .46,'#000'); edge.addColorStop(1,'transparent');
    g.fillStyle = edge; g.fillRect(0,0,2,2);
    bg.save();
    bg.globalAlpha = 1;
    bg.translate(cx,cy); bg.rotate(-16*Math.PI/180);
    if (!galaxy) { bg.beginPath(); bg.arc(0,0,radius*1.01,0,tau); bg.save(); bg.clip(); bg.clearRect(-2*radius,-2*radius,4*radius,4*radius); bg.restore(); }
    bg.globalCompositeOperation = 'destination-over';
    bg.drawImage(soft,-w/2,-h/2);
    bg.restore();
  }

  // Leuchtender Stern einmal vorgezeichnet: Schatten bei jedem Bild neu zu rechnen war der teuerste Teil
  let glowTheme = null;
  const glow = document.createElement('canvas'); glow.width = glow.height = 32;
  function starGlow() {
    if (glowTheme === theme) return glow;
    glowTheme = theme;
    const g = glow.getContext('2d'), [r, gr, b] = rgb(themes[theme][1]), fade = g.createRadialGradient(16,16,0,16,16,15);
    g.clearRect(0,0,32,32);
    fade.addColorStop(0,'#eef5ff'); fade.addColorStop(.18,'#eef5ff'); fade.addColorStop(.3,`rgba(${r},${gr},${b},.42)`); fade.addColorStop(1,`rgba(${r},${gr},${b},0)`);
    g.fillStyle = fade; g.fillRect(0,0,32,32);
    return glow;
  }
  function draw() {
    const angle = -.28 + (lean ? 0 : dy*.046);
    const scale = lean ? 1 : 1 + .065 * Math.min(scrollY/height, 1) * Number(playing);
    const x = cx + (lean ? 0 : dx*13), y = cy + (lean ? 0 : dy*10);
    if (!lean) {
      object.style.translate = (dx*13)+'px '+(dy*10)+'px';
      object.style.rotate = (angle+.28)+'rad';
      object.style.scale = scale;
    }
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(background,0,0,width,height);
    ctx.save();
    ctx.fillStyle = '#eef5ff';
    const spark = starGlow();
    for (let i=4300; i<4300+Math.min(300,width*.19); i++) {
      const s = stars[i];
      const px = s.x*width + dx*5, py = s.y*height + dy*3;
      if (lean && !galaxy && Math.hypot(px-cx,py-cy)<radius*1.01) continue; // kein Stern vor dem Loch
      ctx.globalAlpha = .62+.34*Math.sin(time*(.5+s.size)+s.phase);
      const d = 6 + s.size*7;
      ctx.drawImage(spark,px-d/2,py-d/2,d,d);
      if (s.size>.91) {
        ctx.globalAlpha *= .48;
        ctx.fillRect(px-5,py-.32,10,.64);
        ctx.fillRect(px-.32,py-6,.64,12);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    const r = radius*scale;
    // Keep the shadow free of background stars.
    if (!galaxy && !lean) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0,0,r*1.01,0,tau);
      ctx.clip();
      ctx.clearRect(-2*r, -2*r, 4*r, 4*r);
      ctx.restore();
    }
    ctx.fillStyle = themes[theme][0];
    for (const p of particles) {
      const orbit = galaxy ? (p.r-1.42)*1.12 : p.r;
      const speed = galaxy ? .089/orbit**.7 : .63/orbit**1.5;
      const a = p.phase + time*speed;
      const px = Math.cos(a)*r*orbit;
      const py = Math.sin(a)*r*orbit*(galaxy ? .69 : .093) + p.height*r;
      if (!galaxy && py<.17*r && Math.hypot(px,py)<r) continue;
      ctx.globalAlpha = (.12+.82*p.strength) * (.66+.33*Math.sin(time*1.3+p.phase*13));
      const size = .4+p.strength*1.2;
      ctx.fillRect(px,py,galaxy ? size : size*1.8,size);
    }
    ctx.restore();
  }

  let scrolled = 0;
  addEventListener('scroll', () => { scrolled = performance.now(); }, { passive:true });
  function tick(now) {
    // Beim Scrollen hält der Himmel kurz still, damit die Seite alle Leistung bekommt
    if (now-scrolled < 140) last = now;
    else if (now-last >= 1000/30-1) {
      time += Math.min(.08,(now-last)/1000);
      last = now;
      dx += (pointerX-dx)*.055;
      dy += (pointerY-dy)*.055;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function updateMotion() {
    cancelAnimationFrame(frame);
    motion.title = playing ? 'Animation pausieren' : 'Animation starten';
    motion.setAttribute('aria-label',motion.title);
    motion.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  for (const button of swatches) {
    button.addEventListener('click', () => {
      theme = button.dataset.theme;
      for (const item of swatches) item.setAttribute('aria-pressed',String(item===button));
      root.style.setProperty('--light',theme === 'eis' ? '148,174,255' : rgb(themes[theme][1]).join(','));
      for (const img of object.children) img.style.filter = theme === 'eis' ? 'none' : 'url(#'+theme+')';
      if (lean) resize(); else draw();
    });
  }
  select.addEventListener('change', () => {
    panel.dataset.form = select.value;
    galaxy = select.value === 'galaxy';
    if (lean) resize(); else draw();
  });
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    pointerX = e.clientX/width*2-1;
    pointerY = e.clientY/height*2-1;
  });
  motion.addEventListener('click', () => { playing = !playing; updateMotion(); });
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    dx = dy = 0;
    draw();
    updateMotion();
  });
  document.addEventListener('visibilitychange',updateMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(panel);
  document.addEventListener('leicht', () => { if (root.classList.contains('steht')) { playing = false; updateMotion(); } resize(); });
  new ResizeObserver(resize).observe(panel);
  resize();
  updateMotion();
})();
