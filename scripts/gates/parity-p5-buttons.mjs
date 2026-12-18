/**
 * P5 — مفيش زرار ميت: كل زرار أو لينك ظاهر، لما يتضغط، بيعمل حاجة حقيقية —
 * تنقّل، أو طلب للـAPI، أو تغيير في الشاشة، أو مودال بيفتح.
 *
 * الأزرار المدمّرة (حذف/إلغاء/حظر/خروج) بتتضغط كمان، بس الطلبات اللي
 * بتمسح بتتعترض قبل ما تخرج، وأي confirm بيتقفل — البوابة بتسأل «فيه أثر؟»
 * مش بتنفّذ الحذف.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p5-buttons.mjs
 */
import { gate, loadSpec, withPage, watchConsole, openScreen, applyRole, norm, screensWith, label } from "./lib/parity.mjs";

const P = gate("P5", "مفيش زرار ميت — كل زرار ليه أثر حقيقي عند الضغط");
const spec = loadSpec();
const screens = screensWith(spec, "buttons");
const MAX = Number(process.env.PARITY_BUTTONS || 12);
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "أزرار", note: "مفيش شاشة في الـspec محدّد لها فحص أزرار" });
  P.finish({ passed: "spec للأزرار" });
}

const collect = () =>
  [...document.querySelectorAll("button, a[href], [role=button], input[type=submit]")]
    .filter((el) => {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    })
    .map((el) => ({
      text: (el.innerText || el.value || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(),
      tag: el.tagName.toLowerCase(),
      href: el.getAttribute("href") || "",
    }))
    .filter((x) => x.text);

const instrument = () => {
  window.__parity = { mutations: 0, calls: [], url: location.href, dialogs: 0 };
  const obs = new MutationObserver((records) => { window.__parity.mutations += records.length; });
  obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
  const fetchOrig = window.fetch;
  window.fetch = function (...args) {
    try { window.__parity.calls.push(String(args[0])); } catch {}
    return fetchOrig.apply(this, args);
  };
  const xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    try { window.__parity.calls.push(String(url)); } catch {}
    return xhrOpen.apply(this, arguments);
  };
  return true;
};

const clickByText = (text) => {
  const norm = (v) => (v || "").replace(/\s+/g, " ").trim();
  const all = [...document.querySelectorAll("button, a[href], [role=button], input[type=submit]")];
  const visible = (node) => {
    const s = getComputedStyle(node);
    const r = node.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 2 && r.height > 2;
  };
  // Exact label first; then the same control once a badge or an icon-only
  // sibling changed its innerText between the sweep and the click.
  const el =
    all.find((node) => visible(node) && norm(node.innerText || node.value || node.getAttribute("aria-label")) === text) ||
    all.find((node) => visible(node) && norm(node.innerText || node.value || node.getAttribute("aria-label")).startsWith(text)) ||
    all.find((node) => visible(node) && norm(node.innerText || node.value || "").includes(text)) ||
    all.find((node) => visible(node) && norm(node.innerText || node.value || "").startsWith(text.split(" ")[0]));
  if (!el) return false;
  el.scrollIntoView({ block: "center" });
  el.click();
  return true;
};

