'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// Browser entrypoints are the source of truth for script paths and load order.
// Tools and VM tests can continue to locate a script by its unique basename.
const scripts = new Map();
for (const entry of ['index.html', 'machine-stand.html']) {
  const html = fs.readFileSync(path.join(root, entry), 'utf8');
  for (const [, url] of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    const relative = url.split('?')[0];
    const name = path.basename(relative);
    const previous = scripts.get(name);
    if (previous && previous !== relative) throw Error('Ambiguous script: ' + name);
    scripts.set(name, relative);
  }
}

function sourcePath(name) {
  const relative = scripts.get(name) || name;
  return path.join(root, relative);
}

function readSource(name) {
  return fs.readFileSync(sourcePath(name), 'utf8');
}

module.exports = { sourcePath, readSource };
