import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { createElement as h, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFigureTable, renderModule, textMatchesValue, trimFacts } from '../scripts/build-budgetwatch-facts';
import { scanCss, scanSource, scanTypeScript } from '../scripts/check-budgetwatch-source';
import { checkRenderedPage } from '../src/budgetwatch/checks/renderedPage';
import { findStrayFigures } from '../src/budgetwatch/checks/strayFigures';
import { Fact, FactGroup } from '../src/budgetwatch/components/Fact';
import { FACTS } from '../src/budgetwatch/facts.generated';
import { SAMPLE_STATUSES } from '../src/budgetwatch/sampleStatuses';
import { PHOTOS, hiddenPhotoFiles, photoFiles, type PhotoId } from '../src/budgetwatch/photos';
import { Sections } from '../src/budgetwatch/Sections';
import { STATUS } from '../src/budgetwatch/status';
import { formatDate, getStatusCopy } from '../src/budgetwatch/statusCopy';

const html = (node: ReactNode) => renderToStaticMarkup(node);
const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

const fact = (over = {}) => ({
  id: 'F-1', value: 63898165000, unit: 'PHP', display: '₱63.9 billion', fiscal_year: 2026, budget_stage: 'GAA', status: 'verified', note: '', ...over,
});
const row = (over = {}) => ({ id: 'F-1', form: 'text' as const, text: '₱63.9 billion', stage: '2026 budget (GAA)', status: 'verified', ...over });

test('the facts script writes only approved figures that match their source', () => {
  const written = trimFacts([fact({ note: 'internal note' }), fact({ id: 'F-2' })], [row()]);
  assert.deepEqual(Object.keys(written), ['F-1']);
  assert.doesNotMatch(renderModule(written, 'hash'), /internal note/);

  assert.throws(() => trimFacts([], [row()]), /F-1: not in facts\.json/);
  assert.throws(() => trimFacts([fact({ status: 'conflict' })], [row({ status: 'conflict' })]), /may not be shown/);
  assert.throws(() => trimFacts([fact({ status: 'untraceable' })], [row()]), /may not be shown/);
  assert.throws(() => trimFacts([fact()], [row({ text: '₱64.9 billion' })]), /facts\.json says "₱63\.9 billion"/);
  assert.throws(() => trimFacts([fact({ value: 1 })], [row()]), /does not match the value 1/);
  assert.throws(() => trimFacts([fact()], [row({ stage: "2027, President's proposal (NEP)" })]), /2026 GAA/);
  assert.throws(() => trimFacts([fact()], [row({ form: 'chart' as const })]), /not the approved "undefined"/);
  // A news report has no amount, unit or year, and only then may the table name it as one.
  const report = { value: null, unit: null, display: 'reported on 13 November 2026', fiscal_year: null, budget_stage: null };
  const reported = row({ text: 'reported on 13 November 2026', stage: 'none (a news report)' });
  assert.equal(trimFacts([fact(report)], [reported])['F-1'].stage, 'report');
  assert.throws(() => trimFacts([fact({ ...report, fiscal_year: 2026 })], [reported]), /a news report/);
  // Money outside the budget has no budget stage, and the table says so.
  const outside = fact({ budget_stage: null, fiscal_year: 2027 });
  assert.equal(trimFacts([outside], [row({ stage: 'outside the budget' })])['F-1'].stage, 'outside');
  assert.throws(() => trimFacts([fact()], [row({ stage: 'outside the budget' })]), /outside the budget/);
  // At the start of a sentence only the capital letter may differ.
  const least = { value: 8, unit: null, display: 'at least 8' };
  assert.equal(trimFacts([fact(least)], [row({ form: 'start' as const, text: 'At least 8' })])['F-1'].start, 'At least 8');
  assert.throws(() => trimFacts([fact(least)], [row({ form: 'start' as const, text: 'Only 8' })]), /facts\.json says "At least 8"/);
  assert.throws(() => trimFacts([fact(), fact()], [row()]), /duplicate/);
  // The two approved conflicts need the figure that qualifies them.
  const conflict = { id: 'F-006', status: 'conflict' };
  assert.throws(() => trimFacts([fact(conflict)], [row(conflict)]), /needs F-536 on the page/);
});

