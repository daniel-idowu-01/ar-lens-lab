// Makes everything to do with the printed card, from one drawing:
//   card/card.svg            the drawing
//   card/card.pdf            the A5 page to print
//   card/card-target.png     the part the camera looks for
//   public/targets/card.mind the tracking file, made from that picture
//
// Run with: npm run card      (needs Chrome or Edge; set CHROME_PATH if not found)
import { mkdirSync, writeFileSync } from "node:fs";
import { openBrowser, serve } from "./browser.mjs";

// A5 landscape, in mm. The white margin is there because printers can't reach the edge.
const PAGE = { w: 210, h: 148 };
const ART = { x: 10, y: 8, w: 190, h: 130 };
const TARGET_WIDTH_PX = 800;

// ---------- the drawing ----------

// A fixed-seed random generator, so the card is identical every time.
let seed = 20261228;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];
const n = (value) => value.toFixed(2);

/**
 * The tracker looks for corners with strong light/dark contrast, in a pattern
 * that never repeats. A mosaic of uneven triangles gives it hundreds of them.
 */
function mosaic() {
  const shades = ["#0b1d36", "#17406d", "#2f7fb5", "#8fd0ee", "#f7f3e6", "#ffc145", "#d9482b"];
  const columns = 15;
  const rows = 10;
  const points = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: columns + 1 }, (_, c) => {
      const edgeX = c === 0 || c === columns;
      const edgeY = r === 0 || r === rows;
      return [
        ART.x + ((c + (edgeX ? 0 : between(-0.36, 0.36))) * ART.w) / columns,
        ART.y + ((r + (edgeY ? 0 : between(-0.36, 0.36))) * ART.h) / rows,
      ];
    }),
  );
  let out = "";
  let previous = "";
  const triangle = (...corners) => {
    const fill = pick(shades.filter((s) => s !== previous));
    previous = fill;
    out += `<polygon points="${corners.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="${fill}" stroke="${fill}" stroke-width=".15"/>`;
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const [a, b, d, e] = [points[r][c], points[r][c + 1], points[r + 1][c], points[r + 1][c + 1]];
      if (random() < 0.5) {
        triangle(a, b, d);
        triangle(b, e, d);
      } else {
        triangle(a, b, e);
        triangle(a, e, d);
      }
    }
  }
  // Smaller marks, for when the card is close to the camera.
  for (let i = 0; i < 70; i++) {
    const x = between(ART.x + 4, ART.x + ART.w - 4);
    const y = between(ART.y + 4, ART.y + ART.h - 4);
    const size = between(1.2, 3);
    const fill = pick(["#ffffff", "#0b1d36"]);
    out +=
      random() < 0.5
        ? `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size / 2)}" fill="${fill}"/>`
        : `<rect x="${n(x)}" y="${n(y)}" width="${n(size)}" height="${n(size * between(0.5, 1.4))}" fill="${fill}" transform="rotate(${n(between(0, 90))} ${n(x)} ${n(y)})"/>`;
  }
  return out;
}

function illustration() {
  const cx = 105;
  const cy = 70;
  const line = (d, colour, width) =>
    `<path d="${d}" fill="none" stroke="#0b1d36" stroke-width="${width + 1.6}" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round"/>`;
  return (
    line(`M22 ${cy} H188`, "#ffffff", 0.9) +
    line(`M42 46 H${cx} L176 104`, "#ffc145", 1.5) +
    line(`M42 46 L176 ${n(46 + (134 * 24) / 63)}`, "#8fd0ee", 1.5) +
    line(`M42 ${cy} V46 M37.5 52 L42 45 L46.5 52`, "#ffffff", 2.2) +
    `<path d="M${cx} 24 C${cx + 17} 48 ${cx + 17} 92 ${cx} 116 C${cx - 17} 92 ${cx - 17} 48 ${cx} 24Z" fill="#dff3ff" fill-opacity=".82" stroke="#0b1d36" stroke-width="2"/>` +
    `<path d="M${cx - 5} 48 C${cx - 8} 60 ${cx - 8} 74 ${cx - 6} 84" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`
  );
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.w} ${PAGE.h}" width="${PAGE.w}mm" height="${PAGE.h}mm" font-family="Segoe UI, Arial, sans-serif">
<rect width="${PAGE.w}" height="${PAGE.h}" fill="#fff"/>
${mosaic()}
${illustration()}
<rect x="18" y="113" width="88" height="17" rx="2" fill="#0b1d36"/>
<text x="23" y="124.6" font-size="9" font-weight="700" fill="#fff">Lens on your desk</text>
<text x="${PAGE.w / 2}" y="143.4" font-size="3.6" text-anchor="middle" fill="#0b1d36">Lay the card flat with this edge nearest to you. Print on matte paper; keep the whole pattern in view.</text>
</svg>`;

// ---------- the files ----------

mkdirSync("card", { recursive: true });
mkdirSync("public/targets", { recursive: true });
writeFileSync("card/card.svg", svg);

const server = await serve(".");
const browser = await openBrowser();
try {
  await browser.goto(`${server.url}/tools/card-page.html`);

  const { data: pdf } = await browser.send("Page.printToPDF", {
    printBackground: true,
    preferCSSPageSize: true,
  });
  writeFileSync("card/card.pdf", Buffer.from(pdf, "base64"));
  writeFileSync("public/card.pdf", Buffer.from(pdf, "base64")); // linked from the first screen

  const { png, mind } = await browser.evaluate(
    `window.makeTarget(${JSON.stringify({ page: PAGE, art: ART, width: TARGET_WIDTH_PX })})`,
  );
  writeFileSync("card/card-target.png", Buffer.from(png, "base64"));
  writeFileSync("public/targets/card.mind", Buffer.from(mind, "base64"));
  console.log("Made card/card.svg, card/card.pdf, card/card-target.png and public/targets/card.mind");
} finally {
  browser.close();
  server.close();
}
