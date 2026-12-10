# Content Simplify Analytics

A web app that reads a small business's customer, sales, campaign or survey file and shows dashboards with plain-language findings. The calculations run in the browser, and the uploaded file is not sent to a server.

Live app: https://app.contentsimplify.com

## The five tools

| Tool | Method | Question it answers |
|---|---|---|
| Customer Retention Engine | RFM | Who are your best customers, and who is slipping away? |
| Loyalty and Growth Dashboard | CLV and NPS | What is each customer worth over time, and would they recommend you? |
| Click-to-Cash Leak Detector | RACE | Which channel turns clicks into sales, and where does the money leak? |
| Sales Funnel Leak Finder | AIDA | Where do people drop out between seeing you and buying? |
| Growth Engine | AARRR and RARRA | Which stage of growth is holding the business back? |

Each tool accepts CSV or Excel files and has built-in example data.

## Run locally

Needs Node 22 or later.

```
cd app
npm ci
npm run dev        # http://localhost:5173
```

To build and serve the static version:

```
npm run build
npm run preview    # http://localhost:4173
```

## Checks

```
npm run check      # lint, typecheck, unit tests
npm run design     # colour and style rules from design.md
npm run size       # first-load size budget, after a build
npm run e2e        # browser tests; run "npx playwright install chromium" first
```

## Layout

- `app/src/engines/`: the five calculation engines, as plain TypeScript functions.
- `app/src/web/`: the React interface.
- `app/tests/`, `app/e2e/`: unit and browser tests. The test data is synthetic.
- `app/public/feedback.php`: the feedback form handler. It needs PHP and a config file that is not included. The Vite dev and preview servers do not run PHP, so sending feedback fails locally.
- `app/mockups/`: early static screens, built as a second page.

Some code comments refer to design documents, specs and decision numbers (such as `docs/specs/rfm.md` or `D-46`). Those documents are not part of this repository.

## Not in this repository

- Design documents, specs and the decision log.
- The original spreadsheet scripts the engines were ported from.
- CI configuration and the production deployment setup.
- The feedback mail config and the analytics IDs. Without the `VITE_UMAMI_SRC`, `VITE_UMAMI_WEBSITE_ID` and `VITE_GA4_ID` build variables, no analytics script loads.
- The history of the private repository this copy was taken from.

## Licence

MIT, see `LICENSE`. The fonts in `app/public/fonts/` (Catamaran, League Spartan, Metrophobic) are under the SIL Open Font License; their notices sit beside them. Third-party packages installed by npm keep their own licences.
