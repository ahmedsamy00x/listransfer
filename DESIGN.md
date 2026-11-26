---
name: Listransfer
description: Stark monochrome Spotify account-to-account playlist transfer utility
colors:
  canvas-dark: 'oklch(0.07 0 0)'
  rail-dark: 'oklch(0.115 0 0)'
  inset-dark: 'oklch(0.165 0 0)'
  border-dark: 'oklch(0.22 0 0)'
  ink-dark: 'oklch(0.98 0 0)'
  muted-dark: 'oklch(0.68 0 0)'
  canvas-light: 'oklch(1 0 0)'
  rail-light: 'oklch(0.965 0 0)'
  inset-light: 'oklch(0.925 0 0)'
  border-light: 'oklch(0.89 0 0)'
  ink-light: 'oklch(0.11 0 0)'
  muted-light: 'oklch(0.45 0 0)'
  signal: 'oklch(0.62 0.15 230)'
  signal-light: 'oklch(0.52 0.16 230)'
  warning: 'oklch(0.74 0.14 68)'
  success: 'oklch(0.66 0.15 155)'
  destructive: 'oklch(0.62 0.20 25)'
typography:
  headline:
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: '-0.02em'
  title:
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.9375rem'
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: '-0.01em'
  body:
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: '0em'
  label:
    fontFamily: 'JetBrains Mono, ui-monospace, monospace'
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: '0em'
rounded:
  sm: '6px'
  md: '8px'
  lg: '10px'
  xl: '12px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.ink-dark}'
    textColor: '{colors.canvas-dark}'
    rounded: '{rounded.md}'
    padding: '8px 16px'
  button-secondary:
    backgroundColor: '{colors.inset-dark}'
    textColor: '{colors.ink-dark}'
    rounded: '{rounded.md}'
    padding: '8px 12px'
  rail-panel:
    backgroundColor: '{colors.rail-dark}'
    textColor: '{colors.ink-dark}'
    rounded: '{rounded.lg}'
    padding: '16px'
---

# Design System: Listransfer

## 1. Overview

**Creative North Star: "The Monochrome Utility Rail"**

Listransfer is a utilitarian desktop-first migration console modeled on the crisp restraint of Raycast and Vercel. A persistent left utility rail holds the Source (Deck A) and Destination (Deck B) account slots alongside section navigation, keeping the user's playlists front-and-center in the main canvas and pinning configuration and execution to a single sticky bottom action dock.

The system defaults to pure neutral obsidian in dark mode with an explicit light mode toggle. Hierarchy comes from deliberate tonal stepping across neutral layers rather than decorative gradients, drop shadows, or colorful SaaS chrome.

**Key Characteristics:**

- Dark-first monochrome surface hierarchy with instant Light mode switching
- Persistent `256px` left utility rail paired with a clean single-column playlist workspace and sticky bottom dock
- Electric cobalt (`230°` OKLCH) reserved strictly for active connection dots, transfer progress fills, and syncing indicators (`<= 10%` of surface)
- Fast, purposeful micro-interactions (`<= 220ms`, ease-out curves, press feedback) that never block keyboard input

## 2. Colors

A restrained monochrome palette built exclusively in OKLCH so neutral surfaces carry zero accidental tint and status cues read with immediate clarity.

### Primary

- **Stark Ink CTA** (`oklch(0.98 0 0)` dark / `oklch(0.11 0 0)` light): Primary action buttons (`Transfer selected`, `Save Client ID`, `Connect`) invert cleanly against the canvas for unmistakable call-to-action weight.

### Secondary

- **Electric Cobalt Signal** (`oklch(0.62 0.15 230)` dark / `oklch(0.52 0.16 230)` light): Active connection status dots, active transfer progress fill, syncing icons, and focus rings.

### Neutral

- **Obsidian Canvas / Pure White** (`oklch(0.07 0 0)` dark / `oklch(1 0 0)` light): Primary viewport background.
- **Utility Rail & Dock Surface** (`oklch(0.115 0 0)` dark / `oklch(0.965 0 0)` light): Left sidebar rail, sticky bottom dock, and dialogs.
- **Inset Well / Selected Row** (`oklch(0.165 0 0)` dark / `oklch(0.925 0 0)` light): Inputs, selected playlist rows, and account cards.
- **Hairline Divider** (`oklch(0.22 0 0)` dark / `oklch(0.89 0 0)` light): Minimal 1px structural rules separating the rail, dock, and list rows.
- **Primary Ink** (`oklch(0.98 0 0)` dark / `oklch(0.11 0 0)` light): Headlines, playlist titles, primary controls (`>= 18:1` contrast).
- **Muted Slate Ink** (`oklch(0.68 0 0)` dark / `oklch(0.45 0 0)` light): Descriptions, artist names, secondary labels (`>= 6:1` contrast).

### Semantic Accents

- **Patchbay Amber** (`oklch(0.74 0.14 68)` dark / `oklch(0.52 0.15 58)` light): Destination name conflicts (`Exists on Deck B`), skipped local files, and `429` rate-limit backoff notices.
- **Verified Emerald** (`oklch(0.66 0.15 155)`): Completed task indicators and copy confirmations.
- **Signal Crimson** (`oklch(0.62 0.20 25)`): Failed tasks, API errors, and cancel/disconnect actions.

