// THE WORLD TODAY — a one-image front page summing up Friday 4 December 2026.
// Node 22, standard library only, no network, fully deterministic: the same
// bytes on every run. Draws procedurally (own 5x7 bitmap font, own PNG
// encoder via node:zlib) and writes entry.png to MAKEFUN_OUTPUT_DIR.
//
// Layout (1024x1024): masthead + date band, lead story (Kyiv day of
// mourning), a 5-box statistics strip, 8 featured stories, a schematic
// world map with region counts, 26 one-line briefs, footer with sources.
// 35 stories across 7 regions. Every story was checked against reporting
// of 3-4 December 2026; stories from earlier days were dropped.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas --

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4); // RGBA

const PAPER = [247, 243, 234, 255];
const INK = [24, 24, 22, 255];
const RED = [176, 30, 36, 255];
const BLUE = [28, 58, 94, 255];
const GREY = [110, 108, 100, 255];
const LIGHT = [232, 226, 212, 255];
const MAPSEA = [222, 231, 238, 255];
const MAPLAND = [168, 186, 200, 255];
const GOLD = [176, 132, 32, 255];

function fill(r: number, g: number, b: number, a = 255): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = a;
  }
}
function setPix(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0]!; px[i + 1] = c[1]!; px[i + 2] = c[2]!; px[i + 3] = c[3]!;
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPix(i, j, c);
}
function hline(x: number, y: number, w: number, c: number[], t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: number[], t = 1): void {
  rect(x, y, t, h, c);
}
function frame(x: number, y: number, w: number, h: number, c: number[], t = 1): void {
  hline(x, y, w, c, t); hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t); vline(x + w - t, y, h, c, t);
}
function disc(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPix(x, y, c);
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: number[]): void {
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy <= 1) setPix(x, y, c);
  }
}
function poly(points: [number, number][], c: number[]): void {
  // scanline fill of a simple polygon
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of points) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i]!;
      const [x2, y2] = points[(i + 1) % points.length]!;
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]!); x <= Math.floor(xs[k + 1]!); x++) setPix(x, y, c);
    }
  }
}

// ------------------------------------------------------------- 5x7 font --
// Each glyph: 7 rows of 5 bits. Uppercase + digits + punctuation only;
// all text in the image is set in capitals.

const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '+': ['00000', '00100', '00100', '01110', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  ':': ['00000', '01100', '00000', '00000', '01100', '00000', '00000'],
  ';': ['00000', '01100', '00000', '01100', '00100', '01000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  '*': ['00000', '10101', '01110', '10101', '00000', '00000', '00000'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '1') rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(x: number, y: number, w: number, s: string, scale: number, c: number[]): void {
  drawText(x + Math.floor((w - textWidth(s, scale)) / 2), y, s, scale, c);
}
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawPara(x: number, y: number, maxW: number, text: string, scale: number, c: number[], lh: number): number {
  const maxChars = Math.max(1, Math.floor((maxW + scale) / (6 * scale)));
  const lines = wrap(text, maxChars);
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, scale, c));
  return lines.length;
}

// ------------------------------------------------------------ PNG encoder --

const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------ content --

const LEAD_HEAD = 'A CITY IN MOURNING';
const LEAD_DECK =
  'KYIV FLIES ITS FLAGS AT HALF-MAST TODAY AND CANCELS ALL PUBLIC EVENTS AFTER THREE DAYS OF RUSSIAN DAYLIGHT STRIKES KILLED 13 PEOPLE IN THE CAPITAL. A DRONE HIT THE OAZIS MALL IN OBOLON ON THURSDAY; THE GERMAN EMBASSY AND THE OPERA HOUSE WERE DAMAGED.';

const STATS: [string, string][] = [
  ['13', 'DEAD IN KYIV, 2-3 DEC'],
  ['38', 'DEAD IN PAPUA UNREST'],
  ['$2.8BN', 'HORN OF AFRICA GAP'],
  ['112BN', 'EU HEAT COST, 2026'],
  ['5,366', 'NEPAL FLOOD DEAD'],
];

