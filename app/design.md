---
name: Content Simplify Analytics
source: content_simplify/design.md (Consulting Design System, reaffirmed 2026-10-22), adapted for dashboards
colors:
  # Surfaces and ink, taken unchanged from the Content Simplify site tokens
  page: '#f9faf8'
  card: '#ffffff'
  sunken: '#f3f4f2'
  band: '#edeeed'
  ink: '#191c1c'
  ink-2: '#404847'
  muted: '#68716f'
  hairline: '#bfc8c6'
  rule: '#191c1c'
  primary: '#285c57'
  primary-strong: '#184f49'
  primary-tint: '#c3f9f2'
  secondary: '#41627c'
  focus: '#365778'
  # Status bands, kept from Stage 07c (D-41): background, text, solid for bars
  good-bg: '#e3f1e6'
  good-fg: '#1d5a2c'
  good-solid: '#2e7d46'
  watch-bg: '#f7ecd2'
  watch-fg: '#6b4d00'
  watch-solid: '#b7791f'
  act-bg: '#f7dcdc'
  act-fg: '#8a1f1f'
  act-solid: '#b3261e'
  # Chart series, fixed order, validated (dataviz validate_palette.js, light, on #ffffff)
  series-1: '#008c7e'
  series-2: '#c08a2e'
  series-3: '#3568b8'
  series-4: '#b4553a'
  series-5: '#8b5c9e'
  series-6: '#5f8a2a'
  # One-hue ramp for magnitude (teal), light to dark
  seq-1: '#d4ece8'
  seq-2: '#9fd0c7'
  seq-3: '#5faea2'
  seq-4: '#2f8a7e'
  seq-5: '#285c57'
  seq-6: '#133f3a'
  # Chart chrome
  grid: '#e1e3e1'
  axis: '#bfc8c6'
  neutral-mid: '#edeeed'
typography:
  page-title:
    fontFamily: Catamaran
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 120%
    letterSpacing: -0.02em
  section:
    fontFamily: Spartan
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 130%
    letterSpacing: 0.01em
  label-caps:
    fontFamily: Spartan
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 130%
    letterSpacing: 0.14em
  body:
    fontFamily: Metrophobic
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 155%
  small:
    fontFamily: Metrophobic
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 145%
  kpi-hero:
    fontFamily: Spartan
    fontSize: 44px
    fontWeight: '200'
    lineHeight: 100%
    letterSpacing: -0.02em
  kpi:
    fontFamily: Spartan
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 110%
  table:
    fontFamily: Metrophobic
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 140%
spacing:
  base-unit: 4px
  scale: [4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px]
  gutter: 24px
  page-width: 1280px
  min-width: 1024px
  rule: 1px
  radius: 0px
---

# Content Simplify Analytics, design

This file is the spec for the look of the app. Where code and this file disagree, this file wins and the code is fixed. Tokens live in code at `app/src/web/theme.css` (Tailwind 4 `@theme`), which must match the frontmatter above; `npm run design` checks that.

## Brand and style

The app is the working half of the Content Simplify site, so it uses the site's own design system: the drafted blueprint look, vellum page, deep teal, hairline rules, square corners and no shadows. The site was reaffirmed on 2026-10-22 after five alternative looks were tried and rejected, so the app does not invent a sixth.

What changes for an app is density. The site is a marketing page with 120 px type and wide sections; a dashboard has to show twenty numbers on one screen. So the app keeps the site's colours, faces and lines, and scales the type and spacing down to a working tool.

Tools are named by the problem they solve, with the method in small caps underneath:

| Tool | Method line |
|---|---|
| Customer Retention Engine | RFM |
| Loyalty and Growth Dashboard | CLV and NPS |
| Click-to-Cash Leak Detector | RACE |
| Sales Funnel Leak Finder | AIDA |
| Growth Engine | AARRR and RARRA |

The wordmark is "Content Simplify" in Catamaran 700 with "Analytics" in Spartan label caps after a hairline. There is no symbol.

## Colours

Every colour has one job. Nothing else may appear in the app (the design gate fails on any hex not listed in the frontmatter).

- Page `#f9faf8` is the site's vellum. Cards are white `#ffffff` so data sits on the cleanest surface; the page behind them stays slightly grey so a card needs no shadow to stand out.
- Ink `#191c1c` for text and the structural rules (under the header, above the footer, under a section title). Ink 2 `#404847` for secondary text, muted `#68716f` for axis labels and method lines. Muted is one step darker than the site's outline grey `#707977`, which reaches only 4.48 to 1 on white; `#68716f` passes 4.5 to 1 on white, the page and the sunken fill.
- Hairline `#bfc8c6` for card borders, table rows and input borders.
- Primary teal `#285c57` is the one action colour: the main button, the selected step, the selected tab, links. It is not a chart colour, so a teal button never reads as a data series. Primary strong `#184f49` is its hover.
- Secondary steel `#41627c` for the secondary text button and the Analyst view label. Focus `#365778` is the 2 px focus ring.
- Status bands keep the Stage 07c values because they already pass the contrast tests in `tests/web/professional-look.test.ts`. The names change to plain words a shop owner uses: Good, Watch, Act (07c called them healthy, monitor, critical). A band is always shown as a word and a mark, never colour alone.

