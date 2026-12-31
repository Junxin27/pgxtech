// Makes ./preview, the copy of ./public shown at https://junxin27.github.io/pgxtech/
// GitHub serves the site from a sub-address, so every "/..." link gets that address in front. Nothing else on the page changes.
// The pages also ask search engines not to list this temporary copy. Not needed once the real domain is live.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const base = '/pgxtech/preview';
const out = join(root, 'preview');

mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { recursive: true, force: true });
cpSync(join(root, 'public'), out, { recursive: true });

for (const name of readdirSync(out, { recursive: true })) {
  const file = join(out, name);
  if (name.endsWith('.html')) {
    const html = readFileSync(file, 'utf8')
      .replace(/\b(href|src|srcset)="(\/[^"]*)"/g, (_, attribute, link) => {
        const [path, anchor] = link.split('#');
        const folder = /\.\w+(\?v=\w+)?$|\/$/.test(path) ? path : `${path}/`;
        return `${attribute}="${base}${folder}${anchor ? `#${anchor}` : ''}"`;
      })
      .replace('<title>', '<meta name="robots" content="noindex">\n<title>');
    writeFileSync(file, html);
  } else if (name.endsWith('.css')) {
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('url(/', `url(${base}/`));
  }
}

// the short address opens the preview, and GitHub must serve the files as they are
writeFileSync(join(root, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>PGX Tech</title>
<meta http-equiv="refresh" content="0; url=${base}/">
<a href="${base}/">PGX Tech</a>
</html>
`);
writeFileSync(join(root, '.nojekyll'), '');
console.log(`Preview ready for https://junxin27.github.io/pgxtech/`);
