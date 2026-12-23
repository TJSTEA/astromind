// Große Vorschau oben und die Prüfung eigener .astron-Dateien (dieselben Regeln wie in der App). Nichts wird hochgeladen.
(() => {
  const $ = s => document.querySelector(s), stage = $('#stage'), canvas = $('#preview');
  // Das Standbild bleibt stehen, bis die lebende Fassung da ist
  fetch('designs/Tree%20of%20Time.astron').then(r => r.text()).then(t => {
    const d = astron.parse(t), start = () => astronPreview(stage, d, { clear: true, zoom: 0.88 });
    if (!start()) return; // ohne WebGL bleibt das Standbild
    stage.parentElement.classList.add('live');
    $('#again').onclick = start;
  }).catch(() => {});

  const drop = $('#drop'), title = $('#dropTitle'), text = $('#dropText');
  async function check(file) {
    if (!file) return;
    try {
      if (file.size > 64 * 1024) throw new Error('.astron-Datei ist zu groß (höchstens 64 KB).');
      const d = astron.parse(await file.text());
      title.textContent = d.name;
      text.textContent = `Die Datei ist in Ordnung${d.autor ? ` (von ${d.autor})` : ''}. Zieh sie in Astromind auf die Karte. Die Vorschau hier ist vereinfacht.`;
      drop.classList.add('full');
      astronPreview(canvas, d, { zoom: d.form === 'frei' ? 1 : 0.82 });
    } catch (err) {
      drop.classList.remove('full');
      title.textContent = 'Die Datei passt noch nicht';
      text.textContent = err.message.replace(/^\.astron: /, '');
    }
  }
  $('#file').addEventListener('change', e => { check(e.target.files[0]); e.target.value = ''; });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); check(e.dataTransfer.files[0]); });
})();