There is no dark theme. The app is a desktop tool for office hours and the site has none either; a theme switch nobody asked for is not built.

## Chart colours

Charts follow the dataviz method: the form first, colour last, and the palette is checked by script, not by eye.

- Categorical, fixed order, never cycled: teal `#008c7e`, ochre `#c08a2e`, blue `#3568b8`, rust `#b4553a`, plum `#8b5c9e`, olive `#5f8a2a`. Validated in light mode on `#ffffff`: lightness band, chroma floor, CVD separation (worst adjacent 11.7, protan), normal vision (worst adjacent 15.8) and 3 to 1 contrast all pass. For scatter and small multiples (all pairs) only the first three are used; they pass all pairs too (worst CVD 11.7, normal 16.0).
- A seventh series folds into "Other" in muted grey. RFM has seven segments today (more may come from the wave 03 spec), so segment charts are bar charts in one colour with the segment names on the axis, not eleven hues.
- Magnitude (heatmaps, one-measure bars): the teal ramp seq-1 to seq-6. Ordered marks such as funnel stages start at seq-3 (2.6 to 1 on white) so the lightest bar still shows; seq-1 and seq-2 are only for heatmap cells near zero.
- Above and below a target: teal arm against rust arm, with `#edeeed` as the neutral middle.
- Status colours are never a series. Rust and ochre sit near Act and Watch in hue, so a chart that shows bands does not also show categorical series; bands always carry their word.

## Typography

The site's three faces, self-hosted as woff2 in `app/public/fonts/` (Latin subset, OFL licence). No Google Fonts call: the app promises that nothing leaves the browser, and a font request from Google would send the visitor's address out on every visit.

- Catamaran 700: the page title only, 32 px.
- Spartan (League Spartan): section titles 600 at 20 px, label caps 700 at 11 px with 0.14 em tracking for card labels, table headers and the method line; KPI values. A headline KPI uses Spartan 200 at 44 px, the site's "stylized number", which is the signature of the look. Smaller KPIs use 600 at 28 px because thin strokes fail below about 36 px.
- Metrophobic 400: all body text at 15 px, small text at 13 px, table cells at 14 px.
- Numbers that line up (table columns, axis ticks, number inputs) use `font-variant-numeric: tabular-nums`. None of the three faces has tabular figures (checked 2026-11-10 in wave 02.2: no `tnum` feature and uneven digit widths), so those numbers use the `font-num` stack (`system-ui`, Segoe UI, Roboto) with tabular figures; the rest of the row keeps Metrophobic. KPI values stay in Spartan: a single number does not need to line up.
- Weights loaded: Catamaran 700; Spartan 200, 600, 700; Metrophobic 400. Nothing else, to keep the font weight under 120 KB (66 KB as built in wave 02.2, from the Fontsource 5.3.0 packages).

## Layout and spacing

- Desktop first. Content width up to 1280 px on a 12 column grid with 24 px gutters; at 1024 px the grid still holds. Below 768 px the app shows a "best on a computer" notice above the content and does not try to fit a dashboard on a phone.
- 4 px base unit, scale 4, 8, 12, 16, 24, 32, 48, 64.
- A fixed header (wordmark, tool name, Owner or Analyst switch, currency) with a 1 px ink rule under it, as on the site.
- A tool page has a left step rail (the five steps, one hairline column) and the work area to its right. Steps: Data in, Match columns, Data check, Dashboard, What to do next.
- Dashboards: a row of KPI cards (four at most), then two charts side by side, then the action cards, then (Analyst view) the table. One idea per row, read top to bottom.
- Left aligned throughout. Nothing is centred except a single empty state message.

## Elevation and depth

None. No box shadow, text shadow, blur or gradient anywhere (the existing style test enforces it). Depth comes from three things only: the white card on the vellum page, a 1 px border, and a sunken `#f3f4f2` fill for inputs, code and the table header.

## Shapes

Square corners everywhere, 0 px, as on the site: cards, buttons, inputs, tags, chart bars and tooltips. This is a deliberate break from the dataviz default of 4 px rounded bar ends; the blueprint look wins inside this brand. Bars keep a 2 px white gap between adjacent bars and stacked segments so they never merge.

