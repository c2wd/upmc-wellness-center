// Homepage alt 2: sentences the visitor completes. Every choice is read from the page's own lists.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { centerTime } from './site.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
let openBlank = null, count = 0;

/** Turns a handwritten word into a choice. `pick(i)` runs when the visitor chooses. */
function blank(em, label, options, pick) {
  const wrap = document.createElement('span'), button = document.createElement('button'), list = document.createElement('span');
  wrap.className = 'blank';
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  list.id = `blank-${++count}`;
  list.className = 'blank__list';
  list.hidden = true;
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', label);
  button.setAttribute('aria-controls', list.id);
  wrap.append(button, list);
  em.replaceWith(wrap);
  let items = [], chosen = 0;

  const close = (refocus) => {
    if (list.hidden) return;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    openBlank = null;
    if (refocus) button.focus();
  };
  const open = () => {
    openBlank?.close();
    list.hidden = false;
    list.style.translate = '';
    const box = list.getBoundingClientRect(), over = box.right - document.documentElement.clientWidth + 16;
    if (over > 0) list.style.translate = `${-Math.min(over, box.left - 16)}px 0`;
    button.setAttribute('aria-expanded', 'true');
    openBlank = { close, wrap };
    list.children[chosen].focus({ preventScroll: true });
    // Keep the choices on screen without throwing the sentence away.
    const below = list.getBoundingClientRect().bottom - innerHeight + 16;
    if (below > 0) scrollBy({ top: Math.min(below, button.getBoundingClientRect().top - 140), behavior: still.matches ? 'instant' : 'smooth' });
  };
  const write = (i) => {
    chosen = i;
    const text = document.createElement('span');
    text.className = 'blank__text';
    text.textContent = items[i];
    button.replaceChildren(text);
    button.setAttribute('aria-label', `${items[i]}. ${label}`);
    [...list.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  };
  const fill = (next, i = 0) => {
    items = next;
    list.replaceChildren(...items.map((t, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.addEventListener('click', () => { close(true); if (k !== chosen) { write(k); pick(k); } });
      return b;
    }));
    write(i);
  };
  button.addEventListener('click', () => (list.hidden ? open() : close(true)));
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return close(true);
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    if (list.hidden) return open();
    const all = [...list.children], at = all.indexOf(document.activeElement);
    all[(at + step + all.length) % all.length].focus();
  });
  wrap.addEventListener('focusout', (e) => { if (!list.hidden && e.relatedTarget && !wrap.contains(e.relatedTarget)) close(); });
  fill(options);
  return { fill, write, button, get chosen() { return chosen; } };
}
addEventListener('pointerdown', (e) => { if (openBlank && !openBlank.wrap.contains(e.target)) openBlank.close(); });

