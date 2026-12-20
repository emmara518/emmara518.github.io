# Dros Math — Design System

One source of truth for colour, type, spacing, shape and components. Every
screen uses these tokens; no page invents its own colour, shadow or radius.

## 1. Principles

1. **Flat colour only.** No gradients anywhere: not in backgrounds, heroes,
   buttons, cards or text. Depth comes from one border and one shadow step.
2. **One accent.** The brand colour marks the primary action and the active
   state. Everything else is surface, line and text.
3. **One light theme.** The platform ships a single light palette; there is no
   dark mode and no stored theme preference.
4. **Readable before pretty.** Body text and every interactive label meet
   WCAG AA (4.5:1); large display text meets 3:1.

## 2. Colour tokens (light)

| Token | Role | Default palette |
|---|---|---|
| `--bg` | page background | `#FAF9F6` |
| `--surface` | card / panel | `#FFFFFF` |
| `--surface2` | inset / secondary surface | `#EEF3F1` |
| `--line` | borders and dividers | `#DCE3E1` |
| `--ink` | primary text | `#0B1F22` |
| `--muted` | secondary text | `#4E5F63` |
| `--brand` | primary action, active state | `#0F8378` |
| `--brand-strong` | primary hover | `#0C5B56` |
| `--brand-soft` | tinted chip / badge background | `#E0F0EE` |
| `--brand-ink` | text on `--brand-soft` | `#0B6A61` |
| `--gold` | brand accent (marketing CTA only) | `#FFC400` |
| `--gold-soft` / `--gold-ink` | accent chip background / text | `#FCEFC7` / `#7A4F06` |
| `--success` | success text and icon | `#15724F` |
| `--danger` | error text and destructive action | `#B3261E` |
| `--warning` | warning text | `#8A5A00` |

Rules: never hard-code a hex in a component; always reference a token. Text on
a tinted background uses the `-ink` variant, never the raw accent.

## 3. Type scale — four sizes, three weights

Exactly four sizes and three weights exist in the admin panel. A new size is
not a design decision; it is a bug in the system.

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `type-page-title` | 24 / 1.3 | 700 | the screen's own title |
| `type-section-heading` | 18 / 1.4 | 700 | card and section titles |
| `body` | 14 / 1.7 | 400 / 600 | default text, and labels that must stand out |
| `type-meta` | 12 / 1.4 | 400 | timestamps, hints, secondary detail |

Weights: **400 regular · 600 semibold · 700 bold.** No 500, no 800, no 900.
Numbers use `tabular-nums` so a changing counter does not shift its neighbours.

Fonts: Graphik Arabic (display), Cairo (UI/body), IBM Plex Mono (numbers).

## 4. Spacing scale — multiples of 8 only

`8 · 16 · 24 · 32 · 48 · 64` (px), exposed as `--space-1 … --space-8`.
**No 4, no 12, no 18, no 20, no 22.** If a gap needs 20, it is 16 or 24.

| Use | Value |
|---|---|
| inside a control (button, input) | `8` vertical · `16` horizontal |
| card padding | `16` on phones, `24` above `sm` |
| gap between cards / sections | `16` inside a group, `24` between groups |
| page gutter | `16` on phones, `24` above `sm` |

## 5. Shape, depth and icons

| Token | Value | Use |
|---|---|---|
| `--radius-control` | 12px | buttons, inputs, selects — **one value, everywhere** |
| `--radius-card` | 16px | cards, panels, modals — **one value, everywhere** |
| radius-pill | 999px | badges and chips only |

**One icon family: lucide, at 14/16/18px.** No emoji as an icon, no second
icon set, no hand-drawn svg in a control.
| `--shadow-card` | one soft step | resting card |
| `--shadow-lift` | one step up | hover / raised card |

Only two shadows exist. Nothing else may define its own.

## 6. Components and states

| Component | Sizes | States |
|---|---|---|
| Button | sm (44px on touch, 36px from `sm:`), md (44), lg (48–52) | default, hover, active (1px press), focus-visible ring, disabled (50% + no pointer), loading (spinner, label held) |
| Input / Select / Textarea | 44px on touch, 40px above | default, focus (brand border), invalid (danger border), disabled |
| Card | padding `sm` 14/16, `md` 16/20 | resting, hover (lift + brand border) |
| Table | **one density**: row 48px, cell padding `8/16`, row buttons at the end of the last cell, sticky header | row hover, selected, **loading skeleton**, empty, error banner |
| Alert | info / success / warning / danger | icon + message + optional action |
| Badge | brand / gold / success / muted / danger / outline | static |
| Tabs | underline, horizontal scroll on mobile | default, active, disabled |
| Modal | sheet on mobile, centred dialog above `sm` | open, closing, scroll-locked body |

## 7. Accessibility rules

- Minimum touch target 44×44px on phones.
- Every control has an accessible name (label, `aria-label`, or visible text).
- Focus is always visible: 2px brand ring with 2px offset.
- Colour is never the only signal: pair it with an icon or text.

## 8. State contract (mandatory)

Every table and every form ships all six states. A screen without them is
unfinished, not "simple".

| State | Rule |
|---|---|
| Empty | named, with the reason and the next action — never a blank area |
| Loading | a **skeleton of the real layout** (6 rows, real columns), not a spinner |
| Error | a banner that says what failed and what to do, in the screen's own words |
| Focus | `focus-visible` 2px ring with 2px offset on every control |
| Success | one confirmation naming what changed (a toast is enough) |
| Disabled | 50% opacity, no pointer, and a `title` saying why |

### 8.1 One submit, one request

Any action that writes must:
1. disable its own button on the **first** click, before the request leaves;
2. guard with an `isSubmitting` flag so a double click cannot queue a second
   request;
3. carry an **idempotency key** so a retried request cannot create a duplicate.

A confirm dialog that can send the same request twice is a data bug, not a
visual one. (Observed: one click on «توليد الأكواد» sent
`POST /api/v1/admin/coupons/batch` twice.)

### 8.2 A mutation updates its own numbers

After a write, the row **and** every counter on the screen update without a
reload: the total in the header, the «1–25 من 50» range, and the page count.
A counter that only fixes itself after F5 is wrong.

### 8.3 Destructive actions confirm, reversible ones may not — consistently

- **Always confirm**: delete, cancel, freeze, deduct, revoke, archive.
- **May act immediately**: the reversible inverse (activate, restore, publish),
  but then its opposite must not confirm either — the pair matches.
- The confirmation is the app's own modal, naming the thing and the person, and
  the confirm button repeats the verb. `window.confirm` is never used.