Rules are 1 px in the app, not the site's 0.5 px, because half pixel lines drop out at 100 percent scaling on Windows laptops, where most owners will open it.

## Components

Built in plain React with Tailwind utilities on the tokens.

- Button: primary (teal fill, white Spartan 600 label), secondary (1 px ink border, ink label; hover fills ink, label turns white), text (steel, underline on hover). Height 36 px. No icon-only buttons without a label.
- Card: white, 1 px hairline border, 24 px padding, a label-caps title. No accent bar on the edge.
- KPI card: label caps, the value (KPI type), a one-line plain meaning under it, and if the measure has a band, a band tag. No gauge.
- Band tag: band background, band text colour, the word (Good, Watch, Act) in label caps and a small square of the solid colour before it. Square, not a pill.
- Step rail: the five steps as Spartan labels with a number in label caps; done steps get a teal check, the current step a 2 px teal rule on the left.
- Segmented switch (Owner, Analyst): two square segments, the selected one filled ink.
- Table: sticky sunken header in label caps, 1 px hairline rows, numbers right aligned with tabular figures, 36 px rows, first 25 rows then "Show all".
- Inputs and the column mapper: label caps over a field with a 1 px hairline border and a sunken fill; focus is the 2 px focus ring. The mapper is a two column table: your column, what it means.
- Data check list: one row per finding with the band tag and a plain sentence ("12 rows have no date. They were left out.").
- Action card: the band tag, one sentence on what is happening, one sentence on what to do, and the number it rests on.
- Notice (info, warning, error): a sunken box with a 2 px left rule in the matching colour and a word title. Used for the example data banner and the phone notice.
- Empty, loading and error states are designed, never browser defaults: loading is a static "Working on your file" line with the step name, not a spinner.
- Icons: a handful of inline SVG line icons at 16 px, 1.5 px stroke, in ink or muted. No icon font, no emoji.

## Charts

ECharts, loaded per tool so the first page stays light. One theme object at `app/src/web/echarts-theme.ts` built from these tokens.

- Pick the form first: one number is a KPI card, not a chart; a ranking is a horizontal bar sorted large to small; change over time is a line; a funnel is a vertical stage bar in the seq ramp with the conversion rate written between stages; share of a whole with up to five parts is a single stacked bar, never a pie or donut.
- One y axis per chart. Two measures on different scales are two charts.
- Gridlines `#e1e3e1`, horizontal only; axis line `#bfc8c6`; axis labels muted 12 px Metrophobic with tabular figures. No chart border, no chart background.
- Marks: bars at most 28 px thick with a 2 px gap; lines 2 px; points 8 px with a 2 px white ring where they overlap.
- Labels: direct labels on the bars that matter (the largest, the selected, the one the action card names), not on every bar. A legend is shown whenever there are two or more series; up to four series are also labelled at the line ends.
- Text never takes the series colour; values and labels stay in ink, ink 2 or muted.
- Every chart has a hover tooltip (white, 1 px hairline, square, label caps title, tabular figures) and a "Show as table" toggle so the numbers are always readable without colour.
- Title above the chart in Spartan 600 at 16 px, a one-line plain reading under it in ink 2 ("Three in ten customers bring in seven in ten of sales.").
- Charts export as PNG through ECharts with the white card background and the title included.

## Print

A4 portrait from the browser print dialog. White page, header with the tool name, the as-of date and the currency label, then KPI cards, charts and action cards; the step rail, buttons and switches are hidden. "Prepared with Content Simplify Analytics" at the end.

## Do and do not

Do: one action colour, square corners, colour only for data or a band, plain-word labels, numbers right aligned, a reading line under every chart, focus rings that show.

Do not: shadows, gradients, rounded corners, pills, emoji, a coloured accent bar on cards, numbered 01 02 03 markers where the content is not a sequence, a pie or donut, two y axes, a rainbow scale, centred page layouts, a dark theme, any colour not in the frontmatter.

## Accessibility

Body text at least 4.5 to 1, bars and band solids at least 3 to 1 against their track, a visible 2 px focus ring on every control, a keyboard path through all five steps, bands shown as words, every chart with a table view, `prefers-reduced-motion` turns chart animation off. axe runs in the end-to-end tests (wave 01.1).

## Enforcement

`npm run design` runs `scripts/design-gate.mjs`: every hex in `src/web/theme.css` and the scanned files must be a frontmatter colour, and no scanned file may contain a shadow, gradient, blur, radius above 0 or an emoji. In wave 02 it scans `theme.css` and the mockups; wave 04.1 widens it to all of `src/web/` when the old Stage 07c styles are replaced.
