// Builds the theme's scripts, then renders every homepage template to dist/ for GitHub Pages.
// The theme's block markup is the only source: never edit dist/ by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import sharp from 'sharp';

const THEME = 'theme/upmc-wellness';
const DIST = 'dist';
const serve = process.argv.includes('--serve');
const read = (f) => fs.readFileSync(path.join(THEME, f), 'utf8');

const scripts = {
  entryPoints: ['src/main.js', 'src/day.js', 'src/say.js', 'src/tour.js', 'src/first.js', 'src/site.js'],
  bundle: true, minify: !serve, format: 'esm', splitting: true, target: 'es2022',
  outdir: `${THEME}/assets/build`, chunkNames: 'chunk-[hash]', legalComments: 'none',
};

function expand(html) {
  return html
    .replace(/<!-- wp:template-part (\{.*?\}) \/-->/g, (_, j) => {
      const { slug, tagName = 'div', className = '' } = JSON.parse(j);
      return `<${tagName} class="wp-block-template-part ${className}">${expand(read(`parts/${slug}.html`))}</${tagName}>`;
    })
    .replace(/<!-- wp:pattern (\{.*?\}) \/-->/g, (_, j) => {
      const php = read(`patterns/${JSON.parse(j).slug.split('/')[1]}.php`);
      return expand(php.slice(php.indexOf('?>') + 2).trim());
    });
}

// The navigation block is the only server-rendered block on the landing page.
function navigation(html) {
  return html.replace(/<!-- wp:navigation (\{.*?\}) -->([\s\S]*?)<!-- \/wp:navigation -->/g, (_, j, inner) => {
    const { className, ariaLabel } = JSON.parse(j);
    const items = [...inner.matchAll(/<!-- wp:navigation-link (\{.*?\}) \/-->/g)].map(([, l]) => {
      const { label, url } = JSON.parse(l);
      return `<li class="wp-block-navigation-item wp-block-navigation-link"><a class="wp-block-navigation-item__content" href="${url}"><span class="wp-block-navigation-item__label">${label}</span></a></li>`;
    });
    return `<nav class="${className} wp-block-navigation" aria-label="${ariaLabel}"><ul class="wp-block-navigation__container">${items.join('')}</ul></nav>`;
  });
}

async function images(html) {
  html = html.replace(/<\?php echo esc_url\( get_theme_file_uri\( '(.+?)' \) \); \?>/g, '$1');
  let n = 0;
  for (const [tag, src] of [...html.matchAll(/<img src="([^"]+)"[^>]*>/g)]) {
    const { width, height } = await sharp(path.join(THEME, src)).metadata();
    const lazy = src.endsWith('.svg') || n++ === 0 ? '' : ' loading="lazy"';
    html = html.replace(tag, () => tag.replace('<img', `<img width="${width}" height="${height}"${lazy} decoding="async"`));
  }
  return html;
}

// WordPress prints these from theme.json; the static page needs its own copy.
function themeCss() {
  const { settings, styles } = JSON.parse(read('theme.json'));
  const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const { fontFamilies } = settings.typography;
  const faces = fontFamilies.flatMap((f) => f.fontFace).map(({ src, ...f }) =>
    `@font-face{${Object.entries({ ...f, fontFamily: `"${f.fontFamily}"` }).map(([k, v]) => `${kebab(k)}:${v}`).join(';')};font-display:swap;src:url("${src[0].replace('file:./', '')}") format("woff2")}`);
  const vars = [
    ...settings.color.palette.map((c) => `--wp--preset--color--${c.slug}:${c.color}`),
    ...fontFamilies.map((f) => `--wp--preset--font-family--${f.slug}:${f.fontFamily}`),
  ];
  return `${faces.join('\n')}\n:root{${vars.join(';')}}\nbody{margin:0;background:${styles.color.background};color:${styles.color.text};font-family:${styles.typography.fontFamily};font-size:${styles.typography.fontSize};line-height:${styles.typography.lineHeight}}`;
}

async function pages() {
  // While serving, files are overwritten in place: Windows can refuse to remove a folder in use.
  if (!serve) fs.rmSync(DIST, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.cpSync(`${THEME}/assets`, `${DIST}/assets`, { recursive: true });
  fs.writeFileSync(`${DIST}/.nojekyll`, '');
  fs.writeFileSync(`${DIST}/robots.txt`, 'User-agent: *\nDisallow: /\n');
  await page('front-page', 'index', 'UPMC Wellness Center', { bodyClass: 'has-hero', script: 'main', css: ['main'] });
  await page('homepage-alt', 'homepage-alt', 'UPMC Wellness Center (homepage alt)', { bodyClass: 'is-day', script: 'day', css: ['main', 'day'] });
  await page('homepage-alt-2', 'homepage-alt-2', 'UPMC Wellness Center (homepage alt 2)', { bodyClass: 'is-say', script: 'say', css: ['main', 'say'] });
  await page('homepage-alt-3', 'homepage-alt-3', 'UPMC Wellness Center (homepage alt 3)', { bodyClass: 'is-tour', script: 'tour', css: ['main', 'tour'] });
  await page('homepage-alt-4', 'homepage-alt-4', 'UPMC Wellness Center (homepage alt 4)', { bodyClass: 'is-first', script: 'first', css: ['main', 'first'] });
}

async function page(template, file, title, { bodyClass, script, css }) {
  let body = await images(navigation(expand(read(`templates/${template}.html`))));
  body = body.replace(/<!-- \/?wp:[\s\S]*?-->\n?/g, '').replaceAll('href="/"', 'href="./"');
  if (/<\?php|<!-- wp:/.test(body)) throw new Error('Unrendered block or PHP left in the static page');
  fs.writeFileSync(`${DIST}/${file}.html`, `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="The UPMC Wellness Center in Washington, PA, offers fitness, nutrition, group exercise, yoga, swimming, family programs, coaching and spa.">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#4D104A">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/montserrat-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.classList.add('js')</script>
<style>${themeCss()}</style>
${css.map((c) => `<link rel="stylesheet" href="assets/css/${c}.css">`).join('\n')}
<script type="module" src="assets/build/${script}.js"></script>
</head>
<body class="${bodyClass}">
<a class="skip-link" href="#main">Skip to content</a>
${body.replace('<main ', '<main id="main" ')}
</body>
</html>
`);
}

fs.rmSync(`${THEME}/assets/build`, { recursive: true, force: true });
await esbuild.build(scripts);
await pages();
console.log('Built dist/');

if (serve) {
  const jsWatch = await esbuild.context({ ...scripts, plugins: [{ name: 'page', setup: (b) => b.onEnd(() => pages()) }] });
  await jsWatch.watch();
  let t;
  fs.watch(THEME, { recursive: true }, (_, f) => {
    if (f && !f.includes('build')) { clearTimeout(t); t = setTimeout(() => pages().then(() => console.log('Rebuilt'), console.error), 80); }
  });
  const { port } = await (await esbuild.context({})).serve({ servedir: DIST, port: Number(process.env.PORT) || 4173 });
  console.log(`http://localhost:${port}`);
}