const FEATURED: { tag: string; head: string; body: string }[] = [
  {
    tag: 'MIDDLE EAST',
    head: 'SYRIA NAVY CHIEF KILLED',
    body: 'FOUR OFFICERS DIE IN SAUDI ARABIA. OFFICIALS CALL IT A TRAINING ACCIDENT; OTHERS BLAME A HOUTHI STRIKE.',
  },
  {
    tag: 'NORTH AMERICA',
    head: 'NVIDIA CHIEF GRILLED',
    body: 'HUANG ADMITS AT A US SENATE HEARING THAT NVIDIA CHIPS ARE BEING SMUGGLED INTO CHINA.',
  },
  {
    tag: 'NORTH AMERICA',
    head: 'TRUMP SIGNS 63 PARDONS',
    body: 'CLEMENCY FOR DRUG AND CLEAN AIR CASES; HIS SECOND-TERM TOTAL NOW TOPS 220.',
  },
  {
    tag: 'ASIA',
    head: 'PAPUA UNREST: AT LEAST 38 DEAD',
    body: 'RIOTS SPREAD ACROSS SIX REGIONS; 9,172 SEEK SHELTER AFTER A DORMITORY FIRE.',
  },
  {
    tag: 'AFRICA',
    head: 'UN WARNS OF FAMINE IN HORN OF AFRICA',
    body: 'GUTERRES SEEKS $2.8BN AS MILLIONS IN SUDAN, SOUTH SUDAN AND SOMALIA GO HUNGRY.',
  },
  {
    tag: 'SCIENCE',
    head: 'CLAY UNDECIDED ON $1M RIEMANN PRIZE',
    body: 'AN AI-BUILT PROOF OF THE 167-YEAR-OLD PROBLEM PASSES CHECKS; WHO GETS PAID?',
  },
  {
    tag: 'SPORT',
    head: 'CHESS: GAME 8 DRAWN IN GENEVA',
    body: 'SINDAROV STILL LEADS GUKESH 5-3 WITH SIX GAMES LEFT; GAME 9 IS PLAYED TODAY.',
  },
  {
    tag: 'CULTURE',
    head: 'OSCARS MOVE TO YOUTUBE',
    body: 'ACADEMY TAKES A PAY CUT TO LEAVE DISNEY IN A $415M DEAL; THE SHOW STREAMS FREE FROM 2029.',
  },
];

const BRIEFS: string[] = [
  'UAE QUITS SUDAN QUAD AFTER TALKS STALL',
  "INDIA PASSES WOMEN'S RESERVATION BILL",
  'M5.5 QUAKE HITS CORUM, TURKEY',
  'STRONGEST EL NINO ON RECORD TO PEAK',
  'EU HEAT COST EUR112BN, 2X LAST YEAR',
  'EU REVISITS FROZEN RUSSIAN ASSETS',
  'MYANMAR BUS CRASH KILLS 24',
  'NEPAL FLOOD TOLL NOW 5,366',
  'RUSSIA SUMMONS FRENCH, UK ENVOYS',
  'ISRAEL OKs LIMITED GAZA FORCE',
  'UN: ISRAEL LIKELY CRIMES IN LEBANON',
  'US COURT CLEARS HASAN EXECUTION',
  'EISENKOT FACES COALITION DEADLINE',
  'NORWAY TO AXE NOBEL COMMITTEE CHIEF',
  'S KOREA: 2M EVS A YEAR BY 2030',
  'GERMAN EV SALES BOOM IN NOVEMBER',
  'UK ASYLUM RULES COULD COST 1BN GBP',
  'OREGON: 2ND DAIRY WORKER HAS H5N1',
  'WISCONSIN BABY DIES OF MEASLES',
  'GAGAN NARANG TO LEAD INDIA OLYMPICS',
  'HAALAND HITS MILESTONE FOR MAN CITY',
  'SWEDEN DEEPENS TIES WITH INDIA',
  'ADB GIVES BANGLADESH $350M FOR SCHOOLS',
  'ECUADOR JOURNALIST MURDERED',
  'MIGRANT BOAT CAPSIZES OFF MAURITANIA',
  'SETTLERS SET FIRE TO WEST BANK CHURCHES',
];

const REGIONS: [string, number][] = [
  ['EUROPE', 10],
  ['ASIA', 7],
  ['MIDDLE EAST', 6],
  ['NORTH AMERICA', 6],
  ['AFRICA', 2],
  ['SOUTH AMERICA', 1],
  ['WORLD', 3],
];

// -------------------------------------------------------------------- draw --

fill(PAPER[0]!, PAPER[1]!, PAPER[2]!);

// Top rules
hline(0, 0, W, INK, 6);
hline(0, 8, W, RED, 2);

// Masthead
drawTextCentered(0, 16, W, 'THE WORLD TODAY', 8, INK);
hline(24, 80, 976, INK, 2);

