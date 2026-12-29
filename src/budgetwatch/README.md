# Budget Watch (`/budgetwatch`)

A one-page explainer and its source page, built separately from the app. `scripts/build-budgetwatch.mjs`
renders them to finished HTML with their own stylesheet. The rest of the site's bundle does not change.
The page's only script is `scenes/steps.ts`, which tells pinned scenes which step the reader is at.

| To do this | Run or open |
| --- | --- |
| See the page while editing | `npm run dev`, then `/budgetwatch` or `/budgetwatch/sources` |
| See another budget status | `/budgetwatch?state=results-none` (development only; names in `sampleStatuses.ts`) |
| Build it without the production keys | `npm run build:preview`, then `npm run preview` |
| Check for typed figures and raw styles | `npm run budgetwatch:check` |
| Update the figures | `npm run budgetwatch:facts` (needs the editors' `.budgetwatch/` files) |

## Rules

- **Change the budget's status in `status.ts` only.** All wording that depends on it is in `statusCopy.ts`.
- **Never type a budget figure.** Use `<Fact id="F-554" />`, or `<Fact id="F-289" chart />` for a figure with a rounded form approved for charts. Use `<Bar fact max />` for bars. The build stops if a figure is not an approved one.
- **F-006 and F-007 go inside `<FactGroup includes={['F-536']}>`** with F-536. Nothing may hide, delay or shrink one of the three alone.
- **Colours, type and sizes come from `tokens.css`.**
- **One folder per section** in `sections/`. Class names start with the section, as in `.bw-s3-`. Sections do not import from each other. S3 is the reference.
- **Links must work by `href`.** Event handlers do nothing here, because the page is not a live React tree.

## Scenes

The HTML and CSS of a scene are its **finished** picture. That is what readers get with reduced motion, no
JavaScript, large text, a small window or on paper. The condition in `scenes/scenes.css` decides whether a
scene is pinned, before the first paint. Rules that hide a later step go inside a copy of that condition,
and a test compares the copies. See `scenes/Scene.tsx` and `sections/S3/S3.css`. `Fork` takes a `scene` prop
to be pinned in the same way.

For something that moves once when it comes into view, put `data-arrive=""` on its block. The script
turns that into `waiting` while the block is ahead of the reader, then `arrived`. Style only those two
values, inside `@media screen`. With reduced motion the script leaves the block alone:

```css
[data-arrive='waiting'] .bw-bar { transform: scaleX(0); }
[data-arrive='arrived'] .bw-bar { transition: transform var(--bw-bar-full-v1) var(--bw-ease-bar); }
```

`npm run build` stops if the letter's PDF, or another file the page links to, is missing from
`public/budgetwatch/`, or if a drawing is still a placeholder.

`sources/source-trace.md` is an approved document, printed as it is. Its figures are not checked against
`facts.generated.ts`.
