// Homepage alt 3: a walk through the Center. Scrolling moves a visitor round the plan, and each room opens its stop.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './site.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const stage = $('.tour__stage'), plan = $('.tour-plan');
if (stage && plan) {
  const route = $('.tour-plan__route', plan), walked = $('.tour-plan__walked', plan), dot = $('.tour-plan__dot', plan);
  const stations = $$('.tour-plan__stop', plan), rooms = $$('.tour-plan__room', plan), stops = $$('.tour-stop', stage);

  // The route runs straight between the stations, in the order they appear in the markup.
  const pts = stations.map((c) => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  route.setAttribute('d', d);
  walked.setAttribute('d', d);

  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum.at(-1);
  const reach = cum.map((c) => c / total);

  // Where the visitor is at a fraction of the whole route.
  const at = (f) => {
    const dist = Math.min(Math.max(f, 0), 1) * total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < dist) i++;
    const t = (dist - cum[i - 1]) / (cum[i] - cum[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };

  let current = -1;
  const show = (p) => {
    const [x, y] = at(p);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    walked.style.strokeDashoffset = `${1 - p}`;
    const cur = reach.reduce((k, r, i) => (p >= r - 0.002 ? i : k), 0);
    if (cur === current) return;
    current = cur;
    rooms.forEach((r, k) => { r.classList.toggle('is-visited', k < cur); r.classList.toggle('is-current', k === cur); });
    stations.forEach((s, k) => s.classList.toggle('is-visited', k <= cur));
    stops.forEach((s, k) => { const on = k === cur; s.classList.toggle('is-on', on); s.inert = !on; });
  };

  gsap.matchMedia().add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
    stage.classList.add('is-live');
    plan.classList.add('is-live');
    show(0);
    const trigger = ScrollTrigger.create({
      trigger: stage, start: 'top top', end: () => `+=${innerHeight * (stops.length - 1)}`,
      pin: true, scrub: 0.5, invalidateOnRefresh: true,
      onUpdate: (self) => show(self.progress),
    });
    return () => {
      trigger.kill();
      current = -1;
      stage.classList.remove('is-live');
      plan.classList.remove('is-live');
      stops.forEach((s) => { s.classList.remove('is-on'); s.inert = false; });
      rooms.forEach((r) => r.classList.remove('is-visited', 'is-current'));
      stations.forEach((s) => s.classList.remove('is-visited'));
    };
  });
}

addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; }), 1000));
document.fonts?.ready.then(() => ScrollTrigger.refresh());