test('figure text is compared with the exact amount at the precision it prints', () => {
  assert.ok(textMatchesValue('₱19.48 billion', 19478253000));
  assert.ok(textMatchesValue('7,880 projects', 7880));
  assert.ok(textMatchesValue('at least 8', 8));
  assert.ok(textMatchesValue('“actual distribution”', null));
  assert.ok(textMatchesValue('only about half', 50.3) && !textMatchesValue('only about half', 60));
  assert.ok(!textMatchesValue('₱19.47 billion', 19478253000));
  assert.ok(!textMatchesValue('₱19.48 million', 19478253000));
});

test('the figure table is read with its chart and sentence-start forms', () => {
  const table = '## Figures used\n\n| ID | Token |\n| --- | --- |\n| F-289 | `{{F-289\\|chart}}` | ₱74.4 billion | 2027 (NEP) | verified | S2 |\n| F-536 | `{{F-536\\|start}}` | At least 8 | 2027 (bicam) | verified | S3 |\n\n## Next\n| F-1 | x |';
  assert.deepEqual(readFigureTable(table), [
    { id: 'F-289', form: 'chart', text: '₱74.4 billion', stage: '2027 (NEP)', status: 'verified' },
    { id: 'F-536', form: 'start', text: 'At least 8', stage: '2027 (bicam)', status: 'verified' },
  ]);
});

test('typed figures are found, and dates and references are not', () => {
  for (const text of ['₱5', '584 projects', '7,880', 'about 8', '12%', 'two billion pesos', 'billions of pesos', 'thousands of projects', '2 tales', '#3', 'project #1', 'P19.5', '2,027 roads', '2027 projects', '₱2027', 'PHP']) {
    assert.notEqual(findStrayFigures(text).length, 0, text);
  }
  for (const text of ['29 December 2026', 'the 2027 budget', '4Ps', 'pages 11, 24, 26 and 27', 'page 4 (Table 1)', 'section 4.9', 'PDF page 1119', 'PDF, 1.7 MB', 'Administrative Order 2026-0031 (25 February 2026), section VI',
    'PSA OpenSTAT table 0191A6DTHP8', 'As of 4 January 2027: signed', 'budget assessment, 29 December 2026 (line-item table and section 4.9)', 'in 2027.', 'On 29 December, the', '2 tales of injustice', '#1', 'BetterGov.ph lists thousands of projects that Congress added to the 2027 bill.']) {
    assert.deepEqual(findStrayFigures(text), [], text);
  }
  // The bridge may say in words how many projects there are, as long as it is true by the facts.
  assert.ok(FACTS['F-006'].value + FACTS['F-026'].value >= 2000, 'thousands of projects');
});

test('the finished page is checked for typed, altered and unqualified figures', () => {
  assert.deepEqual(checkRenderedPage(html(h('p', null, 'It is ', h(Fact, { id: 'F-554' }), ' in the 2026 budget.'))), []);
  assert.deepEqual(checkRenderedPage(html(h('td', null, h(Fact, { id: 'F-289', chart: true })))), []);
  assert.match(checkRenderedPage('<p>It is ₱<b>63.9</b> billion.</p>')[0], /typed by hand/);
  assert.match(checkRenderedPage('<img alt="584 projects"/>')[0], /alt="584 projects"/);
  assert.match(checkRenderedPage('<p><data data-fact="F-554">₱64 billion</data></p>')[0], /prints "₱64 billion"/);
  assert.match(checkRenderedPage('<p><data data-fact="F-001">₱1</data></p>')[0], /not an approved figure/);
  assert.match(checkRenderedPage('<p><data data-fact="F-006">584 projects</data></p>')[0], /shown without F-536/);
  for (const mark of ['[CHECK 1]', '[CONFIRM: the place]']) assert.equal(checkRenderedPage(`<p>Some offices require a letter. ${mark}</p>`)[0], `still to be verified: ${mark}`);
});

