import puppeteer from "puppeteer-core";
const BASE = process.env.U;
const palettes = {
  "A-academic-blue": {
    label: "الأزرق الأكاديمي",
    bg: "#F7F8FA", surface: "#FFFFFF", surface2: "#EEF1F6", ink: "#0F1B2D", muted: "#4E5F76",
    brand: "#1E4F91", brandStrong: "#163B6D", brandSoft: "#E4EDF9", brandInk: "#1A457F",
    accent: "#B4632A", success: "#146B4A", line: "#DCE3EC",
  },
  "B-olive-cream": {
    label: "الأخضر الزيتي + كريمي",
    bg: "#FAF7EF", surface: "#FFFDF8", surface2: "#F1EDE1", ink: "#23291C", muted: "#55603F",
    brand: "#4A6B34", brandStrong: "#38522A", brandSoft: "#E9EFDF", brandInk: "#3D5A2A",
    accent: "#9A6B22", success: "#2C6637", line: "#E3DFD1",
  },
  "C-violet-modern": {
    label: "بنفسجي/أزرق حديث",
    bg: "#F7F7FC", surface: "#FFFFFF", surface2: "#EFEFF9", ink: "#141428", muted: "#54547A",
    brand: "#5B3FD1", brandStrong: "#452FB0", brandSoft: "#EBE7FB", brandInk: "#4B33B8",
    accent: "#0E8FA3", success: "#0F6F63", line: "#E2E2F0",
  },
};
const lum = (hex) => {
  const v = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const l1 = lum(a), l2 = lum(b);
  return +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2);
};
for (const [key, p] of Object.entries(palettes)) {
  console.log(key, "| ink/bg", ratio(p.ink, p.bg), "| muted/bg", ratio(p.muted, p.bg), "| white/brand", ratio("#FFFFFF", p.brand), "| brandInk/brandSoft", ratio(p.brandInk, p.brandSoft), "| ink/surface", ratio(p.ink, p.surface));
}
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
for (const [key, pal] of Object.entries(palettes)) {
  for (const [screen, route] of [["home", "/"], ["course", "/courses/algebra-1sec-term1"]]) {
    await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 700));
    await p.addStyleTag({ content: `
      :root, html[data-theme="light"] {
        --bg: ${pal.bg}; --background: ${pal.bg};
        --surface: ${pal.surface}; --surface-elevated: ${pal.surface};
        --surface2: ${pal.surface2}; --surface-secondary: ${pal.surface2}; --surface-2: ${pal.surface2};
        --ink: ${pal.ink}; --text: ${pal.ink};
        --muted: ${pal.muted};
        --brand: ${pal.brand}; --brand-strong: ${pal.brandStrong};
        --brand-soft: ${pal.brandSoft}; --brand-ink: ${pal.brandInk};
        --gold: ${pal.accent}; --gold-soft: ${pal.brandSoft}; --gold-ink: ${pal.brandInk};
        --line: ${pal.line}; --border: ${pal.line};
        --success: ${pal.success};
      }
      body { background: ${pal.bg} !important; color: ${pal.ink} !important; }
      /* flat-colour preview: no gradients anywhere */
      *, *::before, *::after { background-image: none !important; }
    ` });
    await new Promise((r) => setTimeout(r, 500));
    await p.screenshot({ path: `/downloads/palette-${key}-${screen}.png` });
    console.log("shot", `/downloads/palette-${key}-${screen}.png`);
  }
}
await b.close();
