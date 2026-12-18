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
