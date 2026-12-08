// Draws the game state on a canvas. Holds only visual state (camera, sparks, lightning).
import { L, RIM_Z, hoopOf, shotTimingZones, mulberry, type Game, type GameEvent, type Player } from "./sim";
import { INK, M, SH, SW, makeBall, makeCourt, makePlayerSprites, rotateCourt } from "./sprites";


interface BallTrailPoint { x: number; y: number; z: number; life: number; }

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  col: string;
}

const FONT = '"Press Start 2P", monospace';
const SPRITE_PIXEL_SIZE = 1.1; // slightly smaller players so the court has more breathing room

export class Renderer {
  private court = makeCourt();
  private courtV = rotateCourt(this.court);
  private sprites: HTMLCanvasElement[][] = [];
  private balls = [makeBall(0), makeBall(1)];
  private flips: boolean[] = [];
  private sparks: Spark[] = [];
  private ballTrail: BallTrailPoint[] = [];
  private bolts: { x: number; y: number; t: number }[] = [];
  private shake = 0;
  private flash = 0;
  private hoopPulse = 0;
  private camx = 0;
  private camy = 0;
  private camSet = false;
  private time = 0;

  constructor(g: Game) {
    for (const p of g.players) {
      this.sprites.push(makePlayerSprites(p.id, p.team));
      this.flips.push(p.team === 1);
    }
  }

