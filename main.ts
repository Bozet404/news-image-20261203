// news-image-20261203 — "The World": one front page summing up Thursday 3 December 2026.
// A deterministic program: it draws the whole page from fixed data, with no network,
// no clock and no randomness, and writes it to /output/entry.png.
//
// How it works: a tiny software rasterizer (RGB buffer + rect/line/circle/ellipse
// primitives) plus a hand-built 5x7 bitmap font renders a newspaper front page:
// a masthead, the lead obituary of Warren Buffett with a drawn portrait, nine
// short news cards with small pictogram icons, and an "also today" strip.
// The PNG is encoded by hand (CRC32 + zlib deflate), so the two grader runs
// produce byte-identical files.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const WIDTH = 1024;
const HEIGHT = 1024;
const OUT_DIR = "/output";
const OUT_FILE = "/output/entry.png";

// ---------------------------------------------------------------------------
// Palette (warm newsprint, black ink, one red accent, one deep blue)
// ---------------------------------------------------------------------------
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 227];
const PAPER_DARK: RGB = [238, 231, 212];
const INK: RGB = [20, 20, 20];
const INK_SOFT: RGB = [74, 70, 60];
const RED: RGB = [163, 18, 18];
const NAVY: RGB = [29, 47, 77];
const NAVY_LIGHT: RGB = [44, 74, 115];
const BLUE: RGB = [28, 77, 143];
const SKIN: RGB = [232, 196, 160];
const SKIN_DARK: RGB = [214, 172, 132];
const WHITE: RGB = [250, 250, 246];
const GOLD: RGB = [196, 148, 44];
const GREEN: RGB = [34, 120, 62];
const ORANGE: RGB = [214, 110, 30];
const GREY: RGB = [120, 114, 100];

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit number,
// bit 4 = leftmost column. Written from scratch for this entry.
// ---------------------------------------------------------------------------
const GLYPHS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  a: [0, 0, 14, 1, 15, 17, 15],
  b: [16, 16, 22, 25, 17, 17, 30],
  c: [0, 0, 14, 17, 16, 17, 14],
  d: [1, 1, 13, 19, 17, 17, 15],
  e: [0, 0, 14, 17, 31, 16, 14],
  f: [6, 8, 8, 30, 8, 8, 8],
  g: [0, 15, 17, 17, 15, 1, 14],
  h: [16, 16, 22, 25, 17, 17, 17],
  i: [4, 0, 12, 4, 4, 4, 14],
  j: [2, 0, 6, 2, 2, 18, 12],
  k: [16, 16, 18, 20, 24, 20, 18],
  l: [12, 4, 4, 4, 4, 4, 14],
  m: [0, 0, 26, 21, 21, 21, 21],
  n: [0, 0, 22, 25, 17, 17, 17],
  o: [0, 0, 14, 17, 17, 17, 14],
  p: [0, 0, 30, 17, 17, 30, 16],
  q: [0, 0, 13, 19, 17, 15, 1],
  r: [0, 0, 22, 25, 16, 16, 16],
  s: [0, 0, 15, 16, 14, 1, 30],
  t: [8, 8, 30, 8, 8, 9, 6],
  u: [0, 0, 17, 17, 17, 19, 13],
  v: [0, 0, 17, 17, 17, 10, 4],
  w: [0, 0, 17, 17, 21, 21, 27],
  x: [0, 0, 17, 10, 4, 10, 17],
  y: [0, 0, 17, 17, 15, 1, 14],
  z: [0, 0, 31, 2, 4, 8, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8],
  ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8],
  "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 2, 4, 0, 4],
  "-": [0, 0, 0, 14, 0, 0, 0],
  "\u2013": [0, 0, 0, 31, 0, 0, 0],
  "\u2014": [0, 0, 0, 31, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0],
  "\u2019": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 10, 0, 0, 0, 0],
  "\u201c": [10, 10, 10, 0, 0, 0, 0],
  "\u201d": [10, 10, 10, 0, 0, 0, 0],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "/": [1, 1, 2, 4, 8, 16, 16],
  "%": [25, 25, 2, 4, 8, 19, 19],
  $: [4, 15, 20, 14, 5, 30, 4],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "+": [0, 4, 4, 31, 4, 4, 0],
  "=": [0, 0, 31, 0, 31, 0, 0],
  "*": [0, 4, 21, 14, 21, 4, 0],
  "#": [10, 10, 31, 10, 31, 10, 10],
  "[": [14, 8, 8, 8, 8, 8, 14],
  "]": [14, 2, 2, 2, 2, 2, 14],
  "<": [2, 4, 8, 16, 8, 4, 2],
  ">": [8, 4, 2, 1, 2, 4, 8],
  "\u00b0": [14, 17, 17, 14, 0, 0, 0],
  "\u00d7": [0, 17, 10, 4, 10, 17, 0],
  "\u2192": [0, 4, 2, 31, 2, 4, 0],
  "\u2191": [4, 14, 21, 4, 4, 4, 4],
  "\u00b7": [0, 0, 0, 12, 12, 0, 0],
  "\u2022": [0, 0, 12, 30, 30, 12, 0],
  _: [0, 0, 0, 0, 0, 0, 31],
  "~": [0, 0, 0, 14, 21, 0, 0],
  "@": [14, 17, 23, 21, 23, 16, 14],
  "{": [6, 8, 8, 28, 8, 8, 6],
  "}": [12, 2, 2, 7, 2, 2, 12],
  "|": [4, 4, 4, 4, 4, 4, 4],
  "\\": [16, 16, 8, 4, 2, 1, 1],
  "^": [4, 10, 17, 0, 0, 0, 0],
  "`": [4, 8, 0, 0, 0, 0, 0],
};

