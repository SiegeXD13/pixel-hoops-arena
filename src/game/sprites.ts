// Pixel art drawn in code: players, ball, court and the title picture.
import { CORNER, HOOP_X, KEY_LEN, KEY_W, L, R3, W, mulberry } from "./sim";

export const INK = "#1b1524";
export const SW = 20; // logical sprite width in world pixels
export const SH = 32; // logical sprite height in world pixels
const PIXEL_SCALE = 1; // compact native pixel-art characters
export const M = 48; // asphalt margin around the court

interface Look {
  skin: string;
  skinD: string;
  hair: string;
  hairD: string;
  style: number;
  kitMain: string;
  kitDark: string;
  kitAccent: string;
}

const LOOKS: Look[] = [
  { skin: "#e8b88a", skinD: "#c9925f", hair: "#8a4b2a", hairD: "#6b3518", style: 2, kitMain: "#d83a3a", kitDark: "#922727", kitAccent: "#ffd166" },
  { skin: "#f0c9a0", skinD: "#d3a276", hair: "#f2d16b", hairD: "#cfa63c", style: 3, kitMain: "#2775d8", kitDark: "#174783", kitAccent: "#f4e7c2" },
  { skin: "#7a4a2e", skinD: "#5f3620", hair: "#1d1a22", hairD: "#2d2833", style: 1, kitMain: "#23a58b", kitDark: "#126653", kitAccent: "#f4d35e" },
  { skin: "#8d5a3a", skinD: "#6e4228", hair: "#e2542a", hairD: "#b53a18", style: 6, kitMain: "#793fc2", kitDark: "#482477", kitAccent: "#ffca6a" },
  { skin: "#5e3a26", skinD: "#472a1a", hair: "#17151c", hairD: "#2a2630", style: 5, kitMain: "#e0a52e", kitDark: "#946519", kitAccent: "#fff0c2" },
  { skin: "#6b4029", skinD: "#54301d", hair: "#3a78e0", hairD: "#2456b0", style: 4, kitMain: "#e45b87", kitDark: "#963657", kitAccent: "#ffe0ed" },
  { skin: "#c98d5e", skinD: "#a96f44", hair: "#3b2a22", hairD: "#2a1c16", style: 0, kitMain: "#2993c7", kitDark: "#175675", kitAccent: "#e9f5ff" },
  { skin: "#5a3824", skinD: "#442818", hair: "#1a171d", hairD: "#2c2732", style: 8, kitMain: "#79a83b", kitDark: "#466323", kitAccent: "#f5e9a6" },
  { skin: "#eec39a", skinD: "#cf9f74", hair: "#22202a", hairD: "#15131a", style: 9, kitMain: "#db7130", kitDark: "#91451f", kitAccent: "#fff0d6" },
  { skin: "#8a5636", skinD: "#6c4026", hair: "#5a2d1c", hairD: "#472214", style: 7, kitMain: "#5265c9", kitDark: "#303b80", kitAccent: "#e6e9ff" },
];

