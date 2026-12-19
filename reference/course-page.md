# Course page — measurements from the reference (`/course/85`, 2026-12-19)

Every number below was read from the reference's own DOM in a browser at 1440
(client width 1425) and 390, as a guest. Nothing here is estimated.

## Banner

| property | value |
|---|---|
| box | 1393 × 724 at x=16, y=120 |
| background | `bg-rose-600` = `rgb(225, 29, 72)` |
| overlay 1 | the site pattern `static/media/bg.png` (= our `/brand/bg-section.png`, 1042×593) at `opacity: 0.2`, full box |
| overlay 2 | `linear-gradient(90deg, rgba(0,0,0,0) 0%, rgb(244,63,94) 50%, rgb(244,63,94) 100%)` |
| radius / padding | 6px · `96px 32px 224px` (`py-24 px-8 pb-56`) |
| content column | `space-y-6`, 1329 wide at x=48 |

### Content rows, top to bottom

| row | height | notes |
|---|---|---|
| stat pills | 48 | see below |
| title | 48 | 32px / 700, one line; 24px at 390 |
| description | 216 | 16px / 24px; 9 lines at 1440; 15px at 390 |
| dates | 20 | 13px (12px at 390), `flex-col` on phones |

There is **no breadcrumb** and **no cover image inside the banner**.

### Stat pills

Each pill: `rounded-full shadow-md overflow-hidden`, height 32 (29 at 390),
`display:flex`; the **first child is the navy badge** (`bg-blue-900` =
`rgb(30,58,138)`, padding `1px 16px`) holding, in RTL order, `+`, the count
(20px / 700, white) and the icon (`text-yellow-300`); the **second child is the
label** (14px, 13px at 390).

| pill | body colour |
|---|---|
| فيديوهات | `rgb(34, 211, 238)` (cyan-400), ink `rgb(15,23,42)` |
| امتحانات | `rgb(253, 224, 71)` (yellow-300), ink `rgb(15,23,42)` |
| واجبات | `rgb(59, 130, 246)` (blue-500), ink `rgb(241,245,249)` |
| ملفات | `rgb(34, 211, 238)` (cyan-400), ink `rgb(15,23,42)` |

Counts read `+ 3` (plus first in RTL, i.e. the number sits left of the plus).

### Dates row

Label bold + underlined; chip `rounded-full px-3`, `opacity: 0.9`:
- تاريخ انشاء الكورس → chip `bg-blue-400` = `rgb(96, 165, 250)`
- آخر تحديث للكورس → chip `bg-yellow-400` = `rgb(250, 204, 21)`

## Below the banner (the cover block)

The banner ends at y=844. The next section starts at y=884 with
`px-2 lg:px-4 sm:px-10 py-0 space-y-10`.

- Poster: `<img alt="course">` **407 × 229 at x=49, y=693** — it starts 191px
  above the section and overlaps the banner's bottom by 151px.
- Second image: **881 × 495 at x=512, y=884**.
- Page height: **3006**.

The poster uses the course's own image
(`api.mr-mohamed-saeed.com/courses_images/…`). Every course reachable as a guest
(6, 7, 28, 85 and the year cards) has one, so the no-image case is
**not visible** on the reference and must not be invented.

## Student sidebar (measured by the gates team, recorded here for the nav work)

Active item: `bg-blue-500` = `rgb(59,130,246)`, radius 6px, white text,
width 289px inside the 18rem (`288px`) sidebar, no gradient, no edge bar.