// Date band
rect(24, 88, 976, 40, RED);
drawTextCentered(24, 96, 976, 'FRIDAY 4 DECEMBER 2026', 4, [255, 255, 255, 255]);

// Kicker
drawTextCentered(0, 136, W, 'THE DAY IN FULL - 35 STORIES FROM 7 REGIONS', 2, GREY);

// Lead story
const leadX = 24, leadY = 160, leadW = 640;
drawText(leadX, leadY, 'LEAD  -  UKRAINE', 2, RED);
drawText(leadX, leadY + 22, LEAD_HEAD, 4, INK);
drawPara(leadX, leadY + 58, leadW, LEAD_DECK, 2, INK, 15);
// Lead art: Kyiv skyline, flag at half-mast, smoke
const artX = 688, artY = 160, artW = 312, artH = 148;
rect(artX, artY, artW, artH, BLUE);
ellipse(artX + 250, artY + 34, 22, 22, [250, 214, 120, 255]); // low sun
// buildings
rect(artX + 10, artY + 78, 46, 70, [16, 32, 52, 255]);
rect(artX + 62, artY + 58, 40, 90, [20, 40, 64, 255]);
rect(artX + 108, artY + 88, 52, 60, [16, 32, 52, 255]);
rect(artX + 166, artY + 66, 38, 82, [20, 40, 64, 255]);
rect(artX + 210, artY + 94, 44, 54, [16, 32, 52, 255]);
rect(artX + 260, artY + 70, 40, 78, [20, 40, 64, 255]);
// lit windows
for (let i = 0; i < 5; i++) {
  rect(artX + 18 + i * 8, artY + 88, 4, 6, GOLD);
  rect(artX + 70 + i * 7, artY + 68, 4, 6, GOLD);
  rect(artX + 116 + i * 9, artY + 98, 4, 6, GOLD);
}
// flagpole with flag at half-mast
vline(artX + 288, artY + 18, 130, [230, 230, 225, 255], 3);
rect(artX + 252, artY + 66, 36, 20, [255, 215, 0, 255]); // lowered flag
rect(artX + 252, artY + 66, 36, 10, [0, 90, 180, 255]);
frame(artX, artY, artW, artH, INK, 2);
drawText(artX + 8, artY + artH - 18, 'KYIV, TODAY', 1, [255, 255, 255, 255]);

// Statistics strip
const statY = 322, statH = 56, statW = 192;
for (let i = 0; i < STATS.length; i++) {
  const x = 24 + i * (statW + 5);
  rect(x, statY, statW, statH, LIGHT);
  frame(x, statY, statW, statH, INK, 1);
  drawTextCentered(x, statY + 7, statW, STATS[i]![0], 3, RED);
  drawTextCentered(x, statY + 34, statW, STATS[i]![1], 1, INK);
}

// Featured grid: 4 columns x 2 rows
const featY = 392, featW = 242, featH = 122, featGap = 5;
for (let i = 0; i < FEATURED.length; i++) {
  const col = i % 4, row = Math.floor(i / 4);
  const x = 24 + col * (featW + featGap);
  const y = featY + row * (featH + 6);
  const f = FEATURED[i]!;
  rect(x, y, featW, featH, [255, 255, 255, 255]);
  frame(x, y, featW, featH, INK, 1);
  hline(x, y + 20, featW, RED, 2);
  drawText(x + 8, y + 6, f.tag, 1, RED);
  const headLines = wrap(f.head, 19);
  headLines.slice(0, 2).forEach((ln, j) => drawText(x + 8, y + 28 + j * 15, ln, 2, INK));
  drawPara(x + 8, y + 60, featW - 16, f.body, 1, [60, 58, 52, 255], 10);
}

