// Renders every logo asset from one definition. Run with: npm run brand
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const CHECK = "M18.6 34.6 L28 44.6 L54 11.6";
// Lines of a document, faint where you can skip and solid where you should look.
const BARS = [
  { y: 10, o: 0.34 },
  { y: 20.1, o: 0.5 },
  { y: 30.2, o: 0.68 },
  { y: 40.3, o: 0.85 },
  { y: 50.4, o: 1 },
];
const BAR_HEIGHT = 7.6;

const stroke = (color, width) =>
  `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;

const spot = (id, fill) => `
  <defs>
    <clipPath id="${id}c"><circle cx="30" cy="34" r="24"/></clipPath>
    <mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" fill="#fff"/><path d="${CHECK}" ${stroke("#000", 14.6)}/>
    </mask>
  </defs>
  <g mask="url(#${id}m)"><g clip-path="url(#${id}c)">
    ${BARS.map((b) => `<rect x="4" y="${b.y}" width="54" height="${BAR_HEIGHT}" fill="${fill}" opacity="${b.o}"/>`).join("")}
  </g></g>`;

const mark = (size, color = "#C6613F") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${spot("s", color)}<path d="${CHECK}" ${stroke(color, 7.8)}/></svg>`;

/** App icon: ivory lines behind a raised glass check on a lit clay tile. */
const tile = (size, { radius = 15, scale = 0.7 } = {}) => {
  const inset = (64 - 64 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.55" y2="1">
      <stop offset="0" stop-color="#F0A37F"/><stop offset="0.45" stop-color="#D9704B"/><stop offset="1" stop-color="#9E3F22"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.2" cy="0.06" r="0.85">
      <stop offset="0" stop-color="#FFE3CC" stop-opacity="0.85"/><stop offset="1" stop-color="#FFE3CC" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ember" cx="0.95" cy="1" r="0.7">
      <stop offset="0" stop-color="#5E1E0D" stop-opacity="0.65"/><stop offset="1" stop-color="#5E1E0D" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0.16"/>
    </linearGradient>
    <linearGradient id="check" gradientUnits="userSpaceOnUse" x1="22" y1="12" x2="44" y2="50">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.6" stop-color="#FFF3E8"/><stop offset="1" stop-color="#FFD9C2"/>
    </linearGradient>
    <filter id="drop" x="-40%" y="-40%" width="180%" height="190%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.7"/><feOffset dy="2.2" result="o"/>
      <feFlood flood-color="#4A1508" flood-opacity="0.6"/><feComposite in2="o" operator="in"/>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="64" height="64" rx="${radius}" fill="url(#bg)"/>
  <rect width="64" height="64" rx="${radius}" fill="url(#ember)"/>
  <rect width="64" height="64" rx="${radius}" fill="url(#glow)"/>
  ${radius ? `<rect x="0.4" y="0.4" width="63.2" height="63.2" rx="${radius - 0.4}" fill="none" stroke="url(#edge)" stroke-width="0.8"/>` : ""}
  <g transform="translate(${inset + 0.7} ${inset - 0.2}) scale(${scale})">
    ${spot("t", "#FFF4EA")}
    <g filter="url(#drop)"><path d="${CHECK}" ${stroke("url(#check)", 8.4)}/></g>
    <path d="M19.6 33.3 L28.1 42.2 L53.2 10.6" ${stroke("#fff", 1.1)} opacity="0.8"/>
  </g>
</svg>`;
};

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** An .ico is a small directory of PNGs. */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size % 256, at);
    head.writeUInt8(size % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

await mkdir("public/brand", { recursive: true });
await writeFile("public/brand/mark.svg", mark(64));
await writeFile("public/brand/logo.png", await png(tile(1024), 1024));
await writeFile("public/brand/icon-512.png", await png(tile(1024), 512));
await writeFile("public/brand/icon-192.png", await png(tile(1024), 192));
const full = tile(1024, { radius: 0, scale: 0.6 });
await writeFile("public/brand/maskable-512.png", await png(full, 512));
await writeFile("src/app/apple-icon.png", await png(tile(1024, { radius: 0, scale: 0.68 }), 180));
const small = tile(256, { scale: 0.82 });
await writeFile("src/app/icon.png", await png(small, 96));
await writeFile(
  "src/app/favicon.ico",
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(small, size) })))),
);
console.log("Brand assets written.");
