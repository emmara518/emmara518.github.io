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

- **The footer credit names the client, not the reference's developers.** The
  reference line reads `<Developed By>Omar,Emad<All Copy Rights Reserved @2026>`
  — the two names are the reference site's own developers. The owner's decision
  (2026-12-19 21:12): «لا سلمها كوبي رايت بتاعت محمد سعيد أكاديمي». The line now
  reads `<Developed By>Mohamed Saeed Academy<All Copy Rights Reserved @2026>`,
  same structure, same Comfortaa face, same `dir="ltr"`; only the name changed.
  Shipping another site's developers' names on the client's platform is not
  parity, it is a mistake the client would have to explain.

- **Parent portal (`/register-parent`).** The texts are the reference's own
  («لوحة متابعة ولي الأمر», its line, «رقم هاتفك», «ابدأ المتابعة»). The flow
  is not: the reference links a guardian by two phone numbers alone, ours also
  needs the student's six-digit invite code plus a password. Decided by the
  owner on 2026-12-19: a student's number is not a secret, so the number alone
  would let anyone who knows it open a guardian account and read their grades.
  Do not reopen this to match the reference.

- **«الرئيسية» was added to the student sidebar and then removed.** Added
  2026-12-19 so `/dashboard` would have an active item, removed the same day by
  the owner after a side-by-side read: the sidebar showed eleven items against
  the reference's ten, and the reference starts at «ملف المستخدم». Parity wins
  here — the home screen stays reachable by pressing the logo, which is
  standard. Consequence kept on purpose: `/dashboard` has no highlighted item
  again. Do not re-add it.

- **Empty blocks are not rendered.** The course page used to print «0 امتحان
  إلكتروني», «0 ملف مرفق», «0 واجب», «تُضاف الاختبارات قريبًا.» and «لا توجد
  ملفات بعد.». The owner's rule (2026-12-19): a block that counts zero, or
  promises something later, is not shown at all; a block that carries a real
  feature the student uses stays even when the reference has nothing like it
  (wallet and transfers, charge codes, the parent portal and its invite code,
  «ماذا أفعل الآن؟» and «اختباراتي», notifications, settings).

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

## بوابة التكافؤ p2/p6 على `algebra-1sec-term1`

`parity:p2` و`parity:p6` بيحمرّوا على أي داتابيز محلية فيها الكورس `algebra-1sec-term1` **غير منشور** — البوابة بتفتح صفحة كورس مش موجودة، فالبندين («يرندر» و«زر الشراء الأساسي») بيفشلوا. ده **بيانات تست، مش عيب كود**: نفس البوابتين خضرا على البرودكشن وعلى أي داتابيز الكورس فيها منشور. لو شفتهم أحمر محليًا، انشر الكورس في الداتابيز المحلية أو تجاهلهم — متصلحش كود عشانهم. (مسجّل 2026-12-19.)

## الحركة في الهيرو — و`prefers-reduced-motion` (قرار 2026-12-19 22:47)

هيرو المرجع فيه **٨٢ مسار** بيتحركوا باستمرار (`completeHero`، 6s، `cubic-bezier(.8,0,.2,1)`، infinite). إحنا نقلناها بنفس الأرقام ونفس الـSVG.

**الاختلاف الوحيد المقصود:** المرجع **مش** بيحترم `prefers-reduced-motion`؛ إحنا بنحترمها. مع `reduce` المسارات بترسم ثابتة (`animation: none`، `stroke-dashoffset: 0`) بدل ما تتحرك. ده مش تقصير في المطابقة — **إتاحة**، وعدم احترامها في المرجع **عيب في المرجع مش حاجة نتقلدها** (قرار محمد، ٢٠٢٦-١٢-١٩ ١٠:٤٧ م).

الأداء المقيس (محلي، سيرفر مسخّن، موبايل 390، 4x CPU، 1.6Mbps/150ms، ٣ عيّنات): LCP قبل 3956/3980ms وبعد 2168/1860/2012ms (ميديان 2012) — مفيش تدهور، وTaskDuration من 4.3s لـ~10s لأن الـ`stroke-dashoffset` على ٨٢ مسار بيشتغل على الـmain thread. القرار: ينزل، وبعده يتقاس التمرير على الحي (long tasks + FPS عشر ثواني).


## قص هيرو صفحة السنة عند ٣٩٠ (عيب في المرجع — مسجّل، مش متصلّح)

المرجع بيقص الهيرو بتاعه على الموبايل: `div.relative.pb-20.flex.justify-center` عنده **390/456** — يعني ~66px من المحتوى خارج الصندوق، جوّه `overflow-hidden` وبدون سكرول أفقي على الصفحة. عندنا نفس البناء: `section.relative.flex.items-center` = **390/465**، وعناصر من -75 إلى 382 (قِيس على `e4b2f51` والمرجع في 2026-12-20).

**القرار (٢٠٢٦-١٢-٢٠):** منصلحوش، لأنه لو اتصلح عندنا بس يبقى فيه فرق شكلي عن المرجع، والمشروع كله قائم على إن الطالب ميحسّ بفرق. الاستثناء محصور في P8: قص جوّه `overflow-hidden` **و** `scrollWidth == clientWidth`؛ أي قص بيعمل سكرول أفقي يفضل أحمر. الاستثناء مسجّل في `parity/spec/parity.json` تحت `/years/sec-1`.

**ده اتسجل، مش اتصحح.** النص اللي بيتقص («هتفهم ✕ هتتأسس = هتقفلها») لسه بيتقص عند المستخدم على الموبايل — زي المرجع بالظبط.
