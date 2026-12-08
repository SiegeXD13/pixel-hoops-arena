// Pixel art drawn in code: players, ball, court and the title picture.
import { CORNER, HOOP_X, KEY_LEN, KEY_W, L, R3, W, mulberry } from "./sim";

export const INK = "#1b1524";
export const SW = 20; // logical sprite width in world pixels
export const SH = 32; // logical sprite height in world pixels
const PIXEL_SCALE = 2; // twice the native pixel resolution for finer character art
export const M = 48; // asphalt margin around the court

interface Look {
  skin: string;
  skinD: string;
  hair: string;
  hairD: string;
  style: number;
}

const LOOKS: Look[] = [
  { skin: "#e8b88a", skinD: "#c9925f", hair: "#8a4b2a", hairD: "#6b3518", style: 2 },
  { skin: "#f0c9a0", skinD: "#d3a276", hair: "#f2d16b", hairD: "#cfa63c", style: 3 },
  { skin: "#7a4a2e", skinD: "#5f3620", hair: "#1d1a22", hairD: "#2d2833", style: 1 },
  { skin: "#8d5a3a", skinD: "#6e4228", hair: "#e2542a", hairD: "#b53a18", style: 6 },
  { skin: "#5e3a26", skinD: "#472a1a", hair: "#17151c", hairD: "#2a2630", style: 5 },
  { skin: "#6b4029", skinD: "#54301d", hair: "#3a78e0", hairD: "#2456b0", style: 4 },
  { skin: "#c98d5e", skinD: "#a96f44", hair: "#3b2a22", hairD: "#2a1c16", style: 0 },
  { skin: "#5a3824", skinD: "#442818", hair: "#1a171d", hairD: "#2c2732", style: 5 },
  { skin: "#eec39a", skinD: "#cf9f74", hair: "#22202a", hairD: "#15131a", style: 7 },
  { skin: "#8a5636", skinD: "#6c4026", hair: "#5a2d1c", hairD: "#472214", style: 1 },
];

const TEAM = [
  { main: "#d83a3a", dark: "#a52828" },
  { main: "#2f6fe0", dark: "#2050b0" },
];

type Grid = (string | null)[][];

