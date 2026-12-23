import './site.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { labyrinthPath, resample } from './shapes.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const mm = gsap.matchMedia();
const MOTION = '(prefers-reduced-motion: no-preference)';

/** Three.js is loaded on its own so the page never waits for it. */
const three = import('./sculpture.js');
async function sculpture(host, state) {
  try {
    const { Sculpture } = await three;
    return new Sculpture(host, state);
  } catch (error) {
    console.warn('3D line unavailable', error);
    return null;
  }
}

function animate(s, onFrame) {
  const tick = (time, delta) => { if (s.visible) { onFrame?.(delta / 1000); s.render(time, Math.min(delta / 1000, 0.05)); } };
  const move = (e) => { s.pointer.x = (e.clientX / innerWidth) * 2 - 1; s.pointer.y = (e.clientY / innerHeight) * 2 - 1; };
  gsap.ticker.add(tick);
  addEventListener('pointermove', move, { passive: true });
  return () => { gsap.ticker.remove(tick); removeEventListener('pointermove', move); s.destroy(); };
}

/* Hero: the labyrinth draws itself, then a light keeps walking it. */
const heroPose = (wide) => (wide
  ? { x: 0.37, y: -0.03, size: 1.12, rx: -0.92, ry: 0, rz: 0.5 }
  : { x: 0.1, y: -0.24, size: 1.25, rx: -0.95, ry: 0, rz: 0.4 });

mm.add({ motion: MOTION, still: '(prefers-reduced-motion: reduce)', wide: '(min-width: 900px)' }, (ctx) => {
  const { motion, wide } = ctx.conditions;
  const hero = $('.hero');
  if (!hero) return;
  let stop, gone = false;
  if (motion) {
    const title = $('.hero__title');
    SplitText.create(title, {
      type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'line',
      onSplit: (t) => gsap.from(t.lines, { yPercent: 105, duration: 1.1, stagger: 0.1, ease: 'power4.out' }),
    });
    gsap.from('.hero__lead, .hero .wp-block-buttons', { y: 24, opacity: 0, duration: 0.9, delay: 0.45, stagger: 0.12, ease: 'power3.out' });
  }
  root.classList.add('is-ready');
  sculpture(hero, { ...heroPose(wide), base: '#B07ABF', shade: '#350832', draw: motion ? 0 : 1, pulse: motion ? 0 : 0.62 }).then((s) => {
    if (!s) return;
    if (gone) return s.destroy();
    if (!motion) { stop = () => s.destroy(); s.render(0, 0); return; }
    ctx.add(() => {
      gsap.to(s.state, { draw: 1, duration: 3.4, ease: 'power2.inOut' });
      gsap.fromTo(s.state, { pulse: 0 }, { pulse: 1.45, duration: 17, ease: 'none', repeat: -1 });
      gsap.to(s.state, { rx: -0.25, rz: 1.25, size: '*=1.12', ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
    });
    stop = animate(s);
  });
  return () => { gone = true; stop?.(); };
});

/* Intro: the fitness floor opens from an angled slit to the full width. */
mm.add(MOTION, () => {
  gsap.fromTo('.intro__photo', { clipPath: 'polygon(6% 14%, 94% 0%, 94% 100%, 6% 100%)' }, {
    clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', ease: 'none',
    scrollTrigger: { trigger: '.intro__photo', start: 'top 92%', end: 'top 8%', scrub: 0.4 },
  });
  gsap.fromTo('.intro__photo img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.intro__photo', start: 'top bottom', end: 'bottom 40%', scrub: 0.4 } });

  $$('.landing h2').forEach((el) => SplitText.create(el, {
    type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'line',
    onSplit: (t) => gsap.from(t.lines, { yPercent: 105, duration: 0.95, stagger: 0.09, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } }),
  }));
});

