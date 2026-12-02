// Cutest Kitten Picture Showdown — procedural kitten picture.
// Node 22, stdlib only (node:fs, node:path, node:zlib). No network.
// Draws a warm scene: a tiny orange tabby kitten peeking out of a
// sunlit wicker basket, big glossy eyes, a red yarn ball beside it.
// Writes /output/entry.png, 1024x1024, deterministic (seeded PRNG).
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------- deterministic PRNG ----------
let seed = 0xCA7E2026 >>> 0;
function rnd(): number {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- pixel buffer (RGB) ----------
const buf = new Uint8Array(W * H * 3);
function idx(x: number, y: number): number { return (y * W + x) * 3; }
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
function setPx(x: number, y: number, r: number, g: number, b: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = idx(x | 0, y | 0);
  buf[i] = clamp(r | 0, 0, 255);
  buf[i + 1] = clamp(g | 0, 0, 255);
  buf[i + 2] = clamp(b | 0, 0, 255);
}
// Alpha-blend a colour over the pixel.
function blendPx(x: number, y: number, r: number, g: number, b: number, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  if (a >= 1) { setPx(x, y, r, g, b); return; }
  const i = idx(x | 0, y | 0);
  buf[i] = clamp(buf[i] + (r - buf[i]) * a, 0, 255);
  buf[i + 1] = clamp(buf[i + 1] + (g - buf[i + 1]) * a, 0, 255);
  buf[i + 2] = clamp(buf[i + 2] + (b - buf[i + 2]) * a, 0, 255);
}
function getPx(x: number, y: number): [number, number, number] {
  const i = idx(clamp(x | 0, 0, W - 1), clamp(y | 0, 0, H - 1));
  return [buf[i], buf[i + 1], buf[i + 2]];
}

type RGB = [number, number, number];
function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
function mix(c1: RGB, c2: RGB, t: number): RGB {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

// ---------- shapes ----------
function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(W - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(H - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    const dy = (y - cy) / ry;
    const dx = Math.sqrt(Math.max(0, 1 - dy * dy));
    const xa = Math.ceil(cx - dx * rx), xb = Math.floor(cx + dx * rx);
    for (let x = xa; x <= xb; x++) blendPx(x, y, c[0], c[1], c[2], a);
  }
}
function fillCircle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
  fillEllipse(cx, cy, r, r, c, a);
}
function fillPoly(pts: [number, number][], c: RGB, a = 1): void {
  let minY = H, maxY = 0;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) {
        blendPx(x, y, c[0], c[1], c[2], a);
      }
    }
  }
}
function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++)
      blendPx(x, y, c[0], c[1], c[2], a);
}
// Thick soft line.
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, w: number, a = 1): void {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const steps = Math.ceil(len);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x0 + dx * t, cy = y0 + dy * t;
    const r = w / 2;
    for (let oy = -Math.ceil(r); oy <= Math.ceil(r); oy++)
      for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++) {
        if (ox * ox + oy * oy <= r * r + 0.5) blendPx(cx + ox, cy + oy, c[0], c[1], c[2], a);
      }
  }
}
// Quadratic bezier stroke, sampled.
function curve(p0: [number, number], p1: [number, number], p2: [number, number], c: RGB, w: number, a = 1): void {
  let px = p0[0], py = p0[1];
  for (let s = 1; s <= 40; s++) {
    const t = s / 40;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
    line(px, py, x, y, c, w, a);
    px = x; py = y;
  }
}

// ---------- palette ----------
const CREAM: RGB = [255, 244, 224];
const PEACH: RGB = [255, 214, 178];
const WARM: RGB = [255, 196, 140];
const FUR: RGB = [244, 164, 96];      // ginger orange
const FUR_DARK: RGB = [214, 120, 52];
const FUR_LIGHT: RGB = [255, 205, 150];
const CREAM_FUR: RGB = [255, 236, 205];
const PINK: RGB = [255, 150, 165];
const PINK_DARK: RGB = [232, 110, 130];
const BROWN: RGB = [122, 82, 42];
const BASKET: RGB = [178, 128, 66];
const BASKET_DARK: RGB = [138, 92, 40];
const BASKET_LIGHT: RGB = [214, 164, 96];
const EYE_AMBER: RGB = [232, 164, 40];
const EYE_GREEN: RGB = [110, 170, 90];
const INK: RGB = [48, 32, 24];

