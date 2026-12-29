# Budget Watch (`/budgetwatch`)

A one-page explainer and its source page, built separately from the app. `scripts/build-budgetwatch.mjs`
renders them to finished HTML with their own stylesheet, font and script. The rest of the site's bundle does
not change.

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
- **Colours, type and sizes come from `tokens.css`.** Canvases read them through `motion/palette.ts`. Amber is public money and the two travelling lights, and nothing else.
- **Two ways, always equal.** The notice board and the office door have the same size, lines and light, and both answers appear at once.
- **One folder per section** in `sections/`. Class names start with `bw-`. Sections do not import from each other.
- **Links must work by `href`.** The page is not a live React tree, so event handlers in components do nothing.

## Motion

The HTML and CSS are the **finished** page. That is what readers get without JavaScript, and on paper. The
script in `motion/` starts from there, and with reduced motion it only draws the finished pictures.

- `loop.ts` runs one animation loop. It stops when nothing moves and when the tab is hidden. "Pause motion" stops everything that moves by itself.
- Everything that follows the reader depends on the **scroll position only**, so it plays backwards on the way up. Never store what has been seen.
- `route.ts` plans the ways round the words, in plain numbers. `road.ts` draws them. `lights.ts` draws one light for each project.
- `data-play` (bars, key words) plays each time something comes into view. `data-scroll` gives CSS a value from 0 to 1 and named steps: see `scroll.ts`.
- `wheel.ts` softens a notched mouse wheel, and leaves every other way of scrolling alone.
- `art/` holds the drawings as 3D lines and the code that draws them. They are plain modules with types beside them.

The still pictures in `public/budgetwatch/art/` are for readers without JavaScript. The build adds the two
fields of lights to them, from the same counts.

`npm run build` stops if the letter's PDF, or another file the page links to, is missing from
`public/budgetwatch/`.

`sources/source-trace.md` is an approved document, printed as it is. Its figures are not checked against
`facts.generated.ts`.