/* The opening sentence */
const say = $('.say'), rows = $$('.want');
if (say && rows.length) {
  const wants = rows.map((row) => {
    const img = $('img', row), css = getComputedStyle(row), v = (n) => css.getPropertyValue(n).trim();
    return {
      text: $('h3', row).textContent.trim(), key: row.className.match(/want--(\w+)/)[1],
      src: img.src, focus: getComputedStyle(img).objectPosition.split(' ').map((n) => parseFloat(n) / 100), dark: v('--dark'), light: v('--light'),
      ways: $$('li', row).map((li) => {
        const link = $('a', li);
        return { text: link.textContent.trim(), href: link.href, about: li.textContent.replace(link.textContent, '').trim() };
      }),
    };
  });
  const [goalEm, wayEm] = $$('.sentence em', say), answer = $('.say__answer', say), text = $('.say__text', say), link = $('.wp-block-button__link', say);
  const photo = $('.say__photo', say), plain = $('img', photo);
  let ink, goal = 0, shown = 0, busy = false;

  const theme = (i) => { say.dataset.want = wants[i].key; };
  const spread = async () => {
    if (busy || shown === goal) return;
    busy = true;
    const next = goal, look = wants[next];
    if (ink) {
      try {
        const a = say.getBoundingClientRect(), b = goalBlank.button.getBoundingClientRect();
        await ink.prepare(look, (b.left + b.width / 2 - a.left) / a.width, (b.top + b.height / 2 - a.top) / a.height);
        gsap.delayedCall(still.matches ? 0 : 0.28, theme, [next]);
        await gsap.to(ink, { progress: 1, duration: still.matches ? 0 : 1.15, ease: 'power1.in' });
        await ink.settle(look);
      } catch { theme(next); }
    } else {
      plain.src = look.src;
      plain.style.objectPosition = look.focus.map((n) => `${n * 100}%`).join(' ');
      theme(next);
    }
    shown = next;
    busy = false;
    spread(); // the visitor may have moved on meanwhile
  };
  const tell = () => {
    const way = wants[goal].ways[wayBlank.chosen];
    text.textContent = way.about;
    link.href = way.href;
    if (!still.matches) gsap.fromTo(answer, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, delay: 0.25, ease: 'power2.out' });
  };
  const goalBlank = blank(goalEm, 'Change what you want to do', wants.map((w) => w.text), (i) => { goal = i; wayBlank.fill(wants[i].ways.map((w) => w.text)); tell(); spread(); });
  const wayBlank = blank(wayEm, 'Change how', wants[0].ways.map((w) => w.text), tell);
  const stop = document.createElement('span');
  stop.className = 'sentence__stop';
  stop.append($('.sentence', say).lastChild);
  $('.sentence', say).append(stop);
  text.setAttribute('aria-live', 'polite');
  link.textContent = 'Show me';
  theme(0);

  // One tap for people who would rather be shown than asked.
  const another = document.createElement('button');
  another.type = 'button';
  another.className = 'say__another';
  another.textContent = 'Give me another idea';
  let turn = 0;
  another.addEventListener('click', () => {
    goal = (goal + 1) % wants.length;
    if (goal === 0) turn++;
    const { ways } = wants[goal], w = turn % ways.length;
    goalBlank.write(goal);
    wayBlank.fill(ways.map((x) => x.text), w);
    tell();
    spread();
  });
  $('.wp-block-buttons', answer).append(another);

  import('./ink.js').then(({ Ink }) => Ink.create(photo, wants[0])).then((made) => {
    ink = made;
    photo.classList.add('has-ink');
    if (shown !== 0) ink.settle(wants[shown]);
    const warm = () => wants.reduce((wait, w) => wait.then(() => ink.load(w)).catch(() => {}), Promise.resolve());
    (window.requestIdleCallback ?? ((f) => setTimeout(f, 800)))(warm);
  }).catch(() => {}); // No WebGL: the stylesheet tints the plain photo instead.
}

/* Membership */
const fits = $('.fits');
if (fits) {
  const types = $$('.fits__types li', fits).map((li) => { const n = $('strong', li).textContent; return { name: n, text: li.textContent.replace(`: ${n}`, '').trim() }; });
  const result = document.createElement('p');
  result.className = 'result';
  result.setAttribute('aria-live', 'polite');
  const show = (i) => { result.innerHTML = 'Ask about the <strong></strong>.'; $('strong', result).textContent = types[i].name; };
  blank($('h2 em', fits), 'Change who it’s for', types.map((t) => t.text), show);
  $('.fits__types', fits).replaceWith(result);
  show(0);
}

/* Hours */
const free = $('.free');
if (free) {
  const days = $$('.hours tbody tr', free), today = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + centerTime().dow)));
  const names = days.map((r) => r.cells[0].textContent.trim());
  const result = document.createElement('p');
  result.className = 'result';
  result.setAttribute('aria-live', 'polite');
  const show = (i) => {
    const [, center, spa] = [...days[i].cells].map((c) => c.textContent.trim());
    const [from, to] = center.split(/\s*[–-]\s*/);
    result.innerHTML = 'Come any time from <strong></strong> to <strong></strong>. <span></span>';
    const [x, y] = $$('strong', result);
    x.textContent = from.replace(' ', '\u00a0'); y.textContent = to.replace(' ', '\u00a0');
    $('span', result).textContent = /\d/.test(spa) ? `Spa Harmony is open ${spa.replace(/\s*[–-]\s*/, ' to ')}.` : 'Spa Harmony is closed.';
    days.forEach((r, k) => r.classList.toggle('is-picked', k === i));
  };
  const pick = blank($('h2 em', free), 'Change the day', names, show);
  const start = Math.max(names.indexOf(today), 0);
  pick.write(start);
  $('h2', free).after(result);
  show(start);
}

/* Handwriting is written as it scrolls into view. */
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  $$('.want h3 em, .said cite, .ready h2 em').forEach((el) => gsap.fromTo(el, { clipPath: 'inset(-30% 100% -30% -5%)' }, {
    clipPath: 'inset(-30% -10% -30% -5%)', duration: 0.9, ease: 'power1.inOut', clearProps: 'clipPath', scrollTrigger: { trigger: el, start: 'top 88%', once: true },
  }));
});
addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; }), 1000));
document.fonts?.ready.then(() => ScrollTrigger.refresh());