// ---------- 1. background: warm vertical gradient + sun glow ----------
for (let y = 0; y < H; y++) {
  const t = y / H;
  const c = mix(CREAM, PEACH, Math.pow(t, 1.15));
  for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
  }
}
// Sun glow top-left.
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot((x - 300) / 620, (y - 180) / 620);
  const g = Math.max(0, 1 - d);
  if (g > 0) blendPx(x, y, 255, 250, 200, g * g * 0.45);
}
// Soft sunbeams.
for (let b = 0; b < 3; b++) {
  const bx = 120 + b * 260;
  for (let y = 0; y < 560; y++) {
    const wob = Math.sin(y * 0.01 + b) * 8;
    for (let x = bx + wob - 26; x < bx + wob + 26; x++) {
      blendPx(x, y + Math.floor((x - bx) * 0.12), 255, 248, 210, 0.05);
    }
  }
}
// Floor shadow band at bottom.
for (let y = 860; y < H; y++) {
  const t = (y - 860) / (H - 860);
  for (let x = 0; x < W; x++) blendPx(x, y, 236, 178, 120, t * 0.35);
}
// Vignette.
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot((x - 512) / 720, (y - 512) / 720);
  if (d > 0.62) blendPx(x, y, 150, 96, 52, (d - 0.62) * 0.55);
}

// ---------- 2. dust motes / bokeh sparkles ----------
for (let i = 0; i < 46; i++) {
  const x = 40 + rnd() * 944, y = 40 + rnd() * 560, r = 2 + rnd() * 7;
  fillCircle(x, y, r, [255, 252, 235], 0.10 + rnd() * 0.16);
}

// ---------- 3. yarn ball (drawn after the basket, front-left, in full view) ----------
// (drawing code lives in section 4b, after the basket, so it sits in front)
const YX = 218, YY = 884;

// ---------- 4. basket ----------
const BX0 = 150, BX1 = 874, BY_TOP = 690, BY_BOT = 968;
fillPoly([[BX0, BY_TOP], [BX1, BY_TOP], [BX1 - 26, BY_BOT], [BX0 + 26, BY_BOT]], BASKET);
// Wicker weave: horizontal bands.
for (let r = 0; r < 6; r++) {
  const y = BY_TOP + 14 + r * 42;
  const half = (BX1 - BX0) / 2 - 6 - r * 4;
  fillEllipse(512, y + 10, half, 20, r % 2 ? BASKET_DARK : BASKET_LIGHT, 0.55);
  line(BX0 + 10 + r * 4, y, BX1 - 10 - r * 4, y, BASKET_DARK, 3, 0.5);
}
// Vertical weave ribs.
for (let k = 0; k < 15; k++) {
  const x = BX0 + 30 + k * ((BX1 - BX0 - 60) / 14);
  line(x, BY_TOP + 6, x + (k % 2 ? 8 : -8), BY_BOT - 8, BASKET_DARK, 4, 0.35);
}
// Basket rim.
fillEllipse(512, BY_TOP, 366, 34, BASKET_LIGHT);
fillEllipse(512, BY_TOP, 340, 24, BASKET_DARK);
fillEllipse(512, BY_TOP, 318, 17, [196, 142, 78]);
// Soft blanket inside rim.
fillEllipse(512, BY_TOP - 2, 300, 16, CREAM_FUR);