// Map + region panel
const mapY = 652;
drawText(24, mapY, 'WHERE IT HAPPENED', 2, INK);
hline(24, mapY + 20, 976, INK, 2);
const mapX = 24, mapTop = mapY + 26, mapW = 620, mapH = 118;
rect(mapX, mapTop, mapW, mapH, MAPSEA);
frame(mapX, mapTop, mapW, mapH, INK, 1);
const lon2x = (lon: number): number => mapX + Math.round(((lon + 170) / 360) * mapW);
const lat2y = (lat: number): number => mapTop + Math.round(((75 - lat) / 130) * mapH);
const NA: [number, number][] = [[-168, 66], [-140, 70], [-125, 72], [-110, 68], [-95, 70], [-85, 66], [-80, 73], [-70, 62], [-60, 55], [-55, 47], [-65, 45], [-75, 35], [-80, 25], [-90, 20], [-97, 16], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-140, 60], [-155, 58], [-165, 60]];
const SA: [number, number][] = [[-80, 10], [-75, 5], [-70, 0], [-60, -5], [-50, -5], [-40, -10], [-35, -20], [-40, -30], [-50, -35], [-60, -40], [-70, -50], [-75, -40], [-75, -25], [-80, -15], [-80, 0]];
const EU: [number, number][] = [[-10, 36], [-5, 44], [0, 50], [5, 55], [10, 58], [18, 56], [20, 60], [25, 65], [30, 70], [40, 68], [45, 60], [40, 55], [35, 50], [30, 45], [25, 40], [20, 38], [15, 38], [10, 38], [5, 36], [0, 38]];
const AF: [number, number][] = [[-17, 15], [-10, 30], [0, 35], [10, 37], [20, 32], [30, 31], [35, 28], [40, 20], [45, 12], [50, 10], [48, 0], [40, -10], [35, -20], [30, -30], [20, -35], [15, -30], [12, -18], [10, -5], [5, 5], [-5, 5], [-15, 8]];
const AS: [number, number][] = [[40, 70], [60, 70], [80, 73], [100, 75], [120, 73], [140, 72], [160, 70], [170, 66], [178, 65], [170, 60], [160, 55], [150, 50], [140, 45], [135, 40], [130, 35], [127, 33], [122, 30], [118, 25], [110, 20], [105, 10], [100, 5], [95, 10], [90, 20], [85, 20], [80, 15], [75, 10], [70, 20], [65, 25], [60, 25], [55, 28], [50, 30], [45, 35], [42, 40], [40, 45], [40, 55], [45, 65]];
const AU: [number, number][] = [[113, -22], [120, -14], [130, -12], [135, -12], [142, -11], [146, -19], [150, -22], [153, -27], [150, -37], [140, -38], [135, -35], [130, -32], [124, -33], [118, -35], [114, -30]];
for (const cont of [NA, SA, EU, AF, AS, AU]) {
  poly(cont.map(([lo, la]) => [lon2x(lo), lat2y(la)] as [number, number]), MAPLAND);
}
const DOTS: [number, number][] = [
  [30, 50], [36, 33], [34, 31], [-77, 39], [-118, 34], [-120, 44], [-89, 43],
  [6, 46], [13, 52], [10, 60], [77, 28], [85, 28], [96, 16], [127, 37],
  [141, -4], [45, 5], [-16, 18], [-78, 0], [33, 40], [18, 59],
];
for (const [lo, la] of DOTS) {
  disc(lon2x(lo), lat2y(la), 4, RED);
  disc(lon2x(lo), lat2y(la), 2, [255, 255, 255, 255]);
}
// Region panel
const regX = 668;
drawText(regX, mapTop, 'BY REGION', 2, RED);
REGIONS.forEach(([name, n], i) => {
  const y = mapTop + 24 + i * 14;
  drawText(regX, y, name, 1, INK);
  drawText(regX + 240, y, String(n), 1, RED);
});
drawText(regX, mapTop + 24 + 7 * 14 + 4, 'DOTS MARK THE DAY’S STORIES', 1, GREY);

// Briefs
const briefY = 822;
drawText(24, briefY, 'THE REST OF THE DAY - IN BRIEF', 2, INK);
hline(24, briefY + 20, 976, INK, 2);
const colW = 483;
for (let i = 0; i < BRIEFS.length; i++) {
  const col = i < 13 ? 0 : 1;
  const row = i % 13;
  const x = 24 + col * (colW + 10);
  const y = briefY + 28 + row * 11;
  drawText(x, y, '>', 1, RED);
  drawText(x + 10, y, BRIEFS[i]!, 1, INK);
}

// Footer
const footY = 1000;
hline(24, footY - 8, 976, INK, 2);
drawText(24, footY, 'THE WORLD ON FRIDAY 4 DECEMBER 2026', 2, INK);
drawText(1024 - 24 - textWidth('SOURCES: AP, REUTERS, BBC, UN, AFP', 1), footY + 3, 'SOURCES: AP, REUTERS, BBC, UN, AFP', 1, GREY);

// -------------------------------------------------------------------- write --

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote entry.png: ${png.length} bytes, 1024x1024`);
