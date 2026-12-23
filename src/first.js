// Homepage alt 4: your first 30 days. Pick a day to see what's on that day.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './site.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const cal = $('.first-cal'), panel = $('.first-panel');
if (cal && panel) {
  const days = $$('.first-day', cal), cards = $$('.first-card', panel), label = $('.first-panel__day', panel);

  const show = (day) => {
    days.forEach((d) => d.setAttribute('aria-pressed', String(d === day)));
    cards.forEach((c) => c.classList.toggle('is-on', c.dataset.cat === day.dataset.cat));
    label.textContent = `Day ${day.dataset.day}: ${day.dataset.name}`;
  };
  days.forEach((d) => d.addEventListener('click', () => show(d)));
  show(days[0]);

  // Days fill in as the calendar comes into view.
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    gsap.from(days, {
      scale: 0.4, opacity: 0, duration: 0.5, ease: 'back.out(2)', stagger: { each: 0.02, from: 'start' },
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: cal, start: 'top 80%', once: true },
    });
  });
}

addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; }), 1000));
document.fonts?.ready.then(() => ScrollTrigger.refresh());