// ---------- 4b. yarn ball in front of the basket ----------
fillCircle(YX, YY, 74, [196, 52, 72]);
for (let k = 0; k < 9; k++) {
  const a0 = (k / 9) * Math.PI * 2;
  curve(
    [YX + Math.cos(a0) * 70, YY + Math.sin(a0) * 70],
    [YX + Math.cos(a0 + 0.9) * 30, YY + Math.sin(a0 + 0.9) * 30 - 14],
    [YX + Math.cos(a0 + 1.8) * 70, YY + Math.sin(a0 + 1.8) * 70],
    [232, 92, 108], 5, 0.85);
}
fillEllipse(YX - 22, YY - 26, 26, 14, [255, 130, 140], 0.5);
fillEllipse(YX, YY + 52, 40, 16, [150, 30, 45], 0.35); // ground shadow under ball
// Loose thread curling from the ball up to the basket rim.
curve([YX + 62, YY - 30], [330, YY - 60], [420, 760], [196, 52, 72], 5, 0.9);
curve([420, 760], [470, 730], [500, 712], [196, 52, 72], 4, 0.9);

// ---------- 5. kitten tail curling out of the basket (left) ----------
curve([238, 700], [150, 660], [128, 560], FUR, 34, 1);
curve([238, 700], [150, 660], [128, 560], FUR_DARK, 10, 0.0); // (kept: no-op guard)
for (let k = 0; k < 4; k++) {
  const t = k / 4;
  const x = lerp(lerp(238, 150, t), lerp(150, 128, t), t);
  const y = lerp(lerp(700, 660, t), lerp(660, 560, t), t);
  line(x - 12, y - 6, x + 12, y + 6, FUR_DARK, 5, 0.5);
}
fillCircle(128, 556, 20, CREAM_FUR);

// ---------- 6. kitten body (sitting, chest up out of basket) ----------
fillEllipse(512, 640, 205, 185, FUR);                       // body
fillEllipse(512, 700, 150, 120, CREAM_FUR, 0.95);          // cream chest/belly
// Tabby stripes on body sides.
for (let k = 0; k < 5; k++) {
  const y = 540 + k * 34;
  curve([330, y], [380, y + 8], [420, y + 2], FUR_DARK, 7, 0.55);
  curve([694, y], [644, y + 8], [604, y + 2], FUR_DARK, 7, 0.55);
}

// ---------- 7. head ----------
const HX = 512, HY = 400, HR = 218;
// Ears.
fillPoly([[HX - 168, HY - 108], [HX - 196, HY - 268], [HX - 52, HY - 168]], FUR);
fillPoly([[HX + 168, HY - 108], [HX + 196, HY - 268], [HX + 52, HY - 168]], FUR);
fillPoly([[HX - 152, HY - 128], [HX - 172, HY - 232], [HX - 76, HY - 168]], PINK);
fillPoly([[HX + 152, HY - 128], [HX + 172, HY - 232], [HX + 76, HY - 168]], PINK);
fillPoly([[HX - 152, HY - 128], [HX - 172, HY - 232], [HX - 76, HY - 168]], [255, 190, 200], 0.55);
fillPoly([[HX + 152, HY - 128], [HX + 172, HY - 232], [HX + 76, HY - 168]], [255, 190, 200], 0.55);
// Head + cheeks.
fillCircle(HX, HY, HR, FUR);
fillEllipse(HX, HY + 84, 168, 118, CREAM_FUR, 0.95);       // muzzle/cheeks
fillEllipse(HX, HY - 120, 150, 96, FUR_LIGHT, 0.5);        // forehead light
// Forehead tabby stripes.
for (let k = -2; k <= 2; k++) {
  const x = HX + k * 34;
  curve([x - 8, HY - 196], [x, HY - 158], [x + 8, HY - 128], FUR_DARK, 9, 0.6);
}
// Cheek fur tufts.
for (const s of [-1, 1]) {
  for (let k = 0; k < 3; k++) {
    fillPoly([
      [HX + s * 196, HY + 60 + k * 22],
      [HX + s * 226, HY + 44 + k * 22],
      [HX + s * 198, HY + 84 + k * 22],
    ], FUR, 0.9);
  }
}

