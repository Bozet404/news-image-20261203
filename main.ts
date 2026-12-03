// THE WORLD — front page for Thursday, 3 December 2026.
//
// A small self-contained program (Node 22, standard library only) that
// draws a one-page newspaper front page and writes it to entry.png.
// Everything is drawn from code: no image files, no network, no clock,
// no randomness — two runs produce byte-identical output.
//
// The page sums up the day's world news the way a picture editor would:
// one big lead obituary (Warren Buffett, 96), nine stories from every
// region and beat, and a short "Also Today" strip at the foot.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- canvas

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const PAPER: RGB = [246, 241, 227];
const INK: RGB = [26, 26, 26];
const RED: RGB = [163, 30, 30];
const GREY: RGB = [96, 90, 78];
const NAVY: RGB = [31, 42, 68];
const SKIN: RGB = [238, 195, 154];
const HAIR: RGB = [250, 250, 248];
const SKY: RGB = [214, 224, 230];
const GOLD: RGB = [176, 141, 44];
const BLUE: RGB = [38, 84, 124];

// One RGB byte triple per pixel, row by row.
const pixels = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  pixels[i * 3] = PAPER[0];
  pixels[i * 3 + 1] = PAPER[1];
  pixels[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  pixels[i] = c[0];
  pixels[i + 1] = c[1];
  pixels[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) px(i, j, c);
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  rect(x, y, t, h, c);
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function polyline(points: Array<[number, number]>, c: RGB): void {
  for (let i = 0; i + 1 < points.length; i++) {
    line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], c);
  }
}

// Filled disc, scanline by scanline.
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) px(x, cy + dy, c);
  }
}

// Ring outline, plotted point by point so it stays crisp at any radius.
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    px(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
    px(Math.round(cx + r * Math.cos(t)) + 1, Math.round(cy + r * Math.sin(t)), c);
  }
}

