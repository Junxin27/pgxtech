// Builds the static site into ./public from the client document and config.json.
// All page copy comes from content/document-v2.json (extracted from the V2.0 Word file).
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'public');
const doc = JSON.parse(readFileSync(join(root, 'content/document-v2.json'), 'utf8'));
const cfg = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'));

// Agreed departures from the document, listed in config.json. The document file itself stays untouched.
for (const { section, from, to } of cfg.wordingChanges) {
  if (!doc[section].text.some(t => t.includes(from))) throw new Error(`Wording change for ${section} no longer matches the document`);
  doc[section].text = doc[section].text.map(t => t.replace(from, to));
}

/* ---------- document text ---------- */

// Values the client has approved for the bracketed blanks. Anything left null stays
// on the page exactly as written in the document, highlighted.
export const blanks = [
  ['[privacy email/telephone]; [DPO contact, if applicable]', cfg.email],
  ['[date]', cfg.effectiveDate],
  ['[support email/form]', cfg.email],
  ['[support email]', cfg.email],
  ['[support/security contact]', cfg.email],
  ['[support channel]', cfg.email],
  ['[escalation channel]', cfg.email],
  ['[privacy/support email]', cfg.email],
  ['[designated app/platform name]', cfg.platformName],
];
export const fill = s => blanks.reduce((t, [k, v]) => (v ? t.replaceAll(k, v) : t), s);

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mail = `mailto:${cfg.email}`;
const row = id => { if (!doc[id]) throw new Error(`Section ${id} is not in the document`); return doc[id]; };
const text = (id, i = 0) => fill(row(id).text[i]);
const rich = s => esc(s)
  .replaceAll(cfg.email, `<a href="${mail}">${cfg.email}</a>`)
  .replace(/\[[^\]]+\]/g, m => `<mark>${m}</mark>`);
const p = (id, i = 0, cls = '') => `<p${cls ? ` class="${cls}"` : ''}>${rich(text(id, i))}</p>`;
const section = id => esc(row(id).section);
const title = id => esc(row(id).title);

/* ---------- shared parts ---------- */

// The top tabs. Each one scrolls to its section on the main page. The document (9.1) lists five;
// Vision and Mission and Our Strategy and Approach were added so every main section has a tab.
const tabs = [
  ['home', 'Home'],
  ['about-us', 'About Us'],
  ['vision-and-mission', section('3.1')],
  ['our-capabilities', 'Our Capabilities'],
  ['our-strategy-and-approach', section('5.0')],
  ['partnerships', 'Partnerships'],
  ['contact', 'Contact'],
].map(([id, name]) => `<li><a href="/#${id}">${name}</a></li>`).join('');
const policies = [1, 2, 3, 4, 5, 6].map(n => ({ id: `10.${n}`, name: row(`10.${n}`).title, path: row(`10.${n}`).text[0] }));
const policyLinks = here => policies
  .map(x => `<li><a href="${x.path}"${x.path === here ? ' aria-current="page"' : ''}>${esc(x.name)}</a></li>`).join('');
const [company, ...details] = row('7.1').text.map(fill);

