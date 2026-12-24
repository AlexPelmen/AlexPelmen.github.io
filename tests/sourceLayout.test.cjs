'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('browser entries reference every runtime script exactly once per entry', () => {
  const root = path.resolve(__dirname, '..'), names = new Set(), referenced = new Set();
  for (const entry of ['index.html', 'machine-stand.html']) {
    const html = fs.readFileSync(path.join(root, entry), 'utf8'), paths = new Set();
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)) {
      const file = url.split('?')[0];
      assert.ok(fs.existsSync(path.join(root, file)), entry + ': missing ' + file);
      assert.ok(!paths.has(file), entry + ': duplicate ' + file);
      paths.add(file);
      if (file.endsWith('.js')) referenced.add(file);
    }
  }
  for (const entry of fs.readdirSync(path.join(root, 'src'), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    const relative = path.relative(root, path.join(entry.parentPath || entry.path, entry.name)).replaceAll(path.sep, '/');
    assert.ok(!names.has(entry.name), 'Duplicate basename: ' + entry.name);
    names.add(entry.name);
    assert.ok(referenced.has(relative), 'Unloaded source: ' + relative);
  }
});
