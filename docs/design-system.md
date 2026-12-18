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

## 3. Type scale

| Token | Size / line-height | Use |
|---|---|---|
| `type-display` | 40 / 1.15 | hero headline |
| `type-stat-display` | 30 / 1.2 | stat numbers |
| `type-page-title` | 24 / 1.3 | page title |
| `type-card-heading` | 18 / 1.4 | card and section titles |
| body | 14 / 1.7 | default text |
| `type-overline` | 11 / 1.2, tracking wide | nav groups, eyebrows |

Fonts: Graphik Arabic (display), Cairo (UI/body), IBM Plex Mono (numbers).

## 4. Spacing scale

`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48` (px). Card padding is `16` on
phones and `20` above `sm`. Section gaps are `24`; page gutters `16`.

## 5. Shape and depth

| Token | Value | Use |
|---|---|---|
| radius-control | 12px (`rounded-xl`) | buttons, inputs, selects |
| radius-card | 12px | cards, panels |
| radius-pill | 999px | badges, chips |
| `--shadow-card` | one soft step | resting card |
| `--shadow-lift` | one step up | hover / raised card |

Only two shadows exist. Nothing else may define its own.

## 6. Components and states

| Component | Sizes | States |
|---|---|---|
| Button | sm (44px on touch, 36px from `sm:`), md (44), lg (48–52) | default, hover, active (1px press), focus-visible ring, disabled (50% + no pointer), loading (spinner, label held) |
| Input / Select / Textarea | 44px on touch, 40px above | default, focus (brand border), invalid (danger border), disabled |
| Card | padding `sm` 14/16, `md` 16/20 | resting, hover (lift + brand border) |
| Table | compact rows, sticky header | row hover, selected, empty, loading skeleton |
| Alert | info / success / warning / danger | icon + message + optional action |
| Badge | brand / gold / success / muted / danger / outline | static |
| Tabs | underline, horizontal scroll on mobile | default, active, disabled |
| Modal | sheet on mobile, centred dialog above `sm` | open, closing, scroll-locked body |

## 7. Accessibility rules

- Minimum touch target 44×44px on phones.
- Every control has an accessible name (label, `aria-label`, or visible text).
- Focus is always visible: 2px brand ring with 2px offset.
- Colour is never the only signal: pair it with an icon or text.