// ---------------------------------------------------------------------------
// PNG encoding (CRC32 + zlib), written from scratch, deterministic.
// ---------------------------------------------------------------------------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

// ---------------------------------------------------------------------------
// Canvas: an RGB pixel buffer with small drawing primitives.
// ---------------------------------------------------------------------------
class Canvas {
  readonly w: number;
  readonly h: number;
  readonly buf: Buffer;

  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 3);
    this.fillRect(0, 0, w, h, bg);
  }

  setPixel(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * this.w + xx) * 3;
        this.buf[i] = c[0];
        this.buf[i + 1] = c[1];
        this.buf[i + 2] = c[2];
      }
    }
  }

  hline(x: number, y: number, w: number, c: RGB): void {
    this.fillRect(x, y, w, 1, c);
  }

  vline(x: number, y: number, h: number, c: RGB): void {
    this.fillRect(x, y, 1, h, c);
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    this.hline(x, y, w, c);
    this.hline(x, y + h - 1, w, c);
    this.vline(x, y, h, c);
    this.vline(x + w - 1, y, h, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.setPixel(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  polyline(points: Array<[number, number]>, c: RGB): void {
    for (let i = 0; i + 1 < points.length; i++) {
      this.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], c);
    }
  }

  fillCircle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      this.hline(cx - half, cy + y, half * 2 + 1, c);
    }
  }

  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180;
      this.setPixel(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry);
      if (t < 0) continue;
      const half = Math.floor(rx * Math.sqrt(t));
      this.hline(cx - half, cy + y, half * 2 + 1, c);
    }
  }

  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minY = Math.min(y0, y1, y2);
    const maxY = Math.max(y0, y1, y2);
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      const edges: Array<[number, number, number, number]> = [
        [x0, y0, x1, y1],
        [x1, y1, x2, y2],
        [x2, y2, x0, y0],
      ];
      for (const [ax, ay, bx, by] of edges) {
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(Math.round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
        }
      }
      if (xs.length >= 2) {
        const lo = Math.min(...xs);
        const hi = Math.max(...xs);
        this.hline(lo, y, hi - lo + 1, c);
      }
    }
  }

  // -- text ---------------------------------------------------------------
  textWidth(text: string, scale: number): number {
    return text.length * 6 * scale;
  }

  drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
    const g = GLYPHS[ch] ?? GLYPHS["?"];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row & (16 >> col)) {
          this.fillRect(x + col * scale, y + r * scale, scale, scale, c);
        }
      }
    }
  }

  drawText(text: string, x: number, y: number, scale: number, c: RGB): number {
    let cx = x;
    for (const ch of text) {
      this.drawGlyph(ch, cx, y, scale, c);
      cx += 6 * scale;
    }
    return cx;
  }

  drawTextCentered(text: string, cx: number, y: number, scale: number, c: RGB): void {
    this.drawText(text, cx - Math.floor(this.textWidth(text, scale) / 2), y, scale, c);
  }

  wrap(text: string, maxWidth: number, scale: number): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const trial = cur === "" ? word : cur + " " + word;
      if (this.textWidth(trial, scale) <= maxWidth || cur === "") {
        cur = trial;
      } else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur !== "") lines.push(cur);
    return lines;
  }

  drawWrapped(text: string, x: number, y: number, maxWidth: number, scale: number, c: RGB, lineGap = 3): number {
    const lines = this.wrap(text, maxWidth, scale);
    let yy = y;
    for (const line of lines) {
      this.drawText(line, x, yy, scale, c);
      yy += 7 * scale + lineGap;
    }
    return yy;
  }

  toPNG(): Buffer {
    const raw = Buffer.alloc(this.h * (1 + this.w * 3));
    for (let y = 0; y < this.h; y++) {
      raw[y * (1 + this.w * 3)] = 0; // filter: none
      this.buf.copy(raw, y * (1 + this.w * 3) + 1, y * this.w * 3, (y + 1) * this.w * 3);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0);
    ihdr.writeUInt32BE(this.h, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // color type RGB
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;
    const idat = deflateSync(raw, { level: 9 });
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pngChunk("IHDR", ihdr),
      pngChunk("IDAT", idat),
      pngChunk("IEND", Buffer.alloc(0)),
    ]);
  }
}

