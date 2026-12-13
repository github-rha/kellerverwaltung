# Roadmap — Kellerverwaltung

## v0.1.0 — Core inventory tracking ✓

Add wines, browse them, adjust bottle counts. Data persists locally.
Installable PWA, works offline.

Plan: `docs/plan/v0.1.0-initial-version.md`

## v0.2.0 — Filter, sort, and producer grouping ✓

- Filter dashboard by wine type (red/white/sparkling/dessert)
- Filter dashboard by producer
- Sort by vintage or date added
- "More from this producer" button on wine detail

Plan: `docs/plan/v0.2.0-filter-sort-producer-grouping.md`

## v0.3.0 — Photo capture ✓

- Camera capture on the create wine form
- Capture label photo, resize to max 1200px, convert to AVIF, store in IndexedDB
- Display photo on wine detail view
- Photo cleaned up when wine is deleted

Plan: `docs/plan/v0.3.0-photo-capture.md`

## v0.4.0 — GitHub sync ✓

- Settings view (repo, PAT)
- Manual push to private GitHub repo
- Manual pull from GitHub repo
- Force-pull with confirmation
- Sync status indicator on dashboard
- "Set up sync" prompt when unconfigured

Plan: `docs/plan/v0.4.0-github-sync.md`

## v0.5.0 — CI pipeline ✓

- GitHub Actions: lint, type-check, schema validation
- Unit + integration tests in CI
- E2E tests via Playwright (WebKit)
- Auto-deploy to GitHub Pages on push to main

Plan: `docs/plan/v0.5.0-ci-pipeline.md`

## v0.6.0 — CSV import ✓

- Import wines from a CSV file (producer, name, type, vintage, bottles, notes)
- Preview import before committing (show count, flag validation errors per row)
- Skip or overwrite duplicates (matched by producer + name + vintage)

## v0.6.1 — Country field ✓

- Add `country` field to the wine data model and schema (string, defaults to `""`)
- Fixed list of wine-producing countries (not free text)
- Country picker on add-wine form and edit form
- Country shown on wine detail view
- Optional `country` column in CSV import (empty or absent → `""`)
- Filter by country on dashboard

## v0.7.0 — OCR pre-fill ✓

- After taking a label photo on the add-wine form, show a crop UI to select the
  label region, then send the image to the Claude API to pre-fill producer, name,
  vintage, and country
- User supplies their own Anthropic API key in Settings; stored in IndexedDB,
  never sent anywhere except api.anthropic.com
- Crop UI: drag-to-resize selection box with "Crop & Read" and "Skip" actions
- Images downscaled to 1568px max before sending to stay within API limits

Plan: `docs/plan/v0.7.0-ocr-prefill.md`

## v0.8.0 — UI tweaks + bottle history ✓

- Default sort: vintage descending
- Quick type filter pills (Red / White / Sparkling / Dessert) always visible on dashboard
- 0-bottle wines hidden by default; "Single bottle" and "0 bottles" filters in panel
- Bottle history: every +/− tap records a history entry (timestamp, delta, count after)
- History timeline shown on wine detail view, most-recent-first

Plan: `docs/plan/v0.8.0-ui-tweaks-bottle-history.md`

## v0.9.0 — Visual redesign ✓

