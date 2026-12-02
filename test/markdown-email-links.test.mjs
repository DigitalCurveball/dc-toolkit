import { test } from 'node:test';
import assert from 'node:assert/strict';
import emailLinks from '../src/markdown-email-links.mjs';

const run = (node) => {
  let out = node;
  emailLinks.element.visit(node, { replaceNode: (_, next) => (out = next) });
  return out;
};

test('a mailto: link becomes the split form, with no address in the HTML', () => {
  const out = run({ type: 'element', tagName: 'a', properties: { href: 'mailto:info@example.com' }, children: [] });
  assert.deepEqual(out.properties, { dataUser: 'info', dataDomain: 'example.com' });
  assert.equal(out.children[0].value, 'info [at] example.com');
  assert.ok(!JSON.stringify(out).includes('info@example.com'));
});

test('any other link is left alone', () => {
  const node = { type: 'element', tagName: 'a', properties: { href: '/contact/' }, children: [] };
  assert.equal(run(node), node);
});
