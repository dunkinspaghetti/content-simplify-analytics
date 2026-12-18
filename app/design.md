---
name: Content Simplify Analytics
source: content_simplify redesign (design/redesign-preview, 2026-12-18), adapted for dashboards
colors:
  # Surfaces and ink, taken from the Content Simplify site tokens
  page: '#faf8f4'
  card: '#ffffff'
  sunken: '#f5f2eb'
  band: '#efe7d6'
  ink: '#181c19'
  ink-2: '#525853'
  muted: '#686f69'
  hairline: '#e5e1d8'
  edge: '#cfc8ba'
  rule: '#e5e1d8'
  primary: '#1f4b38'
  primary-strong: '#163829'
  primary-tint: '#e4efe9'
  secondary: '#3d6b54'
  focus: '#1f4b38'
  # The two greens of the curved leaves mark
  leaf-dark: '#1f3d30'
  leaf-light: '#7f9f79'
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
  # One-hue ramp for magnitude (forest, from the leaf greens), light to dark
  seq-1: '#e4efe9'
  seq-2: '#b9d1bd'
  seq-3: '#7f9f79'
  seq-4: '#4f7a5e'
  seq-5: '#1f4b38'
  seq-6: '#122e22'
  # Chart chrome
  grid: '#ece8df'
  axis: '#cfc8ba'
  neutral-mid: '#efe7d6'
typography:
  page-title:
    fontFamily: Fraunces
    fontSize: 34px
    fontWeight: '600'
    lineHeight: 115%
    letterSpacing: -0.015em
  section:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 130%
    letterSpacing: -0.01em
  label:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 135%
  body:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 155%
  small:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 145%
  kpi-hero:
    fontFamily: Fraunces
    fontSize: 46px
    fontWeight: '600'
    lineHeight: 100%
    letterSpacing: -0.02em
  kpi:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 110%
  table:
    fontFamily: Plus Jakarta Sans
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
  radius: [8px, 12px, 20px, pill]
  shadow: [card, card-hover]
---

# Content Simplify Analytics, design

This file is the spec for the look of the app. Where code and this file disagree, this file wins and the code is fixed. Tokens live in code at `app/src/web/theme.css` (Tailwind 4 `@theme`), which must match the frontmatter above; `npm run design` checks that.

## Brand and style

The app is the working half of the Content Simplify site, so it uses the site's own look as redesigned in December 2026: a warm paper page, deep forest green, white cards with rounded corners and a soft shadow, a Fraunces serif for page titles and Plus Jakarta Sans for everything else. The curved leaves mark sits in the header.

What changes for an app is density. The site is a reading page with large type and wide sections; a dashboard has to show twenty numbers on one screen. So the app keeps the site's colours, faces, corners and shadow, and scales the type and spacing down to a working tool.

Tools are named by the problem they solve, with the method in a small label underneath:

| Tool | Method line |
|---|---|
| Customer Retention Engine | RFM |
| Loyalty and Growth Dashboard | CLV and NPS |
| Click-to-Cash Leak Detector | RACE |
| Sales Funnel Leak Finder | AIDA |
| Growth Engine | AARRR and RARRA |