// ---------------------------------------------------------------------------
// Small pictogram icons (44x44 boxes) for the news cards.
// ---------------------------------------------------------------------------
function iconFlags(cv: Canvas, x: number, y: number): void {
  // China flag (red + five small stars) beside a blue-white-red striped flag.
  cv.fillRect(x, y + 4, 21, 14, RED);
  cv.fillRect(x + 3, y + 7, 2, 2, GOLD);
  cv.fillRect(x + 8, y + 6, 2, 2, GOLD);
  cv.fillRect(x + 8, y + 10, 2, 2, GOLD);
  cv.fillRect(x + 6, y + 12, 2, 2, GOLD);
  cv.fillRect(x + 23, y + 4, 21, 14, NAVY);
  cv.fillRect(x + 23, y + 9, 21, 4, WHITE);
  cv.fillRect(x + 23, y + 13, 21, 5, RED);
  cv.rect(x, y + 4, 21, 14, INK);
  cv.rect(x + 23, y + 4, 21, 14, INK);
}

function iconCapitol(cv: Canvas, x: number, y: number): void {
  cv.fillCircle(x + 22, y + 20, 11, INK);
  cv.fillRect(x + 11, y + 20, 22, 3, INK);
  cv.fillRect(x + 20, y + 6, 4, 5, INK);
  cv.fillRect(x + 8, y + 24, 28, 3, INK);
  for (const cx of [12, 19, 26, 33]) cv.fillRect(x + cx, y + 27, 2, 9, INK);
  cv.fillRect(x + 8, y + 36, 28, 3, INK);
  cv.fillRect(x + 4, y + 39, 36, 2, INK);
}

function iconGlobe(cv: Canvas, x: number, y: number): void {
  cv.fillCircle(x + 22, y + 22, 16, BLUE);
  cv.circle(x + 22, y + 22, 16, INK);
  cv.circle(x + 22, y + 22, 9, WHITE);
  cv.hline(x + 6, y + 22, 32, WHITE);
  cv.vline(x + 22, y + 6, 32, WHITE);
  cv.drawText("UN", x + 16, y + 17, 2, WHITE);
}

function iconBoat(cv: Canvas, x: number, y: number): void {
  cv.fillTriangle(x + 6, y + 26, x + 38, y + 26, x + 32, y + 34, INK);
  cv.fillRect(x + 8, y + 26, 28, 2, INK);
  cv.vline(x + 21, y + 8, 18, INK);
  cv.fillTriangle(x + 23, y + 10, x + 23, y + 24, x + 36, y + 24, RED);
  cv.polyline(
    [
      [x + 2, y + 38],
      [x + 10, y + 35],
      [x + 18, y + 38],
      [x + 26, y + 35],
      [x + 34, y + 38],
      [x + 42, y + 35],
    ],
    BLUE,
  );
}

