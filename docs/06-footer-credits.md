# Footer credits — the swap that happens after the parity block ends

The 24-hour parity block wants the reference's footer **character for
character**, so the line currently reads:

```
<Developed By>Omar,Emad<All Copy Rights Reserved @2026>
```

`Omar` and `Emad` are the reference site's developers. They are not part of this
project, and that line cannot ship on Mohamed's platform: a school's site naming
another site's developers is a mistake he would have to explain.

## The swap (one line, after the parity block ends)

In `src/components/site-footer.tsx`, the line's second block is the two names:

```tsx
<span><a href="https://www.facebook.com/Om4rS4Ieh/" ...>Omar</a><span>,</span><a href="https://www.facebook.com/emad.sharf.16" ...>Emad</a></span>
```

Replace that whole block with one of these — whichever Mohamed picks:

1. `تطوير: محمد عمارة` (no links)
2. `تطوير: فريق دروس ماث` (no links)
3. Keep the English shape and drop the names: `<Developed By>Dros Math<All Copy Rights Reserved @2026>`

The first block (`Developed By`) and the third (`All Copy Rights Reserved @2026`)
stay as they are; only the names change. Keep `dir="ltr"` and the Comfortaa face
on this line — the text is Latin.

Nothing here is deployed until that swap is made; the gate `parity-p2-screens`
compares the footer against the reference, so it will go red the moment the names
change. That is expected: update the spec in `scripts/gates/parity/spec/` in the
same commit.
