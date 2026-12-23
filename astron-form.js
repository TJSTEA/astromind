// Freie .astron-Formen: Bauteile (Formel, Linie, Zweige, Punkte) werden zu einer Punktwolke.
// Formeln laufen durch einen eigenen kleinen Rechner – nie durch eval. Es gibt nur Zahlen, die Namen unten und feste Obergrenzen.
(function () {
  const MAX_POINTS = 160000, MAX_WORK = 2e7, MAX_NODES = 300, MAX_PARTS = 16;
  const fract = x => x - Math.floor(x), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const rand = (x, y = 0, z = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  function noise(x, y = 0, z = 0) {
    const [i, j, k] = [x, y, z].map(Math.floor), s = t => t * t * (3 - 2 * t), [u, v, w] = [s(x - i), s(y - j), s(z - k)], m = (a, b, t) => a + (b - a) * t;
    const p = (a, b, c) => rand(i + a, j + b, k + c);
    return m(m(m(p(0, 0, 0), p(1, 0, 0), u), m(p(0, 1, 0), p(1, 1, 0), u), v), m(m(p(0, 0, 1), p(1, 0, 1), u), m(p(0, 1, 1), p(1, 1, 1), u), v), w) * 2 - 1;
  }
  const FN = new Map(Object.entries({ sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, abs: Math.abs, sqrt: x => Math.sqrt(Math.max(0, x)), exp: Math.exp,
    log: x => Math.log(Math.max(1e-9, x)), floor: Math.floor, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max, pow: (a, b) => (Number.isInteger(b) ? a : Math.max(0, a)) ** b, clamp, mix: (a, b, t) => a + (b - a) * t,
    smooth: (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-9), 0, 1); return t * t * (3 - 2 * t); }, wenn: (c, a, b) => (c > 0 ? a : b), rausch: noise, zufall: rand }));
  const ARITY = { min: 2, max: 2, pow: 2, atan2: 2, clamp: 3, mix: 3, smooth: 3, wenn: 3, rausch: [1, 3], zufall: [1, 3] };

  // Text → { run(vars), nodes }. vars ist ein Array; names legt fest, welcher Name an welcher Stelle steht.
  function compile(src, names) {
    const text = String(src);
    if (text.length > 600) throw new Error('.astron: Eine Formel ist zu lang (höchstens 600 Zeichen).');
    const tok = text.match(/\d+\.?\d*|\.\d+|[a-zA-Z_]\w*|[-+*/%^(),<>]|\S/g) || [];
    let p = 0, nodes = 0;
    const fail = why => { throw new Error(`.astron: Formel „${text.slice(0, 60)}“ – ${why}.`); };
    const need = c => { if (tok[p++] !== c) fail(`„${c}“ fehlt`); };
    const node = f => { if (++nodes > MAX_NODES) fail('zu viele Rechenschritte'); return f; };
    const level = (next, ops) => depth => { let a = next(depth); while (Object.hasOwn(ops, tok[p] ?? '')) { const f = ops[tok[p++]], l = a, r = next(depth); a = node(v => f(l(v), r(v))); } return a; };
    function atom(depth) {
      if (depth > 40) fail('zu tief verschachtelt');
      const t = tok[p++];
      if (t === undefined) fail('unvollständig');
      if (/^[\d.]/.test(t)) { const n = Number(t); return node(() => n); }
      if (t === '-') { const a = power(depth + 1); return node(v => -a(v)); }
      if (t === '(') { const a = compare(depth + 1); need(')'); return a; }
      if (tok[p] === '(' && FN.has(t)) {
        p++;
        const args = [compare(depth + 1)];
        while (tok[p] === ',') { p++; args.push(compare(depth + 1)); }
        need(')');
        const [lo, hi] = [ARITY[t] ?? 1].flat().concat(ARITY[t] ?? 1).slice(0, 2), f = FN.get(t);
        if (args.length < lo || args.length > hi) fail(`„${t}“ braucht ${lo === hi ? lo : `${lo} bis ${hi}`} Werte`);
        const [a, b, c] = args;
        return node(!b ? v => f(a(v)) : !c ? v => f(a(v), b(v)) : v => f(a(v), b(v), c(v)));
      }
      if (t === 'pi') return node(() => Math.PI);
      const at = names.indexOf(t);
      if (at < 0) fail(`„${t}“ ist unbekannt`);
      return node(v => v[at]);
    }
    const power = depth => { const a = atom(depth); if (tok[p] !== '^') return a; p++; const b = power(depth + 1), f = FN.get('pow'); return node(v => f(a(v), b(v))); };
    const product = level(power, { '*': (a, b) => a * b, '/': (a, b) => a / (b || 1e-9), '%': (a, b) => a - b * Math.floor(a / (b || 1e-9)) });
    const sum = level(product, { '+': (a, b) => a + b, '-': (a, b) => a - b });
    const compare = level(sum, { '<': (a, b) => (a < b ? 1 : 0), '>': (a, b) => (a > b ? 1 : 0) });
    const run = compare(0);
    if (p < tok.length) fail(`„${tok[p]}“ passt hier nicht`);
    return { run, nodes };
  }

  /* ---------- Bauteile ---------- */
  const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d);
  const vec = (v, d = [0, 0, 0]) => (Array.isArray(v) && v.length >= 3 ? [0, 1, 2].map(i => num(v[i], -4, 4, 0)) : d);
  const formula = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? String(v).replace(/e.*/, '') : typeof v === 'string' && v.trim() ? v.trim().slice(0, 601) : d);
  const NAME = /^[a-zA-Z_]\w{0,15}$/, VARS = ['u', 'v', 'w', 'i', 'n'];
  const TYPES = ['formel', 'linie', 'zweige', 'baum', 'punkte'], HEX = /^#[0-9a-f]{6}$/i;

  // Prüft und begrenzt ein Bauteil; wirft mit verständlicher Meldung bei kaputten Formeln
  function cleanPart(raw, nr) {
    if (!raw || typeof raw !== 'object' || !TYPES.includes(raw.art)) throw new Error(`.astron: Bauteil ${nr + 1} braucht „art“: ${TYPES.join(', ')}.`);
    const out = { art: raw.art, groesse: num(raw.groesse, 0.2, 14, 1), hell: num(raw.hell, 0, 3, 1), ab: num(raw.ab, 0, 1, 0), bis: num(raw.bis, 0, 1, 1) };
    if (raw.farben !== undefined) {
      if (!Array.isArray(raw.farben) || raw.farben.length !== 3 || !raw.farben.every(c => typeof c === 'string' && HEX.test(c))) throw new Error(`.astron: „farben“ in Bauteil ${nr + 1} braucht drei Werte wie #ffae4a.`);
      out.farben = [...raw.farben];
    }
    const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []).filter(Array.isArray);
    if (raw.art === 'formel') {
      out.anzahl = Math.round(num(raw.anzahl, 1, MAX_POINTS, 4000));
      out.werte = Object.fromEntries(Object.entries(raw.werte && typeof raw.werte === 'object' ? raw.werte : {}).slice(0, 24).map(([k, v]) => {
        if (!NAME.test(k) || VARS.includes(k) || FN.has(k) || k === 'pi') throw new Error(`.astron: „${k.slice(0, 20)}“ geht nicht als Name in „werte“.`);
        return [k, formula(v, '0')];
      }));
      for (const [k, d] of [['x', '0'], ['y', '0'], ['z', '0'], ['ton', 'u'], ['zeit', 'u']]) out[k] = formula(raw[k], d);
    }
    if (raw.art === 'linie') {
      out.punkte = list(raw.punkte, 400).map(p => vec(p));
      if (out.punkte.length < 2) throw new Error(`.astron: Bauteil ${nr + 1} (linie) braucht mindestens zwei „punkte“.`);
      Object.assign(out, { anzahl: Math.round(num(raw.anzahl, 1, MAX_POINTS, 1500)), dicke: num(raw.dicke, 0, 1, 0.02), ton: num(raw.ton, 0, 1, 0.4), rund: raw.rund !== false });
    }
    if (raw.art === 'zweige') {
      out.start = list(raw.start, 40).map(p => vec(p)); if (!out.start.length) out.start = [[0, 0, 0]];
      Object.assign(out, { zahl: Math.round(num(raw.zahl, 1, 1500, 220)), laenge: Math.round(num(raw.laenge, 3, 120, 28)), schritt: num(raw.schritt, 0.005, 0.2, 0.035), kurve: num(raw.kurve, 0, 2, 0.5), dicke: num(raw.dicke, 0, 0.3, 0.006),
        dichte: Math.round(num(raw.dichte, 1, 12, 3)), richtung: vec(raw.richtung), saat: num(raw.saat, 0, 9999, 1), ton: num(raw.ton, 0, 1, 0.3), raum: formula(raw.raum, '1 - x*x - y*y - z*z') });
    }
    // baum: Stamm, der sich teilt. „zeige“ wählt Holz oder Laub – zwei Bauteile mit gleicher Saat ergeben zusammen einen Baum
    if (raw.art === 'baum') Object.assign(out, { zeige: raw.zeige === 'laub' ? 'laub' : 'holz', anzahl: Math.round(num(raw.anzahl, 1, MAX_POINTS, 8000)), start: vec(raw.start, [0, -0.9, 0]), richtung: vec(raw.richtung, [0, 1, 0]),
      hoehe: num(raw.hoehe, 0.05, 3, 0.6), stamm: num(raw.stamm, 0, 0.6, 0.08), ebenen: Math.round(num(raw.ebenen, 1, 9, 6)), teilung: num(raw.teilung, 1, 4, 2.3), winkel: num(raw.winkel, 0, 1.6, 0.6), kuerzer: num(raw.kuerzer, 0.4, 0.98, 0.78),
      kurve: num(raw.kurve, 0, 2, 0.4), zug: num(raw.zug, -1, 1, 0), breite: num(raw.breite, 0.3, 3, 1), saat: num(raw.saat, 0, 9999, 1), bueschel: num(raw.bueschel, 0, 1, 0.08), anteil: num(raw.anteil, 0, 1, 1), ton: num(raw.ton, 0, 1, 0) });
    if (raw.art === 'punkte') out.punkte = list(raw.punkte, 4000).map(p => [...vec(p), num(p[3], 0, 1, 0.4), num(p[4], 0, 1, 0)]);
    return out;
  }
  const program = part => {
    const names = [...VARS], steps = Object.entries(part.werte).map(([k, s]) => { const c = compile(s, names); names.push(k); return c; });
    return { steps, out: ['x', 'y', 'z', 'ton', 'zeit'].map(k => compile(part[k], names)) };
  };
  function cleanFree(raw) {
    const teile = (Array.isArray(raw.bauteile) ? raw.bauteile : []).slice(0, MAX_PARTS).map(cleanPart);
    if (!teile.length) throw new Error('.astron: Eine freie Form braucht „bauteile“.');
    let points = 0, work = 0;
    for (const t of teile) {
      const n = t.art === 'zweige' ? t.zahl * t.laenge * t.dichte : t.anzahl ?? t.punkte.length;
      points += n;
      if (t.art === 'formel') { const c = program(t); work += n * [...c.steps, ...c.out].reduce((s, x) => s + x.nodes, 0); }
      if (t.art === 'baum') work += 2e5;
      if (t.art === 'zweige') work += t.zahl * t.laenge * compile(t.raum, ['x', 'y', 'z']).nodes;
    }
    if (points > MAX_POINTS) throw new Error(`.astron: Zu viele Punkte (${points}, erlaubt sind ${MAX_POINTS}).`);
    if (work > MAX_WORK) throw new Error('.astron: Die Formeln sind zu aufwendig. Weniger Punkte oder kürzere Formeln.');
    const b = raw.bewegung && typeof raw.bewegung === 'object' ? raw.bewegung : {}, a = raw.aufbau && typeof raw.aufbau === 'object' ? raw.aufbau : {};
    return { bauteile: teile, aufbau: { dauer: num(a.dauer, 0, 120, 14), mit: a.mit === 'zeit' ? 'zeit' : 'projekt', ...(a.voll === undefined ? {} : { voll: Math.round(num(a.voll, 10, 200000, VOLL)) }) },
      bewegung: { drehung: num(b.drehung, -2, 2, 0.1), atmen: num(b.atmen, 0, 0.3, 0.015), impulse: num(b.impulse, 0, 3, 0), impulstempo: num(b.impulstempo, 0, 4, 1), funkeln: num(b.funkeln, 0, 1, 0.3) } };
  }

  // Gemeinsames Maß aller Designs für die Projektgröße (0–1): kleine Projekte kommen schnell voran, richtig mächtig wird es erst bei Tausenden Dateien
  const VOLL = 10000;
  const size = (eintraege, voll = VOLL) => clamp(eintraege / voll, 0, 1) ** 0.4;
  // Wie weit eine freie Form gewachsen ist (0–1). „voll“ = Einträge bis zur vollen Größe
  function reveal({ mit, voll }, eintraege) {
    if (mit === 'zeit') return 1;
    return 0.1 + 0.9 * size(eintraege, voll);
  }

  // Baum als Liste kurzer Holzstücke, Ebene für Ebene; d = Weg vom Boden aus
  const MAX_WOOD = 12000;
  function growTree(t, r, g) {
    const wood = [], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, STEPS = 6;
    const queue = [{ p: t.start, dir: unit(t.richtung), len: t.hoehe, rad: t.stamm, lvl: 0, d: 0 }];
    let deep = 0;
    for (let q = 0; q < queue.length && wood.length < MAX_WOOD; q++) {
      const b = queue[q];
      let { p, dir, d } = b;
      for (let s = 0; s < STEPS; s++) {
        dir = unit(dir.map((x, j) => x + g() * t.kurve * 0.3 + (j === 1 ? t.zug * 0.12 * Math.min(1, b.lvl) : 0)));
        const step = b.len / STEPS, next = p.map((x, j) => x + dir[j] * step * (j === 1 || !b.lvl ? 1 : t.breite));
        // Der Stamm läuft unten breit aus
        const thick = k => b.rad * (1 - 0.3 * k) * (b.lvl ? 1 : 1 + 0.9 * (1 - k) ** 4);
        wood.push({ a: p, b: next, dir, ra: thick(s / STEPS), rb: thick((s + 1) / STEPS), d, step, lvl: b.lvl });
        p = next; d += step;
      }
      deep = Math.max(deep, d);
      if (b.lvl + 1 >= t.ebenen) continue;
      const kids = Math.max(1, Math.floor(t.teilung + r()) + (b.lvl ? 0 : 2)), turn = r() * 6.283, side = unit(Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [dir[2], 0, -dir[0]]);
      const up = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]];
      for (let k = 0; k < kids; k++) {
        const a = turn + (k + g() * 0.35) * 6.283 / kids, w = t.winkel * (0.6 + 0.8 * r()), c = Math.cos(w), s = Math.sin(w);
        queue.push({ p, dir: unit(dir.map((x, j) => x * c + (side[j] * Math.cos(a) + up[j] * Math.sin(a)) * s)), len: b.len * t.kuerzer * (0.75 + 0.5 * r()), rad: b.rad * 0.7 * (kids > 1 ? 0.8 : 0.95), lvl: b.lvl + 1, d });
      }
    }
    return { wood, deep: deep || 1 };
  }

  // Bauteile → Felder für die Grafik. Reihenfolge gemischt, damit jeder Anfang der Liste eine faire Stichprobe ist.
  function build(design) {
    const pts = [];
    const add = (t, x, y, z, ton, zeit) => { if (Number.isFinite(x + y + z)) pts.push([clamp(x, -4, 4), clamp(y, -4, 4), clamp(z, -4, 4), clamp(ton || 0, 0, 1), t.ab + clamp(zeit || 0, 0, 1) * Math.max(0, t.bis - t.ab), t.groesse, t.hell, t.farben || design.farben]); };
    let seed = 1;
    const r = () => rand(seed++, 3.3), g = () => (r() + r() + r() - 1.5) / 1.5;
    for (const t of design.bauteile) {
      if (t.art === 'punkte') t.punkte.forEach(p => add(t, ...p));
      if (t.art === 'formel') {
        const c = program(t), v = [];
        for (let i = 0; i < t.anzahl; i++) {
          v.length = 0; v.push(r(), r(), r(), i, t.anzahl);
          for (const s of c.steps) v.push(s.run(v));
          add(t, ...c.out.map(o => o.run(v)));
        }
      }
      if (t.art === 'linie') {
        const P = t.punkte, last = P.length - 1;
        for (let i = 0; i < t.anzahl; i++) {
          const at = r() * last, k = Math.min(last - 1, Math.floor(at)), f = at - k;
          // rund: weiche Kurve durch die Punkte (Catmull-Rom), sonst gerade Strecken
          const q = [0, 1, 2].map(j => { const [a, b, c2, d] = [P[Math.max(0, k - 1)], P[k], P[k + 1], P[Math.min(last, k + 2)]].map(p => p[j]);
            return t.rund ? 0.5 * (2 * b + (c2 - a) * f + (2 * a - 5 * b + 4 * c2 - d) * f * f + (3 * b - a - 3 * c2 + d) * f ** 3) : b + (c2 - b) * f; });
          add(t, q[0] + g() * t.dicke, q[1] + g() * t.dicke, q[2] + g() * t.dicke, t.ton, at / last);
        }
      }
      if (t.art === 'zweige') {
        const inside = compile(t.raum, ['x', 'y', 'z']).run, keep = seed; seed = 1000 + t.saat * 977;
        const tree = t.start.map(p => ({ p, d: 0, dir: t.richtung })), found = [];
        let deep = 1;
        for (let k = 0; k < t.zahl; k++) {
          // Die ersten Zweige starten an den Startpunkten, spätere irgendwo am schon gewachsenen Baum
          const from = tree[k < t.start.length ? k : Math.floor(r() * tree.length)];
          let p = [...from.p], d = from.d, dir = [0, 1, 2].map(j => from.dir[j] * 0.6 + g());
          for (let s = 0; s < t.laenge; s++) {
            dir = dir.map((x, j) => x + g() * t.kurve + t.richtung[j] * 0.1);
            const len = Math.hypot(...dir) || 1; dir = dir.map(x => x / len);
            const next = p.map((x, j) => x + dir[j] * t.schritt);
            if (!(inside(next) > 0)) break;
            for (let q = 0; q < t.dichte; q++) { const f = q / t.dichte; found.push([...p.map((x, j) => x + (next[j] - x) * f + g() * t.dicke), d + f]); }
            p = next; d++; deep = Math.max(deep, d);
            if (s % 3 === 2) tree.push({ p, d, dir });
          }
        }
        found.forEach(([x, y, z, d]) => add(t, x, y, z, clamp(t.ton + 0.6 * d / deep, 0, 1), d / deep));
        seed = keep;
      }
    }
    for (const t of design.bauteile) if (t.art === 'baum') {
      const keep = seed; seed = 5000 + t.saat * 977;
      const { wood, deep } = growTree(t, r, g);
      seed = keep + 1e5;
      if (t.zeige === 'laub') {
        const tips = wood.filter((s, i) => s.lvl >= t.ebenen - 2 && rand(i, t.saat, 4.1 + t.anteil) < t.anteil);
        for (let i = 0; tips.length && i < t.anzahl; i++) {
          const s = tips[Math.floor(r() * tips.length)], q = s.b.map(x => x + g() * t.bueschel);
          add(t, ...q, clamp(0.5 + 0.75 * noise(q[0] * 2.4 + t.saat, q[1] * 2.4, q[2] * 2.4) + 0.12 * g(), 0, 1), 0.6 * s.d / deep + 0.4 * r());
        }
      } else {
        // Dicke Teile bekommen mehr Punkte; die Punkte liegen in Strängen wie Rinde, innen zuerst: so wird der Stamm mit der Zeit dicker
        let sum = 0; const upto = wood.map(s => (sum += s.step * (0.012 + s.ra)));
        for (let i = 0; i < t.anzahl; i++) {
          const pick = r() * sum; let lo = 0, hi = wood.length - 1;
          while (lo < hi) { const m = (lo + hi) >> 1; if (upto[m] < pick) lo = m + 1; else hi = m; }
          const s = wood[lo], f = r(), d = s.d + f * s.step, rad = s.ra + (s.rb - s.ra) * f, a = (Math.floor(r() * 11) + g() * 0.2) / 11 * 6.283 + d * 3.2, out = r() < 0.75 ? 0.8 + 0.2 * r() : r();
          const side = Math.hypot(s.dir[0], s.dir[2]) > 0.1 ? [s.dir[2], 0, -s.dir[0]].map(x => x / Math.hypot(s.dir[0], s.dir[2])) : [1, 0, 0];
          const up = [s.dir[1] * side[2] - s.dir[2] * side[1], s.dir[2] * side[0] - s.dir[0] * side[2], s.dir[0] * side[1] - s.dir[1] * side[0]];
          add(t, ...s.a.map((x, j) => x + (s.b[j] - x) * f + (side[j] * Math.cos(a) + up[j] * Math.sin(a)) * rad * out),
            t.ton + 0.75 * d / deep + 0.2 * noise(a * 2, d * 9), 0.8 * d / deep + 0.2 * out * Math.min(1, rad / (t.stamm || 1)));
        }
      }
      seed = keep;
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rand(i, 9.1) * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const n = pts.length, out = { n, position: new Float32Array(n * 3), shade: new Float32Array(n), birth: new Float32Array(n), size: new Float32Array(n), glow: new Float32Array(n), color: new Float32Array(n * 3), seed: new Float32Array(n) };
    const stops = new Map(), rgb = list => stops.get(list) ?? stops.set(list, list.map(c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16) / 255))).get(list);
    pts.forEach((p, i) => { const [a, b, c] = rgb(p[7]), k = p[3] * 2; out.color.set(k < 1 ? a.map((x, j) => x + (b[j] - x) * k) : b.map((x, j) => x + (c[j] - x) * (k - 1)), i * 3); });
    pts.forEach((p, i) => { out.position.set(p.slice(0, 3), i * 3); out.shade[i] = p[3]; out.birth[i] = p[4]; out.size[i] = p[5]; out.glow[i] = p[6]; out.seed[i] = rand(i, 5.7); });
    return out;
  }
  const api = { cleanFree, build, compile, reveal, size };
  if (typeof module !== 'undefined') module.exports = api; else window.astronForm = api;
})();
