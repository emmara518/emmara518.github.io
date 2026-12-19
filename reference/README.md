# Reference artefacts (mr-mohamed-saeed.com)

Reverse-engineered from the client's own deployed build on 2026-12-18, so every
value in the public redesign is copied from their files rather than estimated.

- `tokens.json` — every CSS custom property declared on `:root` / dark selectors (83 tokens).
- `source-main.css` — the full `main.*.css` bundle as served (296,322 bytes), kept as provenance.
- `custom.css` — the same sheet with plain Tailwind utilities removed (2,011 custom rules):
  the site's own component classes, breakpoints, shadows and gradients.
- `dom/home-1280.html` — full `documentElement.outerHTML` of the home page at 1280px.
- `diff-home.md` — element-by-element `getBoundingClientRect` comparison (reference vs ours).

Not copied: their JavaScript bundle and any server-side (Laravel) code. The layout
is rebuilt on our Next.js app; only CSS values and DOM structure were used.

## Out of bounds: their API

The owner's rule is that nothing from the reference's endpoints is used, public
or protected. The earlier captures under `reference/api/` and the field mapping
in `reference/api-fields.md` were removed for that reason. Parity is visual and
structural only: CSS/JS bundles as files, fonts, icons, images and the DOM of
pages that render without a network call. Every number this build shows comes
from our own database.

## Deliberate differences from the reference (decided, not defects)

- **Parent portal (`/register-parent`).** The texts are the reference's own
  («لوحة متابعة ولي الأمر», its line, «رقم هاتفك», «ابدأ المتابعة»). The flow
  is not: the reference links a guardian by two phone numbers alone, ours also
  needs the student's six-digit invite code plus a password. Decided by the
  owner on 2026-12-19: a student's number is not a secret, so the number alone
  would let anyone who knows it open a guardian account and read their grades.
  Do not reopen this to match the reference.

- **The student sidebar carries one item the reference does not: «الرئيسية».**
  Added 2026-12-19 by owner decision. Without it `/dashboard` — the student's
  own home — had **no active item at all** (`aria-current` count 0 on the
  page), so the sidebar could not say where the student was. It sits first and
  points at `/dashboard` with an exact match, so sub-pages still highlight their
  own item (`/dashboard/courses` highlights «كورساتي»). Literal parity does not
  beat a broken wayfinding state.

- **Three colour tokens are darker than the reference's, for AA.** The
  reference's own values fail WCAG AA, and the owner decided accessibility wins
  over literal parity (2026-12-19): the reference's own mistakes are not ours to
  copy.

  | token | reference | ours | contrast before to after |
  |---|---|---|---|
  | `--sr-muted` | `#6b7280` | `#5f6b7a` | 4.39:1 to **5.11:1** on `#f7f8fa` (5.43 on white, 4.93 on `#f3f4f6`) |
  | `--sr-teal` | `#14b8a6` | `#0f766e` | white text 2.49:1 to **5.47:1** |
  | nav/price blue | `#3b82f6` | `#2563eb` | white text 3.68:1 to **5.17:1** (`#f1f5f9` on it 4.86:1) |

  Why: `--sr-muted` carried about 25 small texts (empty states, meta, counters,
  the course count) under AA; `--sr-teal` carries white text on the wallet's
  Excel download and the catalog price («299.00 جنيهًا», 12px) — a purchase
  figure the student decides on. The blue is the reference's active student-nav
  pill (`bg-blue-500`, white text, 14px bold) and the same blue on the course
  price pill and the course stat pill («واجبات», 16px). `parity-p6-styles` must
  compare **after** these three exceptions; a gate that fails on an
  accessibility fix has the defect.
