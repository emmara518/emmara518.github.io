import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
};
const student = await login("student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
const screens = [["home", null, "/"], ["courses", null, "/courses"], ["course-room", student, "/dashboard/courses/algebra-1sec-term1"], ["dashboard", student, "/dashboard"], ["admin", admin, "/admin"]];
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
for (const [name, cookie, route] of screens) {
  if (cookie) await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
  else await b.deleteCookie({ name: "dros_session", domain: "localhost", path: "/" }).catch(() => {});
  await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 1000));
  const data = await p.evaluate(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    // Resolve ANY css colour (oklab, color(), rgba…) to sRGB via the canvas.
    const toRgb = (color, under) => {
      ctx.clearRect(0, 0, 1, 1);
      if (under) { ctx.fillStyle = under; ctx.fillRect(0, 0, 1, 1); }
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const bgOf = (el) => {
      let n = el;
      while (n) {
        const bg = getComputedStyle(n).backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
        n = n.parentElement;
      }
      return "rgb(255,255,255)";
    };
    const out = [];
    for (const el of document.querySelectorAll("main p, main h1, main h2, main h3, main span, main a, main button, main label")) {
      const t = (el.textContent || "").trim();
      if (!t || t.length < 2) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.opacity === "0") continue;
      const bg = bgOf(el);
      out.push({
        text: t.slice(0, 24),
        fg: toRgb(cs.color, "#FFFFFF"),
        bg: toRgb(bg, "#FFFFFF"),
        size: parseFloat(cs.fontSize),
        weight: cs.fontWeight,
      });
      if (out.length > 400) break;
    }
    return { items: out, theme: document.documentElement.getAttribute("data-theme"), hasDarkClass: document.documentElement.classList.contains("dark"), bg: getComputedStyle(document.body).backgroundColor };
  });
  let worst = { ratio: 99, text: "" }, fails = 0;
  for (const it of data.items) {
    const l1 = lum(it.fg), l2 = lum(it.bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const large = it.size >= 18 || (it.size >= 14 && Number(it.weight) >= 700);
    const need = large ? 3 : 4.5;
    if (ratio < need) { fails++; if (ratio < worst.ratio) worst = { ratio: +ratio.toFixed(2), text: it.text, fg: it.fg, bg: it.bg, size: it.size }; }
  }
  await p.screenshot({ path: `/downloads/light-${name}.png` });
  console.log(`${name.padEnd(12)} theme=${data.theme} darkClass=${data.hasDarkClass} bodyBg=${data.bg} | texts=${data.items.length} | belowAA=${fails} | worst=${JSON.stringify(worst)}`);
}
await b.close();
