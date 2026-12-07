import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('frontend and embed package contain zero TypeScript or TSX files', () => {
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    });
  };

  const files = [...walk('frontend/src'), ...walk('packages/trustgap-embed/src')];
  assert.ok(files.length > 0, 'Expected frontend and embed files');
  const tsFiles = files.filter((f) => /\.tsx?$/.test(f));
  assert.deepEqual(tsFiles, [], 'No TypeScript files permitted in frontend or embed package');
});

test('embed.css uses strictly prefixed .tgw- selectors without global overrides', () => {
  const css = fs.readFileSync('packages/trustgap-embed/src/embed.css', 'utf8');
  assert.doesNotMatch(css, /(^|\n)\s*(body|html|:root)\s*\{/);
  assert.match(css, /\.tgw-root/);
});