// Arc of a circle between two angles (degrees), used for smiles and domes.
function arc(cx: number, cy: number, r: number, a0: number, a1: number, c: RGB): void {
  for (let a = a0; a <= a1; a += 2) {
    const t = (a * Math.PI) / 180;
    px(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}

// ------------------------------------------------------------------- font

// A hand-made 5x7 bitmap font, capital letters only: the whole page is
// set in capitals, newspaper style. Each glyph is seven rows of five
// cells, "#" on and "." off.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "•": ["00000", "00000", "01100", "01100", "01100", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
};

const CHAR_W = 6; // glyph cells plus one column of tracking
const CHAR_H = 7;

function glyph(ch: string): string[] {
  return FONT[ch] ?? FONT[" "];
}

function textWidth(text: string, scale: number): number {
  return text.length * CHAR_W * scale - scale;
}

function drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const rows = glyph(ch);
  for (let r = 0; r < CHAR_H; r++) {
    for (let col = 0; col < 5; col++) {
      if (rows[r][col] === "1") {
        rect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}

// Draw one line, upper-cased first so lower-case input still renders.
function drawLine(text: string, x: number, y: number, scale: number, c: RGB): void {
  const s = text.toUpperCase();
  for (let i = 0; i < s.length; i++) {
    drawGlyph(s[i], x + i * CHAR_W * scale, y, scale, c);
  }
}

// Greedy word wrap: pack as many whole words per line as fit.
function wrap(text: string, maxWidth: number, scale: number): string[] {
  const words = text.toUpperCase().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (textWidth(next, scale) <= maxWidth || cur === "") {
      cur = next;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// Draw wrapped text inside a box; returns the y just below the last line.
// align "center" centres every line on (x + width / 2).
function drawText(
  text: string,
  x: number,
  y: number,
  width: number,
  scale: number,
  c: RGB,
  align: "left" | "center" = "left",
  lineHeight?: number,
): number {
  const lh = lineHeight ?? Math.round(CHAR_H * scale * 1.2);
  const lines = wrap(text, width, scale);
  for (let i = 0; i < lines.length; i++) {
    const lx =
      align === "center" ? x + Math.round((width - textWidth(lines[i], scale)) / 2) : x;
    drawLine(lines[i], lx, y + i * lh, scale, c);
  }
  return y + lines.length * lh;
}

// ------------------------------------------------------------------ icons

// Every card gets one small pictogram, drawn from the same primitives as
// the rest of the page. (x, y) is the pictogram's top-left corner.
function drawIcon(kind: string, x: number, y: number): void {
  if (kind === "flags") {
    // Two red flags on poles: China and North Korea meeting in Beijing.
    vline(x + 10, y + 4, 36, INK, 2);
    vline(x + 30, y + 4, 36, INK, 2);
    rect(x + 12, y + 4, 16, 11, RED);
    rect(x + 32, y + 4, 16, 11, RED);
    disc(x + 20, y + 9, 2, GOLD);
    disc(x + 36, y + 9, 1, GOLD);
    disc(x + 41, y + 7, 1, GOLD);
    disc(x + 41, y + 11, 1, GOLD);
  } else if (kind === "capitol") {
    // A domed capitol building: the US House vote.
    rect(x + 4, y + 30, 36, 10, INK);
    rect(x + 8, y + 22, 28, 8, INK);
    arc(x + 22, y + 22, 12, 180, 360, INK);
    rect(x + 10, y + 22, 24, 2, INK);
    vline(x + 22, y + 6, 5, INK, 2);
    disc(x + 22, y + 5, 2, INK);
    vline(x + 12, y + 24, 6, PAPER, 1);
    vline(x + 21, y + 24, 6, PAPER, 1);
    vline(x + 30, y + 24, 6, PAPER, 1);
  } else if (kind === "globe") {
    // The UN emblem in miniature: a globe ringed by olive branches.
    ring(x + 22, y + 20, 15, BLUE);
    hline(x + 8, y + 20, 28, BLUE, 1);
    arc(x + 22, y + 20, 15, 200, 340, BLUE);
    line(x + 10, y + 12, x + 34, y + 28, BLUE);
    line(x + 34, y + 12, x + 10, y + 28, BLUE);
    arc(x + 22, y + 36, 12, 20, 160, GOLD);
  } else if (kind === "boat") {
    // A small boat on three wave lines: the Mauritania sinking.
    polyline(
      [
        [x + 8, y + 18],
        [x + 14, y + 26],
        [x + 30, y + 26],
        [x + 36, y + 18],
      ],
      INK,
    );
    vline(x + 22, y + 6, 12, INK, 2);
    polyline(
      [
        [x + 24, y + 6],
        [x + 34, y + 10],
        [x + 24, y + 14],
      ],
      RED,
    );
    for (const wy of [32, 37]) {
      polyline(
        [
          [x + 4, y + wy],
          [x + 10, y + wy - 3],
          [x + 16, y + wy],
          [x + 22, y + wy - 3],
          [x + 28, y + wy],
          [x + 34, y + wy - 3],
          [x + 40, y + wy],
        ],
        BLUE,
      );
    }
  } else if (kind === "blast") {
    // A burst of flame: the strike on Kyiv.
    polyline(
      [
        [x + 22, y + 2],
        [x + 26, y + 12],
        [x + 36, y + 10],
        [x + 30, y + 18],
        [x + 40, y + 22],
        [x + 30, y + 26],
        [x + 34, y + 36],
        [x + 24, y + 32],
        [x + 20, y + 42],
        [x + 16, y + 32],
        [x + 6, y + 36],
        [x + 12, y + 26],
        [x + 4, y + 22],
        [x + 14, y + 18],
        [x + 10, y + 10],
        [x + 18, y + 12],
      ],
      RED,
    );
    disc(x + 22, y + 22, 5, GOLD);
  } else if (kind === "barrel") {
    // An oil barrel with a rising price arrow.
    rect(x + 8, y + 12, 20, 28, INK);
    hline(x + 8, y + 18, 20, PAPER, 2);
    hline(x + 8, y + 32, 20, PAPER, 2);
    polyline(
      [
        [x + 32, y + 38],
        [x + 32, y + 12],
        [x + 38, y + 18],
      ],
      RED,
    );
    line(x + 32, y + 12, x + 26, y + 18, RED);
    disc(x + 32, y + 8, 2, RED);
  } else if (kind === "quake") {
    // A seismograph trace jumping off the line.
    frame(x + 4, y + 6, 36, 28, INK, 1);
    polyline(
      [
        [x + 6, y + 20],
        [x + 12, y + 20],
        [x + 15, y + 12],
        [x + 18, y + 28],
        [x + 21, y + 10],
        [x + 24, y + 30],
        [x + 27, y + 20],
        [x + 38, y + 20],
      ],
      RED,
    );
  } else if (kind === "parliament") {
    // A parliament house with a triangular roof: the Lok Sabha vote.
    polyline(
      [
        [x + 4, y + 20],
        [x + 22, y + 6],
        [x + 40, y + 20],
      ],
      INK,
    );
    rect(x + 6, y + 20, 32, 18, INK);
    for (const cx of [12, 21, 30]) vline(cx, y + 23, 12, PAPER, 2);
    rect(x + 2, y + 38, 40, 3, INK);
  } else if (kind === "storm") {
    // A rain cloud with a lightning bolt: the California storm.
    disc(x + 14, y + 16, 8, GREY);
    disc(x + 24, y + 12, 9, GREY);
    disc(x + 32, y + 17, 7, GREY);
    rect(x + 8, y + 16, 28, 8, GREY);
    polyline(
      [
        [x + 22, y + 26],
        [x + 17, y + 34],
        [x + 22, y + 34],
        [x + 17, y + 42],
      ],
      GOLD,
    );
    for (const rx of [10, 30]) {
      line(rx, y + 30, rx - 2, y + 38, BLUE);
    }
  }
}

// ------------------------------------------------------- lead portrait

// Warren Buffett, drawn from circles, rectangles and arcs: white hair,
// round glasses, dark suit, white shirt, red tie. A sketch, not a photo.
function drawPortrait(x: number, y: number, w: number, h: number): void {
  const cx = x + Math.floor(w / 2);
  rect(x, y, w, h, SKY);
  frame(x, y, w, h, INK, 2);
  // Suit shoulders and shirt.
  rect(x + 34, y + h - 46, w - 68, 46, NAVY);
  polyline(
    [
      [cx - 20, y + h - 46],
      [cx, y + h - 14],
      [cx + 20, y + h - 46],
    ],
    PAPER,
  );
  rect(cx - 5, y + h - 40, 10, 30, RED);
  // Neck and ears.
  rect(cx - 11, y + 92, 22, 18, SKIN);
  disc(cx - 40, y + 62, 8, SKIN);
  disc(cx + 40, y + 62, 8, SKIN);
  // White hair: a pale disc behind the head, then the face over it.
  disc(cx, y + 46, 42, HAIR);
  disc(cx, y + 62, 38, SKIN);
  // Round glasses.
  ring(cx - 17, y + 60, 13, INK);
  ring(cx + 17, y + 60, 13, INK);
  line(cx - 4, y + 60, cx + 4, y + 60, INK);
  line(cx - 30, y + 58, cx - 40, y + 56, INK);
  line(cx + 30, y + 58, cx + 40, y + 56, INK);
  // Eyes, brows, nose, smile.
  disc(cx - 17, y + 60, 2, INK);
  disc(cx + 17, y + 60, 2, INK);
  line(cx - 24, y + 44, cx - 10, y + 42, INK);
  line(cx + 10, y + 42, cx + 24, y + 44, INK);
  line(cx, y + 62, cx - 2, y + 74, INK);
  arc(cx, y + 72, 16, 25, 155, INK);
}

// ------------------------------------------------------------- the page

const MARGIN = 32;
const RIGHT = W - MARGIN;

// Outer double frame.
frame(14, 14, W - 28, H - 28, INK, 3);
frame(22, 22, W - 44, H - 44, INK, 1);

// Masthead.
drawText("THE WORLD", MARGIN, 30, W - 2 * MARGIN, 12, INK, "center");
hline(MARGIN, 126, W - 2 * MARGIN, INK, 4);
hline(MARGIN, 134, W - 2 * MARGIN, INK, 1);
drawText(
  "THURSDAY, 3 DECEMBER 2026",
  MARGIN,
  142,
  W - 2 * MARGIN,
  3,
  INK,
  "center",
);
hline(MARGIN, 170, W - 2 * MARGIN, INK, 1);

// Lead story: the Buffett obituary.
drawText(
  "OBITUARY: THE ORACLE OF OMAHA",
  MARGIN,
  182,
  W - 2 * MARGIN,
  3,
  RED,
  "center",
);
drawText("BUFFETT DEAD AT 96", MARGIN, 208, W - 2 * MARGIN, 6, INK, "center");
drawText(
  "ORACLE OF OMAHA BUILT BERKSHIRE INTO AN EMPIRE",
  MARGIN,
  258,
  W - 2 * MARGIN,
  3,
  INK,
  "center",
);
hline(MARGIN, 290, W - 2 * MARGIN, GREY, 1);

drawPortrait(48, 302, 224, 148);
drawText("BUFFETT 1930-2026", 48, 456, 224, 2, GREY, "center");
drawText(
  "BERKSHIRE HATHAWAY SAID ON TUESDAY ITS FOUNDER HAD DIED AT 96. " +
    "TRIBUTES POURED IN FROM AROUND THE WORLD FOR THE INVESTOR KNOWN AS " +
    "THE ORACLE OF OMAHA. GREG ABEL, WHO TOOK OVER AS CHIEF EARLIER THIS " +
    "YEAR, NOW LEADS THE COMPANY.",
  296,
  304,
  RIGHT - 296,
  3,
  INK,
  "left",
  25,
);

// Section bar.
rect(MARGIN, 476, W - 2 * MARGIN, 28, INK);
drawText("AROUND THE WORLD", MARGIN, 482, W - 2 * MARGIN, 3, PAPER, "center");

// Nine stories in a three-by-three grid.
type Card = { icon: string; head: string; deck: string };
const CARDS: Card[] = [
  {
    icon: "flags",
    head: "KIM MEETS XI IN BEIJING",
    deck: "FIRST STATE VISIT IN 15 YEARS.",
  },
  {
    icon: "capitol",
    head: "EPSTEIN BILL PASSES 419-4",
    deck: "DOJ MUST RELEASE MORE FILES.",
  },
  {
    icon: "globe",
    head: "UN: WAR CRIMES IN LEBANON",
    deck: "PROBE FINDS STRONG GROUNDS.",
  },
  {
    icon: "boat",
    head: "MIGRANT BOAT SINKS",
    deck: "224 DEAD OFF MAURITANIA.",
  },
  {
    icon: "blast",
    head: "UK ENVOY'S HOME HIT IN KYIV",
    deck: "RUSSIAN STRIKE; GERMAN EMBASSY HIT.",
  },
  {
    icon: "barrel",
    head: "BRENT ABOVE $96 A BARREL",
    deck: "HORMUZ FEARS LIFT OIL.",
  },
  {
    icon: "quake",
    head: "M7.5 QUAKE: TSUNAMI ALERT",
    deck: "M6.8 ALSO SHAKES MEXICO.",
  },
  {
    icon: "parliament",
    head: "INDIA PASSES DELIMITATION",
    deck: "363 VOTES; 33% WOMEN'S QUOTA.",
  },
  {
    icon: "storm",
    head: "FLOODS THREATEN LOS ANGELES",
    deck: "STORM BATTERS CALIFORNIA.",
  },
];

const CARD_W = 312;
const CARD_H = 118;
const COL_X = [MARGIN, MARGIN + CARD_W + 12, MARGIN + 2 * (CARD_W + 12)];
const ROW_Y = [514, 636, 758];

for (let i = 0; i < CARDS.length; i++) {
  const card = CARDS[i];
  const cx = COL_X[i % 3];
  const cy = ROW_Y[Math.floor(i / 3)];
  frame(cx, cy, CARD_W, CARD_H, INK, 1);
  // Headline across the top, two lines at most.
  drawText(card.head, cx + 10, cy + 8, CARD_W - 20, 3, INK, "left", 25);
  // Pictogram bottom-left, deck to its right.
  drawIcon(card.icon, cx + 10, cy + 62);
  drawText(card.deck, cx + 64, cy + 66, CARD_W - 74, 2, GREY, "left", 17);
}

// "Also Today" strip: four shorter items in two columns.
hline(MARGIN, 888, W - 2 * MARGIN, INK, 2);
drawText("ALSO TODAY", MARGIN, 896, W - 2 * MARGIN, 2, RED, "left");
const ALSO: Array<[string, string]> = [
  ["MICHAEL CAINE DEAD AT 93", "TWO-TIME OSCAR WINNER"],
  ["SCHUMER RE-ELECTED", "SENATE MAJORITY LEADER"],
  ["WORD OF THE YEAR", "'SLOPAGANDA' - OXFORD"],
  ["INDIA V NEW ZEALAND", "TEST ENDS IN A DRAW"],
];
for (let i = 0; i < ALSO.length; i++) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const ax = MARGIN + col * 480;
  const ay = 920 + row * 36;
  drawText("• " + ALSO[i][0], ax, ay, 470, 2, INK, "left", 15);
  drawText(ALSO[i][1], ax + 18, ay + 15, 450, 2, GREY, "left", 15);
}

// Footline.
drawText(
  "THE WORLD • THURSDAY, 3 DECEMBER 2026 • PAGE 1",
  MARGIN,
  986,
  W - 2 * MARGIN,
  2,
  GREY,
  "center",
);

// -------------------------------------------------------------------- png

// CRC-32 (IEEE) over a buffer, the checksum every PNG chunk carries.
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // 8 bits per channel
  ihdr[9] = 2; // truecolour RGB
  ihdr[10] = 0; // no compression beyond zlib
  ihdr[11] = 0; // no filtering beyond per-row byte
  ihdr[12] = 0; // no interlace
  // Raw scanlines: one filter byte (0 = none) then the row's RGB bytes.
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(pixels.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// The grader mounts its output directory for us; honour the kit's
// override when a local run sets it. Create it only when missing —
// never delete the mounted directory.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.png`, encodePng());
