import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { findStrayFigures } from '../src/budgetwatch/checks/strayFigures';
import { PAGE_PATH } from '../src/budgetwatch/config';

const read = (file: string) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('the homepage leads to Budget Watch with one plain link', () => {
  assert.equal(read('pages/HomePage.tsx').match(/<BudgetWatchBanner \/>/g)?.length, 1);
  const banner = read('components/BudgetWatchBanner.tsx');
  assert.deepEqual(banner.match(/<a [^>]*>/g), [`<a className="budget-banner" href="${PAGE_PATH}" lang="en">`]);
  // The page is a static one outside the app's router, so nothing may catch the click.
  assert.doesNotMatch(banner, /onClick|preventDefault|pushState/);
  // The homepage must not load the page's drawing code.
  assert.doesNotMatch(banner, /from '[^']*budgetwatch/);
});

test('the banner names no amount, count or date, so it stays true after the signing', () => {
  const words = [...read('components/BudgetWatchBanner.tsx').matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)].map((match) => match[1].trim());
  assert.ok(words.includes('Two tales from the 2027 budget: aid and added projects'));
  assert.deepEqual(words.flatMap(findStrayFigures), []);
  assert.doesNotMatch(words.join(' '), /veto|sign|billion|President/i);
});
