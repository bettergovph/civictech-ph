/**
 * Scans the source of /budgetwatch for things the page must not contain:
 *
 *   figures  a budget figure typed by hand instead of printed with <Fact>
 *   styles   a raw colour or font value instead of a token from tokens.css
 *   marks    a line the editors have marked as unverified: "[CHECK 3]"
 *
 *   npm run budgetwatch:check               all
 *   npm run budgetwatch:check -- figures    one of them
 *
 * Every build also checks the finished HTML for typed figures and marks (src/budgetwatch/checks), and stops.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { findStrayFigures, UNVERIFIED } from '../src/budgetwatch/checks/strayFigures';

const SOURCE_DIR = fileURLToPath(new URL('../src/budgetwatch/', import.meta.url));

/** Not page content: the figures themselves, the checks, made-up statuses, tokens, and the Markdown reader. */
const NOT_SCANNED = [/^facts\.generated\.ts$/, /^checks\//, /^sampleStatuses\.ts$/, /^tokens\.css$/, /^fonts\//, /^sources\/markdown\.ts$/];

/** Drawing code. It prints no figures, so only its colours are checked. */
const DRAWING = /^(?:motion|art)\//;

/** Attributes and properties that hold code, not words a reader sees. */
const CODE_NAMES = new Set([
  'className', 'id', 'href', 'src', 'srcSet', 'sizes', 'd', 'points', 'viewBox', 'transform', 'width', 'height', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'key', 'htmlFor', 'aria-labelledby', 'aria-describedby', 'style', 'fill', 'stroke', 'strokeWidth', 'strokeDasharray',
  'strokeLinecap', 'strokeLinejoin', 'colSpan', 'rowSpan', 'tabIndex', 'loading', 'decoding', 'fetchPriority', 'rel', 'target', 'url', 'asOf',
  'signedOn', 'on', 'preserveAspectRatio', 'vectorEffect', 'includes', 'labelledBy', 'data-scroll', 'data-steps', 'data-horizon', 'scroll', 'steps', 'media',
]);

const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;
const NAMED_COLOR = /\b(?:black|white|red|green|blue|navy|gr[ae]y|silver|yellow|orange|purple|pink|brown|teal|maroon|lime|aqua|cyan|magenta|gold|beige|crimson|tomato|coral|(?:dark|light|medium|deep|dim|slate|royal|steel|sky|midnight)[a-z]+)\b/i;
const COLOR_PROPERTY = /^(?:color|.*-color|background(?:-image)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|outline|fill|stroke|box-shadow|text-shadow|text-decoration|column-rule|filter)$/;
const FONT_PROPERTY = /^(?:font|font-family|font-size|font-weight|line-height|letter-spacing|word-spacing)$/;
const FONT_KEYWORD = /^(?:inherit|initial|unset|normal|0)$/;

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The reason a declaration is not allowed, or null. */
function rawStyle(property: string, value: string): string | null {
  const withoutTokens = value.replace(/var\(--[\w-]+\)/g, '').replace(/url\([^)]*\)/g, '');
  if (/var\([^)]*,/.test(value)) return 'a var() with a raw fallback';
  if (COLOR.test(withoutTokens) || (COLOR_PROPERTY.test(property) && NAMED_COLOR.test(withoutTokens))) return 'a raw colour';
  if (FONT_PROPERTY.test(property) && withoutTokens.trim() && !FONT_KEYWORD.test(value.trim())) return 'a raw font value';
  return null;
}

