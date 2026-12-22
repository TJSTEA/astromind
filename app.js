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

const links = [...menu.querySelectorAll('a'), document.querySelector('header .primary')];
const sections = links.map(a => document.querySelector(a.hash));
function markSection() {
  const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight*.38);
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight-2;
  links.forEach((link,i) => {
    if (i === (end ? links.length-1 : current)) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',markSection);
markSection();

const tour = document.querySelector('dialog');
document.querySelector('#tour').addEventListener('click', () => tour.showModal());
tour.addEventListener('click', e => {
  if (e.target.closest('a,button')) tour.close();
  if (e.target === tour) {
    const box = tour.getBoundingClientRect();
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) tour.close();
  }
});
for (const glass of document.querySelectorAll('.glass')) {
  glass.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const box = glass.getBoundingClientRect();
    glass.style.setProperty('--x',e.clientX-box.left+'px');
    glass.style.setProperty('--y',e.clientY-box.top+'px');
  });
}