const TEAM = [
  { main: "#ff334f", light: "#ff8290", dark: "#9e1735" },
  { main: "#247bff", light: "#75c7ff", dark: "#123c9b" },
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
  const teamColor = TEAM[team] ?? TEAM[0]!;
  const { skin, skinD, hair, hairD, kitAccent } = look;
  const light = teamColor.light;
  const main = teamColor.main;
  const dark = teamColor.dark;
  const trim = kitAccent;
  const run = frame === 1 || frame === 2;
  const bob = run ? -1 : 0;
  const shoe = "#fff4df";
  const sole = "#b9c5d5";

  // Legs: wider silhouettes and offset running poses give the characters a chunky arcade shape.
  if (frame === 1) {
    rect(6, 22, 9, 27, skinD);
    rect(6, 27, 10, 28, skin);
    rect(5, 28, 10, 29, shoe);
    rect(11, 22, 14, 25, skin);
    rect(12, 26, 16, 27, skin);
    rect(13, 27, 17, 29, shoe);
  } else if (frame === 2) {
    rect(6, 22, 9, 25, skin);
    rect(5, 26, 8, 28, skin);
    rect(4, 28, 9, 29, shoe);
    rect(11, 22, 14, 27, skinD);
    rect(11, 28, 15, 29, shoe);
  } else {
    rect(6, 22 + bob, 9, 27 + bob, skinD);
    rect(11, 22 + bob, 14, 27 + bob, skin);
    rect(5, 27 + bob, 10, 29 + bob, shoe);
    rect(10, 27 + bob, 15, 29 + bob, shoe);
  }
  rect(5, 29, 10, 30, sole);
  rect(10, 29, 15, 30, sole);

  // Broad shorts with a bright side stripe.
  rect(5, 19 + bob, 15, 24 + bob, dark);
  rect(6, 19 + bob, 14, 22 + bob, main);
  rect(5, 21 + bob, 6, 23 + bob, light);
  rect(14, 21 + bob, 15, 23 + bob, light);
  rect(9, 22 + bob, 11, 23 + bob, dark);

  // Arms sit outside the jersey to make a readable, broad-shouldered silhouette.
  if (frame === 3) {
    rect(2, 8, 4, 16, skinD);
    rect(2, 6, 4, 10, skin);
    rect(15, 6, 17, 10, skin);
    rect(15, 9, 17, 16, skinD);
    rect(2, 5, 4, 7, skin);
    rect(15, 5, 17, 7, skin);
  } else if (frame === 1) {
    rect(2, 14 + bob, 4, 19 + bob, skinD);
    rect(3, 17 + bob, 5, 20 + bob, skin);
    rect(15, 13 + bob, 17, 17 + bob, skin);
    rect(16, 16 + bob, 18, 19 + bob, skinD);
  } else if (frame === 2) {
    rect(2, 13 + bob, 4, 17 + bob, skin);
    rect(1, 16 + bob, 4, 20 + bob, skinD);
    rect(15, 14 + bob, 17, 19 + bob, skinD);
    rect(14, 18 + bob, 17, 20 + bob, skin);
  } else {
    rect(2, 14, 4, 20, skinD);
    rect(3, 16, 5, 20, skin);
    rect(15, 14, 17, 20, skinD);
    rect(14, 16, 16, 20, skin);
  }

  // Neck and oversized head.
  rect(8, 11 + bob, 11, 14 + bob, skinD);
  rect(5, 4 + bob, 14, 14 + bob, skinD);
  rect(6, 4 + bob, 13, 13 + bob, skin);
  rect(5, 7 + bob, 6, 11 + bob, skin);
  rect(13, 7 + bob, 14, 11 + bob, skinD);
  if (!backView) {
    rect(7, 8 + bob, 8, 9 + bob, INK);
    rect(11, 8 + bob, 12, 9 + bob, INK);
    set(8, 7 + bob, "#ffffff");
    set(12, 7 + bob, "#ffffff");
    rect(9, 11 + bob, 10, 11 + bob, skinD);
    rect(8, 12 + bob, 11, 12 + bob, "#7b382e");
  }

  // Jersey body: layered shoulder panels, chest highlight and contrasting side seams.
  rect(4, 13 + bob, 15, 21 + bob, dark);
  rect(5, 13 + bob, 14, 20 + bob, main);
  rect(6, 14 + bob, 13, 19 + bob, light);
  rect(7, 14 + bob, 12, 19 + bob, main);
  rect(4, 14 + bob, 5, 19 + bob, dark);
  rect(14, 14 + bob, 15, 19 + bob, dark);
  rect(5, 13 + bob, 7, 14 + bob, light);
  rect(12, 13 + bob, 14, 14 + bob, light);
  rect(8, 13 + bob, 11, 14 + bob, trim);
  rect(4, 19 + bob, 5, 21 + bob, trim);
  rect(14, 19 + bob, 15, 21 + bob, trim);

  // Front number / back nameplate in high-contrast blocks.
  if (backView) {
    rect(7, 15 + bob, 12, 18 + bob, "#fff5dc");
    rect(8, 16 + bob, 11, 17 + bob, dark);
  } else {
    rect(8, 15 + bob, 11, 17 + bob, "#fff5dc");
    set(9, 16 + bob, dark);
    set(10, 16 + bob, dark);
  }
  // Wristbands and bright sneaker accents.
  rect(2, 19 + bob, 4, 20 + bob, trim);
  rect(15, 19 + bob, 17, 20 + bob, trim);
  rect(6, 28, 9, 28, light);
  rect(12, 28, 15, 28, light);

  // Distinct hair silhouettes. All styles have a dark outline and a coloured highlight.
  const H = (x0: number, y0: number, x1: number, y1: number, c = hair) => rect(x0, y0 + bob, x1, y1 + bob, c);
  switch (look.style) {
    case 1: // high curls
      H(4, 1, 15, 6); H(3, 3, 16, 5);
      for (const [x, y] of [[5, 1], [7, 0], [9, 1], [11, 0], [13, 1], [15, 2]] as const) set(x, y + bob, hair);
      H(5, 6, 6, 8, hairD); H(13, 6, 14, 8, hairD); break;
    case 2: // textured crop
      H(5, 2, 14, 6); H(6, 1, 8, 2); H(10, 0, 12, 2); H(13, 1, 14, 3);
      H(5, 6, 6, 7, hairD); break;
    case 3: // long side-swept
      H(4, 2, 15, 6); H(3, 4, 5, 13); H(14, 5, 16, 11);
      H(7, 1, 13, 2, hairD); H(4, 11, 5, 15, hairD); break;
    case 4: // tied-back / bun
      H(5, 2, 14, 6); H(8, 0, 11, 2, hairD); H(14, 4, 17, 7);
      H(5, 6, 6, 8, hairD); break;
    case 5: // long braids
      H(5, 2, 14, 6); H(4, 6, 6, 15); H(13, 6, 15, 15);
      for (let y = 7; y < 15; y += 2) { set(4, y + bob, hairD); set(14, y + bob, hairD); }
      H(7, 1, 12, 2, hairD); break;
    case 6: // tall quiff
      H(5, 3, 14, 6); H(6, 1, 13, 3); H(8, 0, 12, 1, hairD);
      H(4, 5, 5, 8, hairD); break;
    case 7: // short waves
      H(5, 2, 14, 6); H(6, 1, 8, 2, hairD); H(11, 1, 13, 2, hairD);
      H(5, 6, 6, 8, hairD); H(13, 6, 14, 8, hairD); break;
    case 8: // rounded afro
      H(4, 1, 15, 7); H(3, 3, 16, 6);
      H(5, 7, 6, 9, hairD); H(13, 7, 14, 9, hairD); break;
    case 9: // middle-part curtains
      H(5, 1, 14, 6); H(4, 4, 6, 11); H(13, 4, 15, 11);
      H(8, 2, 9, 5, hairD); H(11, 2, 12, 5, hairD); break;
    default: // neat fade
      H(5, 3, 14, 6); H(6, 2, 13, 3, hairD);
      H(5, 6, 6, 7, hairD); H(13, 6, 14, 7, hairD); break;
  }
  if (!backView) {
    set(6, 4 + bob, hairD);
    set(7, 3 + bob, hairD);
    set(12, 4 + bob, hairD);
  } else {
    // Back-facing heads show the full hair mass rather than facial features.
    rect(5, 7 + bob, 14, 12 + bob, hair);
    set(6, 8 + bob, hairD);
    set(13, 8 + bob, hairD);
  }

  // A clean one-pixel silhouette outline around every opaque pixel.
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
    // Hoop support: a single upright steel post with a rounded forward bend
    // that reaches behind the backboard. The base sits visibly on the floor.
    const postX = HOOP_X - 25;
    R(mir, postX - 5, mid + 7, 15, 3, "#171923", 0);
    R(mir, postX - 3, mid + 7, 11, 1, "#666b76", 0);
    // Straight vertical column.
    R(mir, postX, mid - 25, 5, 33, "#252832", 0);
    R(mir, postX + 1, mid - 24, 2, 30, "#626976", 0);
    R(mir, postX + 3, mid - 24, 1, 30, "#343a46", 0);
    // Rounded elbow: the upright curves forward into a short horizontal arm.
    R(mir, postX + 3, mid - 29, 5, 5, "#252832", 0);
    R(mir, postX + 6, mid - 28, 4, 4, "#252832", 0);
    R(mir, postX + 9, mid - 27, 4, 3, "#252832", 0);
    R(mir, postX + 4, mid - 28, 2, 3, "#737b88", 0);
    R(mir, postX + 8, mid - 27, 3, 1, "#737b88", 0);
    R(mir, postX + 11, mid - 26, HOOP_X - (postX + 11) - 9, 3, "#252832", 0);
    R(mir, postX + 12, mid - 26, HOOP_X - (postX + 12) - 10, 1, "#737b88", 0);
    // board has a dark side edge and a bright front face, tilted in perspective
    R(mir, HOOP_X - 13, mid - 20, 5, 39, "#252832", 0);
    R(mir, HOOP_X - 16, mid - 22, 3, 39, "#aeb7c5", 0);
    R(mir, HOOP_X - 16, mid - 22, 1, 36, "#f5f2e9", 0);
    R(mir, HOOP_X - 15, mid - 19, 1, 30, "#d5d9df", 0);
    R(mir, HOOP_X - 15, mid - 5, 1, 12, "#f0642c", 0);
    // rim: far half is darker; near half is bright and slightly wider
    for (let a = 0; a < Math.PI * 2; a += 0.18) {
      const x = Math.round(HOOP_X + Math.cos(a) * 8);
      const y = Math.round(mid + Math.sin(a) * 4);
      const front = Math.sin(a) > 0;
      R(mir, x, y, front ? 2 : 1, front ? 2 : 1, front ? "#ff8a43" : "#a94320", 0);
    }
    // angled net strands taper down from the rim
    for (let strand = -3; strand <= 3; strand++) {
      for (let step = 0; step < 5; step++) {
        const x = HOOP_X + strand * (1 - step * 0.09);
        const y = mid + 3 + step * 2;
        R(mir, Math.round(x + step * 0.15), Math.round(y), 1, 1, step % 2 ? "#d9e0e8" : "#f4f0e5", 0);
      }
    }
    R(mir, HOOP_X - 1, mid + 11, 3, 1, "#aeb7c5", 0);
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
