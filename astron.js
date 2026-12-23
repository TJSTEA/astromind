// .astron – Kartendesigns zum Teilen. Reine Daten (JSON), nie Code: jeder Wert wird geprüft und begrenzt.
(function () {
  const free = () => (typeof module !== 'undefined' ? require('./astron-form') : window.astronForm);
  const HEX = /^#[0-9a-f]{6}$/i, MAX = 64 * 1024;
  const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const text = (v, d, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n) : '') || d;
  // [Schlüssel, min, max, Standard] – Standard = heutiges Aussehen von Schwarzem Loch und Galaxie
  const SHAPE = [['arme', 1, 8, 3], ['windung', 0, 9, 3.6], ['kern', 0, 0.7, 0.2], ['streuung', 0.2, 2.5, 1], ['dicke', 0.1, 5, 1], ['neigung', -1.4, 1.4, null],
    ['ringe', 0, 8, 0], ['klumpen', 0, 1, 0], ['teilchen', 0.3, 2.5, 1], ['tempo', -3, 3, 1], ['leuchten', 0.3, 3, 1], ['nebel', 0, 3, 1], ['sterne', 0, 3, 1]];

  function clean(raw) {
    if (!raw || typeof raw !== 'object' || raw.astron !== 1) throw new Error('Keine gültige .astron-Datei (Version 1).');
    const farben = Array.isArray(raw.farben) ? raw.farben.filter(c => typeof c === 'string' && HEX.test(c)).slice(0, 3) : [];
    if (farben.length !== 3) throw new Error('.astron: „farben“ braucht drei Werte wie #ffae4a (innen, Mitte, außen).');
    if (!['loch', 'galaxie', 'frei'].includes(raw.form)) throw new Error('.astron: „form“ muss „loch“, „galaxie“ oder „frei“ sein.');
    const f = raw.gestalt && typeof raw.gestalt === 'object' ? raw.gestalt : {}, gestalt = {};
    for (const [k, lo, hi, d] of SHAPE) { const v = num(f[k], lo, hi, d); if (v !== null) gestalt[k] = v; }
    gestalt.arme = Math.round(gestalt.arme); gestalt.ringe = Math.round(gestalt.ringe);
    return { astron: 1, name: text(raw.name, 'Ohne Namen', 40), autor: text(raw.autor, '', 40), form: raw.form, farben,
      hintergrund: typeof raw.hintergrund === 'string' && HEX.test(raw.hintergrund) ? raw.hintergrund : '#000000', gestalt, ...(raw.form === 'frei' ? free().cleanFree(raw) : {}) };
  }
  function parse(str) {
    if (String(str).length > MAX) throw new Error('.astron-Datei ist zu groß.');
    let j; try { j = JSON.parse(str); } catch { throw new Error('.astron-Datei ist beschädigt (kein lesbares JSON).'); }
    return clean(j);
  }
  const DEFAULT_SHAPE = Object.fromEntries(SHAPE.filter(s => s[3] !== null).map(s => [s[0], s[3]]));
  const api = { clean, parse, DEFAULT_SHAPE };
  if (typeof module !== 'undefined') module.exports = api; else window.astron = api;
})();
