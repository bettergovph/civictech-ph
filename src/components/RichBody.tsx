import { Fragment, type ReactNode } from 'react';

const ACCENT = '#0A44BD';
const CHART_PALETTE = ['#0A44BD', '#14415A', '#2563EB', '#0EA5E9', '#D97706', '#64748B', '#059669', '#7C3AED'];

type TableAlign = 'left' | 'center' | 'right';

interface ParsedTable {
  headers: string[];
  alignments: TableAlign[];
  rows: string[][];
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function parseMarkdownTable(lines: string[]): ParsedTable | null {
  if (lines.length < 2) return null;
  if (!lines.every((l) => l.includes('|'))) return null;
  const sepCells = splitTableRow(lines[1]);
  if (sepCells.length === 0 || !sepCells.every((c) => /^:?-{3,}:?$/.test(c))) return null;

  const headers = splitTableRow(lines[0]);
  if (headers.length !== sepCells.length) return null;

  const alignments: TableAlign[] = sepCells.map((c) => {
    if (c.startsWith(':') && c.endsWith(':')) return 'center';
    if (c.endsWith(':')) return 'right';
    return 'left';
  });

  const rows = lines.slice(2).map((l) => {
    const cells = splitTableRow(l);
    return headers.map((_, i) => cells[i] ?? '');
  });

  return { headers, alignments, rows };
}

export type ChartType = 'bar' | 'line' | 'pie';

export interface ParsedChart {
  type: ChartType;
  title: string;
  unit: string;
  items: Array<{ label: string; value: number }>;
}

export function parseChartBlock(block: string): ParsedChart | null {
  const match = block.match(/^```chart\s*\n([\s\S]*?)\n```$/i);
  if (!match) return null;

  let type: ChartType = 'bar';
  let title = '';
  let unit = '';
  const items: Array<{ label: string; value: number }> = [];

  for (const rawLine of match[1].split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();
    const lowerKey = key.toLowerCase();

    if (lowerKey === 'type' && (val === 'bar' || val === 'line' || val === 'pie')) {
      type = val;
    } else if (lowerKey === 'title') {
      title = val;
    } else if (lowerKey === 'unit') {
      unit = val;
    } else {
      const num = Number(val.replace(/[,₱$%\s]/g, ''));
      if (key && Number.isFinite(num)) {
        items.push({ label: key, value: num });
      }
    }
  }

  return items.length > 0 ? { type, title, unit, items } : null;
}

function formatChartValue(value: number, unit: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (!unit) return formatted;
  const currencyWithSuffix = unit.match(/^([₱$])([A-Za-z]+)$/);
  if (currencyWithSuffix) {
    return `${currencyWithSuffix[1]}${formatted}${currencyWithSuffix[2]}`;
  }
  if (unit === '%' || unit.startsWith(' ')) return `${formatted}${unit}`;
  if (/^[₱$]$/.test(unit)) return `${unit}${formatted}`;
  return `${formatted} ${unit}`;
}

function ChartFigure({ chart }: { chart: ParsedChart }) {
  const maxVal = Math.max(...chart.items.map((d) => Math.abs(d.value)), 1);

  if (chart.type === 'pie') {
    const total = chart.items.reduce((sum, d) => sum + Math.max(0, d.value), 0) || 1;
    const cx = 130;
    const cy = 120;
    const r = 88;
    const innerR = 46;
    let angle = -Math.PI / 2;

    const slices = chart.items.map((item, idx) => {
      const val = Math.max(0, item.value);
      const frac = val / total;
      const start = angle;
      const end = start + frac * Math.PI * 2;
      angle = end;
      const largeArc = frac > 0.5 ? 1 : 0;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const ix1 = cx + innerR * Math.cos(end);
      const iy1 = cy + innerR * Math.sin(end);
      const ix2 = cx + innerR * Math.cos(start);
      const iy2 = cy + innerR * Math.sin(start);
      const d =
        frac >= 0.9999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
      return {
        ...item,
        pct: Math.round(frac * 1000) / 10,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
        d,
      };
    });

    return (
      <figure
        style={{
          margin: '28px 0',
          padding: '20px',
          border: '1px solid #E5E5E5',
          background: '#FAFAFA',
          fontFamily: 'var(--font-sans)',
        }}
      >
        {chart.title && (
          <figcaption style={{ fontSize: 15, fontWeight: 700, color: '#111', marginBottom: 16, textAlign: 'center' }}>
            {chart.title}
          </figcaption>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
          <svg
            role="img"
            aria-label={chart.title || 'Pie chart'}
            viewBox="0 0 260 240"
            style={{ width: 220, height: 204, flexShrink: 0 }}
          >
            {slices.map((s, i) => (
              <path key={i} d={s.d} fill={s.color} stroke="#FAFAFA" strokeWidth="2" />
            ))}
          </svg>
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: '12px auto auto',
              columnGap: 10,
              rowGap: 8,
              alignItems: 'center',
            }}
          >
            {slices.map((s, i) => (
              <li key={i} style={{ display: 'contents', fontSize: 13, color: '#222' }}>
                <span style={{ width: 12, height: 12, background: s.color, display: 'inline-block' }} />
                <span style={{ fontWeight: 600, textAlign: 'left' }}>{s.label}:</span>
                <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatChartValue(s.value, chart.unit)} ({s.pct}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      </figure>
    );
  }

  if (chart.type === 'line') {
    const w = 640;
    const h = 280;
    const padL = 52;
    const padR = 24;
    const padT = 24;
    const padB = 46;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const count = chart.items.length;

    const points = chart.items.map((item, idx) => {
      const x = count === 1 ? padL + plotW / 2 : padL + (idx / (count - 1)) * plotW;
      const y = padT + plotH - (Math.max(0, item.value) / maxVal) * plotH;
      return { ...item, x, y };
    });

    const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPoints = `${padL},${padT + plotH} ${polyPoints} ${points[points.length - 1].x},${padT + plotH}`;

    return (
      <figure
        style={{
          margin: '28px 0',
          padding: '20px',
          border: '1px solid #E5E5E5',
          background: '#FAFAFA',
          fontFamily: 'var(--font-sans)',
        }}
      >
        {chart.title && (
          <figcaption style={{ fontSize: 15, fontWeight: 700, color: '#111', marginBottom: 12, textAlign: 'center' }}>
            {chart.title}
          </figcaption>
        )}
        <svg
          role="img"
          aria-label={chart.title || 'Line chart'}
          viewBox={`0 0 ${w} ${h}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gy = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={gy} x2={w - padR} y2={gy} stroke="#E5E5E5" strokeWidth="1" />
                <text x={padL - 8} y={gy + 4} textAnchor="end" fontSize="11" fill="#666">
                  {Math.round(maxVal * t * 10) / 10}
                </text>
              </g>
            );
          })}
          {points.length > 1 && <polygon points={areaPoints} fill="rgba(10, 68, 189, 0.08)" />}
          {points.length > 1 && (
            <polyline fill="none" stroke={ACCENT} strokeWidth="2.5" points={polyPoints} />
          )}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="4.5" fill={ACCENT} stroke="#fff" strokeWidth="1.5" />
              <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="#111">
                {formatChartValue(p.value, chart.unit)}
              </text>
              <text x={p.x} y={h - 14} textAnchor="middle" fontSize="11" fill="#444">
                {p.label.length > 14 ? `${p.label.slice(0, 12)}…` : p.label}
              </text>
            </g>
          ))}
        </svg>
      </figure>
    );
  }

  // Horizontal bar chart (works cleanly for long Philippine agency/category labels)
  return (
    <figure
      style={{
        margin: '28px 0',
        padding: '20px',
        border: '1px solid #E5E5E5',
        background: '#FAFAFA',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {chart.title && (
        <figcaption style={{ fontSize: 15, fontWeight: 700, color: '#111', marginBottom: 14, textAlign: 'center' }}>
          {chart.title}
        </figcaption>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {chart.items.map((item, idx) => {
          const pct = Math.max(2, Math.round((Math.max(0, item.value) / maxVal) * 100));
          return (
            <div key={idx}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4, gap: 8 }}>
                <span style={{ fontWeight: 600, color: '#111' }}>{item.label}</span>
                <span style={{ fontWeight: 700, color: ACCENT, whiteSpace: 'nowrap' }}>
                  {formatChartValue(item.value, chart.unit)}
                </span>
              </div>
              <div style={{ width: '100%', height: 14, background: '#E5E7EB' }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: CHART_PALETTE[idx % CHART_PALETTE.length],
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) return true;
  return /^https?:\/\//i.test(trimmed);
}

function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return /^https?:\/\//i.test(trimmed);
}

interface ParsedImage {
  url: string;
  alt: string;
  caption: string;
}

export function parseImageBlock(block: string): ParsedImage | null {
  const match = block.trim().match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/);
  if (!match) return null;
  const rawAlt = (match[1] ?? '').trim();
  const url = (match[2] ?? '').trim();
  const rawTitle = (match[3] ?? '').trim();
  if (!isSafeImageUrl(url)) return null;
  const caption = rawTitle || rawAlt;
  const alt = rawAlt || rawTitle || 'Article photo';
  return { url, alt, caption };
}

function renderLinkNode(key: number, href: string, label: string, breakWord = false): ReactNode {
  const external = /^https?:\/\//i.test(href);
  return (
    <a
      key={key}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      style={{
        color: ACCENT,
        textDecoration: 'underline',
        textUnderlineOffset: '3px',
        ...(breakWord ? { wordBreak: 'break-word' } : {}),
      }}
    >
      {label}
    </a>
  );
}

/** Parse inline Markdown (**bold**, *italic*, <u>underline</u>, ~~strikethrough~~, ==highlight==, `code`, [label](url)), {{link:url|label}}, {{email:addr|label}}, bare URLs, and email addresses into React nodes without HTML injection. */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\{\{link:([^|}]+?)(?:\|([^}]+))?\}\}|\{\{email:([^|}]+?)(?:\|([^}]+))?\}\}|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|<u>([^<]+)<\/u>|~~([^~]+)~~|==([^=]+)==|`([^`]+)`|(https?:\/\/[^\s<]+)|([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined) {
      const href = match[2].trim();
      const label = (match[3] ?? '').trim() || href;
      nodes.push(isSafeUrl(href) ? renderLinkNode(key++, href, label, label === href) : label);
    } else if (match[4] !== undefined) {
      const email = match[4].trim();
      const href = `mailto:${email}`;
      const label = (match[5] ?? '').trim() || email;
      nodes.push(isSafeUrl(href) ? renderLinkNode(key++, href, label, label === email) : label);
    } else if (match[6] !== undefined && match[7] !== undefined) {
      const label = match[6];
      const href = match[7].trim();
      nodes.push(isSafeUrl(href) ? renderLinkNode(key++, href, label) : label);
    } else if (match[8] !== undefined) {
      nodes.push(
        <strong key={key++} style={{ fontWeight: 700 }}>
          {match[8]}
        </strong>
      );
    } else if (match[9] !== undefined) {
      nodes.push(<em key={key++}>{match[9]}</em>);
    } else if (match[10] !== undefined) {
      nodes.push(<u key={key++}>{match[10]}</u>);
    } else if (match[11] !== undefined) {
      nodes.push(<del key={key++}>{match[11]}</del>);
    } else if (match[12] !== undefined) {
      nodes.push(
        <mark key={key++} className="rich-highlight">
          {match[12]}
        </mark>
      );
    } else if (match[13] !== undefined) {
      nodes.push(
        <code
          key={key++}
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '0.86em',
            background: '#F4F6FA',
            padding: '2px 5px',
          }}
        >
          {match[13]}
        </code>
      );
    } else if (match[14] !== undefined) {
      const rawUrl = match[14];
      const trailingMatch = rawUrl.match(/[.,;:!?)\]}]+$/);
      const trailing = trailingMatch ? trailingMatch[0] : '';
      const href = trailing ? rawUrl.slice(0, -trailing.length) : rawUrl;
      if (isSafeUrl(href)) {
        nodes.push(renderLinkNode(key++, href, href, true));
        if (trailing) nodes.push(trailing);
      } else {
        nodes.push(rawUrl);
      }
    } else if (match[15] !== undefined) {
      const email = match[15];
      nodes.push(renderLinkNode(key++, `mailto:${email}`, email, true));
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.map((n, i) => <Fragment key={i}>{n}</Fragment>);
}

/** Preserve single line breaks within a paragraph as <br /> elements. */
function renderLines(text: string): ReactNode[] {
  const lines = text.split('\n');
  return lines.map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {renderInline(line)}
    </Fragment>
  ));
}

interface RichBodyProps {
  blocks: string[];
  dropCap?: boolean;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeHeadingBlocks(blocks: string[]): string[] {
  const out: string[] = [];
  for (const raw of blocks) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('```') || !trimmed.includes('\n')) {
      out.push(trimmed);
      continue;
    }
    const lines = trimmed.split('\n');
    let buf: string[] = [];
    for (const line of lines) {
      if (/^#{2,3}\s+/.test(line.trim())) {
        if (buf.length > 0) {
          out.push(buf.join('\n'));
          buf = [];
        }
        out.push(line.trim());
      } else {
        buf.push(line);
      }
    }
    if (buf.length > 0) {
      out.push(buf.join('\n'));
    }
  }
  return out;
}

export function extractHeadings(blocks: string[]): { id: string; text: string }[] {
  return normalizeHeadingBlocks(blocks)
    .filter((b) => b.startsWith('## '))
    .map((b) => {
      const text = b.slice(3).trim();
      return { id: slugifyHeading(text), text };
    })
    .filter((h) => Boolean(h.id));
}

export function RichBody({ blocks, dropCap = false }: RichBodyProps) {
  let usedDropCap = false;
  const normalizedBlocks = normalizeHeadingBlocks(blocks);

  return (
    <>
      {normalizedBlocks.map((rawBlock, idx) => {
        const block = rawBlock.trim();
        if (!block) return null;

        // Horizontal rule
        if (/^---+$/.test(block)) {
          return (
            <hr
              key={idx}
              style={{
                border: 'none',
                borderTop: '1px solid #E5E5E5',
                margin: '32px 0',
              }}
            />
          );
        }

        // Subheadings (## or ###)
        if (block.startsWith('### ')) {
          return (
            <h3 key={idx} className="rich-h3">
              {renderInline(block.slice(4).trim())}
            </h3>
          );
        }
        if (block.startsWith('## ')) {
          const headingText = block.slice(3).trim();
          return (
            <h2 key={idx} id={slugifyHeading(headingText)} className="rich-h2">
              {renderInline(headingText)}
            </h2>
          );
        }

        // Chart block (```chart ... ```)
        const chart = parseChartBlock(block);
        if (chart) {
          return <ChartFigure key={idx} chart={chart} />;
        }

        // Inline photo with caption (![caption](url) or ![alt](url "caption"))
        const image = parseImageBlock(block);
        if (image) {
          return (
            <figure key={idx} className="rich-figure">
              <div className="rich-figure-frame">
                <img src={image.url} alt={image.alt} loading="lazy" />
              </div>
              {image.caption && <figcaption>{renderInline(image.caption)}</figcaption>}
            </figure>
          );
        }

        // Markdown pipe table
        const lines = block.split('\n');
        const table = parseMarkdownTable(lines);
        if (table) {
          return (
            <div
              key={idx}
              style={{
                margin: '28px 0',
                overflowX: 'auto',
                border: '1px solid #E5E5E5',
                fontFamily: 'var(--font-sans)',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 14,
                  lineHeight: 1.5,
                }}
              >
                <thead>
                  <tr style={{ background: '#F4F6FA', borderBottom: '2px solid #111' }}>
                    {table.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        style={{
                          padding: '10px 14px',
                          textAlign: table.alignments[hIdx] ?? 'left',
                          fontWeight: 700,
                          fontSize: 12,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          color: '#111',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      style={{
                        background: rIdx % 2 === 1 ? '#FAFAFA' : '#fff',
                        borderBottom: rIdx < table.rows.length - 1 ? '1px solid #E5E5E5' : 'none',
                      }}
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '10px 14px',
                            textAlign: table.alignments[cIdx] ?? 'left',
                            color: '#222',
                          }}
                        >
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // Blockquote (> ...)
        if (lines.every((l) => l.trim().startsWith('>'))) {
          const stripped = lines.map((l) => l.trim().replace(/^>\s?/, ''));
          let cite = '';
          if (stripped.length > 1 && /^(?:—|--)\s*\S/.test(stripped[stripped.length - 1])) {
            cite = stripped.pop()!.replace(/^(?:—|--)\s*/, '').trim();
          }
          const quoteText = stripped.filter(Boolean).join(' ');
          return (
            <blockquote key={idx} className="rich-quote">
              <p className="rich-quote-text">{renderInline(quoteText)}</p>
              {cite && <footer className="rich-quote-cite">— {renderInline(cite)}</footer>}
            </blockquote>
          );
        }

        // Checklist (- [ ] ... or - [x] ...)
        if (lines.every((l) => /^[-*]\s+\[[ xX]\]\s+/.test(l.trim()))) {
          return (
            <ul key={idx} className="rich-list rich-list-checklist">
              {lines.map((l, liIdx) => {
                const m = l.trim().match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
                const checked = m ? m[1].toLowerCase() === 'x' : false;
                const itemText = m ? m[2] : l.trim();
                return (
                  <li key={liIdx}>
                    <span
                      className={`rich-list-checkbox${checked ? ' is-checked' : ''}`}
                      aria-label={checked ? 'Checked' : 'Unchecked'}
                    >
                      {checked ? '✓' : ''}
                    </span>
                    <span>{renderInline(itemText)}</span>
                  </li>
                );
              })}
            </ul>
          );
        }

        // Unordered list (-, *, •, ○, ■, –)
        const bulletClassFor = (marker: string): string => {
          if (marker === '○' || marker === '◦') return 'rich-list-circle';
          if (marker === '■' || marker === '▪') return 'rich-list-square';
          if (marker === '–' || marker === '—') return 'rich-list-dash';
          return '';
        };
        if (lines.every((l) => /^[-*•○◦■▪–—]\s+/.test(l.trim()))) {
          const firstMarker = lines[0].trim().charAt(0);
          const listVariant = bulletClassFor(firstMarker);
          return (
            <ul key={idx} className={`rich-list${listVariant ? ` ${listVariant}` : ''}`}>
              {lines.map((l, liIdx) => {
                const trimmed = l.trim();
                const marker = trimmed.charAt(0);
                const itemVariant = bulletClassFor(marker);
                return (
                  <li
                    key={liIdx}
                    className={itemVariant && itemVariant !== listVariant ? itemVariant : undefined}
                  >
                    {renderInline(trimmed.replace(/^[-*•○◦■▪–—]\s+/, ''))}
                  </li>
                );
              })}
            </ul>
          );
        }

        // Ordered list (1. / a. / A. / i. / I.)
        const firstLine = lines[0].trim();
        const orderedVariant = /^\d+\.\s+/.test(firstLine)
          ? lines.every((l) => /^\d+\.\s+/.test(l.trim()))
            ? ''
            : null
          : /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\.\s+/.test(firstLine)
            ? lines.every((l) => /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\.\s+/.test(l.trim()))
              ? 'rich-list-lower-roman'
              : null
            : /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.\s+/.test(firstLine)
              ? lines.every((l) => /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.\s+/.test(l.trim()))
                ? 'rich-list-upper-roman'
                : null
              : /^[a-z]\.\s+/.test(firstLine)
                ? lines.every((l) => /^[a-z]\.\s+/.test(l.trim()))
                  ? 'rich-list-lower-alpha'
                  : null
                : /^[A-Z]\.\s+/.test(firstLine)
                  ? lines.every((l) => /^[A-Z]\.\s+/.test(l.trim()))
                    ? 'rich-list-upper-alpha'
                    : null
                  : null;
        if (orderedVariant !== null) {
          return (
            <ol key={idx} className={`rich-list${orderedVariant ? ` ${orderedVariant}` : ''}`}>
              {lines.map((l, liIdx) => (
                <li key={liIdx}>{renderInline(l.trim().replace(/^(?:\d+|[a-zA-Z]+)\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        // Plain paragraph (apply drop cap via CSS ::first-letter so screen readers don't split the first word)
        // Only paragraphs long enough to wrap past the initial cap get one, so a short
        // one-line opener never leaves the cap hanging into the next paragraph.
        const shouldDropCap =
          dropCap && !usedDropCap && idx === 0 && block.length >= 160 && /^[A-Za-z0-9]/.test(block);
        if (shouldDropCap) {
          usedDropCap = true;
          return (
            <p key={idx} className="article-lead-p">
              {renderLines(block)}
            </p>
          );
        }

        return <p key={idx}>{renderLines(block)}</p>;
      })}
    </>
  );
}
