---
version: alpha
name: SpendWise Design System
description: Calm, compact desktop finance tracker; numbers first, color only where it carries meaning.
colors:
  primary: '#2563EB'
  secondary: '#475569'
  tertiary: '#1D4ED8'
  neutral: '#64748B'
  light:
    background: '#F1F5F9'
    surface: '#FFFFFF'
    on-surface: '#0F172A'
    on-surface-muted: '#475569'
    border: '#CBD5E1'
    primary: '#2563EB'
    on-primary: '#FFFFFF'
    income: '#15803D'
    expense: '#B91C1C'
  dark:
    background: '#0B1120'
    surface: '#111827'
    on-surface: '#F1F5F9'
    on-surface-muted: '#94A3B8'
    border: '#334155'
    primary: '#60A5FA'
    on-primary: '#0F172A'
    income: '#4ADE80'
    expense: '#F87171'
    error: '#F87171'
  error: '#B91C1C'
  success: '#15803D'
  warning: '#B45309'
typography:
  headline-lg:
    fontFamily: system-ui
    fontSize: 1.75rem
    fontWeight: 700
    lineHeight: 1.2
  headline-md:
    fontFamily: system-ui
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.25
  body-md:
    fontFamily: system-ui
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: system-ui
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.45
  label-md:
    fontFamily: system-ui
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1.2
  figure-lg:
    fontFamily: system-ui
    fontSize: 1.5rem
    fontWeight: 700
    lineHeight: 1.2
rounded:
  sm: 4px
  md: 8px
  lg: 16px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
---

## Overview

SpendWise is a desktop app for people tracking their own money across wallets and
periods. The interface is calm and compact: figures are the loudest element, chrome is
recessive, and color is reserved for income/expense and chart categories.

## Colors

- Light and dark are both selected palettes; the app follows the OS setting unless the
  user picks one in Settings. The resolved theme is set as `data-theme` on `<html>`.
- `border` is decorative (cards, dividers). Form fields use `border-input` (>= 3:1 in both themes), since their fill matches the surface behind them.
- `income` and `expense` color figures only alongside a sign (`+`/`−`) or a word, never alone.
- Chart categories use the validated 8-slot categorical palette in
  `src/renderer/src/lib/palette.ts` (light and dark steps). Categories store the slot
  number; a user-picked color is stored apart (`customColor`) and is the same in both themes.
  Light slots 2–5 are below 3:1 on white, and a custom color can be anything, so every chart
  has a named legend and a table.

## Typography

System font stack. `figure-lg` for summary tiles; numbers use tabular figures.

## Layout

Sidebar (wallets, settings) beside the content from 720px; below 720px the sidebar
stacks above the content. Content max width 1100px.

**Stable layout.** Nothing that appears after an action may push the rest of the screen:

- Every field keeps one message line (two for fields side by side in a form) even when empty;
  an error replaces the hint in that line. A control that never has a message opts out.
- Notices ("Added …") and section errors have a reserved line (`.status-line`).
- Dialogs sit `spacing.xl` from the top, not centered, and scroll inside past the window height.
- Optional fields that appear on a choice (new category) keep their place while hidden.
- Pop-up lists (saved-movement suggestions) float over the form.
- Help text (category descriptions) opens in a floating bubble from a "?" button. Where a
  category may have no description, the "?" keeps an empty slot so the controls never move.
- Controls that appear on a choice (custom color picker and hex field) keep their place while hidden.
- Alternative views of the same data (movements and chart) are tabs, not stacked sections.

## Elevation & Depth

Flat: cards are `surface` on `background` with a 1px `border`. No shadows except dialogs and
help bubbles, which float over content and need to stand apart from it.

## Shapes

`rounded.md` for cards, buttons and inputs; `rounded.lg` for dialogs; `rounded.sm` for swatches.

## Motion & Micro-interaction

Only hover/focus color transitions (120ms ease-out); disabled when `prefers-reduced-motion`.

## Voice & Content Strategy

