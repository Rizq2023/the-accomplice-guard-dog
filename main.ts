// The Accomplice: a guard dog who joined the heist.
// Pure-stdlib rasterizer: shapes into an RGB buffer, PNG via zlib.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 3);

function put(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = Math.round(px[i] * (1 - a) + c[0] * a);
  px[i + 1] = Math.round(px[i + 1] * (1 - a) + c[1] * a);
  px[i + 2] = Math.round(px[i + 2] * (1 - a) + c[2] * a);
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB) {
  for (let y = Math.floor(y0); y < y1; y++)
    for (let x = Math.floor(x0); x < x1; x++) put(x, y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) put(x, y, c);
    }
}
function ring(cx: number, cy: number, rx: number, ry: number, wdt: number, c: RGB) {
  for (let y = Math.floor(cy - ry - wdt); y <= cy + ry + wdt; y++)
    for (let x = Math.floor(cx - rx - wdt); x <= cx + rx + wdt; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - 1) * Math.min(rx, ry) < wdt / 2) put(x, y, c);
    }
}
function poly(pts: [number, number][], c: RGB, alpha = 1) {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y))
        xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.floor(xs[i]); x <= xs[i + 1]; x++)
        alpha >= 1 ? put(x, y, c) : blend(x, y, c, alpha);
  }
}
function capsule(ax: number, ay: number, bx: number, by: number, r: number, c: RGB) {
  const x0 = Math.floor(Math.min(ax, bx) - r), x1 = Math.ceil(Math.max(ax, bx) + r);
  const y0 = Math.floor(Math.min(ay, by) - r), y1 = Math.ceil(Math.max(ay, by) + r);
  const vx = bx - ax, vy = by - ay;
  const len2 = vx * vx + vy * vy || 1;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      let t = ((x - ax) * vx + (y - ay) * vy) / len2;
      t = Math.max(0, Math.min(1, t));
      const dx = x - (ax + t * vx), dy = y - (ay + t * vy);
      if (dx * dx + dy * dy <= r * r) put(x, y, c);
    }
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, wdt: number, c: RGB) {
  for (let a = a0; a <= a1; a += 0.01)
    ellipse(cx + r * Math.cos(a), cy + r * Math.sin(a), wdt, wdt, c);
}

// palette
const INK: RGB = [38, 30, 46];
const WALL: RGB = [43, 52, 92];
const WALL2: RGB = [56, 68, 116];
const FLOOR: RGB = [96, 62, 44];
const COUNTER: RGB = [214, 164, 104];
const CABINET: RGB = [122, 78, 52];
const DOG: RGB = [232, 176, 96];
const DOGD: RGB = [196, 132, 64];
const CREAM: RGB = [252, 240, 214];
const RED: RGB = [214, 64, 64];
const GREY: RGB = [150, 156, 170];
const GREYD: RGB = [92, 98, 116];
const COOKIE: RGB = [198, 132, 70];
const CHOC: RGB = [92, 52, 32];
const YEL: RGB = [255, 224, 110];
const PINK: RGB = [244, 150, 160];

// ---- kitchen at night ----
rect(0, 0, W, H, WALL);
rect(0, 0, W, 300, WALL2);
for (let i = 0; i < 90; i++) { // wallpaper dots
  const x = (i * 173) % W, y = (i * 97) % 640;
  ellipse(x, y, 5, 5, [74, 88, 140]);
}
// window with moon, top left
rect(56, 52, 300, 300, INK);
rect(70, 66, 286, 286, [24, 30, 64]);
ellipse(222, 128, 42, 42, YEL);
ellipse(240, 114, 38, 38, [24, 30, 64]);
rect(172, 66, 186, 286, INK);
rect(70, 168, 286, 182, INK);
// shelf of snack jars the pair has not reached yet
rect(392, 196, 700, 214, CABINET);
for (const [jx, jc] of [[430, RED], [512, YEL], [594, PINK]] as [number, RGB][]) {
  rect(jx, 116, jx + 62, 196, [170, 214, 228]);
  rect(jx - 4, 100, jx + 66, 120, jc);
  ellipse(jx + 20, 158, 15, 15, COOKIE);
  ellipse(jx + 42, 172, 13, 13, COOKIE);
}
// floor
rect(0, 880, W, H, FLOOR);
for (let i = 0; i < 6; i++) rect(0, 896 + i * 22, W, 900 + i * 22, [78, 48, 34]);
// counter block on the right
rect(520, 560, W, 884, CABINET);
rect(500, 528, W, 572, COUNTER);
rect(500, 528, W, 542, [236, 194, 132]);
for (let i = 0; i < 3; i++) {
  rect(556 + i * 152, 610, 676 + i * 152, 800, [104, 64, 42]);
  ellipse(616 + i * 152, 706, 11, 11, YEL);
}
// open fridge glow far right edge
rect(948, 250, W, 528, [70, 84, 120]);
rect(962, 268, W, 512, [190, 226, 240]);
rect(962, 360, W, 372, [150, 190, 210]);
rect(962, 448, W, 460, [150, 190, 210]);