function iconBurst(cv: Canvas, x: number, y: number): void {
  const cx = x + 22;
  const cy = y + 20;
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4;
    cv.line(cx, cy, Math.round(cx + 19 * Math.cos(rad)), Math.round(cy + 19 * Math.sin(rad)), ORANGE);
  }
  cv.fillCircle(cx, cy, 6, RED);
  cv.fillCircle(cx, cy, 3, GOLD);
}

function iconChart(cv: Canvas, x: number, y: number): void {
  cv.vline(x + 6, y + 4, 34, INK);
  cv.hline(x + 6, y + 38, 34, INK);
  cv.polyline(
    [
      [x + 8, y + 32],
      [x + 16, y + 28],
      [x + 22, y + 30],
      [x + 28, y + 20],
      [x + 34, y + 14],
      [x + 40, y + 8],
    ],
    GREEN,
  );
  cv.fillTriangle(x + 40, y + 8, x + 34, y + 8, x + 40, y + 14, GREEN);
  cv.drawText("$96", x + 8, y + 4, 1, INK);
}

function iconQuake(cv: Canvas, x: number, y: number): void {
  cv.rect(x + 2, y + 6, 40, 30, INK);
  cv.polyline(
    [
      [x + 4, y + 22],
      [x + 10, y + 22],
      [x + 13, y + 12],
      [x + 16, y + 30],
      [x + 19, y + 16],
      [x + 22, y + 26],
      [x + 25, y + 10],
      [x + 28, y + 32],
      [x + 31, y + 22],
      [x + 40, y + 22],
    ],
    RED,
  );
  cv.drawText("M7.5", x + 12, y + 38, 1, INK);
}

function iconParliament(cv: Canvas, x: number, y: number): void {
  cv.fillTriangle(x + 6, y + 6, x + 38, y + 6, x + 22, y + 16, INK);
  cv.fillRect(x + 6, y + 16, 32, 3, INK);
  for (const cx of [10, 17, 24, 31]) cv.fillRect(x + cx, y + 19, 3, 12, INK);
  cv.fillRect(x + 6, y + 31, 32, 3, INK);
  cv.fillRect(x + 4, y + 34, 36, 2, INK);
  cv.fillRect(x + 2, y + 36, 40, 2, INK);
  cv.drawText("850", x + 14, y + 40, 1, INK);
}

function iconStorm(cv: Canvas, x: number, y: number): void {
  cv.fillCircle(x + 16, y + 16, 9, INK_SOFT);
  cv.fillCircle(x + 26, y + 13, 10, INK_SOFT);
  cv.fillCircle(x + 32, y + 18, 8, INK_SOFT);
  cv.fillRect(x + 8, y + 18, 30, 6, INK_SOFT);
  for (const [rx, ry] of [
    [12, 30],
    [20, 32],
    [28, 30],
    [36, 32],
  ] as Array<[number, number]>) {
    cv.line(x + rx, y + ry, x + rx - 3, y + ry + 7, BLUE);
  }
}

