# UPMC Wellness Center landing page

A WordPress block theme (full site editing, core Gutenberg blocks only) that also builds to a static page for GitHub Pages. The block markup in the theme is the single source, so what is approved on Pages is what WordPress renders.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install build tools |
| `npm run dev` | Static preview at http://localhost:4173, rebuilt on save (reload the browser) |
| `npm run build` | Build theme scripts and `dist/` |
| `npm run wp` | Run the theme in a local WordPress at http://localhost:9400 (run `npm run build` first) |

Every push to `main` deploys `dist/` to Pages. The preview is marked `noindex` so it does not compete with the live site.

## Five homepages

| Page | Preview | Template | Patterns |
| --- | --- | --- | --- |
| Homepage | `/` | `front-page.html` | no prefix |
| Homepage alt | `/homepage-alt.html` | `homepage-alt.html` | `day-` prefix |
| Homepage alt 2 | `/homepage-alt-2.html` | `homepage-alt-2.html` | `say-` prefix |
| Homepage alt 3 | `/homepage-alt-3.html` | `homepage-alt-3.html` | `tour-` prefix |
| Homepage alt 4 | `/homepage-alt-4.html` | `homepage-alt-4.html` | `first-` prefix |

Homepage alt tells one day at the Center, 5:00 am to 9:00 pm. It has its own `day.css` and `src/day.js`. Homepage alt 2 is a sentence visitors complete ("I want to swim with my kids"), with `say.css`, `src/say.js` and `src/ink.js`. Its choices are read from the lists in the `say-wants` and `say-membership` patterns and the hours table, so edit those to change the options. The header and footer content is shared, so editing the navigation changes every page. In WordPress, give any page the "Homepage alt" or "Homepage alt 2" template.

## Where things live

- `theme/upmc-wellness/patterns/`: one pattern per page section. Edit copy and images here.
- `theme/upmc-wellness/templates/`, `parts/`: block templates, header and footer.
- `theme/upmc-wellness/theme.json`: brand colors and fonts.
- `theme/upmc-wellness/assets/css/main.css`: all styles.
- `src/`: scripts. `water.js` is the Three.js photo effect, `main.js` the GSAP timelines, `site.js` the header and opening hours.
- `scripts/build.mjs`: bundles scripts and renders both homepage templates to static HTML. It supports static core blocks plus navigation, patterns and template parts; another dynamic block needs a renderer there.

## Behavior to know about

- "Open now" and the highlighted row read the hours table in the Visit section, in Eastern time. Change the table and both follow. Holiday hours are in `holiday()` in `src/site.js`.
- The water effect uses the photos already in the Hero and Classes blocks, so replacing an image in the editor is enough. Add the class `focus-left` or `focus-right` to an image to control cropping. If photos are served from another domain (a CDN), it must allow cross-origin requests; otherwise the plain photos show.
- With reduced motion on, or without WebGL or JavaScript, the classes are plain stacked panels and all content is visible.

## Moving to WordPress

1. Run `npm run build`, then zip `theme/upmc-wellness` (the generated `assets/build` folder is not in git and must be included).
2. Upload it under Appearance > Themes and activate it. The front-page template applies to the home page automatically.
3. Edit sections in Appearance > Editor. Animations hook onto class names such as `hero` and `classes__stage`, so keep a block's Additional CSS class when editing it.
4. Links point at the current wrcameronwellness.org URLs. Update any whose address changes.

Requires WordPress 6.6 or later.