// ---- the dog: huge, proud, accomplice ----
const wag = (off: number) => arc(150, 700, 120 + off, -2.5, -1.2, 7, DOGD);
wag(0); wag(34); wag(68);
capsule(190, 760, 96, 640, 34, DOG); // tail
ellipse(96, 636, 38, 38, CREAM);
// body sitting
ellipse(320, 730, 185, 190, INK);
ellipse(320, 726, 172, 178, DOG);
ellipse(330, 780, 104, 118, CREAM); // belly
// striped burglar shirt: horizontal bands, classic accomplice uniform
poly([[196, 640], [452, 640], [470, 724], [182, 724]], [52, 52, 72]);
rect(190, 656, 460, 676, CREAM);
rect(186, 692, 466, 712, CREAM);
// hind paws
ellipse(196, 900, 74, 36, INK); ellipse(196, 894, 66, 30, DOGD);
ellipse(452, 900, 74, 36, INK); ellipse(452, 894, 66, 30, DOGD);
for (let i = -1; i <= 1; i++) {
  capsule(196 + i * 34, 884, 196 + i * 34, 902, 4, INK);
  capsule(452 + i * 34, 884, 452 + i * 34, 902, 4, INK);
}
// raised front paw: thumbs up toward raccoon
capsule(452, 700, 560, 560, 40, INK);
capsule(452, 700, 560, 560, 32, DOG);
ellipse(572, 548, 44, 44, INK);
ellipse(572, 548, 37, 37, DOG);
capsule(572, 520, 572, 452, 17, INK); // thumb
capsule(572, 520, 572, 456, 12, DOG);
ellipse(572, 448, 15, 15, DOG);
// other front leg planted
capsule(238, 720, 226, 884, 38, INK);
capsule(238, 720, 226, 884, 30, DOG);
ellipse(226, 892, 44, 26, DOGD);
// head
ellipse(330, 440, 168, 152, INK);
ellipse(330, 436, 156, 142, DOG);
// floppy ears
ellipse(196, 452, 52, 118, INK);
ellipse(196, 452, 42, 108, DOGD);
ellipse(470, 430, 48, 104, INK);
ellipse(470, 430, 38, 94, DOGD);
// burglar mask band across eyes
poly([[196, 392], [468, 372], [472, 448], [200, 468]], INK);
ellipse(282, 418, 34, 30, CREAM);
ellipse(388, 410, 34, 30, CREAM);
ellipse(292, 414, 13, 15, INK); // eyes looking right, at the thief
ellipse(398, 406, 13, 15, INK);
ellipse(296, 408, 4, 5, CREAM);
ellipse(402, 400, 4, 5, CREAM);
// muzzle, huge grin, tongue out
ellipse(352, 520, 96, 66, CREAM);
ellipse(420, 486, 30, 22, INK); // nose
ellipse(412, 478, 9, 6, [120, 110, 130]);
arc(352, 512, 62, 0.25, 2.6, 7, INK); // grin
poly([[330, 556], [386, 556], [378, 626], [340, 626]], PINK); // tongue
capsule(358, 562, 358, 612, 4, [214, 110, 126]);
ellipse(238, 512, 26, 16, PINK); // proud blush
// flashlight gripped beside muzzle, aimed at counter
capsule(428, 540, 486, 492, 21, INK);
capsule(428, 540, 486, 492, 15, RED);
ellipse(496, 484, 24, 24, INK);
ellipse(496, 484, 17, 17, YEL);
// red collar + tag (the guard uniform, betrayed)
arc(330, 566, 128, 0.5, 2.6, 13, RED);
ellipse(330, 700, 20, 20, YEL);
ellipse(330, 700, 12, 12, [230, 188, 60]);

// ---- flashlight beam over the scene: accomplice spotlight, thumbnail-readable ----
ellipse(760, 420, 132, 162, [206, 188, 116]);
poly([[496, 484], [812, 262], [906, 566]], YEL, 0.38);
poly([[496, 484], [826, 322], [880, 548]], [255, 242, 170], 0.30);
capsule(496, 484, 812, 262, 4, [255, 240, 160]);
capsule(496, 484, 906, 566, 4, [255, 240, 160]);
ellipse(496, 484, 20, 20, YEL); // lamp face, relit over the beam

