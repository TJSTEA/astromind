// Version, Größe und Links kommen vom neuesten GitHub-Release. Ohne Antwort führen die Knöpfe zur Release-Seite.
const REPO = 'TJSTEA/astromind';
fetch(`https://api.github.com/repos/${REPO}/releases/latest`).then(r => r.ok ? r.json() : null).then(rel => {
  if (!rel) return;
  const version = String(rel.tag_name).replace(/^v/, '');
  for (const el of document.querySelectorAll('[data-version]')) el.textContent = version;
  for (const link of document.querySelectorAll('[data-arch]')) {
    const file = rel.assets.find(x => x.name.endsWith(`-${link.dataset.arch}.dmg`));
    if (!file || !file.browser_download_url.startsWith(`https://github.com/${REPO}/`)) continue;
    link.href = file.browser_download_url;
    const info = document.querySelector(`[data-info="${link.dataset.arch}"]`);
    info.textContent += `, ${Math.round(file.size / 1e6)} MB`;
  }
  if (rel.body) {
    const news = document.querySelector('#neues');
    news.querySelector('p').textContent = rel.body;
    news.hidden = false;
  }
}).catch(() => {});

const menu = document.querySelector('nav');
const toggle = document.querySelector('.toggle');
function showMenu(open) {
  menu.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open ? 'Menü schließen' : 'Menü öffnen');
  toggle.querySelector('use').setAttribute('href',open ? '#close' : '#menu');
}
toggle.addEventListener('click', () => showMenu(!menu.classList.contains('open')));
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) showMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    showMenu(false);
    toggle.focus();
  }
});

// Aktiven Abschnitt markieren – ohne beim Scrollen zu messen
const marks = [...document.querySelectorAll('header a[href^="#"]:not(.brand), .toc a')].map(a => [a, document.querySelector(a.hash)]).filter(([, s]) => s);
if (marks.length) {
  const seen = new Set();
  const mark = () => {
    const current = marks.findLast(([, s]) => seen.has(s))?.[0];
    if (!current) return; // zwischen zwei Abschnitten: Markierung stehen lassen
    for (const [a] of marks) if (a === current) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  };
  const eye = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); mark(); }, { rootMargin: '-37% 0px -62%' });
  for (const m of marks) { if (m[1].matches('h2')) m[1] = m[1].parentElement; eye.observe(m[1]); }
}

const tour = document.querySelector('dialog');
document.querySelector('#tour')?.addEventListener('click', () => tour.showModal());
tour?.addEventListener('click', e => {
  if (e.target.closest('a,button')) tour.close();
  if (e.target === tour) {
    const box = tour.getBoundingClientRect();
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) tour.close();
  }
});
// Lichtpunkt unter der Maus: höchstens einmal pro Bild und nur auf der Fläche, über der die Maus steht
let glow = null;
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const glass = e.target.closest?.('.glass');
  if (!glass) return;
  if (!glow) requestAnimationFrame(() => { const [g, x, y] = glow, box = g.getBoundingClientRect(); glow = null; g.style.setProperty('--x', `${x - box.left}px`); g.style.setProperty('--y', `${y - box.top}px`); });
  glow = [glass, e.clientX, e.clientY];
}, { passive: true });