export function scanCss(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const problems: string[] = [];
  for (const match of clean.matchAll(/(?<=[{;]\s*)(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const [, property, value] = match;
    const reason = rawStyle(property, value);
    const line = clean.slice(0, match.index).split('\n').length;
    if (reason) problems.push(`${line}: ${reason}: ${property}: ${value.trim()}`);
  }
  // Text added by CSS is invisible to the check of the finished page.
  for (const match of clean.matchAll(/(?<![\w-])content\s*:\s*(["'])(.*?)\1/g)) {
    if (findStrayFigures(match[2]).length) problems.push(`${clean.slice(0, match.index).split('\n').length}: a figure in CSS content: ${match[2]}`);
  }
  return problems;
}

export function scanTypeScript(source: string, fileName = 'file.tsx'): { figures: string[]; styles: string[] } {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const figures: string[] = [];
  const styles: string[] = [];
  const at = (node: ts.Node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;

  const figure = (node: ts.Node, text: string) => {
    const stray = findStrayFigures(text);
    if (stray.length) figures.push(`${at(node)}: ${stray.join(', ')} in "${text.replace(/\s+/g, ' ').trim().slice(0, 100)}"`);
  };
  const styleValue = (node: ts.Node, property: string, value: string) => {
    const reason = rawStyle(property, value);
    if (reason) styles.push(`${at(node)}: ${reason}: ${property}: ${value}`);
  };
  const literalText = (node: ts.Node): string | null => {
    if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text;
    if (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand)) return `-${node.operand.text}`;
    return null;
  };

  const visit = (node: ts.Node, inCode: boolean) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxText(node)) figure(node, node.text);
    else if (ts.isStringLiteralLike(node)) {
      if (!inCode && !/^F-\d+$/.test(node.text)) figure(node, node.text);
    } else if (ts.isTemplateExpression(node)) {
      if (!inCode) figure(node, [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' … '));
    } else if (ts.isJsxExpression(node) && node.expression && ts.isNumericLiteral(node.expression) && !ts.isJsxAttribute(node.parent)) {
      figure(node, node.expression.text);
    }

    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(file);
      const value = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      const text = value && literalText(value);
      if (text !== null && text !== undefined && /^(?:fill|stroke|color|stopColor|floodColor|fontFamily|fontSize|fontWeight|letterSpacing)$/.test(name)) {
        styleValue(node, kebab(name), text);
      }
      ts.forEachChild(node, (child) => visit(child, CODE_NAMES.has(name)));
      return;
    }
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(file).replace(/['"]/g, '');
      const text = literalText(node.initializer);
      if (text !== null && inCode) styleValue(node, name.startsWith('--') ? name : kebab(name), text);
      visit(node.initializer, inCode || CODE_NAMES.has(name));
      return;
    }
    // new Error('...') is for engineers, and never printed.
    if (ts.isNewExpression(node)) return;
    if (ts.isCallExpression(node) && /^console\./.test(node.expression.getText(file))) return;
    // 'h1, h2' given to querySelector and its relatives is a selector, never words on the page.
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(?:querySelector(?:All)?|closest|matches)$/.test(node.expression.name.text)) {
      node.arguments.forEach((argument) => visit(argument, true));
      visit(node.expression.expression, inCode);
      return;
    }
    ts.forEachChild(node, (child) => visit(child, inCode));
  };
  visit(file, false);
  return { figures, styles };
}

/** Drawing code gets its colours from tokens.css (motion/palette.ts), never from itself. */
export function scanDrawing(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, (comment) => comment.replace(/[^\n]/g, ' '));
  return [...code.matchAll(/(["'`])(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^"'`]*)\1/gi)]
    .map((match) => `${code.slice(0, match.index).split('\n').length}: a raw colour: ${match[0]}`);
}

export function scanSource(dir = SOURCE_DIR): { figures: string[]; styles: string[]; marks: string[]; files: number } {
  const result = { figures: [] as string[], styles: [] as string[], marks: [] as string[], files: 0 };
  for (const entry of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort()) {
    const name = entry.split(path.sep).join('/');
    if (!/\.(?:tsx?|js|css|svg)$/.test(name) || NOT_SCANNED.some((pattern) => pattern.test(name))) continue;
    result.files++;
    const source = fs.readFileSync(path.join(dir, entry), 'utf8');
    result.marks.push(...(source.match(UNVERIFIED) ?? []).map((mark) => `${name}: ${mark}`));
    if (DRAWING.test(name) && /\.[jt]s$/.test(name)) {
      result.styles.push(...scanDrawing(source).map((problem) => `${name}:${problem}`));
    } else if (/\.tsx?$/.test(name)) {
      const found = scanTypeScript(source, name);
      result.figures.push(...found.figures.map((problem) => `${name}:${problem}`));
      result.styles.push(...found.styles.map((problem) => `${name}:${problem}`));
    } else if (name.endsWith('.css')) {
      result.styles.push(...scanCss(source).map((problem) => `${name}:${problem}`));
    } else if (/<text\b/.test(source)) {
      result.figures.push(`${name}:1: words inside a drawing cannot be checked, read aloud or translated`);
    }
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = process.argv[2];
  const { figures, styles, marks, files } = scanSource();
  const problems = [
    ...marks.map((problem) => `unverified    ${problem}`),
    ...(only === 'styles' ? [] : figures.map((problem) => `typed figure  ${problem}`)),
    ...(only === 'figures' ? [] : styles.map((problem) => `raw style     ${problem}`)),
  ];
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`budgetwatch source: ${only ?? 'figures and styles'} OK (${files} files)`);
}
