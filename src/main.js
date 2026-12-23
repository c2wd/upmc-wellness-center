import './site.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const mm = gsap.matchMedia();
const MOTION = '(prefers-reduced-motion: no-preference)';

/** Three.js is loaded on its own so the page never waits for it. Without it the plain photos stay. */
async function water(host, images) {
  try {
    const { Water } = await import('./water.js');
    return await Water.create(host, images);
  } catch (error) {
    console.warn('Water effect unavailable', error);
    return null;
  }
}

/** Runs the surface while it is on screen; `area` is what the pointer can touch. */
function animate(w, area, onFrame) {
  const tick = (time, delta) => { if (w.visible) { onFrame?.(); w.render(time, Math.min(delta / 1000, 0.05)); } };
  const move = (e) => w.touch(e.clientX, e.clientY);
  gsap.ticker.add(tick);
  area.addEventListener('pointermove', move, { passive: true });
  area.addEventListener('pointerdown', move, { passive: true });
  return () => {
    gsap.ticker.remove(tick);
    area.removeEventListener('pointermove', move);
    area.removeEventListener('pointerdown', move);
    w.destroy();
  };
}

/* Hero: real photos, each washing into the next. */
root.classList.add('is-ready');
mm.add(MOTION, (ctx) => {
  const hero = $('.hero');
  if (!hero) return;
  const host = $('.hero__photos'), title = $('.hero__title'), figures = $$('img', host);
  let stop, surface, gone = false;
  SplitText.create(title, {
    type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'line',
    onSplit: (t) => gsap.from(t.lines, { yPercent: 105, duration: 1.1, stagger: 0.1, ease: 'power4.out' }),
  });
  gsap.from('.hero__lead, .hero__copy .wp-block-buttons', { y: 24, opacity: 0, duration: 0.9, delay: 0.45, stagger: 0.12, ease: 'power3.out' });
  gsap.from(host, { '--open': 0, duration: 1.5, ease: 'power4.inOut' });
  gsap.to(host, { yPercent: 9, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });

  const pause = document.createElement('button');
  water(host, figures).then((w) => {
    if (!w) return;
    if (gone) return w.destroy();
    surface = w;
    stop = animate(w, hero);
    if (figures.length < 2) return;
    ctx.add(() => {
      // The first photo is repeated at the end so the loop has no jump.
      w.textures.push(w.textures[0]);
      w.images = [...figures, figures[0]];
      w.resize();
      // Pausing during a change lets it finish, so a photo is never left half-washed.
      let playing = true, moving = false;
      const next = (delay) => gsap.to(w, {
        position: '+=1', duration: 2.6, delay, ease: 'power1.inOut',
        onStart: () => { moving = true; },
        onComplete: () => {
          moving = false;
          w.position = Math.round(w.position) % figures.length;
          if (playing) next(4.2);
        },
      });
      pause.type = 'button';
      pause.className = 'hero__pause';
      pause.textContent = 'Pause photos';
      pause.addEventListener('click', () => {
        playing = !playing;
        pause.textContent = playing ? 'Pause photos' : 'Play photos';
        if (moving) return;
        gsap.killTweensOf(w);
        if (playing) next(0.2);
      });
      next(3.4);
      hero.append(pause);
    });
  });
  return () => { gone = true; surface && gsap.killTweensOf(surface); stop?.(); pause.remove(); };
});

/* Intro: the fitness floor's angled edge levels out as it fills the screen. */
mm.add(MOTION, () => {
  if ($('.intro__photo')) {
    gsap.fromTo('.intro__photo', { clipPath: 'polygon(0% 22%, 100% 0%, 100% 100%, 0% 100%)' }, {
      clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', ease: 'none',
      scrollTrigger: { trigger: '.intro__photo', start: 'top 92%', end: 'top 8%', scrub: 0.4 },
    });
    gsap.fromTo('.intro__photo img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.intro__photo', start: 'top bottom', end: 'bottom 40%', scrub: 0.4 } });
  }

  $$('.landing h2').forEach((el) => SplitText.create(el, {
    type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'line',
    onSplit: (t) => gsap.from(t.lines, { yPercent: 105, duration: 0.95, stagger: 0.09, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } }),
  }));
});

