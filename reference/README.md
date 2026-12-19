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