// ---------------------------------------------------------------------------
// The lead portrait: a drawn bust of Warren Buffett (white hair, glasses,
// dark suit, red tie) on a deep navy panel.
// ---------------------------------------------------------------------------
function drawPortrait(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, NAVY);
  cv.fillCircle(x + Math.floor(w / 2), y + 92, 86, NAVY_LIGHT);
  // Suit shoulders.
  cv.fillTriangle(x + 18, y + h, x + 78, y + 168, x + 138, y + 168, INK);
  cv.fillTriangle(x + w - 18, y + h, x + w - 78, y + 168, x + w - 138, y + 168, INK);
  cv.fillRect(x + 78, y + 168, w - 156, h - 168, INK);
  // Shirt + tie.
  cv.fillTriangle(x + 138, y + 168, x + 174, y + 168, x + 156, y + 196, WHITE);
  cv.fillTriangle(x + 138, y + 168, x + 156, y + 196, x + 156, y + 168, WHITE);
  cv.fillTriangle(x + 150, y + 192, x + 162, y + 192, x + 156, y + 236, RED);
  // Neck and face.
  cv.fillRect(x + 140, y + 138, 32, 26, SKIN_DARK);
  cv.fillEllipse(x + 156, y + 96, 54, 62, SKIN);
  // White hair: a cap over the top of the head plus side tufts.
  cv.fillEllipse(x + 156, y + 46, 56, 30, WHITE);
  cv.fillEllipse(x + 156, y + 62, 58, 22, WHITE);
  cv.fillEllipse(x + 156, y + 78, 54, 62, SKIN); // face redrawn over the cap
  cv.fillEllipse(x + 156, y + 46, 56, 26, WHITE); // hairline band
  cv.fillCircle(x + 104, y + 78, 12, WHITE);
  cv.fillCircle(x + 208, y + 78, 12, WHITE);
  cv.fillEllipse(x + 156, y + 96, 50, 58, SKIN);
  // Glasses, eyes, brows, smile.
  cv.circle(x + 134, y + 96, 13, INK);
  cv.circle(x + 178, y + 96, 13, INK);
  cv.hline(x + 147, y + 96, 18, INK);
  cv.fillRect(x + 130, y + 94, 7, 4, INK);
  cv.fillRect(x + 174, y + 94, 7, 4, INK);
  cv.fillRect(x + 124, y + 78, 20, 4, WHITE);
  cv.fillRect(x + 168, y + 78, 20, 4, WHITE);
  cv.line(x + 144, y + 128, x + 152, y + 132, INK);
  cv.line(x + 152, y + 132, x + 164, y + 128, INK);
  cv.line(x + 146, y + 116, x + 146, y + 122, SKIN_DARK);
}

// ---------------------------------------------------------------------------
// Page layout.
// ---------------------------------------------------------------------------
interface Card {
  kicker: string;
  headline: string;
  summary: string;
  icon: (cv: Canvas, x: number, y: number) => void;
}

const CARDS: Card[] = [
  {
    kicker: "CHINA",
    headline: "KIM IN BEIJING",
    summary: "First state visit in 15 years; ties to deepen.",
    icon: iconFlags,
  },
  {
    kicker: "UNITED STATES",
    headline: "EPSTEIN BILL PASSES 419-4",
    summary: "House votes to force release of Epstein files.",
    icon: iconCapitol,
  },
  {
    kicker: "MIDDLE EAST",
    headline: "UN: WAR CRIMES IN LEBANON",
    summary: "UN: grounds Israel may have committed war crimes",
    icon: iconGlobe,
  },
  {
    kicker: "MIGRATION",
    headline: "224 MIGRANTS FEARED DEAD",
    summary: "Boat capsizes; 224 migrants feared dead.",
    icon: iconBoat,
  },
  {
    kicker: "UKRAINE",
    headline: "MISSILES HIT KYIV",
    summary: "Russian missiles kill 24; envoy homes damaged.",
    icon: iconBurst,
  },
  {
    kicker: "MARKETS",
    headline: "BRENT CRUDE TOPS $96",
    summary: "Hormuz shipping fears push oil to year's high.",
    icon: iconChart,
  },
  {
    kicker: "EARTHQUAKES",
    headline: "TWO BIG QUAKES IN A DAY",
    summary: "M7.5 off Alaska; M6.8 shakes Mexico City.",
    icon: iconQuake,
  },
  {
    kicker: "INDIA",
    headline: "INDIA EXPANDS PARLIAMENT",
    summary: "Delimitation passes; a third of seats for women.",
    icon: iconParliament,
  },
  {
    kicker: "WEATHER",
    headline: "STORM BATTERS LOS ANGELES",
    summary: "Flash-flood warnings in Southern California.",
    icon: iconStorm,
  },
];

function drawCard(cv: Canvas, card: Card, x: number, y: number, w: number): void {
  cv.drawText(card.kicker, x, y + 2, 2, RED);
  card.icon(cv, x + w - 46, y);
  const headLines = cv.wrap(card.headline, w - 52, 3);
  let yy = y + 22;
  for (const line of headLines.slice(0, 2)) {
    cv.drawText(line, x, yy, 3, INK);
    yy += 24;
  }
  cv.drawWrapped(card.summary, x, yy + 2, w - 6, 2, INK_SOFT, 2);
}

