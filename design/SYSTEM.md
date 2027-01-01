# Accord Design System

Design rules for creating and editing UI in `web/`. Canonical token values live in `design/tokens.css`, and token usage is documented in `design/tokens.md`. `web/tests/design-guard.test.ts` enforces Section 3 prohibitions via `pnpm test:web`.

## 1. Core Principles

1.1 **Meta Astryx Official Themes (`@astryxdesign/core` v0.7.36 + `@astryxdesign/theme-neutral` · `theme-stone`)**: Inherit official Neutral/Stone tokens (`#F1F1F1` / dark `#1B1B1B` body, `#FFFFFF` / dark `#262626` surface, `#1B1B1B` / dark `#F1F1F1` high-contrast accent, Figtree + Pretendard + JetBrains Mono typography).

1.2 **Frame First · 3 Core Axes**: Place only **Planner · Projects · Wiki** (plus Settings) inside `<AppShell variant="elevated">` + `<SideNav>`. Prefer official Astryx components (`TreeList`, `Outline`, `CodeDiff`, `TabList`, `Toolbar`, `Dialog`, `Drawer`, `MoreMenu`, `Switch`, `SegmentedControl`).

1.3 **Calm 2-Pane Default**: Avoid crowded 4-column layouts (the Wiki right inspector is closed by default, and secondary actions live in `MoreMenu`).

1.4 **Tokens Only**: Never hardcode hex/rgb colors or `<input type="color">` pickers in stylesheets or `.tsx` components. Use `design/tokens.css` and Astryx semantic tokens.

1.5 **Layout Parity Across Light & Dark**: Dark mode changes only `<Theme theme={themes[slug]} mode={mode}>` and CSS tokens—never structural layout.

## 2. Component Rules

| Component | Rule |
|---|---|
| Cards | `--surface` background, `1px solid var(--border)`, `12px` radius (`--radius-10`/`--radius-12`). Header `12.5px` weight `600`, `1px` bottom border |
| List rows | `1px solid var(--border-subtle)` divider. Selected state uses `--row-selected-bg` fill only |
| Segmented controls | `--surface-2` track, active segment uses `--surface` fill |
| Pills & badges | `999px` pill radius, `10.5px` weight `600` |
| Buttons | Primary uses `--ink` fill + `--text-on-ink`. Secondary uses `--surface` + `--border-strong` |
| Role & status dots | `6–7px` neutral monochrome circle (`--role-*`). Never left accent bars |
| Timebox plan blocks | `--surface-2`, `5px`–`10px` radius, `1px` border |
| Current time indicator | `1.5px` monochrome `--now-line` (`#1b1b1b` light / `#e5e5e5` dark) with right-aligned `.now-pill` timestamp pill |
| Empty states | Concise `12px` muted line or compact Astryx `<EmptyState isCompact>` |

## 3. Prohibitions

| Forbidden | Use Instead | Automated Guard |
|---|---|---|
| Left accent bars (`box-shadow: inset 3px 0 0`, `border-left: 2px+`, vertical `::before` strips) | Background fill (`--row-selected-bg`) or neutral dot | Yes |
| Raw hex/rgb color literals in CSS or TSX | `design/tokens.css` tokens | Yes |
| `<input type="color">` or rainbow stage/label hex palettes | Astryx Neutral monochrome tokens | Yes |
| Gradients, glows, text-shadows, heavy drop shadows | Flat surfaces and `1px` hairlines | Yes |
| Decorative emoji icons | Line icons (`Icon.tsx`) or clean typography | Manual |

## 4. Verification Workflow

4.1 Run `pnpm check:web && pnpm test:web && pnpm build:web`.

4.2 Inspect affected views in both Light and Dark modes, and across desktop and narrow (`<= 900px`) viewports.