**The <=10% Signal Rule.** Cobalt, amber, emerald, and crimson appear only on active dots, progress bars, badges, and warnings. Inactive UI stays purely monochrome.

## 3. Typography

**UI Font:** Inter (`ui-sans-serif, system-ui, sans-serif`)
**Mono Font:** JetBrains Mono (`ui-monospace, SFMono-Regular, Menlo, monospace`)

**Character:** Single sans-serif product discipline paired with tabular monospace numbers so track counts, progress ratios (`40/100`), durations, and Spotify handles align cleanly down every column.

### Hierarchy

- **Headline** (`600`, `1.125rem`, `line-height: 1.3`, `letter-spacing: -0.02em`): Section titles (`Owned & Collaborative Playlists`, `Transferring to Deck B`).
- **Title** (`600`, `0.9375rem`, `line-height: 1.4`, `letter-spacing: -0.01em`): Dialog headings and card titles.
- **Body** (`400` / `500`, `0.875rem`, `line-height: 1.5`, max `70ch`): Playlist rows, descriptions, and inline instructions.
- **Label / Tabular Data** (`500`, `0.75rem`, `line-height: 1.4`, `font-variant-numeric: tabular-nums`): Counts, durations, handles, and batch status indicators in `JetBrains Mono`.

**The Tabular Mono Rule.** Every numeric counter, fraction, timestamp, and URI uses `JetBrains Mono` with `tabular-nums` so numbers never jitter as counts update live.

## 4. Elevation

**No drop shadows on resting surfaces.** Depth is expressed strictly through tonal stepping between Canvas (`L 0.07`), Utility Rail (`L 0.115`), and Active/Inset surfaces (`L 0.165`) separated by subtle `1px` hairline dividers.

**The Flat-By-Default Rule.** Cards, list rows, and buttons carry zero drop shadow. Only floating overlays (`Dialog` backdrop and `Select` / `Tooltip` popovers) sit above the page plane with crisp hairline borders.

## 5. Components

### Buttons

- **Shape:** Gently curved (`8px` radius, `h-8` compact / `h-9` standard).
- **Primary:** Stark monochrome fill (`--primary` / `--primary-foreground`) with crisp `active:scale-[0.97]` press feedback (`150ms cubic-bezier(0.23, 1, 0.32, 1)`).
- **Secondary / Ghost:** Tonal inset (`--secondary` / `--accent`) or subtle border (`--border`), never heavy outlines.

### Playlist Rows

- **Style:** Comfortable horizontal rows (`px-3.5 py-3`, `10px` radius) using tonal stepping (`bg-accent/60` when selected, `hover:bg-accent/40` on fine-pointer hover) rather than boxed card grids.
- **Controls:** beUI `Checkbox` (draw-on check), cover thumbnail (`40px`, `6px` radius), title + privacy/conflict `Badge`, and expandable beUI `Collapsible` tracklist preview.

### Inputs & Selects

- **Style:** Recessed surface (`--input` / `--muted`), `8px` radius, `1px` border, zero keystroke animation on search inputs so typing feels instantaneous.
- **Selects:** Origin-aware popover scaling from `0.96` opacity `0` in `160ms` ease-out.

### Navigation & Action Dock

- **Left Rail (`256px` on desktop):** Brand header + beUI `ActionSwapBlurIcon` Dark/Light toggle, `Deck A` / `Deck B` vertical account slots with Swap button, vertical section navigation (`Owned`, `Followed`, `Liked Songs`, `Albums`, `Artists`) with live mono counters, and Client ID setup trigger.
- **Sticky Bottom Action Dock:** Houses beUI `DigitSwap` queued count, duplicate strategy & visibility `Select` controls, `Copy custom covers` beUI `Switch`, `Export JSON` button, and primary `Transfer selected` button.

## 6. Do's and Don'ts

### Do:

- **Do** keep playlists immediately visible on the primary canvas with comfortable breathing room (`gap-2`, `py-3` rows) rather than cramped spreadsheet cells.
- **Do** animate only purposeful state transitions (`Checkbox`, `Collapsible`, `DigitSwap`, `StatusIcon`, `CopyButton`, `Switch`, `Alert`) under `250ms` using `cubic-bezier(0.23, 1, 0.32, 1)` and respect `prefers-reduced-motion`.
- **Do** enforce WCAG AA+ contrast (`>= 4.5:1` for muted text and placeholders) in both Dark (default) and Light modes.

### Don't:

- **Don't** use generic dark-with-neon-green Spotify-clone styling, decorative gradients, or noisy SaaS KPI stat grids.
- **Don't** hide playlists behind multi-step wizard walls — keep configuration compact in the rail, dialog, and bottom dock.
- **Don't** use `transition: all`, `scale(0)` entry animations, `ease-in` curves, side-stripe `border-left` accents, ghost cards (`border` + wide soft shadow), or animations on keyboard search typing.
