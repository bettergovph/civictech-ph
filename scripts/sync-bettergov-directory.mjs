import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const projectsDir = path.join(rootDir, 'content', 'projects');

const TODAY = new Date().toISOString().slice(0, 10);

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'civictech-ph-directory-sync/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  }
  return res.text();
}

function normHost(rawUrl) {
  if (!rawUrl) return '';
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const host = new URL(withProto).hostname.toLowerCase();
    return host.startsWith('www.') ? host.slice(4) : host;
  } catch {
    return '';
  }
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function yamlSingleQuote(str) {
  return `'${String(str).replace(/'/g, "''")}'`;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw, rawFm: '' };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith("'") && val.endsWith("'")) ||
      (val.startsWith('"') && val.endsWith('"'))
    ) {
      val = val.slice(1, -1).replace(/''/g, "'");
    }
    data[key] = val;
  }
  return { data, body: match[2], rawFm: match[1] };
}

function mapAboutCategoryToSector(categories = []) {
  const joined = categories.join(' ').toLowerCase();
  if (joined.includes('public services') || joined.includes('government')) {
    return 'Government Services';
  }
  if (joined.includes('health')) return 'Health';
  if (joined.includes('education')) return 'Education';
  if (joined.includes('disaster') || joined.includes('flood')) return 'Disaster & Recovery';
  return 'Transparency & Procurement';
}

function mapAboutStatus(rawStatus = '') {
  const s = rawStatus.toLowerCase();
  if (s === 'beta') return 'beta';
  if (s === 'alpha') return 'alpha';
  if (s === 'planning') return 'planning';
  if (s === 'archived') return 'archived';
  return 'stable';
}

async function fetchLguPortals() {
  const html = await fetchText('https://lgu.bettergov.ph/');
  const items = new Map();

  // Primary source: every <tr> row in the BetterLGU directory table
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch;
  while ((rowMatch = rowRe.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const nameMatch = rowHtml.match(/<span class="sr-only">([^<]+)<\/span>/i);
    if (!nameMatch) continue;
    const name = nameMatch[1].trim();

    const tds = [...rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((t) => t[1]);
    if (tds.length < 2) continue;

    const siteMatch = tds[1].match(/href="(https?:\/\/[^"]+)"/i);
    if (!siteMatch) continue;
    const url = siteMatch[1].trim().replace(/\/+$/, '');
    const host = normHost(url);
    if (!host || host === 'lgu.bettergov.ph' || host === 'bettergov.ph') continue;
    if (/(facebook\.com|instagram\.com|threads\.com|gov\.ph)$/i.test(host)) continue;

    const repoMatch = tds[2]?.match(/href="(https:\/\/github\.com\/[^"]+)"/i);
    const repoUrl = repoMatch ? repoMatch[1].trim() : '';
    const statusCell = (tds[4] || '').toLowerCase();
    const status = statusCell.includes('work in progress') || statusCell.includes('wip') ? 'beta' : 'stable';

    if (!items.has(host)) {
      items.set(host, { name, url, host, repoUrl, status });
    }
  }

  // Fallback: logo strip items in case any portal appears there without a table row
  const cardRe =
    /<a\b[^>]*class="lb-link"[^>]*href="(https?:\/\/[^"]+)"[^>]*>[\s\S]*?<img\b[^>]*alt="([^"]+)"[^>]*>/gi;
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    const url = m[1].trim().replace(/\/+$/, '');
    const name = m[2].trim();
    const host = normHost(url);
    if (!host || host === 'lgu.bettergov.ph' || host === 'bettergov.ph') continue;
    if (/(facebook\.com|instagram\.com|threads\.com|gov\.ph)$/i.test(host)) continue;
    if (!items.has(host)) {
      items.set(host, { name, url, host, repoUrl: '', status: 'stable' });
    }
  }
  return [...items.values()];
}

