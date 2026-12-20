# Verifying a deploy

Rules learned the hard way on 2026-12-19. They exist because a report that says
«تم» while the change is not live is worse than no report.

## Before the push
- `npx tsc --noEmit` clean, `npm run build` clean.
- The fix measured on the screen it changes, **locally**, with a before/after.
- A fix that was not measured after it was wired up does not count. The Arabic
  validation hook was committed while its mount had landed inside a JSX comment:
  the code was there, nothing ran, and the first report said it worked.

## After the push
1. Wait for the build. A push does not mean a deploy: the first read about eight
   seconds after a push returned a half-old page (one removal applied, one not).
   Give it about ninety seconds.
2. Fetch with a cache-busting query (`?cb=<random>`). The edge serves a stale
   copy of a page without one; a stale copy once made it look like the deploy
   never happened.
3. Read a marker that belongs to the commit being verified, not one from an
   earlier deploy that is already live.
4. If the first read shows a mix of old and new, it is not a result. Wait and
   measure again.

## What counts as evidence
- A status code plus the number it returned, or the exact text the screen shows.
- A screenshot for anything visual.
- Label every number **(محلي)** or **(برودكشن)**. A ratio with no source is not
  a ratio.
- For a write path, prove the write landed: reload and read it back.

## 0. Clear the service worker and its caches first

The site ships a service worker with two caches. It serves the previous build's
chunks after a deploy, so a verification run can measure code that is no longer
deployed and call a shipped fix "missing" — or call a broken screen fine.

Before measuring anything on the live domain:

```js
const regs = await navigator.serviceWorker.getRegistrations();
for (const r of regs) await r.unregister();
for (const k of await caches.keys()) await caches.delete(k);
location.reload();
```

Proven 2026-12-20 02:41: the copy-button feedback was reported missing on
production right after it deployed; the chunk carrying it was live all along,
and the page was running the cached older chunk. After unregistering the worker
and clearing both caches the fix appeared. A whole QA round can turn on this.
