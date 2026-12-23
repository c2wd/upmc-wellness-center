// Homepage alt: one day at the Center. Scrolling moves the clock; each scene opens out of its own sun.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { centerTime, holiday } from './site.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const MOTION = '(prefers-reduced-motion: no-preference)';
const OPEN = 300, CLOSE = 1260; // 5:00 am and 9:00 pm, in minutes

const toMinutes = (text) => {
  const m = text.match(/(\d+):(\d+)\s*([ap])m/i);
  return m ? ((+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)) * 60 + +m[2] : null;
};
const digits = (min) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')}`;
const share = (min) => (min - OPEN) / (CLOSE - OPEN);

/** Splits a scene's clock into a spoken time that never changes and a visible one that can run. */
function clock(scene) {
  const el = $('.scene__clock', scene), at = toMinutes(el.textContent);
  const said = document.createElement('span'), shown = document.createElement('span');
  said.className = 'scene__said';
  said.textContent = el.textContent;
  shown.setAttribute('aria-hidden', 'true');
  shown.append(...el.childNodes);
  el.append(said, shown);
  const big = $('strong', shown), small = shown.lastChild;
  let last;
  const set = (min) => {
    min = Math.round(min);
    if (min === last) return;
    last = min;
    big.textContent = digits(min);
    small.textContent = min >= 720 ? ' pm' : ' am';
    scene.style.setProperty('--t', share(min));
  };
  set(at);
  return { at, set };
}

const mm = gsap.matchMedia();
const day = $('.day'), scenes = day ? $$('.scene', day) : [];
const clocks = scenes.map(clock);
const night = $('.scene--night'), nightClock = night && clock(night);

if (scenes.length) mm.add(MOTION, () => {
  const suns = scenes.map((s) => $('.scene__sun', s)), copies = scenes.map((s) => $('.scene__copy', s)), last = scenes.length - 1;
  const HOLD = 0.42; // how much of each step a scene rests before the next one opens
  const state = { f: 0 };
  let box = [];
  const measure = () => {
    box = scenes.map((scene, i) => {
      const sun = suns[i], x = sun.offsetLeft + sun.offsetWidth / 2, y = sun.offsetTop + sun.offsetHeight / 2;
      const w = scene.clientWidth, h = scene.clientHeight;
      return { x, y, w, reach: Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4 };
    });
  };
  const paint = () => {
    const i = Math.min(Math.floor(state.f), last), step = state.f - i;
    const open = Math.min(Math.max((step - HOLD) / (1 - HOLD), 0), 1);
    const now = i < last ? clocks[i].at + (clocks[i + 1].at - clocks[i].at) * open : clocks[last].at;
    scenes.forEach((scene, k) => {
      const live = k === i || (k === i + 1 && open > 0);
      const r = k <= i ? null : live ? open ** 1.6 * box[k].reach : 0;
      scene.style.clipPath = r === null ? '' : `circle(${r}px at ${box[k].x}px ${box[k].y}px)`;
      copies[k].style.opacity = k === i ? Math.max(1 - open * 2.4, 0) : '';
      if (!live) return;
      clocks[k].set(now);
      // Suns keep travelling: up and across in the morning, down and across after noon.
      const drift = state.f - k, falling = k > 2 ? 1 : -1;
      suns[k].style.transform = `translate(${drift * box[k].w * 0.05}px, ${drift * falling * 40}px)`;
    });
  };
  day.style.setProperty('--n', scenes.length);
  day.classList.add('is-live');
  measure();
  paint();

  const run = gsap.to(state, {
    f: last, ease: 'none', onUpdate: paint,
    scrollTrigger: { trigger: day, start: () => `top ${parseFloat(getComputedStyle(scenes[0]).top) || 0}px`, end: 'bottom bottom', scrub: 0.45, onRefresh: () => { measure(); paint(); } },
  });
  // Every scene shares one place on screen, so keyboard focus has to bring its hour with it.
  const events = new AbortController();
  scenes.forEach((scene, k) => scene.addEventListener('focusin', (e) => {
    if (!e.target.matches(':focus-visible') || Math.abs(state.f - k) < HOLD) return;
    const { start, end } = run.scrollTrigger;
    scrollTo({ top: start + ((end - start) * (k + 0.1)) / last, behavior: 'instant' });
  }, { signal: events.signal }));

  // The first minutes before opening.
  const pre = { m: OPEN - 45 };
  gsap.to(pre, { m: OPEN, duration: 1.7, ease: 'power3.out', onUpdate: () => { if (state.f < 0.05) clocks[0].set(pre.m); } });

  return () => {
    events.abort();
    day.classList.remove('is-live');
    scenes.forEach((scene, k) => { scene.style.clipPath = ''; suns[k].style.transform = ''; copies[k].style.opacity = ''; clocks[k].set(clocks[k].at); });
  };
});

/* The last sun sets as the page ends. */
if (night) mm.add(MOTION, () => {
  const from = clocks.at(-1)?.at ?? 1020, t = { m: from };
  gsap.fromTo($('.scene__sun', night), { yPercent: -34 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: night, start: 'top 70%', end: 'bottom bottom', scrub: 0.4 } });
  gsap.fromTo(t, { m: from }, { m: nightClock.at, ease: 'none', onUpdate: () => nightClock.set(t.m), scrollTrigger: { trigger: night, start: 'top 80%', end: 'bottom bottom', scrub: 0.4 } });
  return () => nightClock.set(nightClock.at);
});

/* The hours table becomes a chart. It stays a table for assistive technology. */
{
  const table = $('.week .hours table');
  if (table) {
    table.setAttribute('role', 'table');
    $$('thead, tbody', table).forEach((el) => el.setAttribute('role', 'rowgroup'));
    $$('tr', table).forEach((el) => el.setAttribute('role', 'row'));
    $$('th', table).forEach((el) => el.setAttribute('role', 'columnheader'));
    const rows = $$('tbody tr', table);
    rows.forEach((row) => [...row.cells].forEach((cell, i) => {
      cell.setAttribute('role', i ? 'cell' : 'rowheader');
      const [from, to] = cell.textContent.split(/[–-]/).map(toMinutes);
      if (!i || from == null || to == null) return;
      cell.classList.add('is-bar');
      cell.style.setProperty('--from', share(from));
      cell.style.setProperty('--to', share(to));
    }));
    table.closest('.hours').classList.add('is-chart');
    const mark = () => {
      const now = centerTime(), t = share(now.min);
      table.style.setProperty('--now', t);
      table.classList.toggle('has-now', t >= 0 && t <= 1 && holiday(now) === undefined);
    };
    mark();
    setInterval(mark, 60000);
    mm.add(MOTION, () => {
      gsap.from($$('.is-bar', table), { clipPath: 'inset(0 100% 0 0 round 99px)', duration: 0.9, stagger: 0.04, ease: 'power3.out', clearProps: 'clipPath', scrollTrigger: { trigger: table, start: 'top 82%', once: true } });
    });
  }
}

/* Dials sweep round to the length of time they stand for. */
mm.add(MOTION, () => {
  $$('.span').forEach((el) => gsap.from(el, { '--sweep': 0, duration: 1.1, ease: 'power2.inOut', scrollTrigger: { trigger: el, start: 'top 84%', once: true } }));
});

addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; }), 600));
document.fonts?.ready.then(() => ScrollTrigger.refresh());