The wordmark is the curved leaves mark (`app/public/brand-mark.svg`, the site's own file) followed by "Content" in ink and "Simplify" in forest, Plus Jakarta Sans 700, then "Analytics" in ink 2 after a thin rule. The mark grows in once on load and sways on hover.

## Colours

Every colour has one job. Nothing else may appear in the app (the design gate fails on any hex not listed in the frontmatter).

- Page `#faf8f4` is the site's warm paper. Cards are white `#ffffff` so data sits on the cleanest surface.
- Ink `#181c19` for text. Ink 2 `#525853` for secondary text, muted `#686f69` for axis labels and method lines; muted passes 4.5 to 1 on white (5.2), the page (4.9) and the sunken fill (4.6).
- Hairline `#e5e1d8` for card borders, table rows and the header and footer rules. Edge `#cfc8ba` for input borders and the hover border of a clickable card, so a field reads as a field.
- Primary forest `#1f4b38` is the one action colour: the main button, the selected step, the selected tab. It is not a chart colour, so a green button never reads as a data series. Primary strong `#163829` is its hover; white on it is 9.9 to 1.
- Secondary `#3d6b54` for links and the text button (5.8 to 1 on the page). Focus `#1f4b38` is the 2 px focus ring.
- Leaf dark `#1f3d30` and leaf light `#7f9f79` are the two greens of the mark. They live in the mark file and the ramp, not in the interface.
- Status bands keep the Stage 07c values because they already pass the contrast tests. The words are plain: Good, Watch, Act. A band is always shown as a word and a mark, never colour alone.

There is no dark theme. The app is a desktop tool for office hours and the site has none either.

## Chart colours

Charts follow the dataviz method: the form first, colour last, and the palette is checked by script, not by eye.

- Categorical, fixed order, never cycled: teal `#008c7e`, ochre `#c08a2e`, blue `#3568b8`, rust `#b4553a`, plum `#8b5c9e`, olive `#5f8a2a`. Validated in light mode on `#ffffff`: lightness band, chroma floor, CVD separation (worst adjacent 11.7, protan), normal vision (worst adjacent 15.8) and 3 to 1 contrast all pass. For scatter and small multiples (all pairs) only the first three are used; they pass all pairs too (worst CVD 11.7, normal 16.0).
- A seventh series folds into "Other" in muted grey. RFM has seven segments today (more may come from the wave 03 spec), so segment charts are bar charts in one colour with the segment names on the axis, not eleven hues.
- Magnitude (heatmaps, one-measure bars): the forest ramp seq-1 to seq-6, built from the leaf greens. Ordered marks such as funnel stages start at seq-3 (2.9 to 1 on white) so the lightest bar still shows; seq-1 and seq-2 are only for heatmap cells near zero.
- Above and below a target: teal arm against rust arm, with `#efe7d6` as the neutral middle.
- Status colours are never a series. Rust and ochre sit near Act and Watch in hue, so a chart that shows bands does not also show categorical series; bands always carry their word.

## Typography

The site's two faces, self-hosted as woff2 in `app/public/fonts/` (Latin subset, OFL licence, from the Fontsource packages). No Google Fonts call: the app promises that nothing leaves the browser, and a font request from Google would send the visitor's address out on every visit.

- Fraunces 600: the page title (34 px) and the headline KPI (46 px), the site's display serif.
- Plus Jakarta Sans 400, 600, 700: section titles 600 at 20 px; labels 600 at 13 px in sentence case for card titles, table headers and the method line; buttons 600; smaller KPIs 600 at 28 px; body text 400 at 15 px, small text 13 px, table cells 14 px. Labels are never set in tracked capitals.
- Numbers that line up (table columns, axis ticks, number inputs) use the `font-num` stack (`system-ui`, Segoe UI, Roboto) with tabular figures; the rest of the row keeps Plus Jakarta Sans.
- Weights loaded: Fraunces 600; Plus Jakarta Sans 400, 600, 700. Nothing else, to keep the fonts near 55 KB.

## Layout and spacing

- Desktop first. Content width up to 1280 px on a 12 column grid with 24 px gutters; at 1024 px the grid still holds. Below 768 px the app shows a "best on a computer" notice above the content and does not try to fit a dashboard on a phone.
- 4 px base unit, scale 4, 8, 12, 16, 24, 32, 48, 64.
- A fixed header (wordmark, tool name, Owner or Analyst switch, currency) with a 1 px hairline under it, as on the site.
- A tool page has a left step rail (the five steps, one hairline column) and the work area to its right. Steps: Data in, Match columns, Data check, Dashboard, What to do next.
- Dashboards: a row of KPI cards (four at most), then two charts side by side, then the action cards, then (Analyst view) the table. One idea per row, read top to bottom.
- Left aligned throughout. Nothing is centred except a single empty state message.

## Elevation and depth

Depth comes from the white card on the warm page, a 1 px hairline border and one soft shadow token, `--shadow-card` (`0 1px 2px` at 4 percent ink plus `0 8px 24px -12px` at 8 percent ink). Clickable cards lift 2 px on hover with `--shadow-card-hover`. The chart tooltip uses the card shadow. Nothing else casts a shadow, and there is no blur, glow or gradient anywhere. Inputs, code and the table header sit on the sunken `#f5f2eb` fill or white with the edge border.

## Shapes

Rounded, from the site's radius scale: cards and sunken panels 20 px (`rounded-card`), notices and the tooltip 12 px (`rounded-md`), inputs and selects 8 px (`rounded-sm`), buttons, the Owner and Analyst switch and band tags as pills (`rounded-full`). Chart bars have 4 px corners and keep a 2 px white gap between adjacent bars and stacked segments so they never merge.

Rules are 1 px, because half pixel lines drop out at 100 percent scaling on Windows laptops, where most owners will open it.

## Components

Built in plain React with Tailwind utilities on the tokens.

- Button: primary (forest fill, white label), secondary (1 px ink border, ink label; hover fills ink, label turns white), text (secondary green, underline on hover). Height 40 px, pill shape, colour eases on hover. No icon-only buttons without a label.
- Card: white, 1 px hairline border, 20 px corners, the card shadow, 24 px padding, a sentence-case label title. No accent bar on the edge.
- KPI card: the label, the value (KPI type), a one-line plain meaning under it, and if the measure has a band, a band tag. No gauge.
- Band tag: band background, band text colour, the word (Good, Watch, Act) as a label and a small dot of the solid colour before it, in a pill.
- Step rail: the five steps as labels with a number; done steps get a forest check, the current step a 2 px forest rule on the left.
- Segmented switch (Owner, Analyst): two segments in a pill, the selected one filled ink.
- Table: sticky sunken header in labels, 1 px hairline rows, numbers right aligned with tabular figures, 36 px rows, first 25 rows then "Show all".
- Inputs and the column mapper: a label over a white field with an 8 px corner and the edge border; focus is the 2 px focus ring. The mapper is a two column table: your column, what it means.
- Data check list: one row per finding with the band tag and a plain sentence ("12 rows have no date. They were left out.").
- Action card: the band tag, one sentence on what is happening, one sentence on what to do, and the number it rests on.
- Notice (info, warning, error): a sunken box with 12 px corners, a 4 px left rule in the matching colour and a label title. Used for the example data banner and the phone notice.
- Empty, loading and error states are designed, never browser defaults: loading is a static "Working on your file" line with the step name, not a spinner.
- Icons: a handful of inline SVG line icons at 16 px, 1.5 px stroke, in ink or muted. No icon font, no emoji.

## Charts

ECharts, loaded per tool so the first page stays light. One theme object at `app/src/web/echarts-theme.ts` built from these tokens.

- Pick the form first: one number is a KPI card, not a chart; a ranking is a horizontal bar sorted large to small; change over time is a line; a funnel is a vertical stage bar in the seq ramp with the conversion rate written between stages; share of a whole with up to five parts is a single stacked bar, never a pie or donut.
- One y axis per chart. Two measures on different scales are two charts.
- Gridlines `#ece8df`, horizontal only; axis line `#cfc8ba`; axis labels muted 12 px with tabular figures. No chart border, no chart background.
- Marks: bars at most 28 px thick with a 2 px gap; lines 2 px; points 8 px with a 2 px white ring where they overlap.
- Labels: direct labels on the bars that matter (the largest, the selected, the one the action card names), not on every bar. A legend is shown whenever there are two or more series; up to four series are also labelled at the line ends.
- Text never takes the series colour; values and labels stay in ink, ink 2 or muted.
- Every chart has a hover tooltip (white, 1 px edge border, 12 px corners, the card shadow, a label title, tabular figures) and a "Show as table" toggle so the numbers are always readable without colour.
- Title above the chart in Plus Jakarta Sans 600 at 16 px, a one-line plain reading under it in ink 2 ("Three in ten customers bring in seven in ten of sales.").
- Charts export as PNG through ECharts with the white card background and the title included.

## Print

A4 portrait from the browser print dialog. White page, header with the tool name, the as-of date and the currency label, then KPI cards, charts and action cards; the step rail, buttons and switches are hidden. "Prepared with Content Simplify Analytics" at the end.

## Motion

Motion is there to make the app feel alive, never to slow it down. Cards rise 12 px and fade in once when a page opens (480 ms, eased out, the first four staggered by 60 ms). The leaf mark grows in on load and sways on hover. Clickable cards lift on hover and buttons ease their colour. ECharts keeps its own entry animation. Under `prefers-reduced-motion` all of it is off, and print shows no motion and no shadow.

## Do and do not

Do: one action colour, rounded cards with the one soft shadow, colour only for data or a band, sentence-case labels, numbers right aligned, a reading line under every chart, focus rings that show.

Do not: hard or coloured shadows, glows, gradients, blur, emoji, tracked capitals, a coloured accent bar on cards, numbered 01 02 03 markers where the content is not a sequence, a pie or donut, two y axes, a rainbow scale, centred page layouts, a dark theme, any colour not in the frontmatter.

## Accessibility

Body text at least 4.5 to 1, bars and band solids at least 3 to 1 against their track, a visible 2 px focus ring on every control, a keyboard path through all five steps, bands shown as words, every chart with a table view, `prefers-reduced-motion` turns chart animation off. axe runs in the end-to-end tests (wave 01.1).

## Enforcement

`npm run design` runs `scripts/design-gate.mjs` over `src/web/`: every hex must be a frontmatter colour; shadows may only be `shadow-card`, `shadow-card-hover` or `var(--shadow-…)`; corners only `rounded-sm`, `rounded-md`, `rounded-card`, `rounded-full` (or 8, 12 and 20 px in CSS; chart options set their own 4 px bar and 12 px tooltip corners); and no gradient, blur or emoji.