/* Classes: one line, five practices. */
const LOOK = [
  { bg: '#02809D', ink: '#FFFFFF', base: '#E4F6FA', shade: '#015266', rx: -1.0, ry: 0.15, rz: 0.22, size: 0.84, y: 0.15 },
  { bg: '#904199', ink: '#FFFFFF', base: '#F1E4F6', shade: '#4D104A', rx: 0.25, ry: 0.55, rz: 0.42, size: 0.8, y: 0.11 },
  { bg: '#BB2253', ink: '#FFFFFF', base: '#FFE3EB', shade: '#6E0C2B', rx: 0.1, ry: -0.6, rz: 0, size: 0.84 },
  { bg: '#4D104A', ink: '#FFFFFF', base: '#D9C6EE', shade: '#2B0529', rx: 0.35, ry: 0.5, rz: -0.55, size: 0.84 },
  { bg: '#C7B4E2', ink: '#4D104A', base: '#7A2C83', shade: '#3A0A38', rx: -0.85, ry: 0, rz: 0.2, size: 0.9 },
];

mm.add({ motion: `${MOTION} and (min-height: 520px)`, wide: '(min-width: 900px)' }, (ctx) => {
  const { motion, wide } = ctx.conditions;
  const stage = $('.classes__stage');
  if (!motion || !stage) return;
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

  const pose = (i) => ({ ...LOOK[i], x: wide ? 0.11 : 0.14, y: wide ? LOOK[i].y ?? 0.03 : 0.1, size: LOOK[i].size * (wide ? 0.92 : 0.86) });
  const line = { ...pose(0), morph: 1 };
  const paint = () => {
    stage.style.setProperty('--stage', line.bg);
    stage.style.setProperty('--stage-ink', line.ink);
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
    tl.fromTo(line, { ...pose(i - 1), morph: i }, { ...pose(i), morph: i + 1, duration: 1, ease: 'none', immediateRender: false }, at)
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
    buttons.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    buttons[i].parentElement.scrollTo({ left: buttons[i].offsetLeft - 24, behavior: 'smooth' });
  }
  mark();
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const st = tl.scrollTrigger, time = i ? i * STEP + 0.2 : 0;
    scrollTo({ top: st.start + ((st.end - st.start) * time) / tl.duration(), behavior: 'smooth' });
  }));

  sculpture(stage, line).then((s) => {
    if (!s) return;
    if (gone) return s.destroy();
    let pulse = 0;
    stop = animate(s, (dt) => {
      pulse = (pulse + dt * 0.16) % 1.5;
      Object.assign(s.state, line, { pulse });
    });
  });
  return () => { gone = true; stop?.(); tabs.remove(); stage.classList.remove('is-pinned'); };
});

/* Membership: amenities ink in as they are read. */
mm.add(MOTION, () => {
  $$('.membership__list li').forEach((li) => gsap.fromTo(li, { '--ink-in': '0%' }, {
    '--ink-in': '100%', ease: 'none', scrollTrigger: { trigger: li, start: 'top 82%', end: 'top 52%', scrub: 0.3 },
  }));
  $$('.way__photo img').forEach((el) => gsap.fromTo(el, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.ways__panels', start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.fromTo('.visit__photo img', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.visit', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.reviews .wp-block-quote', { x: 120, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: '.reviews__track', start: 'top 80%', once: true } });
});

/* Join: the walk ends at the centre. */
{
  const join = $('.join');
  if (join) {
    const pts = resample(labyrinthPath(100), 900);
    const d = `M${pts.map(([x, y]) => `${x.toFixed(1)} ${(-y).toFixed(1)}`).join('L')}`;
    join.insertAdjacentHTML('afterbegin', `<svg class="join__labyrinth" viewBox="-112 -112 224 244" aria-hidden="true"><path class="join__track" d="${d}"/><path class="join__walked" d="${d}" pathLength="1"/><circle class="join__walker" r="6" cx="0" cy="0"/></svg>`);
    mm.add(MOTION, () => {
      const walk = { t: 0 }, dot = $('.join__walker'), path = $('.join__walked');
      const place = () => {
        const [x, y] = pts[Math.round(walk.t * (pts.length - 1))];
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', -y);
        path.style.strokeDashoffset = 1 - walk.t;
      };
      place();
      gsap.to(walk, { t: 1, ease: 'none', onUpdate: place, scrollTrigger: { trigger: join, start: 'top 75%', end: 'bottom bottom', scrub: 0.8 } });
    });
  }
}

document.fonts?.ready.then(() => ScrollTrigger.refresh());