  onEvent(e: GameEvent) {
    if (e.type !== "score") return;
    const n = e.dunk ? 36 : e.perfect ? 22 : 10;
    const cols = e.dunk ? ["#ffffff", "#9fe3ff", "#5bb8ff"] : e.perfect ? ["#fff3a0", "#ffc94a", "#ffffff"] : ["#ffffff", "#e6e2d6"];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const sp = (e.dunk ? 40 : 18) + Math.random() * (e.dunk ? 90 : 40);
      this.sparks.push({
        x: e.x,
        y: e.y,
        z: RIM_Z - 4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: 20 + Math.random() * 90,
        life: 0.4 + Math.random() * 0.5,
        col: cols[i % cols.length] ?? "#fff",
      });
    }
    if (e.dunk) {
      this.bolts.push({ x: e.x, y: e.y, t: 0.7 });
      this.shake = 5;
      this.flash = 0.35;
      this.hoopPulse = 1;
    } else if (e.pts === 3) this.shake = 2;
  }

  draw(ctx: CanvasRenderingContext2D, g: Game, vw: number, vh: number, s: number, vertical: boolean, dt: number) {
    this.time += dt;
    const court = vertical ? this.courtV : this.court;
    const map = (x: number, y: number): [number, number] => (vertical ? [y + M, L - x + M] : [x + M, y + M]);

    // camera
    const b = g.ball;
    const me = g.players[g.ctrl];
    const [fx, fy] = map(b.x * 0.6 + (me?.x ?? b.x) * 0.4, b.y * 0.6 + (me?.y ?? b.y) * 0.4);
    const viewW = vw / s;
    const viewH = vh / s;
    const lim = (f: number, view: number, size: number) =>
      size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, f - view / 2));
    const tx = lim(fx, viewW, court.width);
    const ty = lim(fy - 10, viewH, court.height);
    if (!this.camSet) {
      this.camx = tx;
      this.camy = ty;
      this.camSet = true;
    }
    const k = Math.min(1, 5 * dt);
    this.camx += (tx - this.camx) * k;
    this.camy += (ty - this.camy) * k;
    this.shake = Math.max(0, this.shake - dt * 12);
    this.flash = Math.max(0, this.flash - dt * 1.2);
    this.hoopPulse = Math.max(0, this.hoopPulse - dt * 2.4);
    const cx = Math.round(this.camx + (Math.random() - 0.5) * this.shake);
    const cy = Math.round(this.camy + (Math.random() - 0.5) * this.shake);

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#33363b";
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(court, -cx * s, -cy * s, court.width * s, court.height * s);
    const px = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect((x - cx) * s, (y - cy) * s, w * s, h * s);
    };

    // Subtle animated rim glint and swaying net on both hoops.
    for (const team of [0, 1] as const) {
      const hoop = hoopOf(team);
      const [hx, hy] = map(hoop.x, hoop.y);
      const sway = Math.sin(this.time * 7 + team * Math.PI) * 1.2 + Math.sin(this.time * 19) * this.hoopPulse * 2.5;
      const glint = Math.sin(this.time * 3.2 + team) > 0.35 ? "#ffd09a" : "#ff9a50";
      px(Math.round(hx) - 5, Math.round(hy) - 1, 10, 1, glint);
      for (let strand = -2; strand <= 2; strand++) {
        const offset = Math.round(sway * (strand + 2) * 0.18);
        for (let step = 0; step < 4; step++) {
          const nx = Math.round(hx + strand * (1 - step * 0.12) + offset * step * 0.3);
          const ny = Math.round(hy + 3 + step * 2);
          px(nx, ny, 1, 1, step % 2 ? "#d9e0e8" : "#fff7e8");
        }
      }
    }

    // A short pixel trail gives fast passes and shots a sense of speed.
    if (b.state === "shot" || b.state === "pass" || b.state === "loose") {
      this.ballTrail.unshift({ x: b.x, y: b.y, z: b.z, life: 1 });
      if (this.ballTrail.length > 8) this.ballTrail.length = 8;
    }
    for (const point of this.ballTrail) point.life -= dt * 2.8;
    this.ballTrail = this.ballTrail.filter((point) => point.life > 0);
    for (let i = this.ballTrail.length - 1; i >= 0; i--) {
      const point = this.ballTrail[i]!;
      const [tx, ty] = map(point.x, point.y);
      const alpha = Math.max(0, point.life) * 0.28;
      px(Math.round(tx) - 2, Math.round(ty - point.z) - 2, 4, 4, `rgba(255,190,106,${alpha})`);
    }

    // shadows
    for (const p of g.players) {
      const [mx, my] = map(p.x, p.y);
      const w = Math.max(7, 15 - Math.round(p.z / 4));
      px(Math.round(mx) - w / 2 - 1, Math.round(my), w + 2, 3, "rgba(0,0,0,0.22)");
      px(Math.round(mx) - w / 2 + 1, Math.round(my) - 1, w - 2, 2, "rgba(0,0,0,0.34)");
      if (p.z < 2) {
        px(Math.round(mx) - 5, Math.round(my) + 2, 10, 1, p.team === 0 ? "rgba(255,65,91,0.25)" : "rgba(67,151,255,0.25)");
      }
    }
    {
      const [mx, my] = map(b.x, b.y);
      px(Math.round(mx) - 3, Math.round(my) - 1, 6, 2, "rgba(0,0,0,0.3)");
    }

    // control ring under your player
    if (me && g.phase !== "over") {
      const [mx, my] = map(me.x, me.y);
      const X = Math.round(mx);
      const Y = Math.round(my);
      const col = "#ffd84a";
      px(X - 6, Y - 3, 12, 1, col);
      px(X - 6, Y + 3, 12, 1, col);
      px(X - 8, Y - 2, 2, 1, col);
      px(X + 6, Y - 2, 2, 1, col);
      px(X - 8, Y + 2, 2, 1, col);
      px(X + 6, Y + 2, 2, 1, col);
      px(X - 9, Y - 1, 1, 3, col);
      px(X + 8, Y - 1, 1, 3, col);
    }

    // players and ball, back to front
    const items: { d: number; p: Player | null }[] = g.players.map((p) => ({ d: map(p.x, p.y)[1], p }));
    const holder = b.state === "held" ? g.players[b.holder] : undefined;
    let ballDepth = map(b.x, b.y)[1] + 0.5;
    if (holder) {
      const sdy = vertical ? -holder.fx : holder.fy;
      ballDepth = map(holder.x, holder.y)[1] + (sdy < -0.3 ? -0.5 : 0.5);
    }
    items.push({ d: ballDepth, p: null });
    items.sort((a, c) => a.d - c.d);
    for (const it of items) {
      if (!it.p) {
        const [mx, my] = map(b.x, b.y);
        const spin = b.state === "held" ? 0 : Math.floor(this.time * 12) % 2;
        const img = this.balls[spin] ?? this.balls[0]!;
        // A basketball should be compact beside the players, not half their height.
        ctx.drawImage(img, (Math.round(mx) - 4 - cx) * s, (Math.round(my - b.z) - 12 - cy) * s, 8 * s, 8 * s);
        continue;
      }
      const p = it.p;
      const [mx, my] = map(p.x, p.y);
      const sdx = vertical ? p.fy : p.fx;
      const sdy = vertical ? -p.fx : p.fy;
      if (Math.abs(sdx) > 0.25) this.flips[p.id] = sdx < 0;
      const backView = sdy < -0.5;
      const moving = Math.hypot(p.vx, p.vy) > 14;
      const frame = p.charge >= 0 || p.dunk > 0 || p.z > 3 ? 5 : moving ? 1 + (Math.floor(this.time * 9 + p.id * 0.7) % 4) : 0;
      const img = this.sprites[p.id]?.[frame * 4 + (backView ? 2 : 0) + (this.flips[p.id] ? 1 : 0)];
      if (!img) continue;
      if (p.stun > 0 && Math.floor(this.time * 20) % 2) ctx.globalAlpha = 0.5;
      // Tiny idle bounce and stronger running bounce keep the pixel sprites lively.
      const bodyBob = moving
        ? Math.sin(this.time * 18 + p.id * Math.PI) * 1.1
        : Math.sin(this.time * 3.2 + p.id * 0.7) * 0.55;
      const spriteTop = Math.round(my - p.z + bodyBob) - SH * SPRITE_PIXEL_SIZE + 4;
      ctx.drawImage(
        img,
        (Math.round(mx) - (SW * SPRITE_PIXEL_SIZE) / 2 - cx) * s,
        (spriteTop - cy) * s,
        SW * SPRITE_PIXEL_SIZE * s,
        SH * SPRITE_PIXEL_SIZE * s,
      );
      ctx.globalAlpha = 1;
    }

    // sparks
    for (const sp of this.sparks) {
      sp.life -= dt;
      sp.vz -= 260 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z = Math.max(0, sp.z + sp.vz * dt);
      const [mx, my] = map(sp.x, sp.y);
      px(Math.round(mx), Math.round(my - sp.z), 2, 2, sp.col);
    }
    this.sparks = this.sparks.filter((sp) => sp.life > 0);

    // lightning on dunks
    for (const bolt of this.bolts) {
      bolt.t -= dt;
      const rnd = mulberry(Math.floor(bolt.t / 0.06) * 31 + 5);
      const [hx, hy0] = map(bolt.x, bolt.y);
      const hy = hy0 - RIM_Z;
      const strike = (x0: number, y0: number, x1: number, y1: number, wide: number, depth: number) => {
        const steps = Math.max(2, Math.floor(Math.abs(y1 - y0) / 9));
        let lx = x0;
        let ly = y0;
        for (let i = 1; i <= steps; i++) {
          const u = i / steps;
          const nx = x0 + (x1 - x0) * u + (i < steps ? (rnd() - 0.5) * 22 : 0);
          const ny = y0 + (y1 - y0) * u;
          const n = Math.max(1, Math.ceil(Math.hypot(nx - lx, ny - ly)));
          for (let j = 0; j <= n; j++) {
            const X = Math.round(lx + ((nx - lx) * j) / n);
            const Y = Math.round(ly + ((ny - ly) * j) / n);
            px(X - wide, Y - 1, wide * 2 + 1, 3, "rgba(90,180,255,0.45)");
            px(X - (wide > 1 ? 1 : 0), Y, wide > 1 ? 3 : 1, 1, "#eafaff");
          }
          if (depth > 0 && rnd() < 0.3) strike(nx, ny, nx + (rnd() - 0.5) * 70, ny + 25 + rnd() * 40, 1, depth - 1);
          lx = nx;
          ly = ny;
        }
      };
      strike(hx + (rnd() - 0.5) * 60, cy - 10, hx, hy, 2, 2);
      for (let i = 0; i < 10; i++) {
        const a = rnd() * 6.28;
        const r0 = 6 + rnd() * 6;
        const r1 = r0 + 6 + rnd() * 14;
        for (let r = r0; r < r1; r += 1.5)
          px(Math.round(hx + Math.cos(a) * r), Math.round(hy + Math.sin(a) * r * 0.7), 2, 2, i % 2 ? "#ffffff" : "#9fe3ff");
      }
    }
    this.bolts = this.bolts.filter((bo) => bo.t > 0);

    // markers above heads
    if (me && g.phase !== "over") {
      const [mx, my] = map(me.x, me.y);
      const X = Math.round(mx);
      const Y = Math.round(my - me.z) - SH * SPRITE_PIXEL_SIZE - 4 + Math.round(Math.sin(this.time * 6));
      px(X - 4, Y - 5, 9, 5, INK);
      px(X - 2, Y, 5, 2, INK);
      px(X, Y + 2, 1, 1, INK);
      px(X - 3, Y - 4, 7, 3, "#ffd84a");
      px(X - 2, Y - 1, 5, 1, "#ffd84a");
      px(X - 1, Y, 3, 1, "#ffd84a");
      if (me.charge >= 0) {
        const meterW = 8;
        const meterH = 38;
        const bx = X + 12;
        const byy = Y - 18;
        const hoop = hoopOf(me.team);
        const distance = Math.hypot(me.x - hoop.x, me.y - hoop.y);
        const zones = shotTimingZones(distance);
        const meterY = (value: number) => byy + meterH - Math.round(Math.max(0, Math.min(1, value)) * meterH);
        // Dark frame, red miss zones, yellow edge zones, and the shrinking green sweet spot.
        px(bx - 2, byy - 2, meterW + 4, meterH + 4, INK);
        px(bx, byy, meterW, meterH, "#ef3340");
        const yellowBottom = meterY(zones.yellowStart);
        const greenBottom = meterY(zones.greenStart);
        const greenTop = meterY(zones.greenEnd);
        const yellowTop = meterY(zones.yellowEnd);
        if (yellowBottom > greenBottom) px(bx, greenBottom, meterW, yellowBottom - greenBottom, "#ffd43b");
        if (greenBottom > greenTop) px(bx, greenTop, meterW, greenBottom - greenTop, "#39dc68");
        if (greenTop > yellowTop) px(bx, yellowTop, meterW, greenTop - yellowTop, "#ffd43b");
        // The moving white tick shows the current charge rising from the bottom.
        const markerY = meterY(me.charge);
        px(bx - 2, markerY - 1, meterW + 4, 3, "#ffffff");
        px(bx - 1, markerY, meterW + 2, 1, "#273044");
      }
    }
    const hint = g.players[g.passHint];
    if (hint) {
      const [mx, my] = map(hint.x, hint.y);
      const X = Math.round(mx);
      const Y = Math.round(my - hint.z) - SH * SPRITE_PIXEL_SIZE - 2;
      px(X - 2, Y - 2, 5, 1, "#ffffff");
      px(X - 1, Y - 1, 3, 1, "#ffffff");
      px(X, Y, 1, 1, "#ffffff");
    }

    // speech bubbles
    ctx.font = `${8 * s}px ${FONT}`;
    ctx.textBaseline = "top";
    for (const p of g.players) {
      if (p.bubbleT <= 0 || !p.bubble) continue;
      const [mx, my] = map(p.x, p.y);
      const tw = Math.ceil(ctx.measureText(p.bubble).width / s);
      const w = tw + 8;
      let X = Math.round(mx) - Math.round(w / 2);
      const Y = Math.round(my - p.z) - SH * SPRITE_PIXEL_SIZE - 22;
      X = Math.max(cx + 2, Math.min(cx + viewW - w - 2, X));
      px(X + 1, Y - 1, w - 2, 16, INK);
      px(X, Y, w, 14, INK);
      px(X + 1, Y + 1, w - 2, 12, "#f4efd8");
      px(X + 2, Y, w - 4, 14, "#f4efd8");
      const tailX = Math.max(X + 4, Math.min(X + w - 8, Math.round(mx) - 2));
      px(tailX - 1, Y + 14, 6, 2, INK);
      px(tailX, Y + 14, 4, 1, "#f4efd8");
      px(tailX, Y + 16, 4, 1, INK);
      px(tailX + 1, Y + 15, 2, 1, "#f4efd8");
      px(tailX + 1, Y + 17, 2, 1, INK);
      ctx.fillStyle = INK;
      ctx.fillText(p.bubble, (X + 4 - cx) * s, (Y + 3 - cy) * s);
    }

    // Soft edge falloff frames the action while keeping the pixel-art court crisp.
    const vignette = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.2, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
    vignette.addColorStop(0, "rgba(5,8,18,0)");
    vignette.addColorStop(1, "rgba(5,8,18,0.34)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, vw, vh);

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(200,235,255,${this.flash})`;
      ctx.fillRect(0, 0, vw, vh);
    }
  }
}