function buildGrid(look: Look, team: number, frame: number, backView: boolean): Grid {
  const g: Grid = Array.from({ length: SH * PIXEL_SCALE }, () => Array<string | null>(SW * PIXEL_SCALE).fill(null));
  const set = (x: number, y: number, c: string | null) => {
    const sx = x * PIXEL_SCALE;
    const sy = y * PIXEL_SCALE;
    for (let oy = 0; oy < PIXEL_SCALE; oy++) {
      const row = g[sy + oy];
      if (!row) continue;
      for (let ox = 0; ox < PIXEL_SCALE; ox++) {
        const px = sx + ox;
        if (px >= 0 && px < SW * PIXEL_SCALE) row[px] = c;
      }
    }
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  const t = TEAM[team] ?? TEAM[0]!;
  const { skin, skinD, hair, hairD } = look;
  const shoe = "#f1eee6";
  const by = frame === 1 || frame === 2 ? -1 : 0;

  // legs and shoes
  if (frame === 1) {
    rect(11, 23, 13, 25, skin);
    rect(13, 26, 15, 27, shoe);
    rect(6, 23, 7, 27, skin);
    rect(5, 28, 7, 29, shoe);
  } else if (frame === 2) {
    rect(8, 23, 9, 27, skin);
    rect(8, 28, 10, 29, shoe);
    rect(10, 23, 11, 25, skinD);
    rect(10, 26, 12, 27, shoe);
  } else if (frame === 3) {
    rect(7, 23, 8, 26, skin);
    rect(11, 23, 12, 26, skin);
    rect(7, 27, 9, 28, shoe);
    rect(11, 27, 13, 28, shoe);
  } else {
    rect(7, 23, 8, 27, skin);
    rect(11, 23, 12, 27, skin);
    rect(7, 28, 9, 29, shoe);
    rect(11, 28, 13, 29, shoe);
  }
  // shorts and jersey
  rect(7, 21 + by, 12, 23 + by, t.dark);
  rect(7, 14 + by, 12, 20 + by, t.main);
  rect(12, 15 + by, 12, 20 + by, t.dark);
  if (backView) {
    rect(8, 16 + by, 11, 18 + by, "#ffffff");
    set(9, 17 + by, t.main);
  } else {
    rect(9, 16 + by, 10, 18 + by, "#ffffff");
  }

  // Extra uniform detail: collar, side piping, jersey number and shorts trim.
  set(9, 14 + by, "#f5e8ce");
  set(10, 14 + by, "#f5e8ce");
  set(7, 16 + by, t.dark);
  set(7, 19 + by, t.dark);
  set(12, 16 + by, t.dark);
  set(12, 19 + by, t.dark);
  if (!backView) {
    set(9, 17 + by, "#f5e8ce");
    set(10, 17 + by, "#f5e8ce");
    set(8, 22 + by, t.main);
    set(11, 22 + by, t.main);
  } else {
    set(8, 15 + by, t.dark);
    set(11, 15 + by, t.dark);
  }
  rect(6, 23 + by, 7, 23 + by, t.main);
  rect(12, 23 + by, 13, 23 + by, t.main);

  // arms
  if (frame === 3) {
    rect(4, 5, 4, 13, skin);
    rect(15, 5, 15, 13, skin);
    rect(5, 14, 6, 14, skin);
    rect(13, 14, 14, 14, skin);
  } else if (frame === 1) {
    rect(5, 15 + by, 6, 17 + by, skin);
    rect(13, 15 + by, 14, 17 + by, skin);
    set(15, 17 + by, skin);
  } else if (frame === 2) {
    rect(6, 15 + by, 6, 18 + by, skin);
    rect(13, 15 + by, 13, 18 + by, skinD);
    set(5, 18 + by, skin);
  } else {
    rect(6, 15, 6, 19, skin);
    rect(13, 15, 13, 19, skin);
  }
  // head
  const hy = by;
  rect(5, 6 + hy, 14, 13 + hy, skin);
  set(5, 13 + hy, null);
  set(14, 13 + hy, null);
  if (!backView) {
    rect(9, 9 + hy, 9, 10 + hy, INK);
    rect(12, 9 + hy, 12, 10 + hy, INK);
    rect(10, 12 + hy, 11, 12 + hy, skinD);
    // Tiny highlights make the face read clearly at game scale.
    set(8, 8 + hy, skinD);
    set(13, 8 + hy, skinD);
    set(8, 11 + hy, skin);
    set(13, 11 + hy, skin);
    set(10, 11 + hy, INK);
    set(11, 11 + hy, INK);
  }
  const H = (x0: number, y0: number, x1: number, y1: number, c = hair) => rect(x0, y0 + hy, x1, y1 + hy, c);
  const short = () => {
    H(5, 3, 14, 6);
    set(5, 3 + hy, null);
    set(14, 3 + hy, null);
    H(5, 7, 5, 8);
  };
  if (backView && look.style !== 4) H(5, 6, 14, 11);
  switch (look.style) {
    case 0:
      short();
      break;
    case 1:
      H(4, 1, 15, 7);
      H(3, 3, 16, 6);
      for (const [x, y] of [[4, 1], [5, 1], [14, 1], [15, 1]] as const) set(x, y + hy, null);
      H(4, 8, 4, 8);
      H(15, 8, 15, 8);
      H(6, 2, 7, 2, hairD);
      H(11, 3, 12, 3, hairD);
      break;
    case 2:
      short();
      for (const [x, y] of [[5, 2], [7, 1], [7, 2], [8, 2], [10, 1], [10, 2], [11, 2], [13, 1], [13, 2], [14, 2]] as const)
        set(x, y + hy, hair);
      break;
    case 3:
      short();
      H(3, 5, 5, 15);
      H(3, 9, 3, 15, hairD);
      H(14, 7, 14, 9);
      if (backView) H(4, 3, 15, 15);
      break;
    case 4:
      if (backView) H(5, 8, 14, 10, "#1d1a22");
      H(5, 2, 14, 5);
      set(5, 2 + hy, null);
      set(14, 2 + hy, null);
      H(5, 6, 14, 7, hairD);
      H(9, 1, 10, 1, "#ffffff");
      break;
    case 5:
      H(5, 2, 14, 6);
      for (const x of [6, 9, 12]) set(x, 1 + hy, hair);
      for (let y = 6; y <= 14; y++) {
        set(4, y + hy, y % 2 ? hair : hairD);
        set(5, y + hy, y % 2 ? hairD : hair);
      }
      for (let y = 7; y <= 11; y++) {
        set(14, y + hy, y % 2 ? hair : hairD);
        set(15, y + hy, y % 2 ? hairD : hair);
      }
      if (backView) for (let x = 4; x <= 15; x++) for (let y = 6; y <= 13; y++) set(x, y + hy, (x + y) % 2 ? hair : hairD);
      break;
    case 6:
      H(5, 4, 14, 6);
      H(6, 2, 13, 3);
      H(7, 0, 12, 1);
      H(9, 0, 10, 2, hairD);
      H(4, 5, 4, 8);
      break;
    default:
      short();
      H(5, 6, 14, 6, "#ffffff");
  }
  // Pixel highlights on the hair and footwear add depth without softening edges.
  if (!backView) {
    set(6, 4 + hy, hairD);
    set(7, 4 + hy, hairD);
    set(12, 4 + hy, hairD);
  }
  // Shoe soles and small sock bands make the feet more readable.
  for (const x of [7, 8, 9, 11, 12, 13]) {
    if (g[29]?.[x]) set(x, 30, "#c8c4bd");
  }
  if (frame !== 1 && frame !== 2) {
    set(7, 26, "#f0d7b6");
    set(12, 26, "#f0d7b6");
  }

  // Fine-pixel pass: tiny highlights and fabric details use the extra resolution.
  const fp = (x: number, y: number, color: string) => {
    const row = g[y];
    if (row && x >= 0 && x < SW * PIXEL_SCALE) row[x] = color;
  };
  const fr = (x0: number, y0: number, x1: number, y1: number, color: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fp(x, y, color);
  };
  // Eyes, ears and cheek highlights.
  if (!backView) {
    fp(17, 18 + hy * 2, "#120f18");
    fp(24, 18 + hy * 2, "#120f18");
    fp(16, 17 + hy * 2, "#ffffff");
    fp(23, 17 + hy * 2, "#ffffff");
    fp(11, 22 + hy * 2, skinD);
    fp(28, 22 + hy * 2, skinD);
  }
  // Hair shine gives each hairstyle more depth.
  fr(12, 5 + hy * 2, 15, 5 + hy * 2, hairD);
  fp(19, 3 + hy * 2, hairD);
  fp(25, 7 + hy * 2, hairD);
  // Jersey stitching, collar seams and a small chest number.
  fr(15, 29 + by * 2, 24, 29 + by * 2, "#f5e8ce");
  fp(14, 33 + by * 2, t.dark);
  fp(25, 33 + by * 2, t.dark);
  fp(17, 35 + by * 2, "#ffffff");
  fp(18, 35 + by * 2, "#ffffff");
  fp(17, 36 + by * 2, "#ffffff");
  fp(18, 37 + by * 2, "#ffffff");
  fp(17, 38 + by * 2, "#ffffff");
  fp(18, 38 + by * 2, "#ffffff");
  // Shorts piping, knee shading, sock bands and shoe laces.
  fr(13, 44 + by * 2, 14, 45 + by * 2, t.main);
  fr(25, 44 + by * 2, 26, 45 + by * 2, t.main);
  fp(15, 51, skinD);
  fp(24, 51, skinD);
  fr(14, 55, 17, 55, "#ffffff");
  fr(23, 55, 26, 55, "#ffffff");
  fp(15, 59, "#b8b5b0");
  fp(16, 58, "#b8b5b0");
  fp(24, 58, "#b8b5b0");
  fp(25, 59, "#b8b5b0");

  // outline
  const out: Grid = g.map((r) => r.slice());
  for (let y = 0; y < SH * PIXEL_SCALE; y++) {
    for (let x = 0; x < SW * PIXEL_SCALE; x++) {
      if (g[y]?.[x]) continue;
      if (g[y]?.[x - 1] || g[y]?.[x + 1] || g[y - 1]?.[x] || g[y + 1]?.[x]) {
        const row = out[y];
        if (row) row[x] = INK;
      }
    }
  }
  return out;
}

function gridToCanvas(g: Grid, flip: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SW * PIXEL_SCALE;
  c.height = SH * PIXEL_SCALE;
  const ctx = c.getContext("2d")!;
  g.forEach((row, y) =>
    row.forEach((col, x) => {
      if (!col) return;
      ctx.fillStyle = col;
      ctx.fillRect(flip ? SW * PIXEL_SCALE - 1 - x : x, y, 1, 1);
    }),
  );
  return c;
}

/** Sprite index: frame (0 idle, 1-2 run, 3 arms up) * 4 + back * 2 + flip. */
export function makePlayerSprites(id: number, team: number): HTMLCanvasElement[] {
  const look = LOOKS[id % LOOKS.length]!;
  const out: HTMLCanvasElement[] = [];
  for (let frame = 0; frame < 4; frame++) {
    for (let b = 0; b < 2; b++) {
      const grid = buildGrid(look, team, frame, b === 1);
      out.push(gridToCanvas(grid, false), gridToCanvas(grid, true));
    }
  }
  return out;
}

export function makeBall(frame: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext("2d")!;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5;
      const dy = y - 3.5;
      const r = Math.hypot(dx, dy);
      if (r > 4.2) continue;
      let col = "#ee8a34";
      if (r > 3.3) col = INK;
      else if (frame === 0 ? Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6 : Math.abs(dx - dy) < 0.8 || Math.abs(dx + dy) < 0.8)
        col = "#6a2c12";
      else if (dx + dy < -2) col = "#ffbe6a";
      else if (dx + dy > 2) col = "#c9651f";
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

export function makeCourt(): HTMLCanvasElement {
  const cw = L + 2 * M;
  const ch = W + 2 * M;
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d")!;
  const rnd = mulberry(7);
  const img = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const blot = Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2) * Math.cos(y * 0.026 + x * 0.008);
      let v = 60 + blot * 4 + (rnd() - 0.5) * 5;
      const r = rnd();
      if (r < 0.03) v += 12;
      else if (r < 0.06) v -= 10;
      const i = (y * cw + x) * 4;
      img.data[i] = v - 2;
      img.data[i + 1] = v;
      img.data[i + 2] = v + 5;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "rgba(18,18,24,0.4)";
  for (let n = 0; n < 9; n++) {
    let x = rnd() * cw;
    let y = rnd() * ch;
    let a = rnd() * 6.28;
    const len = 30 + rnd() * 60;
    for (let i = 0; i < len; i++) {
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      a += (rnd() - 0.5) * 0.9;
      x += Math.cos(a);
      y += Math.sin(a);
    }
  }

  const LINE = "#e6e2d6";
  const GREEN = "#2f7d55";
  const mid = W / 2;
  const R = (mir: boolean, x: number, y: number, w: number, h: number, col: string, worn = 0.06) => {
    ctx.fillStyle = col;
    const x0 = mir ? L - x - w : x;
    for (let py = 0; py < h; py++)
      for (let px = 0; px < w; px++) {
        if (worn > 0 && rnd() < worn) continue;
        ctx.fillRect(M + Math.round(x0) + px, M + Math.round(y) + py, 1, 1);
      }
  };
  const arc = (mir: boolean, cx: number, cy: number, r: number, a0: number, a1: number, col = LINE, dash = false) => {
    for (let a = a0; a <= a1; a += 0.6 / r) {
      if (dash && Math.floor((a * r) / 6) % 2) continue;
      R(mir, Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 2, 2, col, 0.03);
    }
  };
  for (const mir of [false, true]) {
    const ky = mid - KEY_W / 2;
    R(mir, 0, ky, KEY_LEN, KEY_W, GREEN, 0);
    R(mir, 0, ky, KEY_LEN, KEY_W, "#296e4b", 0.92);
    R(mir, 0, ky, KEY_LEN, 2, LINE);
    R(mir, 0, ky + KEY_W - 2, KEY_LEN, 2, LINE);
    R(mir, KEY_LEN - 2, ky, 2, KEY_W, LINE);
    for (const hx of [34, 56, 78]) {
      R(mir, hx, ky - 4, 2, 4, LINE);
      R(mir, hx, ky + KEY_W, 2, 4, LINE);
    }
    const xe = HOOP_X + Math.sqrt(R3 * R3 - CORNER * CORNER);
    R(mir, 0, mid - CORNER - 1, xe, 2, LINE);
    R(mir, 0, mid + CORNER - 1, xe, 2, LINE);
    const am = Math.asin(CORNER / R3);
    arc(mir, HOOP_X, mid, R3, -am, am);
    arc(mir, KEY_LEN, mid, 28, -Math.PI / 2, Math.PI / 2);
    arc(mir, KEY_LEN, mid, 28, Math.PI / 2, (3 * Math.PI) / 2, LINE, true);
    arc(mir, HOOP_X, mid, 22, -Math.PI / 2, Math.PI / 2);
    // hoop: pole, backboard, rim, net
    R(mir, -30, mid - 2, HOOP_X - 9 + 30, 4, "#1f2126", 0);
    R(mir, HOOP_X - 10, mid - 17, 3, 34, "#ecebf2", 0);
    R(mir, HOOP_X - 10, mid - 17, 1, 34, "#b9b6c6", 0);
    R(mir, HOOP_X - 7, mid - 1, 2, 2, "#f0642c", 0);
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++)
        if (dx * dx + dy * dy < 22 && (dx + dy) % 2 === 0) R(mir, HOOP_X + dx, mid + dy, 1, 1, "rgba(255,255,255,0.8)", 0);
    arc(mir, HOOP_X, mid, 6, 0, Math.PI * 2, "#f0642c");
  }
  R(false, 0, 0, L, 2, LINE);
  R(false, 0, W - 2, L, 2, LINE);
  R(false, 0, 0, 2, W, LINE);
  R(false, L - 2, 0, 2, W, LINE);
  R(false, L / 2 - 1, 0, 2, W, LINE);
  arc(false, L / 2, mid, 38, 0, Math.PI * 2);
  return c;
}