// ---------- 8. eyes — big, glossy, amber (left) / green-amber (right) ----------
function eye(cx: number, cy: number, iris: RGB): void {
  fillEllipse(cx, cy, 62, 70, [255, 255, 255]);            // white
  fillEllipse(cx, cy + 4, 48, 54, iris);                    // iris
  // Iris radial shading: darker rim, lighter centre.
  for (let a = 0; a < Math.PI * 2; a += 0.12) {
    for (let r = 30; r <= 47; r += 6) {
      blendPx(cx + Math.cos(a) * r, cy + 4 + Math.sin(a) * r, 120, 70, 20, 0.35);
    }
  }
  // Iris fibres.
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2 + 0.1;
    line(cx + Math.cos(a) * 14, cy + 4 + Math.sin(a) * 14,
         cx + Math.cos(a) * 44, cy + 4 + Math.sin(a) * 44, [90, 55, 15], 2, 0.35);
  }
  fillEllipse(cx, cy + 4, 21, 30, [20, 12, 8]);            // pupil (tall)
  fillEllipse(cx - 16, cy - 22, 15, 11, [255, 255, 255], 0.95); // big highlight
  fillEllipse(cx + 12, cy + 20, 6, 5, [255, 255, 255], 0.7);    // small highlight
  // Upper lid line: gentle arc hugging the top of the eye.
  curve([cx - 62, cy - 44], [cx, cy - 74], [cx + 62, cy - 44], FUR_DARK, 5, 0.7);
}
eye(HX - 96, HY - 6, EYE_AMBER);
eye(HX + 96, HY - 6, EYE_GREEN);

// ---------- 9. nose, mouth, whiskers ----------
fillPoly([[HX - 26, HY + 74], [HX + 26, HY + 74], [HX, HY + 106]], PINK_DARK);
fillEllipse(HX, HY + 80, 24, 12, PINK, 0.8);
fillEllipse(HX - 8, HY + 74, 7, 5, [255, 200, 205], 0.9);  // nose shine
curve([HX, HY + 106], [HX - 6, HY + 128], [HX - 34, HY + 132], INK, 4, 0.85);
curve([HX, HY + 106], [HX + 6, HY + 128], [HX + 34, HY + 132], INK, 4, 0.85);
// Blush.
fillEllipse(HX - 138, HY + 96, 34, 20, PINK, 0.35);
fillEllipse(HX + 138, HY + 96, 34, 20, PINK, 0.35);
// Whiskers.
for (const s of [-1, 1]) {
  for (let k = 0; k < 3; k++) {
    const y0 = HY + 84 + k * 16;
    const bend = -14 + k * 14;
    curve([HX + s * 96, y0], [HX + s * 210, y0 + bend], [HX + s * 320, y0 + bend * 2], [255, 250, 240], 3, 0.9);
  }
}

// ---------- 10. front paws draped over the basket rim ----------
for (const s of [-1, 1]) {
  const px = HX + s * 128;
  fillEllipse(px, 700, 62, 46, FUR);
  fillEllipse(px, 716, 56, 30, CREAM_FUR, 0.9);
  // Toe lines.
  line(px - 20, 726, px - 20, 744, FUR_DARK, 3, 0.6);
  line(px + 2, 730, px + 2, 748, FUR_DARK, 3, 0.6);
  line(px + 22, 726, px + 22, 744, FUR_DARK, 3, 0.6);
  // Paw highlight.
  fillEllipse(px - 18, 688, 24, 12, FUR_LIGHT, 0.6);
}

// ---------- 11. fur texture: soft deterministic speckles ----------
for (let i = 0; i < 9000; i++) {
  const a = rnd() * Math.PI * 2;
  const rr = Math.sqrt(rnd());
  // Head region speckles.
  const x = HX + Math.cos(a) * rr * 210;
  const y = HY + Math.sin(a) * rr * 205;
  const [pr, pg, pb] = getPx(x, y);
  const warm = rnd() > 0.5;
  const d = warm ? 14 : -12;
  blendPx(x, y, clamp(pr + d, 0, 255), clamp(pg + d * 0.7, 0, 255), clamp(pb + d * 0.4, 0, 255), 0.16);
}
// Body speckles.
for (let i = 0; i < 4000; i++) {
  const x = 512 + (rnd() - 0.5) * 380;
  const y = 560 + rnd() * 180;
  const [pr, pg, pb] = getPx(x, y);
  const d = rnd() > 0.5 ? 12 : -10;
  blendPx(x, y, clamp(pr + d, 0, 255), clamp(pg + d * 0.7, 0, 255), clamp(pb + d * 0.4, 0, 255), 0.14);
}