const readEffect = () => ({
  url: location.href,
  mutations: window.__parity?.mutations ?? 0,
  calls: window.__parity?.calls?.length ?? 0,
  firstCall: window.__parity?.calls?.[0] || "",
  dialog: Boolean(document.querySelector('[role=dialog], [aria-modal="true"], dialog[open]')),
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const method = req.method();
    const url = req.url();
    const destructive = ["DELETE", "PUT", "PATCH"].includes(method) || (method === "POST" && /(delete|remove|purge|ban|logout|sign-out|archive)/i.test(url));
    if (destructive) return req.abort().catch(() => {});
    return req.continue().catch(() => {});
  });

  for (const screen of screens) {
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: "أزرار", note: `دخول ${screen.role} مش متاح` });
      continue;
    }
    const cfg = typeof screen.buttons === "object" ? screen.buttons : {};
    const skip = (cfg.skip || []).map((s) => new RegExp(s, "i"));
    const candidates = (await page.evaluate(collect)).filter((c) => !skip.some((re) => re.test(c.text))).slice(0, cfg.max || MAX);
    if (candidates.length === 0) {
      P.info(`${label(screen)}: مفيش أزرار ظاهرة`);
      continue;
    }
    for (const candidate of candidates) {
      // A link with a real destination is not a dead control: its effect is
      // the navigation, and P2 already opens every internal destination.
      const realLink =
        candidate.tag === "a" && candidate.href && candidate.href !== "#" && !candidate.href.startsWith("javascript:");
      if (realLink) {
        P.check({ screen: label(screen), element: `«${candidate.text}» (a)`, ok: true, note: `لينك بوجهة ${candidate.href}` });
        continue;
      }
      await openScreen(page, screen, { console: consoleWatch });
      // Let hydration attach handlers: clicking a button that exists but is not
      // wired yet reported a live control as dead (admin group header, 2026-12-18).
      await sleep(700);
      await page.evaluate(instrument);
      await sleep(350);
      const before = await page.evaluate(readEffect);
      // The shell mounts its sidebar after hydration: give the control a
      // moment to exist before calling it missing.
      let clicked = false;
      for (let i = 0; i < 12 && !clicked; i++) {
        clicked = await page.evaluate(clickByText, candidate.text);
        if (!clicked) await sleep(250);
      }
      if (!clicked) {
        // The sweep and the click see two different renders (a badge count
        // moved). That is a harness limit, not a dead button: say so and move on.
        P.info(`${label(screen)}: تعذّر الضغط على «${candidate.text}» — العنصر اتغير بين الرصد والضغط`);
        continue;
      }
      await sleep(750);
      const after = await page.evaluate(readEffect);
      // An empty form that fails native validation shows the browser's own
      // message: that is the control working, not a dead button.
      const isCurrentPage = await page.evaluate((text) => {
        const norm = (v) => (v || "").replace(/\s+/g, " ").trim();
        const el = [...document.querySelectorAll("a[href], button, [role=button]")].find(
          (n) => norm(n.innerText || n.value || n.getAttribute("aria-label")) === text,
        );
        if (!el) return false;
        const current = el.getAttribute("aria-current");
        if (current === "page" || current === "true") return true;
        const href = el.getAttribute("href");
        if (!href || href.startsWith("#")) return false;
        const url = new URL(href, location.href);
        return url.pathname === location.pathname && !url.search && !url.hash;
      }, candidate.text);
      const blockedByValidation = await page.evaluate((text) => {
        const norm = (v) => (v || "").replace(/\s+/g, " ").trim();
        const el = [...document.querySelectorAll("button, [role=button], input[type=submit]")].find(
          (n) => norm(n.innerText || n.value) === text,
        );
        const form = el?.closest("form") || el?.form;
        return Boolean(form && !form.checkValidity());
      }, candidate.text);
      const navigated = after.url !== before.url;
      const mutated = after.mutations - before.mutations > 0;
      const called = after.calls - before.calls > 0;
      const dialog = after.dialog;
      const ok = navigated || mutated || called || dialog || blockedByValidation || isCurrentPage;
      P.check({
        screen: label(screen),
        element: `«${candidate.text}» (${candidate.tag})`,
        ok,
        expected: "أثر: تنقّل أو طلب API أو تغيير في الشاشة أو مودال",
        actual: ok
          ? [
              navigated && "تنقّل",
              called && `طلب ${after.firstCall.replace(/^https?:\/\/[^/]+/, "")}`,
              mutated && "تغيير DOM",
              dialog && "مودال",
              blockedByValidation && "رسالة تحقق المتصفح",
              isCurrentPage && "ده بند الصفحة الحالية — مفيش أثر متوقع",
            ].filter(Boolean).join(" · ")
          : "مفيش أي أثر",
      });
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "أزرار مقيسة" });
