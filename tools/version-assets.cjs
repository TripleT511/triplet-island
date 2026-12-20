const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const entry = join(root, 'index.html');
const html = readFileSync(entry, 'utf8');
const assetUrl = /(\s(?:src|href)=)(["'])(assets\/[a-z\d_./-]+\.(?:js|css|svg|glb\.gz))(?:\?v=[a-z\d._-]+)?\2/gi;

const versioned = html.replace(assetUrl, (_match, attribute, quote, file) => {
  const hash = createHash('sha256').update(readFileSync(join(root, file))).digest('hex').slice(0, 12);
  return `${attribute}${quote}${file}?v=${hash}${quote}`;
});

if (html !== versioned) writeFileSync(entry, versioned);
console.log(html === versioned ? 'Asset versions are already current.' : 'Updated asset versions in index.html.');
