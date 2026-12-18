import fs from "node:fs";
const BRAND = "#1E4F91", COPPER = "#A0561F", PAPER = "#F7F8FA", WHITE = "#FFFFFF";
const glyph = (g, color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <text x="100" y="100" text-anchor="middle" dominant-baseline="central"
        font-family="Georgia, 'Times New Roman', serif" font-size="150" font-weight="600"
        fill="${color}">${g}</text>
</svg>`;
const symbols = { pi: "π", sigma: "Σ", delta: "Δ", integral: "∫", sqrt: "√", x2: "x²", fx: "ƒ" };
for (const [name, g] of Object.entries(symbols)) {
  fs.writeFileSync(`${name}-flat.svg`, glyph(g, BRAND));
  fs.writeFileSync(`${name}-flat-copper.svg`, glyph(g, COPPER));
}
// flat course covers: brand or copper block, one flat glyph, no gradient/glow
const cover = (bg, ink, g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <rect width="800" height="450" fill="${bg}"/>
  <text x="400" y="225" text-anchor="middle" dominant-baseline="central"
        font-family="Georgia, 'Times New Roman', serif" font-size="240" font-weight="600"
        fill="${ink}" opacity="0.9">${g}</text>
</svg>`;
fs.writeFileSync("cover-brand.svg", cover(BRAND, WHITE, "Σ"));
fs.writeFileSync("cover-copper.svg", cover(COPPER, WHITE, "π"));
fs.writeFileSync("cover-paper.svg", cover(PAPER, BRAND, "Δ"));
console.log("flat assets written");