const page = (path, name, description, main) => {
  const full = path === '/' ? `PGX Tech | ${text('1.1')}` : `${name} | PGX Tech`;
  const canonical = cfg.liveDomain ? `\n<link rel="canonical" href="https://${cfg.liveDomain}${path}">` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">${canonical}
<link rel="icon" href="/images/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<script src="/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="/#home"><img src="/images/logo.svg" alt="" width="39" height="44">PGX Tech</a>
  <nav aria-label="Main"><ul>${tabs}</ul></nav>
  <details class="menu"><summary>Menu</summary><nav aria-label="Main menu"><ul>${tabs}</ul></nav></details>
</header>
<main id="main">
${main}
</main>
<footer id="contact" data-tab="contact">
  <div class="in">
    <div class="panel">
      <section>
        <h2>${section('7.1')}</h2>
        <h3>${title('7.1')}</h3>
        <address><strong>${esc(company)}</strong><br>${details.map(rich).join('<br>')}</address>
        <a class="btn" href="${mail}">Contact Us</a>
      </section>
      <nav id="website-policies" aria-labelledby="policies-title">
        <h2 id="policies-title">${section('10.1')}</h2>
        <ul>${policyLinks(path)}</ul>
      </nav>
    </div>
    <section class="fine" id="website-disclaimer">
      <h2>${section('8.1')}</h2>
      <h3>${title('8.1')}</h3>
      <div>
        ${row('8.1').text.map((_, i) => p('8.1', i)).join('\n        ')}
      </div>
    </section>
    <p class="legal">${esc(text('9.4'))}</p>
  </div>
</footer>
</body>
</html>
`;
};

const pageHead = (name, extra = '') => `<section class="head"><div class="in"><h1>${name}</h1>${extra}</div></section>`;

/* ---------- main page: sections 1 to 6, in document order (7, 8 and 10 are in the footer panel) ---------- */

// The tab with the same id is underlined while the section is on screen.
const band = (id, look, inner) => `<section class="band${look && ` ${look}`}" id="${id}" data-tab="${id}"><div class="in">
  ${inner}
</div></section>`;
const item = id => `<li><h3>${title(id)}</h3>${p(id)}</li>`;
const list = (look, items) => `<ul class="${look}">
${items.join('\n')}
</ul>`;
// Pictures for 4.1 to 4.9. 4.3, 4.5 and 4.6 were supplied by the client; the others come from Unsplash's free collection.
const shots = {
  '4.1': ['platform.webp', 'Program code on a laptop screen'],
  '4.2': ['metals.webp', 'Rows of fine gold bars'],
  '4.3': ['reserve.webp', 'A 100 gram gold bar resting on dark rock'],
  '4.4': ['vault.webp', 'Rows of locked, numbered brass deposit boxes'],
  '4.5': ['trading.webp', 'A gold coin held in white gloves during inspection'],
  '4.6': ['payment.webp', 'A hand holding a phone with the logo on its screen'],
  '4.7': ['traceability.webp', 'A small box being read by a barcode scanner'],
  '4.8': ['shariah.webp', 'Geometric tile pattern on the inside of a dome'],
  '4.9': ['operations.webp', 'Server racks with network cables'],
};
const shot = id => `<li><img src="/images/${shots[id][0]}" alt="${shots[id][1]}" width="1000" height="667" loading="lazy"><h3>${title(id)}</h3>${p(id)}</li>`;

const pages = {};

pages['/'] = page('/', 'Home', text('1.2'), [
  `<section class="hero" id="home" data-tab="home">
  <picture>
    <source media="(max-width: 700px)" srcset="/images/home-banner-small.webp" width="900" height="810">
    <img src="/images/home-banner.webp" alt="A 50 gram gold bar standing in a beam of light" width="2200" height="1257" fetchpriority="high">
  </picture>
  <div class="in"><div class="hero-text">
    <h1>${esc(text('1.1'))}</h1>
    ${p('1.2', 0, 'tag')}
    ${p('1.3', 0, 'lead')}
    <div class="acts"><a class="btn" href="#our-capabilities">Our Capabilities</a><a class="txt" href="${mail}">Contact Us</a></div>
  </div></div>
</section>`,

  band('about-us', '', `<div class="split stacker"><h2>${section('2.1')}</h2>
  ${list('cards', ['2.1', '2.2', '2.3'].map(item))}</div>`),

  band('vision-and-mission', 'dark', `<h2>${section('3.1')}</h2>
  <h3>${title('3.1')}</h3>
  ${p('3.1', 0, 'vision')}
  <h3>${title('3.2')}</h3>
  ${list('boxes', row('3.2').text.map(t => `<li>${rich(fill(t))}</li>`))}`),

  band('our-capabilities', 'plat', `<h2>${section('4.1')}</h2>
  ${list('shots', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => shot(`4.${n}`)))}`),

  band('our-strategy-and-approach', '', `<div class="tiles">
  <div class="intro"><h2>${section('5.0')}</h2>${p('5.0')}</div>
  ${list('', [1, 2, 3, 4, 5, 6, 7].map(n => item(`5.${n}`))).replace(' class=""', '')}
  </div>`),

  band('partnerships', 'slate', `<h2>${section('6.1')}</h2>
  ${p('6.1', 0, 'claim')}
  <div class="split"><h3>${title('6.1')}</h3>${p('6.1', 1, 'say')}</div>`),
].join('\n'));

/* ---------- policy pages ---------- */

const linkable = policies.filter(x => ['10.1', '10.2', '10.3'].includes(x.id));
const crossLink = (html, self) => linkable.filter(x => x.id !== self)
  .reduce((h, x) => h.replace(x.name, `<a href="${x.path}">${x.name}</a>`), html);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Section 10 asks for each policy as a standalone page linked from the footer.
for (const pol of policies) {
  const ids = Object.keys(doc).filter(k => k.startsWith(`${pol.id}.`)).sort((a, b) => a.split('.')[2] - b.split('.')[2]);
  const clauses = ids.map(id => `<li id="${slug(row(id).title)}"><h2>${title(id)}</h2>${row(id).text.map(t => `<p>${crossLink(rich(fill(t)), pol.id)}</p>`).join('')}</li>`).join('\n');
  pages[pol.path] = page(pol.path, pol.name, text(ids[0]).split(/(?<=\.) (?=[A-Z])/).slice(0, 4).join(' ').slice(0, 300), `${pageHead(esc(pol.name), `<p class="date">Effective date: ${esc(cfg.effectiveDate)}</p>`)}
<div class="band"><div class="in policy">
  <nav class="side" aria-label="All policies"><ul>${policyLinks(pol.path)}</ul></nav>
  <ol class="clauses">
${clauses}
  </ol>
</div></div>`);
}

/* ---------- write ---------- */

// Adds a short code made from the file's content to its address (/styles.css?v=1a2b3c4d). A changed file
// gets a new address, so browsers never show a saved older copy.
const version = file => createHash('md5').update(readFileSync(file, 'latin1').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const fresh = html => html.replace(/\b(href|src|srcset)="(\/(?:styles\.css|site\.js|images\/[^"]+))"/g,
  (_, attribute, file) => `${attribute}="${file}?v=${version(join(root, 'src', file))}"`);

// The folder itself stays: Windows won't delete it while a local web server is using it.
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { recursive: true, force: true });
for (const f of ['styles.css', 'site.js', 'images', 'fonts']) cpSync(join(root, 'src', f), join(out, f), { recursive: true });
for (const [path, html] of Object.entries(pages)) {
  mkdirSync(join(out, path), { recursive: true });
  writeFileSync(join(out, path, 'index.html'), fresh(html));
}
writeFileSync(join(out, '404.html'), fresh(page('/404', 'Page not found', 'Page not found', pageHead('Page not found', '<p class="say"><a href="/">Home</a></p>'))));
writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nAllow: /\n');

const open = Object.entries(pages).flatMap(([path, h]) => [...h.matchAll(/<mark>([^<]+)<\/mark>/g)].map(m => `  ${path}  ${m[1]}`));
console.log(`Built ${Object.keys(pages).length} pages.`);
console.log(open.length ? `Blanks still open (${open.length}), fill in config.json before going live:\n${open.join('\n')}` : 'No blanks left.');