/* Classes: one body of water, five practices. */
const LOOK = [
  { bg: '#02809D', ink: '#FFFFFF' },
  { bg: '#904199', ink: '#FFFFFF' },
  { bg: '#BB2253', ink: '#FFFFFF' },
  { bg: '#4D104A', ink: '#FFFFFF' },
  { bg: '#C7B4E2', ink: '#4D104A' },
];

mm.add(`${MOTION} and (min-height: 520px)`, () => {
  const stage = $('.classes__stage');
  if (!stage) return;
  const panels = $$('.class-panel', stage);
  let stop, gone = false;
  stage.classList.add('is-pinned');

  const tabs = document.createElement('nav');
  tabs.className = 'class-tabs';
  tabs.setAttribute('aria-label', 'Class types');
  const buttons = panels.map((panel) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = $('h3', panel).textContent;
    tabs.append(b);
    return b;
  });
  stage.append(tabs);

  const look = { ...LOOK[0] }, photo = { position: 0 };
  const paint = () => {
    stage.style.setProperty('--stage', look.bg);
    stage.style.setProperty('--stage-ink', look.ink);
  };
  paint();
  const STEP = 1.5;
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: stage, start: 'top top', end: () => `+=${innerHeight * 4.6}`, pin: true, scrub: 0.5, invalidateOnRefresh: true,
      onUpdate: () => mark(),
    },
    onUpdate: paint,
  });
  gsap.set(panels.slice(1), { autoAlpha: 0 });
  panels.forEach((panel, i) => {
    if (!i) return;
    // Explicit from-values: a refresh part-way down the page must not re-record them.
    const at = i * STEP - 1, prev = panels[i - 1];
    tl.fromTo(look, { ...LOOK[i - 1] }, { ...LOOK[i], duration: 1, ease: 'none', immediateRender: false }, at)
      .fromTo($$('.class-panel__copy > *', prev), { y: 0, opacity: 1 }, { y: -50, opacity: 0, duration: 0.35, stagger: 0.04, ease: 'power2.in', immediateRender: false }, at)
      .set(prev, { zIndex: 0 }, at)
      .set(panel, { zIndex: 1, autoAlpha: 1 }, at + 0.02)
      .fromTo($('.class-panel__photo', panel), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8 }, at + 0.1)
      .fromTo($('.class-panel__photo img', panel), { yPercent: 14, scale: 1.15 }, { yPercent: 0, scale: 1, duration: 0.9 }, at + 0.1)
      .fromTo($$('.class-panel__copy > *', panel), { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.07, ease: 'power3.out' }, at + 0.5)
      .set(prev, { autoAlpha: 0 }, at + 1);
  });
  tl.to({}, { duration: 0.5 });

  let current = -1;
  function mark() {
    const i = gsap.utils.clamp(0, panels.length - 1, Math.floor((tl.scrollTrigger.progress * tl.duration() + 0.5) / STEP));
    if (i === current) return;
    current = i;
    // Played through rather than scrubbed, so scrolling can't stop part-way across a face.
    gsap.to(photo, { position: i, duration: 1.1, ease: 'power2.inOut', overwrite: true });
    buttons.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    buttons[i].parentElement.scrollTo({ left: buttons[i].offsetLeft - 24, behavior: 'smooth' });
  }
  mark();
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const st = tl.scrollTrigger, time = i ? i * STEP + 0.2 : 0;
    scrollTo({ top: st.start + ((st.end - st.start) * time) / tl.duration(), behavior: 'smooth' });
  }));

  const surface = document.createElement('div');
  surface.className = 'class-water';
  stage.prepend(surface);
  water(surface, panels.map((panel) => $('.class-panel__photo img', panel))).then((w) => {
    if (!w) return;
    if (gone) return w.destroy();
    stage.classList.add('is-water');
    stop = animate(w, stage, () => { w.position = photo.position; });
  });
  return () => { gone = true; stop?.(); surface.remove(); tabs.remove(); stage.classList.remove('is-pinned', 'is-water'); };
});

