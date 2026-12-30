import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { inline, renderMarkdown, slug } from '../src/budgetwatch/sources/markdown';

const committed = 'src/budgetwatch/sources/source-trace.md';
const original = '.budgetwatch/downloads/source-trace-public.md';

test('the source trace renders whole, with working links and folds', () => {
  const source = fs.readFileSync(committed, 'utf8');
  const { title, html } = renderMarkdown(source);
  assert.equal(title, source.match(/^# (.*)$/m)![1]);
  assert.equal(html.match(/<details>/g)?.length, source.match(/fold on phones: start/g)?.length);
  assert.equal(html.match(/<details>/g)?.length, html.match(/<\/details>/g)?.length);
  assert.equal(html.match(/<h2 /g)?.length, source.match(/^## /gm)?.length);
  assert.match(html, /<p id="the-584-is-bettergovs-count">/);
  assert.doesNotMatch(html.replace(/<code>[\s\S]*?<\/code>/g, ''), /\*\*|\]\(|<!--/);
});

test('inline Markdown is escaped and only safe links are allowed', () => {
  assert.equal(inline('a & **c `d<e>`**'), 'a &amp; <strong>c <code>d&lt;e&gt;</code></strong>');
  assert.equal(inline('[a](https://x.ph/?a=1&b=2)'), '<a href="https://x.ph/?a=1&amp;b=2">a</a>');
  assert.throws(() => inline('[a](javascript:alert)'), /link not allowed/);
  assert.throws(() => inline('<script>'), /cannot read/);
  assert.equal(slug('C. DPWH review report (link 6)'), 'c-dpwh-review-report-link-6');
});

test('Markdown the page cannot show stops the build', () => {
  const page = (body: string) => () => renderMarkdown(`# Title\n\n${body}`);
  assert.throws(page('[x](#nowhere)'), /#nowhere, which does not exist/);
  assert.throws(page('  indented'), /cannot show/);
  assert.throws(page('| a | b |\n| --- | --- |\n| 1 |'), /1 cells, not 2/);
  assert.throws(page('text\n\n<!-- fold on phones: start -->'), /right under a heading/);
  assert.throws(page('## A\n\n<!-- fold on phones: start -->\n\ntext'), /never ends/);
  assert.throws(page('```\ncode'), /never ends/);
});

test('the committed source trace is the approved file', { skip: !fs.existsSync(original) }, () => {
  assert.equal(fs.readFileSync(committed, 'utf8'), fs.readFileSync(original, 'utf8'), `copy ${original} to ${committed}`);
});
