// Checks the built site against the client document, both ways:
//  1. sections 1 to 8 appear word for word on the main page in document order, and each policy on its own page;
//  2. every piece of text on the pages comes from the document or from the short list of button labels.
// Also checks links, contact buttons and that nothing opens in a new tab or loads from another site.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const pub = join(root, 'public');
const doc = JSON.parse(readFileSync(join(root, 'content/document-v2.json'), 'utf8'));
const cfg = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'));

// Agreed departures from the document, listed in config.json. The document file itself stays untouched.
for (const { section, from, to } of cfg.wordingChanges) {
  if (!doc[section].text.some(t => t.includes(from))) throw new Error(`Wording change for ${section} no longer matches the document`);
  doc[section].text = doc[section].text.map(t => t.replace(from, to));
}
const contacts = ['[support email/form]', '[support email]', '[support/security contact]', '[support channel]', '[escalation channel]', '[privacy/support email]'];
const fill = s => {
  s = s.replaceAll('[privacy email/telephone]; [DPO contact, if applicable]', cfg.email).replaceAll('[date]', cfg.effectiveDate).replaceAll('[designated app/platform name]', cfg.platformName);
  for (const c of contacts) s = s.replaceAll(c, cfg.email);
  return s;
};
const plain = h => h.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const body = h => h.slice(h.indexOf('<body>'));
const inline = /<\/?(?:a|mark|strong)(?: [^>]*)?>/g;
const blocks = h => body(h).replace(/<\/a><a /g, '</a><br><a ').replace(inline, '').split(/<[^>]+>/).map(plain).filter(Boolean);

const paths = ['/', ...[1, 2, 3, 4, 5, 6].map(n => doc[`10.${n}`].text[0])];
const html = Object.fromEntries(paths.map(p => [p, readFileSync(join(pub, p, 'index.html'), 'utf8')]));
const problems = [];
let passages = 0;

// 1. document -> site
const where = id => {
  const [a, b] = id.split('.');
  if (a === '10') return id.split('.').length === 3 ? doc[`10.${b}`].text[0] : null;
  return a <= 8 || id === '9.4' ? '/' : null; // the rest of section 9 is the menu, the footer and a developer note
};
for (const [id, r] of Object.entries(doc)) {
  const page = where(id);
  if (!page) continue;
  const have = new Set(blocks(html[page]));
  for (const t of r.text) { passages++; if (!have.has(fill(t))) problems.push(`${id} missing or changed on ${page}: ${t.slice(0, 90)}`); }
  if (!/^(1|9)\.|^5\.0$/.test(id) && !have.has(r.title)) problems.push(`${id} heading missing on ${page}: ${r.title}`);
}
const home = blocks(html['/']);
let last = -1;
for (const [id, r] of Object.entries(doc)) {
  if (id.split('.')[0] > 8) continue;
  const at = home.indexOf(fill(r.text[0]));
  if (at <= last) problems.push(`${id} is out of document order on the main page`);
  last = at;
}
const extraTabs = [doc['3.1'].section, doc['5.0'].section]; // added to the five in 9.1 at the user's request
for (const [p, h] of Object.entries(html)) {
  const foot = blocks('<body>' + h.slice(h.indexOf('<footer')));
  for (const n of [1, 2, 3, 4, 5, 6]) if (!foot.includes(doc[`10.${n}`].title)) problems.push(`Footer on ${p} has no link to ${doc[`10.${n}`].title}`);
  const tabs = [...h.matchAll(/<a href="\/#([^"]+)">([^<]+)<\/a>/g)].map(m => m[2]);
  const want = doc['9.1'].text[0].replace(/\.$/, '').split(/, | and /).join();
  const half = tabs.length / 2, one = tabs.slice(0, half);
  if (one.join() !== tabs.slice(half).join()) problems.push(`Desktop and phone tabs differ on ${p}`);
  if (one.filter(t => !extraTabs.includes(t)).join() !== want) problems.push(`Tabs on ${p} differ from 9.1: ${one}`);
}
const folders = readdirSync(pub, { withFileTypes: true }).filter(d => d.isDirectory() && !['fonts', 'images'].includes(d.name)).map(d => '/' + d.name);
for (const d of folders) if (!paths.includes(d)) problems.push(`Subpage that should not exist: ${d}`);

