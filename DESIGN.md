# DESIGN.md (KPI Operations)

> Reading this as: internal KPI operations workspace for NSOC, NOC, SOC, MENE, and Supporting teams, in a calm operational control-room style, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

## 1. Identity & Mood

- **Product:** KPI Operations (internal performance tracking across 5 unit groups and 17 operational units).
- **Personality:** Calm, high-density, verifiable, operational. Built for engineers and leads who review 120 monthly KPIs, check unit readiness, and audit changes without visual clutter.
- **Dial:** `ENERGY 1 / RHYTHM 2 / MOTION 1`
  - `ENERGY 1` (Calm): Data speaks first. No marketing chrome, no decorative glows, no loud gradients.
  - `RHYTHM 2` (Consistent with deliberate breaks): Asymmetric scoreboard at the top of the Dashboard (focal point) breaking into a dense, scannable data table below.
  - `MOTION 1` (Functional only): Crisp hover, active, and progress-bar transitions; zero decorative entrance animations; respects `prefers-reduced-motion: reduce`.

## 2. Color Palette (Verified WCAG AA)

Active palette: Neutral slate base (light & dark themes supported via `next-themes`) + **1 deliberate accent** (Operational Teal).

| Token | Light Mode | Dark Mode | Verified Contrast | Purpose |
| --- | --- | --- | --- | --- |
| `--background` | `#FFFFFF` | `#0B1120` | Base canvas | Clean slate surface for long reading sessions |
| `--card` | `#F8FAFC` / `#FFFFFF` | `#111827` | 16.96:1 (dark fg) | Subtle surface separation without heavy shadows |
| `--foreground` | `#0F172A` | `#F8FAFC` | 17.85:1 / 18.00:1 | Primary headings, data values, table body |
| `--muted-foreground` | `#475569` | `#94A3B8` | 7.58:1 / 6.92:1 | Secondary labels, timestamps, metadata |
| `--primary` (Accent) | `#0F766E` (Teal 700) | `#2DD4BF` (Teal 400) | 5.47:1 / 7.77:1 | Reserved for primary action, active navigation indicator, and Total Score meter |
| `--destructive` | `#DC2626` | `#F87171` | High contrast | Revision requests, delete confirmations, weight mismatch warnings |

**Rule for the accent color:** Operational Teal is used sparingly at key focal points (Total Score bar, primary CTA button, active sidebar marker). It is never sprayed across every icon, card border, or table cell.

## 3. Typography

- **UI & Headings (`--font-sans`):** `Poppins` (self-hosted via `next/font/local`). Chosen for clean geometric legibility in Indonesian and English operational labels.
- **Numbers, Codes, Scores (`--font-mono`):** `Geist Mono` with `tabular-nums`. Chosen strictly for numeric alignment in tables, unit codes (`L2_SOC`, `SIM-01`), weights, and scores (never as decorative monospace headings).

## 4. Layout, Spacing, and Radii

- **Radii:** Consistent restrained scale (`--radius: 0.5rem`). Cards use `rounded-xl`, controls/inputs use `rounded-lg`, inline code chips use `rounded`. No blanket pill-shaping on inputs or cards.
- **Shadows:** Flat by default; borders (`1px solid var(--border)`) define surfaces. Shadows appear only on floating overlays (Select popups, Dialogs, Toasts).
- **Touch targets:** Interactive controls on mobile maintain comfortable tap area (`min-h-11` / `44px` on small viewports where needed, clean spacing between actions).

## 5. Identity Motif

1. **Hairline operational strips:** Key summary surfaces use crisp `1px` borders with internal hairline dividers rather than nested boxes inside boxes.
2. **Filled-step score meters:** Thin `6px` progress tracks paired with right-aligned `tabular-nums` ratios (`filled / total`) so readiness is readable at a glance.
3. **State-with-label indicators:** Every period or verification state pairs a color cue with explicit text (`Open`, `Locked`, `Closed`, `Checked`, `Revision`), never color alone.

## 6. Written Reasons for Major Decisions (R-31)

- **Why Slate + Operational Teal?** High readability during extended NOC/SOC review sessions in both light and dark modes, with one distinct non-AI-default accent.
- **Why Asymmetric 5:7 Scoreboard on Dashboard?** Total Score is the single focal point for management; splitting it from unit readiness avoids 4 identical generic stat cards.
- **Why Line Tabs + Single Unit Table?** Keeps all 5 groups and 17 units scannable in one view without scrolling past 5 stacked cards.
- **Why `lucide-react`?** Standardized project icon library (per `AGENTS.md`), used strictly where icons clarify navigation or actions, paired with `aria-hidden="true"` inside labeled controls.
- **Why zero decorative arrows on buttons?** Arrows are reserved only for explicit row-level drill-down links (`Detail`) where they indicate navigation to another screen.