async function fetchAboutProjects() {
  const html = await fetchText('https://about.bettergov.ph/projects/');
  const scriptMatch = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
  if (!scriptMatch) {
    throw new Error('Could not find Vite bundle script on about.bettergov.ph/projects/');
  }
  const js = await fetchText(`https://about.bettergov.ph${scriptMatch[1]}`);
  const items = new Map();
  const objRe =
    /\{name:"((?:[^"\\]|\\.)*)",description:"((?:[^"\\]|\\.)*)"[\s\S]{0,400}?url:"(https?:\/\/[^"]+\.bettergov\.ph[^"]*)"(?:,status:"([^"]*)")?(?:,categories:\[([^\]]*)\])?/g;
  let m;
  while ((m = objRe.exec(js)) !== null) {
    const name = m[1].replace(/\\"/g, '"').trim();
    const description = m[2].replace(/\\"/g, '"').trim();
    const url = m[3].trim().replace(/\/+$/, '');
    const status = m[4] ? m[4].trim() : 'Live';
    const categoriesRaw = m[5] || '';
    const categories = [...categoriesRaw.matchAll(/"([^"]+)"/g)].map((c) => c[1]);
    const host = normHost(url);
    if (!host || host === 'about.bettergov.ph' || host === 'lgu.bettergov.ph') continue;
    if (!items.has(host)) {
      items.set(host, { name, description, url, status, categories, host });
    }
  }
  return [...items.values()];
}

function loadExistingProjects() {
  const byHost = new Map();
  const bySlug = new Map();
  const byTitle = new Map();

  for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const filePath = path.join(projectsDir, entry.name, 'index.md');
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = parseFrontmatter(raw);
    const record = {
      slug: entry.name,
      filePath,
      raw,
      ...parsed,
    };
    bySlug.set(entry.name, record);
    if (parsed.data.title) {
      byTitle.set(parsed.data.title.toLowerCase().trim(), record);
    }
    const host = normHost(parsed.data.website);
    if (host && host !== 'github.com') {
      byHost.set(host, record);
    }
  }
  return { byHost, bySlug, byTitle };
}

function updateExistingWebsite(record, liveUrl) {
  const oldWebsite = record.data.website || '';
  if (normHost(oldWebsite) === normHost(liveUrl)) return false;

  let lines = record.rawFm.split(/\r?\n/);
  const hasWebsite = lines.some((l) => /^website\s*:/.test(l));
  const hasRepo = lines.some((l) => /^repoUrl\s*:/.test(l));
  const oldIsGithub = /github\.com/i.test(oldWebsite);

  if (hasWebsite) {
    lines = lines.map((l) =>
      /^website\s*:/.test(l) ? `website: ${yamlSingleQuote(liveUrl)}` : l
    );
  } else {
    lines.push(`website: ${yamlSingleQuote(liveUrl)}`);
  }

  if (oldIsGithub && !hasRepo) {
    lines.push(`repoUrl: ${yamlSingleQuote(oldWebsite)}`);
  }

  if (lines.some((l) => /^lastUpdated\s*:/.test(l))) {
    lines = lines.map((l) =>
      /^lastUpdated\s*:/.test(l) ? `lastUpdated: ${yamlSingleQuote(TODAY)}` : l
    );
  } else {
    lines.push(`lastUpdated: ${yamlSingleQuote(TODAY)}`);
  }

  const nextContent = `---\n${lines.join('\n')}\n---\n${record.body}`;
  fs.writeFileSync(record.filePath, nextContent, 'utf8');
  return true;
}

function writeNewProject({ slug, title, summary, status, sector, website, repoUrl, tags, body }) {
  const dir = path.join(projectsDir, slug);
  fs.mkdirSync(dir, { recursive: true });
  const tagList = tags.map(yamlSingleQuote).join(', ');
  const lines = [
    '---',
    `title: ${yamlSingleQuote(title)}`,
    `summary: ${yamlSingleQuote(summary)}`,
    `status: ${yamlSingleQuote(status)}`,
    `sectors: [${yamlSingleQuote(sector)}]`,
    `website: ${yamlSingleQuote(website)}`,
  ];
  if (repoUrl) {
    lines.push(`repoUrl: ${yamlSingleQuote(repoUrl)}`);
  }
  lines.push(
    `maintainers: ['volunteers@bettergov.ph']`,
    `tags: [${tagList}]`,
    `dateAdded: ${yamlSingleQuote(TODAY)}`,
    `lastUpdated: ${yamlSingleQuote(TODAY)}`,
    '---',
    '',
    body.trim(),
    ''
  );
  fs.writeFileSync(path.join(dir, 'index.md'), lines.join('\n'), 'utf8');
}

async function main() {
  const [lguPortals, aboutProjects] = await Promise.all([
    fetchLguPortals(),
    fetchAboutProjects(),
  ]);

  const existing = loadExistingProjects();
  let created = 0;
  let updated = 0;

  for (const proj of aboutProjects) {
    const slug = slugify(proj.name);
    const match =
      existing.byHost.get(proj.host) ||
      existing.bySlug.get(slug) ||
      existing.byTitle.get(proj.name.toLowerCase());

    if (match) {
      if (updateExistingWebsite(match, proj.url)) updated++;
      continue;
    }

    writeNewProject({
      slug,
      title: proj.name,
      summary: proj.description,
      status: mapAboutStatus(proj.status),
      sector: mapAboutCategoryToSector(proj.categories),
      website: proj.url,
      tags: ['bettergov', 'open-data'],
      body: `${proj.description}\n\nPart of the open-source civic tech suite by BetterGov.PH.`,
    });
    created++;
  }

  for (const lgu of lguPortals) {
    const baseSlug = `betterlgu-${slugify(lgu.name)}`;
    const title = `BetterLGU: ${lgu.name}`;
    const match =
      existing.byHost.get(lgu.host) ||
      existing.bySlug.get(baseSlug) ||
      existing.byTitle.get(title.toLowerCase());

    if (match) {
      if (updateExistingWebsite(match, lgu.url)) updated++;
      continue;
    }

    writeNewProject({
      slug: baseSlug,
      title,
      summary: `Independent civic transparency and public services portal for ${lgu.name}.`,
      status: lgu.status || 'stable',
      sector: 'Elections & Governance',
      website: lgu.url,
      repoUrl: lgu.repoUrl || '',
      tags: ['betterlgu', 'local-government'],
      body: `A community-maintained BetterLGU digital transparency and public services portal for ${lgu.name}, listed in the BetterLGU Directory by BetterGov.PH.`,
    });
    created++;
  }

  console.log(
    `Synced directory: ${aboutProjects.length} about.bettergov.ph projects, ${lguPortals.length} lgu.bettergov.ph portals checked. Created=${created}, Updated=${updated}.`
  );

  if (created > 0 || updated > 0) {
    execFileSync('node', [path.join(__dirname, 'build-directory-index.mjs')], {
      cwd: rootDir,
      stdio: 'inherit',
    });
  } else {
    console.log('No directory changes detected; skipping index rebuild.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