/* Membership: amenities ink in as they are read. */
mm.add(MOTION, () => {
  $$('.membership__list li').forEach((li) => gsap.fromTo(li, { '--ink-in': '0%' }, {
    '--ink-in': '100%', ease: 'none', scrollTrigger: { trigger: li, start: 'top 82%', end: 'top 52%', scrub: 0.3 },
  }));
  $$('.way__photo img').forEach((el) => gsap.fromTo(el, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.ways__panels', start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.visit__photo img, .join__photo img, .service__photo img').forEach((el) => gsap.fromTo(el, { yPercent: -6 }, {
    yPercent: 6, ease: 'none', scrollTrigger: { trigger: el.closest('figure'), start: 'top bottom', end: 'bottom top', scrub: true },
  }));
  if ($('.reviews')) gsap.from('.reviews .wp-block-quote', { x: 120, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: '.reviews__track', start: 'top 80%', once: true } });
});

/* Alt: class index. Pointing at or tabbing to a class washes its photo in. */
mm.add('(min-width: 900px)', () => {
  const list = $('.class-index__list');
  if (!list) return;
  const rows = $$('.class-row', list), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  let stop, surface, shown = 0, wanted = 0, busy = false, gone = false;
  const wash = () => {
    if (!surface || busy || shown === wanted) return;
    busy = true;
    surface.pair = [shown, wanted];
    // Always finishes, then moves on to the latest choice, so quick pointing never jumps.
    gsap.fromTo(surface, { mix: 0 }, { mix: 1, duration: 0.8, ease: 'power2.inOut', onComplete: () => { busy = false; shown = surface.pair[1]; wash(); } });
  };
  const pick = (i) => {
    wanted = i;
    rows.forEach((row, k) => row.classList.toggle('is-active', k === i));
    wash();
  };
  rows.forEach((row, i) => ['pointerenter', 'focusin'].forEach((type) => row.addEventListener(type, () => pick(i), { signal: events.signal })));
  pick(0);
  const host = document.createElement('div');
  host.className = 'class-index__water';
  if (!still) {
    list.append(host);
    water(host, rows.map((row) => $('img', row))).then((w) => {
      if (!w) return;
      if (gone) return w.destroy();
      surface = w;
      stop = animate(w, host);
      wash();
    });
  }
  return () => {
    gone = true;
    events.abort();
    if (surface) gsap.killTweensOf(surface);
    stop?.();
    host.remove();
    rows.forEach((row) => row.classList.remove('is-active'));
  };
});

/* Alt: one review at a time, chosen by name. */
{
  const box = $('.voices__quotes');
  if (box) {
    const quotes = $$('.wp-block-quote', box), names = document.createElement('div');
    names.className = 'voices__names';
    names.setAttribute('role', 'group');
    names.setAttribute('aria-label', 'Choose a review');
    const show = (i) => {
      quotes.forEach((q, k) => q.classList.toggle('is-shown', k === i));
      [...names.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    };
    quotes.forEach((q, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = $('cite', q).textContent;
      b.addEventListener('click', () => show(i));
      names.append(b);
    });
    box.classList.add('is-single');
    box.after(names);
    show(0);
  }
}

/* Alt: numbers count up once, and amenity groups arrive together. */
mm.add(MOTION, () => {
  $$('.about__facts strong').forEach((el) => {
    const [, end, tail] = el.textContent.match(/^(\d+)(.*)$/) ?? [];
    if (!end) return;
    const n = { v: 0 };
    gsap.to(n, { v: +end, duration: 1.3, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(n.v) + tail; }, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
  if ($('.amenities')) gsap.from('.amenity', { y: 50, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.amenities__groups', start: 'top 82%', once: true } });
});

/* Lazy photos keep the first load light; fetch the rest once idle so none arrive blank. */
addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; }), 1200));

document.fonts?.ready.then(() => ScrollTrigger.refresh());
