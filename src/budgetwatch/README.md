# Budget Watch (`/budgetwatch`)

A one-page explainer, built separately from the app: `scripts/build-budgetwatch.mjs` renders it to
`dist/budgetwatch.html` with its own stylesheet and no script. The rest of the site's bundle does
not change.

| To do this | Run or open |
| --- | --- |
| See the page while editing | `npm run dev`, then `/budgetwatch` |
| See another budget status | `/budgetwatch?state=results-none` (development only; names in `sampleStatuses.ts`) |
| Build it without the production keys | `npm run build:preview`, then `npm run preview` |
| Check for typed figures and raw styles | `npm run budgetwatch:check` |
| Update the figures | `npm run budgetwatch:facts` (needs the editors' `.budgetwatch/` files) |

## Rules

- **Change the budget's status in `status.ts` only.** All wording that depends on it is in `statusCopy.ts`.
- **Never type a budget figure.** Use `<Fact id="F-554" />`, or `<Fact id="F-289" chart />` for a figure with a rounded form approved for charts. Use `factValue(id)` for bar lengths. The build stops if a figure is not an approved one.
- **F-006 and F-007 go inside `<FactGroup includes={['F-536']}>`** with F-536. They may not be shown without it.
- **Colours and fonts come from `tokens.css`.**
- **One folder per section** in `sections/`. Class names start with the section, as in `.bw-s3-`. Sections do not import from each other.
- **Links must work by `href`.** Event handlers do nothing here, because the page has no script.

`npm run build` also stops if the letter's PDF or another file the page links to is missing from
`public/budgetwatch/`.
