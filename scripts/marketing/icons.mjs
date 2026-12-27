// Render the same vector mark used by the public theme, account and report bar.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";
import mark from "../../lib/reports-mark.json" with { type: "json" };

function svg(margin) {
  const side = 32 + 2 * margin;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${side}" height="${side}">
  <rect width="100%" height="100%" fill="#000"/>
  <g transform="translate(${margin} ${margin})">
    <path d="${mark.pages}" fill="#fff"/>
    <path d="${mark.pencil}" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>\n`;
}
function png(width, margin = 1) {
  return sharp(Buffer.from(svg(margin)), { density: 1152 })
    .resize(width, width)
    .png()
    .toBuffer();
}

await writeFile("public/icon.svg", svg(1));
await writeFile("public/favicon.png", await png(64));
for (const size of [192, 512]) {
  await writeFile(`public/icons/icon-${size}.png`, await png(size, 6));
}

// ICO directory with one PNG per browser scale.
const sizes = [16, 32, 48, 64];
const entries = Buffer.alloc(6 + 16 * sizes.length);
entries.writeUInt16LE(1, 2);
entries.writeUInt16LE(sizes.length, 4);
const parts = [entries];
let offset = entries.length;
for (const [i, size] of sizes.entries()) {
  const data = await png(size);
  const start = 6 + i * 16;
  entries[start] = entries[start + 1] = size;
  entries.writeUInt16LE(1, start + 4);
  entries.writeUInt16LE(32, start + 6);
  entries.writeUInt32LE(data.length, start + 8);
  entries.writeUInt32LE(offset, start + 12);
  offset += data.length;
  parts.push(data);
}
await writeFile("app/favicon.ico", Buffer.concat(parts));