test('the bicam figures only render beside the figure that qualifies them', () => {
  assert.throws(() => html(h(Fact, { id: 'F-006' })), /may only be shown with F-536/);
  assert.throws(() => html(h(Fact, { id: 'F-007' })), /may only be shown with F-536/);
  const group = (...ids: Array<'F-006' | 'F-007' | 'F-536'>) =>
    html(h(FactGroup, { includes: ['F-536'], children: ids.map((id) => h('p', { key: id }, h(Fact, { id }))) }));
  assert.deepEqual(checkRenderedPage(group('F-006', 'F-007', 'F-536')), []);
  assert.match(checkRenderedPage(group('F-006'))[0], /F-536: missing from the group/);
});

test('the 2026 PhilHealth amount is never shown without its two parts, which add up to it', () => {
  assert.equal(FACTS['F-569'].value + FACTS['F-568'].value, FACTS['F-557'].value);
  assert.throws(() => html(h(Fact, { id: 'F-557' })), /may only be shown with F-568/);
  const page = html(h(Sections, { status: SAMPLE_STATUSES.before }));
  const parts = [...page.matchAll(/data-bar="(F-55[47]|F-56[89])"[^>]*--bw-share:([\d.]+)/g)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(parts.map(([id]) => id), ['F-554', 'F-569', 'F-568']);
  assert.ok(Math.abs((parts[1][1] as number) + (parts[2][1] as number) - 1) < 1e-5, 'the parts fill the longest bar');
});

test('every budget status renders a complete page with no typed figure', () => {
  for (const [name, status] of Object.entries(SAMPLE_STATUSES)) {
    const page = html(h(Sections, { status }));
    assert.deepEqual(checkRenderedPage(page), [], name);
    assert.equal(page.match(/<h1/g)?.length, 1, name);
    const copy = getStatusCopy(status);
    for (const text of strings(copy)) {
      assert.doesNotMatch(text, /undefined|null|\{\{|'/, `${name}: ${text}`);
      if (!text.startsWith('https:')) assert.deepEqual(findStrayFigures(text), [], `${name}: ${text}`);
    }
  }
});

test('the status switch drives wording that follows the result', () => {
  const none = getStatusCopy(SAMPLE_STATUSES['results-none']);
  assert.match(none.subhead, /None of the added projects were vetoed\. No new rule on referrals has been found\.$/);
  assert.equal(none.statusLine?.veto, 'Veto: none of the added projects');
  assert.match(none.next.paragraphs[1], /^The added projects stay in the budget/);
  const all = getStatusCopy(SAMPLE_STATUSES['results-all']);
  assert.match(all.subhead, /The added projects named in the call were vetoed\. New rules on aid now cover referrals\.$/);
  assert.equal(all.statusLine?.rules, 'Rules on aid: issued on 12 January 2027');
  assert.equal(getStatusCopy(SAMPLE_STATUSES.before).happened, null);
  assert.match(getStatusCopy(SAMPLE_STATUSES['law-without-signature']).statusLine!.date, /became law on 4 January 2027, without a signature$/);
  for (const name of ['law-without-signature-results', 'law-without-signature-results-rules']) {
    const copy = strings(getStatusCopy(SAMPLE_STATUSES[name])).join('\n');
    assert.doesNotMatch(copy, /signed on|The President (?:vetoed|did not veto)/, name);
    assert.match(copy, /became law on 4 January 2027, without a signature/, name);
  }
  assert.throws(() => formatDate('2027-02-30'), /not a YYYY-MM-DD date/);
  assert.ok(STATUS.asOf <= new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10), 'the "as of" date is in the future');
});

test('only the page before the signing says that the groups are still asking', () => {
  const asking = [/not yet signed/i, /opportunity/i, /ask President Bongbong Marcos/, /are calling for/, /are lobbying for/, /What they are (?:NOT )?asking for/, /They also want\b/, /are proposing/];
  for (const [name, status] of Object.entries(SAMPLE_STATUSES)) {
    const { seo, ...copy } = getStatusCopy(status);
    // The words of the sections, with the marked phrases joined up again.
    const everywhere = [html(h(Sections, { status })).replace(/<[^>]+>/g, ''), ...strings(seo), ...strings(copy)].join('\n');
    for (const words of asking) assert.equal(words.test(everywhere), status.state === 'before', `${name}: ${words}`);
    assert.doesNotMatch(everywhere, /waiting for a signature/i, name);
    assert.ok(copy.headline.startsWith('Call for veto and reforms'), name);
  }
  // Social platforms keep old previews, so the share text never says it.
  const { shareTitle, shareText } = getStatusCopy(SAMPLE_STATUSES.before).seo;
  assert.doesNotMatch(shareTitle + shareText, /not yet signed|opportunity/i);
});

test('every state says when it was checked, and reports results once, only when there are any', () => {
  for (const [name, status] of Object.entries(SAMPLE_STATUSES)) {
    const page = html(h(Sections, { status }));
    const { statusLine, statusChecked } = getStatusCopy(status);
    assert.ok(statusChecked.startsWith(`Budget status checked on ${formatDate(status.asOf)}: `), name);
    assert.equal(page.split(statusChecked).length - 1, 1, `${name}: the checked date stands once in the notes`);
    assert.equal(/not signed\.$/.test(statusChecked), status.state === 'before', name);
    if (status.state !== 'before') assert.ok(statusChecked.includes(formatDate(status.signedOn)), name);
    assert.equal(statusLine === null, status.state === 'before', name);
    assert.equal(page.match(/class="bw-status"/g)?.length ?? 0, statusLine ? 1 : 0, name);
    for (const text of statusLine ? [statusLine.date, statusLine.veto, statusLine.rules] : []) assert.equal(page.split(text).length - 1, 1, `${name}: ${text}`);
    const byline = page.match(/<p class="bw-byline">.*?<\/p>/g) ?? [];
    assert.equal(byline.length, 1, name);
    assert.equal(byline[0].replace(/<[^>]+>/g, ''), 'Page made by Sean Denzel Robenta (LinkedIn, opens in a new tab)', name);
  }
});

test('every letter shows its three authors, and the first and the last name them', () => {
  const page = html(h(Sections, { status: SAMPLE_STATUSES.before }));
  const heads = [...page.matchAll(/<ul class="letterhead([^"]*)"([^>]*)>(.*?)<\/ul>/g)];
  assert.equal(heads.length, 5);
  heads.forEach(([, large, attributes, row], i) => {
    const named = i === 0 || i === heads.length - 1;
    assert.deepEqual([...row.matchAll(/logos\/([\w-]+)\.svg/g)].map((match) => match[1]), ['roundtable', 'peoples-budget', 'bettergov']);
    assert.deepEqual([...row.matchAll(/<span>(.*?)<\/span>/g)].map((match) => match[1]), named ? ['Roundtable for Inclusive Development', 'People’s Budget Coalition', 'BetterGov.ph'] : []);
    assert.equal(large !== '', named);
    // A row without names is a picture only, so nobody hears the authors twice.
    assert.equal(/aria-hidden="true"/.test(attributes), !named);
  });
  assert.doesNotMatch(page, /Letter from the Roundtable/);
});

test('approved wording that must not slip back', () => {
  for (const [name, status] of Object.entries(SAMPLE_STATUSES)) {
    const text = html(h(Sections, { status })).replace(/<[^>]+>/g, '');
    // What a veto would cover: the lights, the groups' position and the full list.
    assert.equal(text.match(/all House and Senate additions, except those with papers and a proper review/gi)?.length, 3, name);
    // Every letter between the first and the last says whose words it prints.
    assert.equal(text.match(/The groups’ position/g)?.length, 3, name);
    // Only one office is known to list an endorsement letter.
    assert.doesNotMatch(text, /some (?:DOH )?regional offices/i, name);
    assert.doesNotMatch(text, /no papers (?:and|or) no/i, name);
    // A later check found some projects in an earlier version, so the gates only report the first match.
    assert.doesNotMatch(text, /Not in this version|Began in one of these two/i, name);
    assert.doesNotMatch(text, /BetterGov\.ph found none/, name);
    assert.equal(text.match(/Not found in our first match/g)?.length, 4, name);
    assert.match(text, /A later check found at least 8 of the 584 projects in an earlier version\./, name);
    assert.equal(text.match(/We found no ban on guarantee letters/g)?.length, 1, name);
    assert.equal(text.match(/In one or both of these/g)?.length, 1, name);
  }
});

test('the page speaks plainly: outside the notes, no line says who said it', () => {
  const attribution = /as the groups tell it|the letter (?:says|argues|objects|asks|also)|the groups (?:say|call|object)\b|(?:letter|groups)[’']s? concern|not part of the letter|in the letter/i;
  for (const [name, status] of Object.entries(SAMPLE_STATUSES)) {
    const { seo } = getStatusCopy(status);
    const page = html(h(Sections, { status })).replace(/<section id="about"[\s\S]*?<\/section>/, '')
      // One approved exception: what the law requires here is the letter's reading of it, and not checked by this page.
      .replace('The letter says the law already requires this share', '');
    assert.doesNotMatch(page, /About this page/, name);
    // With the attributes, so that alt texts and names for screen readers are read too, and once as running text.
    for (const text of [page, page.replace(/<[^>]+>/g, ''), ...strings(seo)]) assert.equal(text.match(attribution)?.[0], undefined, name);
    // What must stay.
    const text = page.replace(/<[^>]+>/g, '');
    for (const words of ['one of the letter’s authors also runs this site', 'on BetterGov.ph’s list', 'at least 8', 'Being added is not proof of wrongdoing']) assert.ok(text.includes(words), `${name}: ${words}`);
  }
});

test('the text above the regions fits the order of the list, and the page starts with poverty', () => {
  const page = html(h(Sections, { status: SAMPLE_STATUSES.before }));
  const text = (order: string) => {
    const [, attributes, words] = page.match(new RegExp(`<p data-order="${order}"([^>]*)>(.*?)</p>`))!;
    return { hidden: /hidden/.test(attributes), words: words.replace(/<[^>]+>/g, '') };
  };
  assert.deepEqual(text('poverty'), {
    hidden: false,
    words: 'The regions below are listed from the most poverty to the least. If the added money followed poverty, the bars would get shorter from top to bottom. Poverty is only one measure of need.',
  });
  assert.deepEqual(text('money'), {
    hidden: true,
    words: 'The regions below are listed from the most added money per person to the least. If the added money followed poverty, the poverty rates would also fall from top to bottom. Poverty is only one measure of need.',
  });
  // Each button has its text, and the pressed one matches the text that shows.
  assert.deepEqual([...page.matchAll(/data-sort="(\w+)" aria-pressed="(\w+)"/g)].map((match) => [match[1], match[2]]), [['poverty', 'true'], ['money', 'false']]);
});

test('every photo has its words, its credit and its room, and its files carry no metadata', () => {
  const page = html(h(Sections, { status: SAMPLE_STATUSES.before }));
  for (const [id, photo] of Object.entries(PHOTOS)) {
    const figure = page.match(new RegExp(`<figure class="photo is-${id}".*?</figure>`))?.[0];
    assert.equal(figure !== undefined, photo.show, id);
    for (const file of photoFiles(id as PhotoId)) {
      const bytes = fs.readFileSync(`public${file}`);
      assert.equal(bytes.toString('latin1', 8, 12), 'WEBP', file);
      assert.doesNotMatch(bytes.toString('latin1'), /EXIF|XMP |ICCP|<x:xmpmeta/, file);
    }
    if (!figure) continue;
    assert.match(figure, /<img[^>]*width="\d+" height="\d+" alt="[^"]{40,}" loading="lazy"/, id);
    assert.ok(figure.replace(/<[^>]+>/g, '').includes(`Photo: ${photo.credit.name}`), id);
  }
  // No official called the bridge that in the reports read.
  assert.doesNotMatch(PHOTOS.bridge.caption + PHOTOS.river.caption, /substandard|corrupt|insertion/i);
});

test('photos can be switched off one by one, and leave nothing behind', () => {
  const before = Object.values(PHOTOS).map((photo) => photo.show);
  const page = () => html(h(Sections, { status: SAMPLE_STATUSES.before }));
  try {
    for (const photo of Object.values(PHOTOS)) photo.show = true;
    PHOTOS.river.show = false;
    assert.match(page(), /class="photo is-bridge"/);
    assert.match(page(), /This photo is not about a project on BetterGov\.ph’s list/);
    assert.doesNotMatch(page(), /photo is-river/);
    assert.deepEqual(hiddenPhotoFiles(), photoFiles('river'));
    PHOTOS.bridge.show = false;
    assert.doesNotMatch(page(), /These photos are|This photo is|Piggatan/);
    for (const photo of Object.values(PHOTOS)) photo.show = false;
    assert.doesNotMatch(page(), /photo/i);
  } finally {
    Object.values(PHOTOS).forEach((photo, i) => { photo.show = before[i]; });
  }
});

test('section code has no typed figures and no raw colours or fonts', () => {
  const { figures, styles, marks, files } = scanSource();
  assert.ok(files > 10);
  assert.deepEqual(marks, []);
  assert.deepEqual(figures, []);
  assert.deepEqual(styles, []);
});

test('the source scan catches typed figures and raw styles', () => {
  const figures = (source: string) => scanTypeScript(source).figures.length;
  assert.equal(figures('const a = <p>worth ₱5 billion</p>;'), 1);
  assert.equal(figures('const a = <p>{584}</p>;'), 1);
  assert.equal(figures("const label = '7,880 projects';"), 1);
  assert.equal(figures('const a = <img alt="8 roads" />;'), 1);
  assert.equal(figures("root.querySelectorAll('main :is(h1, h2)');"), 0);
  assert.equal(figures("show('8 roads');"), 1);
  assert.equal(figures('const a = <svg viewBox="0 0 343 530"><Fact id="F-554" /></svg>;'), 0);

  const styles = (source: string) => scanTypeScript(source).styles.length;
  assert.equal(styles('const a = <p style={{ color: "#111", fontSize: 17 }} />;'), 2);
  assert.equal(styles('const a = <path fill="none" stroke="black" />;'), 1);
  assert.equal(styles('const a = <p style={{ color: "var(--bw-ink)", width: 20 }} />;'), 0);

  assert.equal(scanCss('.a { color: #111; background: white; font-size: 17px }').length, 3);
  assert.equal(scanCss('.a { border: 1px solid var(--bw-rule); font: var(--bw-text-body); color: currentColor }').length, 0);
  assert.equal(scanCss('.a { --mine: rgb(0 0 0); color: var(--x, red); }').length, 2);
  assert.equal(scanCss('.a::before { content: "584"; }').length, 1);
});

test('the committed figures match the editors’ files', { skip: !fs.existsSync('.budgetwatch/facts.json') }, async () => {
  const { createHash } = await import('node:crypto');
  const source = fs.readFileSync('.budgetwatch/facts.json');
  const facts = trimFacts(JSON.parse(source.toString()), readFigureTable(fs.readFileSync('.budgetwatch/content.md', 'utf8')));
  assert.equal(
    fs.readFileSync('src/budgetwatch/facts.generated.ts', 'utf8'),
    renderModule(facts, createHash('sha256').update(source).digest('hex')),
    'run `npm run budgetwatch:facts`',
  );
  assert.equal(Object.keys(FACTS).length, Object.keys(facts).length);
});
