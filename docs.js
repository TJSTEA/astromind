// Dokumentation: Kopierknopf an jedem Beispiel und eine lebende Vorschau der freien Formen
for (const pre of document.querySelectorAll('.doc pre')) {
  const box = document.createElement('div'), copy = document.createElement('button'), code = pre.textContent;
  box.className = 'code'; pre.replaceWith(box); box.append(pre, copy);
  copy.type = 'button'; copy.textContent = 'Kopieren';
  copy.onclick = async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Kopiert'; } catch { copy.textContent = 'Nicht möglich'; } setTimeout(() => { copy.textContent = 'Kopieren'; }, 1600); };
  if (!/"art"/.test(code)) continue;
  let j; try { j = JSON.parse(code); } catch { continue; }
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'So sieht dieses Beispiel aus');
  box.prepend(canvas);
  astronPreview(canvas, astron.parse(JSON.stringify(j.astron ? j : { astron: 1, name: 'Beispiel', form: 'frei', farben: ['#f4ecff', '#8fa8ff', '#3b5bdb'], hintergrund: '#05060c', aufbau: { dauer: 10, mit: 'zeit' }, bewegung: { drehung: 0.2, impulse: 0.8 }, bauteile: [j] })), { max: 8000, zoom: 0.84 });
}