// ---- snack raid on the counter ----
function cookie(x: number, y: number, r: number) {
  ellipse(x, y, r, r * 0.92, INK);
  ellipse(x, y, r - 4, r * 0.92 - 4, COOKIE);
  ellipse(x - r * 0.35, y - r * 0.2, r * 0.16, r * 0.16, CHOC);
  ellipse(x + r * 0.3, y + r * 0.25, r * 0.15, r * 0.15, CHOC);
  ellipse(x + r * 0.42, y - r * 0.38, r * 0.13, r * 0.13, CHOC);
  ellipse(x - r * 0.1, y + r * 0.45, r * 0.12, r * 0.12, CHOC);
}
// tipped empty cookie jar, spilling toward the dog who opened it
poly([[540, 452], [648, 428], [668, 522], [562, 544]], [170, 214, 228]);
poly([[540, 452], [648, 428], [654, 462], [548, 484]], [214, 240, 248]);
ellipse(596, 410, 48, 17, RED); // lid off, beside jar
cookie(664, 540, 27); cookie(620, 556, 22); cookie(700, 556, 20);
cookie(576, 520, 24);
// crumbs everywhere: the deed is done
for (let i = 0; i < 26; i++) {
  const x = 560 + ((i * 67) % 420), y = 520 + ((i * 29) % 44);
  ellipse(x, y, 5, 4, COOKIE);
}
// overflowing loot sack
poly([[828, 470], [946, 470], [972, 556], [806, 556]], INK);
poly([[836, 478], [938, 478], [960, 548], [818, 548]], [150, 110, 74]);
cookie(862, 466, 30); cookie(908, 458, 34); cookie(936, 478, 26);
capsule(848, 470, 932, 470, 9, CHOC); // sack tie

// ---- the raccoon: tiny, stuffed, delighted ----
capsule(700, 470, 640, 520, 26, INK); // striped tail
capsule(700, 470, 640, 520, 20, GREY);
capsule(676, 492, 660, 506, 12, GREYD);
capsule(654, 508, 642, 518, 11, GREYD);
ellipse(756, 452, 86, 92, INK); // body
ellipse(756, 448, 76, 84, GREY);
ellipse(756, 486, 46, 52, CREAM); // belly, round with loot
// feet on counter
ellipse(706, 540, 34, 16, GREYD);
ellipse(806, 540, 34, 16, GREYD);
// arms: one stuffing a cookie in, one waving thanks
capsule(812, 440, 872, 386, 20, INK);
capsule(812, 440, 872, 386, 15, GREY);
ellipse(880, 378, 20, 20, GREYD);
capsule(880, 362, 876, 330, 6, GREYD);
capsule(892, 366, 898, 336, 6, GREYD);
capsule(706, 446, 742, 398, 20, INK);
capsule(706, 446, 742, 398, 15, GREY);
// head with bandit mask (the real one)
ellipse(756, 336, 88, 78, INK);
ellipse(756, 332, 79, 70, GREY);
poly([[700, 282], [728, 238], [748, 286]], INK); // ears
poly([[706, 280], [726, 252], [740, 284]], PINK);
poly([[812, 282], [786, 238], [766, 286]], INK);
poly([[806, 280], [788, 252], [774, 284]], PINK);
poly([[686, 312], [828, 312], [820, 362], [694, 362]], INK); // mask
ellipse(726, 336, 17, 15, CREAM);
ellipse(788, 336, 17, 15, CREAM);
ellipse(720, 338, 7, 8, INK); // eyes glancing back at accomplice
ellipse(782, 338, 7, 8, INK);
// bulging stuffed cheeks
ellipse(700, 388, 38, 32, INK); ellipse(700, 388, 31, 26, [196, 200, 212]);
ellipse(814, 388, 38, 32, INK); ellipse(814, 388, 31, 26, [196, 200, 212]);
ellipse(757, 392, 34, 28, CREAM); // muzzle
ellipse(757, 378, 13, 10, INK); // nose
cookie(742, 404, 24); // cookie half-in mouth
ellipse(757, 420, 16, 9, PINK);
// sparkle of success
for (const [x, y] of [[640, 300], [884, 300], [812, 220]] as [number, number][]) {
  poly([[x, y - 26], [x + 7, y - 7], [x + 26, y], [x + 7, y + 7],
        [x, y + 26], [x - 7, y + 7], [x - 26, y], [x - 7, y - 7]], YEL);
}

// ---- PNG encode ----
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // truecolor
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || process.env.ENTRY_OUT || ".";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, png);
try { chmodSync(outPath, 0o644); } catch {}
console.log(`wrote ${outPath} ${png.length} bytes`);
