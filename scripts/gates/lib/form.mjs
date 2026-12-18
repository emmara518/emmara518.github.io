/** Fill an input/select that sits inside a labelled <label> wrapper. */
export async function setFieldByLabel(page, labelText, value) {
  return page.evaluate(
    (labelText, value) => {
      const label = [...document.querySelectorAll("label")].find((l) =>
        (l.textContent || "").includes(labelText),
      );
      const el = label?.querySelector("input, select, textarea");
      if (!el) return null;
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return el.value;
    },
    labelText,
    value,
  );
}

/** Read the visible value of a labelled field. */
export async function readFieldByLabel(page, labelText) {
  return page.evaluate((labelText) => {
    const label = [...document.querySelectorAll("label")].find((l) =>
      (l.textContent || "").includes(labelText),
    );
    const el = label?.querySelector("input, select, textarea");
    if (!el) return null;
    return el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value;
  }, labelText);
}

/** Record every fetch the page makes, so a gate can prove the write was sent. */
export async function recordFetch(page) {
  await page.evaluate(() => {
    window.__calls = [];
    if (window.__fetchWrapped) return;
    window.__fetchWrapped = true;
    const orig = window.fetch;
    window.fetch = function (...args) {
      try {
        window.__calls.push(
          String(args[0]) + " " + String((args[1] || {}).method || "GET"),
        );
      } catch {}
      return orig.apply(this, args);
    };
  });
}

export async function readCalls(page) {
  return page.evaluate(() => window.__calls || []);
}
