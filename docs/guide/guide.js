// The guide's pages: search, and the contents on small screens.
const body = document.body;

const menu = document.querySelector('button.menu');
menu.addEventListener('click', () => {
  const open = body.classList.toggle('show-contents');
  menu.setAttribute('aria-expanded', String(open));
});
document.querySelector('.contents [aria-current]')?.scrollIntoView({ block: 'nearest' });

const input = document.querySelector('.search input');
const results = document.querySelector('.results');
const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let index;

async function load() {
  index ??= fetch(body.dataset.search)
    .then((r) => r.json())
    .then((sections) => sections.map((s) => ({ ...s, inTitle: fold(s.title), inHeading: fold(s.heading), inText: fold(s.text) })));
  return index;
}

function score(section, words) {
  let total = 0;
  for (const word of words) {
    const points = (section.inHeading.includes(word) ? 6 : 0) + (section.inTitle.includes(word) ? 4 : 0) + (section.inText.includes(word) ? 1 : 0);
    if (!points) return 0;
    total += points;
  }
  return total;
}

function excerpt({ text, inText }, words) {
  const at = Math.max(0, Math.min(...words.map((w) => inText.indexOf(w)).filter((i) => i >= 0), text.length) - 40);
  return (at ? '…' : '') + text.slice(at === text.length ? 0 : at, at + 130).trim() + '…';
}

async function search() {
  const words = fold(input.value).split(/\s+/).filter(Boolean);
  if (!words.length) return hide();
  const sections = await load();
  const found = sections.map((s) => ({ s, points: score(s, words) })).filter((f) => f.points)
    .sort((a, b) => b.points - a.points).slice(0, 12);
  results.replaceChildren(...found.map(({ s }) => {
    const link = document.createElement('a');
    link.href = `${s.page}.html${s.anchor ? `#${s.anchor}` : ''}`;
    const name = document.createElement('strong');
    name.textContent = s.anchor ? `${s.title} › ${s.heading}` : s.title;
    const text = document.createElement('span');
    text.textContent = excerpt(s, words);
    link.append(name, text);
    return link;
  }));
  if (!found.length) results.textContent = 'Nothing found';
  results.hidden = false;
}

function hide() {
  results.hidden = true;
}

input.addEventListener('input', search);
input.addEventListener('focus', search);
results.addEventListener('click', hide);
addEventListener('pointerdown', (e) => { if (!e.target.closest('.search')) hide(); });
document.querySelector('.search').addEventListener('keydown', (e) => {
  const links = [...results.querySelectorAll('a')];
  const at = links.indexOf(document.activeElement);
  if (e.key === 'Escape') { hide(); input.blur(); }
  else if (e.key === 'Enter' && at < 0) links[0]?.click();
  else if (e.key === 'ArrowDown') { e.preventDefault(); links[at + 1]?.focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); (links[at - 1] ?? input).focus(); }
});
addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.target.closest('input')) return;
  e.preventDefault();
  input.focus();
});