// ---------- 12. butterfly friend (small charm, top right) ----------
const BFX = 836, BFY = 250;
for (const s of [-1, 1]) {
  fillEllipse(BFX + s * 22, BFY - 8, 26, 34, [255, 170, 200], 0.95);
  fillEllipse(BFX + s * 20, BFY + 22, 18, 22, [255, 205, 220], 0.95);
}
fillEllipse(BFX, BFY, 6, 22, INK);
curve([BFX - 4, BFY - 20], [BFX - 14, BFY - 38], [BFX - 18, BFY - 40], INK, 3, 0.9);
curve([BFX + 4, BFY - 20], [BFX + 14, BFY - 38], [BFX + 18, BFY - 40], INK, 3, 0.9);
// Kitten's gaze sparkle: tiny heart floating near the butterfly.
function heart(cx: number, cy: number, s: number, c: RGB, a: number): void {
  fillCircle(cx - s * 0.45, cy - s * 0.2, s * 0.5, c, a);
  fillCircle(cx + s * 0.45, cy - s * 0.2, s * 0.5, c, a);
  fillPoly([[cx - s * 0.92, cy - s * 0.1], [cx + s * 0.92, cy - s * 0.1], [cx, cy + s * 0.95]], c, a);
}
heart(760, 180, 16, PINK_DARK, 0.9);
heart(742, 332, 11, PINK, 0.85);

// ---------- 13. soft top light on the kitten ----------
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot((x - 460) / 420, (y - 300) / 420);
  if (d < 1) blendPx(x, y, 255, 240, 200, (1 - d) * 0.10);
}

// ---------- PNG encoder (RGB, per-row filter choice, zlib level 9) ----------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function filterRow(row: Buffer, prev: Buffer | null, type: number): Buffer {
  const out = Buffer.alloc(row.length + 1);
  out[0] = type;
  const bpp = 3;
  for (let i = 0; i < row.length; i++) {
    const a = i >= bpp ? row[i - bpp] : 0;
    const b = prev ? prev[i] : 0;
    const c = prev && i >= bpp ? prev[i - bpp] : 0;
    let v = row[i];
    if (type === 1) v = (v - a) & 0xff;
    else if (type === 2) v = (v - b) & 0xff;
    else if (type === 3) v = (v - ((a + b) >> 1)) & 0xff;
    else if (type === 4) {
      const p = a + b - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      v = (v - pr) & 0xff;
    }
    out[i + 1] = v;
  }
  return out;
}
function scoreFiltered(f: Buffer): number {
  let s = 0;
  for (let i = 1; i < f.length; i++) {
    const v = f[i] < 128 ? f[i] : 256 - f[i];
    s += v;
  }
  return s;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const rows: Buffer[] = [];
  let prev: Buffer | null = null;
  for (let y = 0; y < H; y++) {
    const row = Buffer.from(buf.buffer, buf.byteOffset + y * W * 3, W * 3);
    let best: Buffer | null = null, bestScore = Infinity;
    for (const t of [0, 1, 2, 3, 4]) {
      const f = filterRow(row, prev, t);
      const sc = scoreFiltered(f);
      if (sc < bestScore) { bestScore = sc; best = f; }
    }
    rows.push(best!);
    prev = row;
  }
  const raw = Buffer.concat(rows);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const png = encodePNG();
const outDir = "/output";
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "entry.png"), png);
console.log(`wrote /output/entry.png ${png.length} bytes`);
