// Header behaviour and opening hours: used on every page.
const TZ = 'America/New_York';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const minutes = (text) => {
  const m = text.trim().match(/^(\d+):(\d+)\s*([ap])m$/i);
  return m && ((+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)) * 60 + +m[2];
};
const label = (min) => `${min / 60 > 12.99 ? Math.floor(min / 60) - 12 : Math.floor(min / 60) || 12}${min % 60 ? `:${String(min % 60).padStart(2, '0')}` : ''} ${min >= 720 ? 'pm' : 'am'}`;

function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}

/** Published holiday hours: null means closed, undefined means a regular day. */
export function holiday({ y, m, d, dow }) {
  const [em, ed] = easter(y);
  if ((m === 12 && d === 25) || (m === em && d === ed)) return null;
  if (m === 12 && (d === 24 || d === 31)) return [420, 900];
  const short = (m === 1 && d === 1) || (m === 7 && d === 4) || (m === 5 && dow === 1 && d > 24)
    || (m === 9 && dow === 1 && d < 8) || (m === 11 && dow === 4 && d > 21 && d < 29);
  return short ? [420, 780] : undefined;
}

export function centerTime(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map((x) => [x.type, +x.value]));
  return { y: p.year, m: p.month, d: p.day, dow: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(), min: p.hour * 60 + p.minute };
}

export function status(now, week) {
  const special = holiday(now);
  const today = special === undefined ? week[now.dow] : special;
  if (!today) return { open: false, text: 'Closed today' };
  if (now.min < today[0]) return { open: false, text: `Opens today at ${label(today[0])}` };
  if (now.min < today[1]) return { open: true, text: `Open now until ${label(today[1])}` };
  return { open: false, text: 'Closed for the day' };
}

function hours() {
  const rows = [...document.querySelectorAll('.hours tbody tr')];
  if (!rows.length) return;
  const week = {};
  rows.forEach((row) => {
    const [day, center] = [...row.cells].map((c) => c.textContent.trim());
    const range = center.split(/[–-]/).map(minutes);
    week[DAYS.indexOf(day)] = range.length === 2 && range.every((v) => v !== null) ? range : null;
  });
  const link = document.querySelector('.open-status a');
  const update = () => {
    const now = centerTime();
    rows.forEach((row) => row.classList.toggle('is-today', row.cells[0].textContent.trim() === DAYS[now.dow]));
    const s = status(now, week);
    if (link) { link.textContent = s.text; link.parentElement.classList.toggle('is-open', s.open); }
  };
  update();
  setInterval(update, 60000);
}

function header() {
  const bar = document.querySelector('.site-header'), nav = bar?.querySelector('.masthead__nav');
  if (!nav) return;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'menu-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', (nav.id ||= 'primary-menu'));
  toggle.innerHTML = '<span class="menu-toggle__label">Menu</span><i></i>';
  nav.before(toggle);
  const set = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.firstChild.textContent = open ? 'Close' : 'Menu';
    document.documentElement.classList.toggle('menu-open', open);
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { set(false); toggle.focus(); } });
  matchMedia('(min-width: 1100px)').addEventListener('change', () => set(false));

  let last = scrollY;
  const onScroll = () => {
    const y = scrollY;
    bar.classList.toggle('is-solid', y > 40);
    if (Math.abs(y - last) > 6) { bar.classList.toggle('is-hidden', y > last && y > 300); last = y; }
  };
  addEventListener('scroll', onScroll, { passive: true });
  bar.addEventListener('focusin', () => bar.classList.remove('is-hidden'));
  onScroll();
}

if (typeof document !== 'undefined') { header(); hours(); }
