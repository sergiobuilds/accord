# Accord Design Tokens

Reference documentation for `design/tokens.css`, bridging Meta Astryx (`@astryxdesign/theme-neutral` and `@astryxdesign/theme-stone`) into Accord's CSS custom properties and Tailwind v4 `@theme inline` utilities. Dark mode is toggled via `<html data-theme="dark">` synchronized with `<Theme theme={themes[slug]} mode={mode}>`. Global CSS imports `@import "tailwindcss";` followed by `@import "../../design/tokens.css";` in `web/src/index.css`.

## 1. Color Tokens

### 1.1 Surfaces & Backgrounds

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--bg-app` | `var(--color-background-body, #f1f1f1)` | `var(--color-background-body, #1b1b1b)` | App outer canvas |
| `--surface` | `var(--color-background-surface, #ffffff)` | `var(--color-background-surface, #262626)` | Main panels, cards, secondary buttons |
| `--surface-2` | `var(--color-background-muted, #f1f1f1)` | `#2f2f2f` | Segmented tracks, plan blocks, muted pills, avatars |
| `--surface-3` | `#f7f7f7` | `#202020` | Board columns, hover rows, subtle wells |
| `--surface-raised` | `var(--color-background-card, #ffffff)` | `#2c2c2c` | Raised controls and switch thumbs |
| `--field-bg` | `var(--color-background-surface, #ffffff)` | `#1e1e1e` | Form inputs and editors |
| `--scrim` | `rgba(0, 0, 0, .42)` | `rgba(0, 0, 0, .66)` | Dialog backdrop |

### 1.2 Borders & Grid Hairlines

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--border` | `var(--color-border, rgba(0, 0, 0, .08))` | `var(--color-border, rgba(255, 255, 255, .10))` | Card borders, section dividers |
| `--border-subtle` | `rgba(0, 0, 0, .06)` | `rgba(255, 255, 255, .07)` | Row separators |
| `--border-strong` | `var(--color-border-emphasized, #d4d4d4)` | `var(--color-border-emphasized, #525252)` | Secondary buttons, menus, popovers |
| `--border-field` | `var(--color-border-control, #d4d4d4)` | `var(--color-border-control, #525252)` | Input field borders |
| `--border-dashed` | `rgba(0, 0, 0, .18)` | `rgba(255, 255, 255, .20)` | Dashed action buttons |
| `--border-checkbox` | `#919191` | `#737373` | Unchecked status boxes |
| `--grid-hour` / `--grid-half` | `.08` / `.04` | `.09` / `.045` | Timebox hour & half-hour gridlines |

### 1.3 Text & Ink

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--text-primary` | `var(--color-text-primary, #000000)` | `var(--color-text-primary, #ffffff)` | Headings, primary copy, selected nav |
| `--text-secondary` | `var(--color-text-secondary, #474747)` | `#d4d4d4` | Secondary labels, badges, buttons |
| `--text-subtle` | `var(--color-text-secondary, #474747)` | `var(--color-text-secondary, #9e9e9e)` | Subtitles, icons |
| `--text-muted` | `#737373` | `#8a8a8a` | Metadata, hints, completed strikethrough |
| `--text-on-ink` | `var(--color-on-accent, #ffffff)` | `var(--color-on-accent, #111111)` | Text on `--ink` primary controls |

### 1.4 Accent, Status & Indicators

Accord uses high-contrast monochrome ink (`--ink`) for primary focus and reserves red strictly for error/danger states.

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--ink` / `--pill-selected-bg` | `var(--color-accent, #1b1b1b)` | `var(--color-accent, #f1f1f1)` | Primary buttons, active switches, today pill |
| `--nav-selected-bg` | `rgba(0, 0, 0, .06)` | `rgba(255, 255, 255, .08)` | Active nav and hover surface |
| `--row-selected-bg` | `rgba(0, 0, 0, .045)` | `rgba(255, 255, 255, .06)` | Selected list row (no left accent bar) |
| `--danger` | `var(--color-text-error, #b91c1c)` | `var(--color-text-error, #f87171)` | Error alerts, destructive actions, blocked badges |
| `--now-line` | `#1b1b1b` | `#e5e5e5` | Current-time horizontal line and right-aligned `.now-pill` |
| `--now-label-text` | `#ffffff` | `#111111` | Text inside `.now-pill` |
| `--sunday` / `--saturday` | `#525252` | `#a3a3a3` | Weekend calendar headings |

### 1.5 Monochrome Role & Activity Scales

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--role-founder` | `#1b1b1b` | `#e5e5e5` | Tone 1 (Ink) |
| `--role-student` | `#333333` | `#d4d4d4` | Tone 2 (Charcoal) |
| `--role-accountant` | `#474747` | `#bdbdbd` | Tone 3 (Graphite) |
| `--role-extra-pink` | `#595959` | `#a8a8a8` | Tone 4 (Iron) |
| `--role-ai-builder` | `#6e6e6e` | `#969696` | Tone 5 (Slate) |
| `--role-extra-gray` | `#858585` | `#808080` | Tone 6 (Ash) |
| `--role-health` | `#919191` | `#737373` | Tone 7 (Silver) |
| `--activity-focus` / `--activity-neutral` / `--activity-distract` | `#2e2e2e` / `#9e9e9e` / `#d4d4d4` | `#d4d4d4` / `#6e6e6e` / `#424242` | Timebox 10-minute actual cells |

### 1.6 Wiki Editorial Tokens

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--wiki-canvas` | `var(--color-background-surface, #ffffff)` | `var(--color-background-surface, #262626)` | Document reader and editor background |
| `--wiki-sidebar` | `var(--color-background-body, #f1f1f1)` | `var(--color-background-body, #1b1b1b)` | Wiki explorer & inspector panels |
| `--wiki-link` | `#1b1b1b` | `#f1f1f1` | Internal `[[wikilink]]` text |
| `--wiki-code-bg` | `#f7f7f7` | `#1e1e1e` | Fenced code blocks |
| `--para-project` / `area` / `resource` / `archive` / `inbox` | `#1b1b1b` → `#9e9e9e` | `#f1f1f1` → `#666666` | Knowledge graph node shades |

## 2. Typography & Scale

2.1 Sans stack: `var(--font-family-body, "Figtree", "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, sans-serif)`.

2.2 Mono stack: `var(--font-family-code, ui-monospace, "SF Mono", Menlo, monospace)`.

2.3 Base size: `--text-base: 14px`, `--leading-base: 1.5`.

2.4 Font scale tokens: `--fs-9`, `--fs-9-5`, `--fs-10`, `--fs-10-5`, `--fs-11`, `--fs-11-5`, `--fs-12`, `--fs-12-5`, `--fs-13`, `--fs-15`, `--fs-20`, `--fs-30` (`28px`), `--fs-34`, `--fs-40`.

## 3. Elevation & Radii

3.1 Radii tokens: `--radius-2` (`3px`), `--radius-4` (`5px`), `--radius-5` (`6px`), `--radius-6` (`7px`), `--radius-7` (`8px`), `--radius-8` (`10px`), `--radius-10` (`12px`), `--radius-12` (`14px`), `--radius-14` (`16px`), `--radius-pill` (`999px`).

3.2 Elevation tokens: `--elev-block`, `--elev-menu`, `--elev-popover`, `--elev-modal` (neutral alpha shadows only; no glow or colored shadows).