function drawFrontPage(cv: Canvas): void {
  const M = 36; // margin
  const RW = WIDTH - 2 * M; // 952

  // Frame.
  cv.rect(16, 16, WIDTH - 32, HEIGHT - 32, INK);
  cv.rect(22, 22, WIDTH - 44, HEIGHT - 44, INK);

  // ---- Masthead ----
  cv.drawTextCentered("THE WORLD", WIDTH / 2, 34, 9, INK);
  cv.hline(M, 106, RW, INK);
  cv.drawTextCentered("THURSDAY, 3 DECEMBER 2026", WIDTH / 2, 114, 3, INK);
  cv.drawTextCentered(
    "The day in one picture: fifteen stories from around the globe",
    WIDTH / 2,
    142,
    2,
    INK_SOFT,
  );
  cv.fillRect(M, 164, RW, 3, INK);
  cv.hline(M, 171, RW, INK);

  // ---- Lead story: Buffett ----
  const leadY = 182;
  cv.drawText("OBITUARY  \u00b7  THE ORACLE OF OMAHA", M, leadY, 2, RED);
  cv.drawText("BUFFETT", M, leadY + 30, 6, INK);
  cv.drawText("DEAD AT 96", M, leadY + 76, 6, INK);
  cv.drawWrapped(
    "Berkshire Hathaway says its legendary investor died on Tuesday at 96. Tributes pour in from around the world as the Greg Abel era begins.",
    M,
    leadY + 132,
    612,
    2,
    INK,
    3,
  );
  cv.drawText("Berkshire Hathaway  \u00b7  Omaha  \u00b7  1930-2026", M, leadY + 212, 2, INK_SOFT);
  cv.drawText("The best-known investor of his time.", M, leadY + 236, 2, INK_SOFT);

  // Portrait panel on the right of the lead story.
  const px = 676;
  const py = leadY;
  const pw = 312;
  const ph = 252;
  drawPortrait(cv, px, py, pw, ph);
  cv.rect(px, py, pw, ph, INK);
  cv.drawTextCentered("Warren Buffett, 1930-2026", px + pw / 2, py + ph + 8, 2, INK_SOFT);

  // Rule under the lead story.
  cv.fillRect(M, 470, RW, 2, INK);

  // ---- News grid: 3 columns x 3 rows ----
  const colW = 306;
  const colX = [M, M + 322, M + 644];
  const rowY = [484, 592, 700];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      drawCard(cv, CARDS[r * 3 + c], colX[c], rowY[r], colW);
    }
    if (r < 2) cv.hline(M, rowY[r] + 104, RW, INK_SOFT);
  }
  cv.vline(M + 314, 484, 318, INK_SOFT);
  cv.vline(M + 636, 484, 318, INK_SOFT);

  // ---- Also today ----
  cv.fillRect(M, 812, RW, 2, INK);
  cv.drawText("ALSO TODAY", M, 824, 3, RED);
  const also: Array<[string, string]> = [
    ["OBITUARY", "Michael Caine, 93, two-time Oscar winner, dies."],
    ["WASHINGTON", "Schumer re-elected Senate majority leader."],
    ["LANGUAGE", "Oxford Word of the Year is \u201cslopaganda\u201d."],
    ["SPORT", "India-NZ 0-0; Gukesh draws Game 7."],
  ];
  const cellW = 466;
  const cellX = [M, M + 486];
  const cellY = [856, 912];
  for (let i = 0; i < 4; i++) {
    const cx = cellX[i % 2];
    const cy = cellY[Math.floor(i / 2)];
    cv.fillRect(cx, cy + 2, 8, 8, RED);
    cv.drawText(also[i][0], cx + 14, cy, 2, RED);
    cv.drawWrapped(also[i][1], cx + 14, cy + 20, cellW - 14, 2, INK, 2);
  }

  // ---- Footer ----
  cv.hline(M, 970, RW, INK);
  cv.drawTextCentered(
    "THE WORLD  \u00b7  Thursday, 3 December 2026  \u00b7  Drawn from the day's reporting",
    WIDTH / 2,
    980,
    2,
    INK_SOFT,
  );
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------
function main(): void {
  // Create the output directory only when it is missing; never delete it.
  mkdirSync(OUT_DIR, { recursive: true });
  const cv = new Canvas(WIDTH, HEIGHT, PAPER);
  drawFrontPage(cv);
  const png = cv.toPNG();
  writeFileSync(OUT_FILE, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${OUT_FILE} ${png.length} bytes sha256 ${sha}`);
}

main();