UI inspired by [haeusler-wein.ch](https://haeusler-wein.ch) (source: https://github.com/github-rha/haeusler-wein).

- **Accent color**: `#A62A17` (brick red) replacing current `red-800`
- **Text color**: `#575757` (warm grey) replacing current `gray-900`
- **Borders/dividers**: `rgba(166, 42, 23, 0.2)` subtle red tint
- **PWA icon**: the Turmfalke (kestrel falcon) from `images/turmfalke.png` in haeusler-wein

## v0.9.1 — Bottle image filters and add button ✓

- Replace Red/White/Sparkling/Dessert text filter pills with `bottle-{type}.png` images
- Replace the "+" add button with `bottle-plus.png`

Plan: `docs/plan/v0.9.1-bottle-image-filters.md`

## v0.9.2 — Import & export ✓

- Move CSV import from dashboard header into Settings
- Add one-tap "Export to GitHub" in Settings: pushes `cellar-list.txt` (plain
  text, print-ready) with producer, name, vintage, bottles for all in-stock wines

Plan: `docs/plan/v0.9.2-import-export.md`

## v0.9.3 — Sync UX & inventory path ✓

- Replace Push/Pull buttons on dashboard with a single Sync button (push-only)
- Sync blocked if local cellar has fewer than 10 wines (prevents accidental overwrite)
- Pull / restore moved to Settings as "Restore from GitHub"
- Inventory files stored as `inventory/YYYY-MM-DD-cellar-list.txt`

Plan: `docs/plan/v0.9.3-sync-ux.md`

## v0.9.4 — Single filter row ✓

- Merge bottle type image buttons and Filter/Sort pills onto one line

Plan: `docs/plan/v0.9.4-filter-row.md`

## v0.9.5 — Filter UX improvements ✓

- Filter button shows funnel icon instead of "Filter" text
- Drop "Oldest" sort option; keep Vintage ↓, Vintage ↑, Newest
- Filter panel reordered: Bottles first, then Producer, Country
- Producer and Country filters replaced with autocomplete text inputs

Plan: `docs/plan/v0.9.5-filter-ux.md`

## v0.9.6 — Onboarding screen & filter dropdown fix ✓

- First-run onboarding overlay (shown once, dismissed with "Get started")
- Fix filter dropdown going off-screen: move Filter + Sort to left of bottle images

Plan: `docs/plan/v0.9.6-onboarding-filter-fix.md`

## v0.9.7 — Filter row reorder & cycling sort ✓

- Reorder filter row: filter dropdown → bottle images → sort button
- Replace the sort dropdown with a single button that cycles vintage ↓ → vintage ↑ → newest

Plan: `docs/plan/v0.9.7-filter-row-cycle-sort.md`

## v0.9.8 — Rosé wine type ✓

- Add `rose` as a fifth wine type throughout (schema, types, form, filter bar)
- Shrink bottle filter buttons so all five types fit on one line

Plan: `docs/plan/v0.9.8-rose-type.md`

## v0.9.9 — Review fixes & quality label ✓

- Default return in `sortWines()`; try/catch around OCR `JSON.parse`; remove dead `OcrResult.words`
- haeusler-wein.ch quality label in Settings

Plan: `docs/plan/v0.9.9-review-and-label.md`

## v0.9.10 — Session-persistent filters & Sommelier ✓

- Filters persist across navigation within a session (e.g. detail → back)
- "Sommelier" button on dashboard: describe a dish in plain text, get AI-powered
  wine pairing suggestions from your cellar (up to 10, ordered by best match)
- Recommendations include "Querschläger" label (unconventional pick) and
  "Drink now" label (wines at their ideal drinking window)
- Uses existing Claude API key (Haiku); entire cellar sent for context

Plan: `docs/plan/v0.9.10-session-filters-sommelier.md`

## v1.0.0 — Sommelier tool-use & header tap feedback ✓

- Sommelier now uses Claude's tool_use feature instead of free-text JSON
  output, eliminating parse errors caused by apostrophes / smart quotes /
  mixed delimiters in producer or wine names
- Drop the "at least 2 of each type" instruction from the sommelier prompt;
  Querschläger requirement preserved
- Add a red `border-wine` ring on the *Add wine* and *Settings* header
  buttons while pressed, matching the type-filter pattern (visible feedback
  for screen recordings)

Plan: `docs/plan/v1.0.0-sommelier-tool-use-tap-feedback.md`

## v1.0.1 — Security hardening ✓

- Content-Security-Policy added (`connect-src` limited to GitHub + Anthropic;
  `script-src` allows `unsafe-eval` for Ajv's runtime schema compilation)
- Settings recommends a fine-grained, repo-scoped GitHub token instead of a
  classic `repo`-scope token
- Remote photos validated as AVIF before being stored on pull
- Sommelier model upgraded to `claude-opus-4-8`

## v1.1.0 — Faster sync, dependency upgrades, Claude 5.5 models ✓

- Sync skips unchanged photos (SHA comparison) — sync time no longer grows
  with the number of photographed wines
- Netherlands added to the country list
- CSP drops `unsafe-eval` (precompiled schema validator); repo setting
  validated as `owner/repo`
- Sommelier on `claude-opus-5-5`, label OCR on `claude-haiku-5-5`
- SvelteKit 3 / Vite 8 / TypeScript 6 / Vitest 4; `npm audit` clean

Plan: `docs/plan/v1.1.0-dependency-upgrades.md`

## v1.1.1 — Register the service worker ✓

- `sw.js` is registered from the root layout, so the installed PWA starts
  offline (it was built but never registered before)

Plan: `docs/plan/v1.1.1-register-service-worker.md`

## v1.1.2 — Store load guard ✓

- Fix: adding a wine on a freshly loaded page wiped the cellar; every
  mutation now loads the stored cellar first

Plan: `docs/plan/v1.1.2-store-load-guard.md`

## Future (unscheduled)

- Onboarding: first-run screen when sync is unconfigured, with instructions for
  "Add to Home Screen" in Safari and how to set up GitHub sync (create private
  repo, generate fine-grained PAT, enter settings); shown once until dismissed
- Auto-push on visibility change
- JSON export/import for backup without GitHub