/** The same court turned a quarter so the home team attacks up the screen. */
export function rotateCourt(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.height;
  c.height = src.width;
  const ctx = c.getContext("2d")!;
  ctx.translate(0, src.width);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(src, 0, 0);
  return c;
}

export function drawTitleArt(c: HTMLCanvasElement) {
  const w = 96;
  const h = 128;
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const rnd = mulberry(3);
  const tones = ["#d9a066", "#cf9458", "#e0ab72", "#c98c50", "#d39b60"];
  for (let y = 0; y < h; y += 6) {
    let x = -Math.floor(rnd() * 20);
    while (x < w) {
      const len = 18 + Math.floor(rnd() * 26);
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)] ?? "#d9a066";
      ctx.fillRect(x, y, len, 6);
      ctx.fillStyle = "#b07a44";
      ctx.fillRect(x, y + 5, len, 1);
      ctx.fillRect(x + len - 1, y, 1, 6);
      x += len;
    }
  }
  const cx = 48;
  const cy = 52;
  ctx.fillStyle = "#f3ead2";
  ctx.fillRect(0, cy - 1, w, 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const r = Math.hypot(dx, dy);
      let col: string | null = null;
      if (r < 36) col = r > 33.5 ? "#f3ead2" : dx + dy > 30 ? "#2548a8" : "#2f5fd0";
      const bx = dx - 1;
      const by = dy - 1;
      const br = Math.hypot(bx, by);
      if (br < 25) {
        const n = (-bx * 0.5 - by * 0.65) / 25;
        col = n > 0.5 ? "#ffd27a" : n > 0.2 ? "#f6a94a" : n > -0.2 ? "#ee8a34" : n > -0.55 ? "#d96f28" : "#b85420";
        const seam =
          Math.abs(bx - by * 0.08) < 1 ||
          Math.abs(by + bx * 0.08) < 1 ||
          Math.abs(Math.hypot(bx - 31, by) - 23) < 1 ||
          Math.abs(Math.hypot(bx + 31, by) - 23) < 1;
        if (seam) col = "#3d1a10";
        if (br > 23.5) col = "#2a1410";
      }
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}