// 2. site -> document
const allowed = new Set(Object.values(doc).flatMap(r => [r.section, r.title, ...r.text.map(fill)]));
const labels = ['Skip to content', 'PGX Tech', 'Menu', 'Home', 'About Us', 'Our Capabilities', 'Partnerships', 'Contact', 'Contact Us', `Effective date: ${cfg.effectiveDate}`];
labels.forEach(l => allowed.add(l));
for (const [p, h] of Object.entries(html)) for (const b of blocks(h)) if (!allowed.has(b)) problems.push(`Text not in the document on ${p}: "${b.slice(0, 90)}"`);

// 3. links, contact buttons, tabs, outside requests
let linkCount = 0;
for (const [p, h] of Object.entries(html)) {
  if (/target=|window\.open/.test(h)) problems.push(`Opens a new tab on ${p}`);
  if (/(?:src|href|srcset)="(?:https?:)?\/\//.test(h)) problems.push(`Loads or links to another site on ${p}`);
  for (const [, href] of h.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
    linkCount++;
    if (href.startsWith('mailto:')) { if (!href.startsWith(`mailto:${cfg.email}`)) problems.push(`Wrong email on ${p}: ${href}`); continue; }
    if (href.startsWith('#')) { if (!h.includes(`id="${href.slice(1)}"`)) problems.push(`Broken anchor on ${p}: ${href}`); continue; }
    if (href.startsWith('/#')) { if (!html['/'].includes(`id="${href.slice(2)}"`)) problems.push(`Tab on ${p} has no section: ${href}`); continue; }
    const [file, code] = href.split('?v=');
    if (!existsSync(join(pub, file))) { problems.push(`Broken link on ${p}: ${href}`); continue; }
    // styles, script and pictures carry a code made from their content, so browsers never show a saved older copy
    if (/^\/(?:styles\.css|site\.js|images\/)/.test(file) && code !== createHash('md5').update(readFileSync(join(pub, file), 'latin1').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8)) problems.push(`Missing or old version code on ${p}: ${href}`);
  }
  for (const [, href] of h.matchAll(/<a [^>]*href="([^"]+)"[^>]*>Contact Us<\/a>/g)) if (href !== `mailto:${cfg.email}`) problems.push(`Contact button goes to ${href} on ${p}`);
  if ((h.match(/<h1/g) || []).length !== 1) problems.push(`Needs exactly one main heading: ${p}`);
  if (/developer note|Developer guidance|drafting references|DRAFT/i.test(h)) problems.push(`Internal note published on ${p}`);
}
const open = Object.entries(html).flatMap(([p, h]) => [...h.matchAll(/<mark>([^<]+)</g)].map(m => `${p} ${m[1]}`));

console.log(`${paths.length} pages, ${passages} document passages, ${linkCount} links checked.`);
console.log(problems.length ? `PROBLEMS (${problems.length}):\n- ${problems.join('\n- ')}` : 'Wording and links: all correct.');
console.log(`Blanks still open: ${open.length}${open.length ? '\n- ' + open.join('\n- ') : ''}`);
console.log(`Tabs added to the document's five: ${extraTabs.join(', ')}`);
console.log(`Agreed wording changes: ${cfg.wordingChanges.map(c => c.section).join(', ') || 'none'}`);
if (process.argv.includes('--live') && open.length) problems.push('blanks');
if (process.argv.includes('--live') && !cfg.liveDomain) { console.log('NOT READY: set liveDomain in config.json'); problems.push('domain'); }
process.exit(problems.length ? 1 : 0);
