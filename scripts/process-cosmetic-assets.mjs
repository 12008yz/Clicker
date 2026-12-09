/**
 * Cut near-black backgrounds, punch transparent hole for ring frames, export WebP.
 * Sources: Cursor assets folder (generated PNGs).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ASSETS = path.resolve(
  "C:/Users/Denis/.cursor/projects/c-progect-Clicker/assets",
);
const OUT_DIR = path.resolve("apps/web/public/cosmetics");

/** @type {{ file: string; out: string; size: number; ring: boolean }[]} */
const ITEMS = [
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_1-9b628730-8fed-45d6-8441-d092a3187c26.png",
    out: "frame-bronze",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_2-39a9db2a-69a8-4e30-baa6-becc6d3438b9.png",
    out: "frame-silver",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_3-09dca637-d835-4a75-9b0e-09e152b4b274.png",
    out: "frame-referral",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_4-b651a86b-7a9c-4e12-a60d-dcad13db56bf.png",
    out: "frame-season-gold",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_5-07e4216a-5c19-4c6c-902d-0799a3c60cfa.png",
    out: "frame-weekly-vault",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_6-d69c1107-e6a3-4191-822d-c55ddbb24a9c.png",
    out: "frame-gold",
    size: 512,
    ring: true,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_7-23d4b2f3-86c5-4052-8c23-c2d73a0dbea4.png",
    out: "weekly-chest-hero",
    size: 512,
    ring: false,
  },
  {
    file: "c__Users_Denis_AppData_Roaming_Cursor_User_workspaceStorage_ce01d2e5187d7665149a9c656d7dcefa_images_c163e8d5-4bb4-4d6f-8503-60b880986d7a-7967c3e9-57b6-4f0b-8332-183f8761de70.png",
    out: "badge-streak-7",
    size: 256,
    ring: false,
  },
];

const BG_THRESHOLD = 28;

function isBackground(r, g, b, a) {
  if (a < 8) return true;
  return r <= BG_THRESHOLD && g <= BG_THRESHOLD && b <= BG_THRESHOLD;
}

function floodTransparent(raw, w, h, sx, sy, visited) {
  const stack = [[sx, sy]];
  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = y * w + x;
    if (visited[k]) continue;
    const i = k * 4;
    if (!isBackground(raw[i], raw[i + 1], raw[i + 2], raw[i + 3])) continue;
    visited[k] = 1;
    raw[i + 3] = 0;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
}

function punchRingHole(raw, w, h) {
  const visited = new Uint8Array(w * h);
  floodTransparent(raw, w, h, Math.floor(w / 2), Math.floor(h / 2), visited);
}

async function processItem({ file, out, size, ring }) {
  const src = path.join(ASSETS, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source: ${src}`);
  }

  const { data, info } = await sharp(src)
    .ensureAlpha()
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 1 } })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const raw = Buffer.from(data);
  const w = info.width;
  const h = info.height;
  const visited = new Uint8Array(w * h);

  for (const [sx, sy] of [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w / 2), 0],
    [Math.floor(w / 2), h - 1],
    [0, Math.floor(h / 2)],
    [w - 1, Math.floor(h / 2)],
  ]) {
    floodTransparent(raw, w, h, sx, sy, visited);
  }

  if (ring) {
    punchRingHole(raw, w, h);
  }

  const dest = path.join(OUT_DIR, `${out}.webp`);
  await sharp(raw, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(dest);

  const stat = fs.statSync(dest);
  return { out, bytes: stat.size };
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const results = [];
for (const item of ITEMS) {
  results.push(await processItem(item));
}

console.log("Wrote to", OUT_DIR);
for (const r of results) {
  console.log(`  ${r.out}.webp  ${(r.bytes / 1024).toFixed(1)} KiB`);
}