English and Brazilian Portuguese, sentence case. Terms: **Wallet** / **Carteira**,
**Period** / **Período** (with open and close dates), **Movement** / **Movimentação**
(an income or expense entry), **Income** / **Entrada**, **Expense** / **Saída**,
**Category** / **Categoria**, **Installments** / **Parcelas** (shown as "Laptop (1/3)" and
"12×"), **Repeat every month** / **Repetir todo mês**, **Pending** / **Pendências**, **Due** /
**Marcada para**, **Overdue** / **Atrasada**, **Stop charge** / **Parar cobrança** (not "Cancel",
so it is not confused with the dialog's Cancel button), **Pay off** / **Quitar**, **Description** / **Descrição** (of a category), **Custom…** /
**Personalizada…** (color), **Move and delete** / **Mover e excluir**, **Import OFX** / **Importar OFX**, **Import bank
statement** / **Importar extrato**, **No category** / **Sem categoria** (shown with a gray swatch).
Buttons start with a verb ("Add movement" / "Adicionar
movimentação", "Save" / "Salvar", "Delete wallet" / "Excluir carteira"). Language names
are shown in their own language ("English", "Português (Brasil)"). One exception to the
verb rule, by the owner's request: the "Restart required" dialog confirms with **OK**.

## Components

```yaml
components:
  button-primary:
    backgroundColor: '{colors.light.primary}'
    textColor: '{colors.light.on-primary}'
    typography: '{typography.label-md}'
    rounded: '{rounded.md}'
    padding: 8px 16px
  button-primary-hover:
    backgroundColor: '{colors.tertiary}'
  button-primary-disabled:
    backgroundColor: '{colors.neutral}'
  button-secondary:
    backgroundColor: '{colors.light.surface}'
    textColor: '{colors.light.on-surface}'
    rounded: '{rounded.md}'
    padding: 8px 16px
  button-danger:
    backgroundColor: '{colors.light.surface}'
    textColor: '{colors.error}'
    rounded: '{rounded.md}'
  input:
    backgroundColor: '{colors.light.surface}'
    textColor: '{colors.light.on-surface}'
    typography: '{typography.body-md}'
    rounded: '{rounded.md}'
    padding: 8px
  input-error:
    textColor: '{colors.error}'
  card:
    backgroundColor: '{colors.light.surface}'
    textColor: '{colors.light.on-surface}'
    rounded: '{rounded.md}'
    padding: 16px
  card-dark:
    backgroundColor: '{colors.dark.surface}'
    textColor: '{colors.dark.on-surface}'
  stat-tile:
    backgroundColor: '{colors.light.surface}'
    typography: '{typography.figure-lg}'
    rounded: '{rounded.md}'
    padding: 16px
  dialog:
    backgroundColor: '{colors.light.surface}'
    rounded: '{rounded.lg}'
    padding: 24px
  segmented-control:
    rounded: '{rounded.md}'
  category-swatch:
    rounded: '{rounded.sm}'
    size: 12px
  empty-state:
    textColor: '{colors.light.on-surface-muted}'
    padding: 24px
  tabs:
    typography: '{typography.label-md}'
    textColor: '{colors.light.on-surface-muted}'
    padding: 8px 16px
  tab-selected:
    textColor: '{colors.light.on-surface}'
    indicator: 3px bottom bar in '{colors.light.primary}'
  pending-item:
    layout: name and due line with the signed amount on the first line; add buttons on the second
    overdue: '{colors.warning}' bold "Overdue" / "Atrasada"
  combobox-list:
    backgroundColor: '{colors.light.surface}'
    rounded: '{rounded.md}'
    padding: 4px
  combobox-option-active:
    backgroundColor: hover overlay
    rounded: '{rounded.sm}'
  info-tip-button:
    size: 24px
    rounded: 50%
    textColor: '{colors.light.on-surface-muted}'
    border: 1px border-input
  info-tip-bubble:
    backgroundColor: '{colors.light.surface}'
    typography: '{typography.body-sm}'
    rounded: '{rounded.md}'
    padding: 8px 16px
    maxWidth: 280px
    shadow: dialog shadow
  color-input:
    size: 36px
    rounded: '{rounded.md}'
    border: 1px border-input
```

**Help bubble ("?").** A round 24px button (the WCAG 2.2 AA target size) with a "?" hidden
from screen readers; its accessible name says what it explains ("Description of Food") and the
text is its description, so screen readers read it on focus. Hover, focus or click opens the
bubble, fixed to the window under the button (above it near the bottom edge, kept inside the
window); it stays while the pointer is over it, and Escape closes only the bubble (WCAG 1.4.13).
Scrolling closes it.

**Combobox (saved movements).** The suggestion list sits inline under the name field (never
floating, so dialogs do not clip it), with a 1px `border` and no shadow. Each option shows the
name in `label` weight and a muted `body-sm` line with category, type and amount. Focus stays in
the field: arrow keys move the active option (hover overlay plus a 2px focus outline), Enter
chooses, Escape closes only the list. Terms: **Saved movement** / **Movimentação salva**,
checkbox **Save for next time** / **Salvar para as próximas vezes**.

**Not set.** In tables, an empty optional value shows an em dash (`—`, hidden from
screen readers) followed by visually hidden "Not set" / "Não definido" text.

## Do's and Don'ts

- Do show amounts with `formatMoney` / `formatSigned` (Intl places the sign); never build strings by hand.
- Do give every chart a legend with names and a table of the same figures.
- Don't color a figure without a sign or a word next to it.
- Don't use more than one primary button per view.
