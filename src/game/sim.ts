// Pure game rules for 5v5 pixel basketball: no React, no DOM. The renderer only draws this state.

export const L = 560; // court length (x)
export const W = 300; // court width (y)
export const HOOP_X = 38; // hoop distance from the baseline
export const R3 = 138; // three-point arc radius
export const CORNER = 126; // corner three lateral offset
export const KEY_LEN = 100;
export const KEY_W = 84;
export const RIM_Z = 34;
export const HALF_LEN = 120; // seconds per half
export const SHOT_CLOCK = 20;
export const CHARGE_TIME = 0.8; // seconds for a full shot meter
export const PERFECT_Q = 0.85;
const SPEED = 98; // slightly snappier movement without making controls slippery
const PR = 7; // player radius
const DUNK_T = 0.48; // give the jump and finish a little more hang time
const DUNK_RANGE = 36;

export type Team = 0 | 1; // 0 = HOME (attacks +x), 1 = AWAY (attacks -x)
export type DiffName = "easy" | "normal" | "hard";

interface Profile {
  skill: number;
  stealRate: number;
  stealP: number;
  block: number;
  speed: number;
  think: number;
}

export const DIFFS: Record<DiffName, Profile> = {
  easy: { skill: 0.35, stealRate: 0.2, stealP: 0.08, block: 0.15, speed: 0.9, think: 0.75 },
  normal: { skill: 0.6, stealRate: 0.4, stealP: 0.14, block: 0.35, speed: 0.98, think: 0.5 },
  hard: { skill: 0.82, stealRate: 0.65, stealP: 0.2, block: 0.55, speed: 1.04, think: 0.35 },
};
const MATE: Profile = { skill: 0.62, stealRate: 0.3, stealP: 0.13, block: 0.35, speed: 1, think: 0.5 };

export interface Player {
  id: number;
  team: Team;
  role: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  fx: number;
  fy: number;
  run: number;
  stun: number;
  charge: number; // -1 when not shooting, else 0..1
  aiRel: number;
  dunk: number;
  dsx: number;
  dsy: number;
  stealCd: number;
  react: number;
  tx: number;
  ty: number;
  retarget: number;
  think: number;
  holdT: number;
  bubble: string;
  bubbleT: number;
  pts: number;
}

export interface Ball {
  state: "held" | "shot" | "pass" | "loose" | "dead";
  holder: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  dur: number;
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  arc: number;
  made: boolean;
  pts: number;
  perfect: boolean;
  shooter: number;
  assist: number;
  target: number;
  passer: number;
  mask: number;
  lastPasser: number;
  lastRecv: number;
  lastPassT: number;
  noPick: number;
  wasShot: boolean;
}

export type GameEvent =
  | {
      type: "score";
      team: Team;
      pts: number;
      name: string;
      assist: string | null;
      dunk: boolean;
      perfect: boolean;
      x: number;
      y: number;
    }
  | { type: "steal" | "block"; team: Team; name: string }
  | { type: "shot"; perfect: boolean }
  | { type: "rim" | "bounce" | "pass" | "buzzer" | "half" | "over" | "shotclock" };

export interface Input {
  mx: number;
  my: number;
  a: boolean;
  b: boolean;
}

export interface Game {
  players: Player[];
  ball: Ball;
  score: [number, number];
  half: 1 | 2;
  clock: number;
  shotClock: number;
  offense: Team;
  ctrl: number;
  passHint: number;
  phase: "play" | "dead" | "over";
  deadT: number;
  next: Team;
  events: GameEvent[];
  time: number;
  talkT: number;
  prevA: boolean;
  prevB: boolean;
  prof: Profile;
  rng: () => number;
}

export function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The hoop a team attacks. */
export function hoopOf(team: Team): { x: number; y: number } {
  return { x: team === 0 ? L - HOOP_X : HOOP_X, y: W / 2 };
}
const back = (team: Team) => (team === 0 ? -1 : 1); // direction from the attacked hoop out into the court

export function isThree(team: Team, x: number, y: number): boolean {
  const h = hoopOf(team);
  return Math.hypot(x - h.x, y - h.y) > R3 || Math.abs(y - h.y) > CORNER;
}

/** Timing windows on the 0..1 charge meter. Windows tighten with distance. */
export interface ShotTimingZones {
  greenStart: number;
  greenEnd: number;
  yellowStart: number;
  yellowEnd: number;
}
export function shotTimingZones(d: number): ShotTimingZones {
  const distance = Math.max(0, d);
  const beyondArc = distance > R3 + 30;
  const greenHalf = beyondArc ? 0 : Math.max(0.025, 0.16 - distance * 0.00072);
  const yellowHalf = beyondArc ? 0.025 : Math.max(0.035, 0.105 - distance * 0.00042);
  const center = 0.78;
  return {
    greenStart: center - greenHalf,
    greenEnd: center + greenHalf,
    yellowStart: Math.max(0, center - greenHalf - yellowHalf),
    yellowEnd: Math.min(1, center + greenHalf + yellowHalf),
  };
}

/** Kept as a useful continuous timing score for AI shot selection. */
export function timingQuality(charge: number): number {
  return 1 - Math.min(1, Math.abs(charge - 0.78) / 0.4);
}

/** Green is a make, yellow is a 30% make, and red is always a miss. */
export function shotChance(d: number, _three: boolean, charge: number, _contest: number): number {
  const zones = shotTimingZones(d);
  if (zones.greenEnd > zones.greenStart && charge >= zones.greenStart && charge <= zones.greenEnd) return 1;
  if (charge >= zones.yellowStart && charge <= zones.yellowEnd) return 0.3;
  return 0;
}

const HOME_NAMES = ["YOU", "PRINCE_K", "xDUNKERx", "LIL_MAVE", "BIGMIKE77"];
const AWAY_NAMES = ["SHADOWZ", "KOBI24", "NOSCOPE_J", "TREYBALL", "ICEMAN_9"];
const SPOTS: [number, number][] = [
  [150, 0],
  [118, -100],
  [118, 100],
  [52, -52],
  [62, 48],
];

function spot(team: Team, role: number, extra = 0): { x: number; y: number } {
  const h = hoopOf(team);
  const s = SPOTS[role] ?? [150, 0];
  return { x: h.x + back(team) * (s[0] + extra), y: h.y + s[1] };
}

const pl = (g: Game, id: number): Player => g.players[id]!;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = <T>(g: Game, arr: T[]): T => arr[Math.floor(g.rng() * arr.length)]!;

function say(p: Player, text: string, t = 1.7) {
  p.bubble = text;
  p.bubbleT = t;
}

export function newGame(seed: number, diff: DiffName): Game {
  const players: Player[] = [];
  for (let team = 0; team < 2; team++) {
    for (let role = 0; role < 5; role++) {
      players.push({
        id: team * 5 + role,
        team: team as Team,
        role,
        name: (team === 0 ? HOME_NAMES : AWAY_NAMES)[role] ?? "BOT",
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        fx: team === 0 ? 1 : -1,
        fy: 0,
        run: 0,
        stun: 0,
        charge: -1,
        aiRel: 2,
        dunk: 0,
        dsx: 0,
        dsy: 0,
        stealCd: 0,
        react: 0,
        tx: 0,
        ty: 0,
        retarget: 0,
        think: 0,
        holdT: 0,
        bubble: "",
        bubbleT: 0,
        pts: 0,
      });
    }
  }
  const g: Game = {
    players,
    ball: {
      state: "held",
      holder: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      dur: 1,
      sx: 0,
      sy: 0,
      sz: 0,
      ex: 0,
      ey: 0,
      arc: 0,
      made: false,
      pts: 2,
      perfect: false,
      shooter: -1,
      assist: -1,
      target: -1,
      passer: -1,
      mask: 0,
      lastPasser: -1,
      lastRecv: -1,
      lastPassT: -99,
      noPick: 0,
      wasShot: false,
    },
    score: [0, 0],
    half: 1,
    clock: HALF_LEN,
    shotClock: SHOT_CLOCK,
    offense: 0,
    ctrl: 0,
    passHint: -1,
    phase: "play",
    deadT: 0,
    next: 0,
    events: [],
    time: 0,
    talkT: 1,
    prevA: false,
    prevB: false,
    prof: DIFFS[diff],
    rng: mulberry(seed),
  };
  setup(g, 0);
  return g;
}

function setup(g: Game, team: Team) {
  for (const p of g.players) {
    p.vx = p.vy = p.z = p.vz = 0;
    p.charge = -1;
    p.dunk = 0;
    p.stun = 0;
    p.react = 0;
    p.stealCd = 0.6;
    p.retarget = 0.2 + g.rng() * 0.6;
    p.think = 0.4;
    p.holdT = 0;
    if (p.team === team) {
      const s = spot(team, p.role, p.role === 0 ? 230 : 120);
      p.x = s.x;
      p.y = s.y;
      p.fx = -back(team);
    } else {
      const s0 = (SPOTS[p.role] ?? [150, 0])[0];
      const h = hoopOf(team);
      p.x = h.x + back(team) * Math.max(18, s0 - 28);
      p.y = h.y + (SPOTS[p.role] ?? [0, 0])[1] * 0.85;
      p.fx = back(team);
    }
    p.fy = 0;
    p.x = clamp(p.x, 14, L - 14);
    p.tx = p.x;
    p.ty = p.y;
  }
  const b = g.ball;
  b.state = "held";
  b.holder = team * 5;
  b.vx = b.vy = b.vz = 0;
  b.lastPasser = -1;
  b.lastRecv = -1;
  b.wasShot = false;
  g.offense = team;
  g.shotClock = SHOT_CLOCK;
  g.ctrl = 0;
  g.passHint = -1;
  syncHeld(g);
}

function syncHeld(g: Game) {
  const b = g.ball;
  if (b.state !== "held") return;
  const p = pl(g, b.holder);
  if (p.charge >= 0 || p.dunk > 0) {
    b.x = p.x + p.fx * 3;
    b.y = p.y + p.fy * 3;
    b.z = p.z + 27;
  } else {
    b.x = p.x + p.fx * 7;
    b.y = p.y + p.fy * 7 + 1;
    b.z = 3 + Math.abs(Math.sin(g.time * 9 + p.id)) * 11;
  }
}

function nearestOpp(g: Game, at: { x: number; y: number }, team: Team): number {
  let m = 1e9;
  for (const o of g.players) if (o.team !== team) m = Math.min(m, dist(o, at));
  return m;
}

function give(g: Game, p: Player) {
  const b = g.ball;
  b.state = "held";
  b.holder = p.id;
  if (p.team !== g.offense) {
    g.offense = p.team;
    g.shotClock = SHOT_CLOCK;
    for (const q of g.players) {
      q.retarget = g.rng() * 0.4;
      q.charge = -1;
    }
    b.lastPasser = -1;
    b.lastRecv = -1;
  } else if (b.wasShot) {
    g.shotClock = Math.max(g.shotClock, 12);
  }
  b.wasShot = false;
  p.holdT = 0;
  p.think = 0.15 + g.rng() * 0.2;
  p.tx = p.x;
  p.ty = p.y;
  if (p.team === 0) g.ctrl = p.id;
  syncHeld(g);
}

function startShot(g: Game, p: Player, prof: Profile | null) {
  const h = hoopOf(p.team);
  const d = Math.max(1, dist(p, h));
  p.fx = (h.x - p.x) / d;
  p.fy = (h.y - p.y) / d;
  p.charge = 0;
  p.aiRel = prof ? 0.8 + (g.rng() - 0.5) * 0.9 * (1 - prof.skill) : 2;
}

function startDunk(_g: Game, p: Player) {
  p.dunk = DUNK_T;
  p.dsx = p.x;
  p.dsy = p.y;
  p.fx = -back(p.team);
  p.fy = 0;
}

function knockLoose(g: Game, x: number, y: number, z: number, team: Team) {
  const b = g.ball;
  b.state = "loose";
  b.holder = -1;
  b.x = x;
  b.y = y;
  b.z = z;
  const a = (g.rng() - 0.5) * 2.4;
  const sp = 50 + g.rng() * 70;
  b.vx = back(team) * Math.cos(a) * sp;
  b.vy = Math.sin(a) * sp;
  b.vz = 50 + g.rng() * 60;
  b.noPick = 0.25;
}

function blockedBy(g: Game, p: Player, range: number, chance: number): Player | null {
  for (const o of g.players) {
    if (o.team !== p.team && o.z > 5 && dist(o, p) < range && g.rng() < chance) return o;
  }
  return null;
}

function contestOf(g: Game, p: Player): number {
  let c = 1e9;
  for (const o of g.players) {
    if (o.team === p.team) continue;
    const d = dist(o, p) * (o.z > 4 ? 0.6 : 1);
    c = Math.min(c, d);
  }
  return c;
}

function release(g: Game, p: Player) {
  const b = g.ball;
  const charge = p.charge;
  p.charge = -1;
  p.vz = 0;
  if (b.holder !== p.id || b.state !== "held") return;
  const h = hoopOf(p.team);
  const d = dist(p, h);
  const blocker = blockedBy(g, p, 20, 0.5);
  if (blocker) {
    g.events.push({ type: "block", team: blocker.team, name: blocker.name });
    knockLoose(g, p.x, p.y, p.z + 26, p.team);
    return;
  }
  const three = isThree(p.team, p.x, p.y);
  b.made = g.rng() < shotChance(d, three, charge, contestOf(g, p));
  b.pts = three ? 3 : 2;
  b.perfect = shotTimingZones(d).greenEnd > shotTimingZones(d).greenStart && charge >= shotTimingZones(d).greenStart && charge <= shotTimingZones(d).greenEnd;
  b.state = "shot";
  b.holder = -1;
  b.shooter = p.id;
  b.assist = b.lastRecv === p.id && g.time - b.lastPassT < 6 ? b.lastPasser : -1;
  b.sx = p.x;
  b.sy = p.y;
  b.sz = p.z + 26;
  b.ex = h.x + (b.made ? 0 : (g.rng() - 0.5) * 9);
  b.ey = h.y + (b.made ? 0 : (g.rng() - 0.5) * 9);
  b.t = 0;
  b.dur = 0.48 + d / 300;
  b.arc = 38 + d * 0.2;
  g.events.push({ type: "shot", perfect: b.perfect });
}

function scored(g: Game, p: Player, pts: number, dunk: boolean, perfect: boolean) {
  const b = g.ball;
  const h = hoopOf(p.team);
  g.score[p.team] += pts;
  p.pts += pts;
  const a = b.assist >= 0 && !dunk ? pl(g, b.assist) : null;
  const viaPass = dunk && b.lastRecv === p.id && g.time - b.lastPassT < 6 && b.lastPasser >= 0;
  const assist = a ? a.name : viaPass ? pl(g, b.lastPasser).name : null;
  g.events.push({ type: "score", team: p.team, pts, name: p.name, assist, dunk, perfect, x: h.x, y: h.y });
  b.state = "dead";
  b.holder = -1;
  b.x = h.x;
  b.y = h.y;
  b.z = RIM_Z - 6;
  b.vx = b.vy = 0;
  b.vz = -30;
  g.phase = "dead";
  g.deadT = 1.8;
  g.next = (1 - p.team) as Team;
  if (g.rng() < 0.6) say(p, pick(g, dunk ? ["BOOM!!", "ez", "too easy"] : pts === 3 ? ["splash!!", "cash", "ez"] : ["lets go!!", "ez", "bucket"]));
  const victim = pl(g, g.next * 5 + Math.floor(g.rng() * 5));
  if (g.rng() < 0.6) say(victim, pick(g, ["help!!", "nooo", "bruh", "defense!!"]));
}

function missed(g: Game, team: Team) {
  const b = g.ball;
  const h = hoopOf(team);
  g.events.push({ type: "rim" });
  knockLoose(g, h.x, h.y, RIM_Z, team);
  b.vz = 60 + g.rng() * 70;
  b.noPick = 0.3;
  b.wasShot = true;
}

function trySteal(g: Game, p: Player, chance: number) {
  if (p.stealCd > 0) return;
  p.stealCd = 0.8;
  const b = g.ball;
  if (b.state !== "held") return;
  const h = pl(g, b.holder);
  if (h.team === p.team) return;
  const d = Math.max(1, dist(p, h));
  p.vx += ((h.x - p.x) / d) * 60;
  p.vy += ((h.y - p.y) / d) * 60;
  if (d < 19 && h.dunk <= 0 && h.holdT > 0.4 && g.rng() < chance) {
    g.events.push({ type: "steal", team: p.team, name: p.name });
    h.stun = 0.6;
    h.charge = -1;
    say(h, "hey!!", 1.2);
    give(g, p);
  } else {
    p.stun = 0.22;
  }
}

function pass(g: Game, p: Player, t: Player) {
  const b = g.ball;
  b.state = "pass";
  b.holder = -1;
  b.x = p.x;
  b.y = p.y;
  b.z = 15;
  b.sx = p.x;
  b.sy = p.y;
  b.target = t.id;
  b.passer = p.id;
  b.mask = 0;
  p.charge = -1;
  const d = Math.max(1, dist(p, t));
  p.fx = (t.x - p.x) / d;
  p.fy = (t.y - p.y) / d;
  if (p.team === 0) g.ctrl = t.id;
  g.events.push({ type: "pass" });
}

function segDist(o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / l2, 0, 1);
  return Math.hypot(o.x - (a.x + dx * t), o.y - (a.y + dy * t));
}

function laneClear(g: Game, a: Player, t: Player): boolean {
  for (const o of g.players) if (o.team !== a.team && segDist(o, a, t) < 13) return false;
  return true;
}

function pickPassTarget(g: Game, p: Player, mx: number, my: number): Player {
  const h = hoopOf(p.team);
  const len = Math.hypot(mx, my);
  let best: Player | null = null;
  let bv = -1e9;
  if (len > 0.3) {
    for (const t of g.players) {
      if (t.team !== p.team || t === p) continue;
      const d = Math.max(1, dist(p, t));
      const cos = ((t.x - p.x) * mx + (t.y - p.y) * my) / (d * len);
      const v = cos - d / 1500;
      if (cos > 0.25 && v > bv) {
        bv = v;
        best = t;
      }
    }
  }
  if (best) return best;
  for (const t of g.players) {
    if (t.team !== p.team || t === p) continue;
    const v = Math.min(60, nearestOpp(g, t, t.team)) - dist(t, h) * 0.2 - dist(p, t) * 0.1;
    if (v > bv) {
      bv = v;
      best = t;
    }
  }
  return best ?? p;
}

function toward(p: Player, tx: number, ty: number): [number, number] {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2.5) return [0, 0];
  const s = Math.min(1, d / 12);
  return [(dx / d) * s, (dy / d) * s];
}

function rankBy(g: Game, p: Player, at: { x: number; y: number }): number {
  const d = dist(p, at);
  let r = 0;
  for (const t of g.players) if (t.team === p.team && t !== p && dist(t, at) < d) r++;
  return r;
}

function offBall(g: Game, p: Player, dt: number) {
  p.retarget -= dt;
  if (p.retarget > 0) return;
  p.retarget = 1.2 + g.rng() * 2.2;
  const h = hoopOf(p.team);
  if (p.role !== 0 && g.rng() < 0.18) {
    p.tx = h.x + back(p.team) * (26 + g.rng() * 22);
    p.ty = h.y + (g.rng() - 0.5) * 70;
  } else {
    const s = spot(p.team, p.role);
    p.tx = s.x + (g.rng() - 0.5) * 44;
    p.ty = s.y + (g.rng() - 0.5) * 44;
  }
  p.tx = clamp(p.tx, 12, L - 12);
  p.ty = clamp(p.ty, 12, W - 12);
}

function defTarget(g: Game, p: Player, holder: Player | null): [number, number] {
  let man = pl(g, (1 - p.team) * 5 + p.role);
  const hoop = hoopOf(man.team);
  if (holder && holder !== man && p.role >= 3 && dist(holder, hoop) < 75 && dist(p, holder) < 70) {
    const own = pl(g, p.team * 5 + holder.role);
    if (dist(own, hoop) > dist(holder, hoop) + 5) man = holder;
  }
  const d = Math.max(1, dist(man, hoop));
  const hasBall = holder === man;
  const gap = hasBall ? 15 : Math.min(34, d * 0.4);
  let tx = man.x + ((hoop.x - man.x) / d) * gap;
  let ty = man.y + ((hoop.y - man.y) / d) * gap;
  if (!hasBall) {
    tx += (g.ball.x - tx) * 0.15;
    ty += (g.ball.y - ty) * 0.15;
  }
  return [tx, ty];
}

function defActions(g: Game, p: Player, holder: Player, dt: number, prof: Profile) {
  if (dist(p, holder) > 19 || p.react > 0) return;
  if (holder.charge >= 0.25 || holder.dunk > 0) {
    p.react = 0.6;
    if (p.z === 0 && g.rng() < prof.block) p.vz = 150;
  } else if (p.stealCd <= 0 && g.rng() < prof.stealRate * dt) {
    trySteal(g, p, prof.stealP);
  }
}

function aiHolder(g: Game, p: Player, dt: number, prof: Profile): [number, number] {
  const h = hoopOf(p.team);
  const d = Math.max(1, dist(p, h));
  p.think -= dt;
  if (p.think <= 0) {
    p.think = prof.think * (0.6 + g.rng() * 0.8);
    const open = nearestOpp(g, p, p.team);
    const urgent = g.shotClock < 3 || g.clock < 2.5;
    const three = isThree(p.team, p.x, p.y);
    if (d < DUNK_RANGE - 2 && (open > 9 || g.rng() < 0.5)) {
      startDunk(g, p);
      return [0, 0];
    }
    if (d < 70 && open > 15 && g.rng() < 0.6) {
      startShot(g, p, prof);
      return [0, 0];
    }
    if (d < 165 && open > 30 && g.rng() < (three ? 0.5 : 0.3)) {
      startShot(g, p, prof);
      return [0, 0];
    }
    if (urgent) {
      startShot(g, p, prof);
      return [0, 0];
    }
    if (p.holdT > 0.5) {
      const mine = Math.min(60, open) * 0.8 - d * 0.25 + 8;
      let best: Player | null = null;
      let bv = mine;
      for (const t of g.players) {
        if (t.team !== p.team || t === p || !laneClear(g, p, t)) continue;
        const v = Math.min(60, nearestOpp(g, t, t.team)) * 0.8 - dist(t, h) * 0.25;
        if (v > bv) {
          bv = v;
          best = t;
        }
      }
      if (best && g.rng() < 0.65) {
        pass(g, p, best);
        return [0, 0];
      }
    }
    const ux = (h.x - p.x) / d;
    const uy = (h.y - p.y) / d;
    const lat = (g.rng() - 0.5) * (d > 60 ? 90 : 30);
    const stepLen = Math.min(Math.max(0, d - 18), 70);
    p.tx = clamp(p.x + ux * stepLen - uy * lat, 10, L - 10);
    p.ty = clamp(p.y + uy * stepLen + ux * lat, 10, W - 10);
  }
  return toward(p, p.tx, p.ty);
}

function ai(g: Game, p: Player, dt: number, prof: Profile): [number, number] {
  const b = g.ball;
  if (b.state === "held") {
    const holder = pl(g, b.holder);
    if (holder === p) return aiHolder(g, p, dt, prof);
    if (holder.team === p.team) {
      offBall(g, p, dt);
      return toward(p, p.tx, p.ty);
    }
    defActions(g, p, holder, dt, prof);
    const [tx, ty] = defTarget(g, p, holder);
    return toward(p, tx, ty);
  }
  if (b.state === "pass") {
    if (b.target === p.id) return [0, 0];
    if (p.team === g.offense) {
      offBall(g, p, dt);
      return toward(p, p.tx, p.ty);
    }
    const [tx, ty] = defTarget(g, p, null);
    return toward(p, tx, ty);
  }
  if (b.state === "shot") {
    const h = hoopOf(g.offense);
    const r = rankBy(g, p, h);
    if (r < 2) {
      const side = (r === 0 ? -1 : 1) * (p.team === g.offense ? 1 : -1);
      return toward(p, h.x + back(g.offense) * (14 + r * 10), h.y + side * 12);
    }
    if (p.team === g.offense) {
      const s = spot(p.team, p.role, 40);
      return toward(p, s.x, s.y);
    }
    const [tx, ty] = defTarget(g, p, null);
    return toward(p, tx, ty);
  }
  // loose ball
  const r = rankBy(g, p, b);
  if (r < 2) {
    if (dist(p, b) < 12 && b.z > 14 && p.z === 0 && g.rng() < 0.1) p.vz = 150;
    return toward(p, b.x + b.vx * 0.2, b.y + b.vy * 0.2);
  }
  if (p.team === g.offense) {
    offBall(g, p, dt);
    return toward(p, p.tx, p.ty);
  }
  const [tx, ty] = defTarget(g, p, null);
  return toward(p, tx, ty);
}

function updateDunk(g: Game, p: Player, dt: number) {
  const h = hoopOf(p.team);
  p.dunk -= dt;
  const u = clamp(1 - p.dunk / DUNK_T, 0, 1);
  const tx = h.x + back(p.team) * 7;
  p.x = p.dsx + (tx - p.dsx) * u;
  p.y = p.dsy + (h.y - p.dsy) * u;
  p.z = (RIM_Z - 12) * Math.sin((u * Math.PI) / 2);
  p.vx = p.vy = 0;
  if (p.dunk > 0) return;
  p.dunk = 0;
  p.vz = 0;
  const b = g.ball;
  if (b.state !== "held" || b.holder !== p.id) return;
  const blocker = blockedBy(g, p, 18, 0.3);
  if (blocker) {
    g.events.push({ type: "block", team: blocker.team, name: blocker.name });
    knockLoose(g, p.x, p.y, p.z + 26, p.team);
    return;
  }
  const c = contestOf(g, p);
  const chance = 0.95 * (c >= 14 ? 1 : 0.75 + (0.25 * c) / 14);
  b.assist = -1;
  if (g.rng() < chance) scored(g, p, 2, true, false);
  else missed(g, p.team);
}

function endPeriod(g: Game) {
  g.events.push({ type: "buzzer" });
  const b = g.ball;
  if (b.state === "held" || b.state === "pass") {
    b.state = "dead";
    b.holder = -1;
    b.vx = b.vy = 0;
    b.vz = 0;
  } else b.state = "dead";
  for (const p of g.players) {
    p.charge = -1;
    p.dunk = 0;
  }
  if (g.half === 1) {
    g.half = 2;
    g.clock = HALF_LEN;
    g.phase = "dead";
    g.deadT = 2.6;
    g.next = 1;
    g.events.push({ type: "half" });
  } else {
    g.phase = "over";
    g.events.push({ type: "over" });
  }
}

function ballPhysics(g: Game, dt: number) {
  const b = g.ball;
  b.vz -= 500 * dt;
  b.z += b.vz * dt;
  if (b.z < 0) {
    b.z = 0;
    if (b.vz < -40) g.events.push({ type: "bounce" });
    b.vz = -b.vz * 0.6;
    if (Math.abs(b.vz) < 25) b.vz = 0;
    b.vx *= 0.8;
    b.vy *= 0.8;
  }
  if (b.z === 0 && b.vz === 0) {
    const k = Math.exp(-1.5 * dt);
    b.vx *= k;
    b.vy *= k;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < 4) {
    b.x = 4;
    b.vx = Math.abs(b.vx);
  } else if (b.x > L - 4) {
    b.x = L - 4;
    b.vx = -Math.abs(b.vx);
  }
  if (b.y < 4) {
    b.y = 4;
    b.vy = Math.abs(b.vy);
  } else if (b.y > W - 4) {
    b.y = W - 4;
    b.vy = -Math.abs(b.vy);
  }
}

function settle(p: Player, dt: number) {
  if (p.z > 0 || p.vz > 0) {
    p.vz -= 620 * dt;
    p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0;
      p.vz = 0;
    }
  }
}

/** Advance the game. A null input lets a bot play the home player too. */
export function step(g: Game, dt: number, input: Input | null) {
  g.time += dt;
  const b = g.ball;
  const A = !!input?.a;
  const B = !!input?.b;
  const aDown = A && !g.prevA;
  const aUp = !A && g.prevA;
  const bDown = B && !g.prevB;
  g.prevA = A;
  g.prevB = B;
  for (const p of g.players) if (p.bubbleT > 0) p.bubbleT -= dt;
  if (g.phase === "over") return;

  if (g.phase === "dead") {
    g.deadT -= dt;
    if (b.state === "dead" || b.state === "loose") ballPhysics(g, dt);
    for (const p of g.players) {
      const k = Math.exp(-8 * dt);
      p.vx *= k;
      p.vy *= k;
      p.dunk = 0;
      p.charge = -1;
      settle(p, dt);
    }
    if (g.deadT <= 0) {
      setup(g, g.next);
      g.phase = "play";
    }
    return;
  }

  g.clock = Math.max(0, g.clock - dt);
  if (b.state === "held" || b.state === "pass") {
    g.shotClock -= dt;
    if (g.shotClock <= 0) {
      g.events.push({ type: "shotclock" });
      b.state = "dead";
      b.holder = -1;
      b.vx = b.vy = b.vz = 0;
      g.phase = "dead";
      g.deadT = 1.4;
      g.next = (1 - g.offense) as Team;
      return;
    }
  }
  if (g.clock <= 0 && b.state !== "shot") {
    endPeriod(g);
    return;
  }

  for (const p of g.players) {
    p.stealCd = Math.max(0, p.stealCd - dt);
    p.react = Math.max(0, p.react - dt);
    if (b.state === "held" && b.holder === p.id) p.holdT += dt;
    const prof = p.team === 1 ? g.prof : MATE;
    const user = input !== null && p.id === g.ctrl;
    let mx = 0;
    let my = 0;
    if (p.stun > 0) {
      p.stun -= dt;
    } else if (p.dunk > 0) {
      updateDunk(g, p, dt);
      if (g.phase !== "play") return;
      continue;
    } else if (p.charge >= 0) {
      p.charge += dt / CHARGE_TIME;
      p.z = 12 * Math.sin(Math.PI * Math.min(1, p.charge));
      if ((user ? aUp : p.charge >= p.aiRel) || p.charge >= 1) release(g, p);
    } else if (user && input) {
      mx = input.mx;
      my = input.my;
      const holder = b.state === "held" ? pl(g, b.holder) : null;
      if (holder === p) {
        if (aDown) {
          if (dist(p, hoopOf(0)) < DUNK_RANGE) startDunk(g, p);
          else startShot(g, p, null);
          mx = my = 0;
        } else if (bDown) {
          pass(g, p, pickPassTarget(g, p, mx, my));
        }
      } else {
        if (aDown) {
          if (holder && holder.team !== p.team && holder.charge < 0 && holder.dunk <= 0) trySteal(g, p, 0.3);
          else if (p.z === 0) p.vz = 150;
        }
        if (bDown && b.state !== "pass") {
          const mates = g.players.filter((t) => t.team === 0).sort((m, n) => dist(m, b) - dist(n, b));
          const first = mates[0];
          const second = mates[1];
          if (first && second) g.ctrl = first.id === g.ctrl ? second.id : first.id;
        }
      }
    } else {
      [mx, my] = ai(g, p, dt, prof);
    }
    const sp = SPEED * prof.speed * (b.state === "held" && b.holder === p.id ? 0.92 : 1);
    const k = Math.min(1, 10 * dt);
    p.vx += (mx * sp - p.vx) * k;
    p.vy += (my * sp - p.vy) * k;
    const ml = Math.hypot(mx, my);
    if (ml > 0.2 && p.charge < 0) {
      p.fx = mx / ml;
      p.fy = my / ml;
    }
    if (p.charge < 0) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      settle(p, dt);
    }
    p.run += Math.hypot(p.vx, p.vy) * dt * 0.11;
  }

  // keep players apart and on the court
  for (let i = 0; i < g.players.length; i++) {
    const a = pl(g, i);
    for (let j = i + 1; j < g.players.length; j++) {
      const c = pl(g, j);
      if (a.dunk > 0 || c.dunk > 0) continue;
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const min = PR * 1.7;
      if (d < min) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        c.x += (dx / d) * push;
        c.y += (dy / d) * push;
      }
    }
  }
  for (const p of g.players) {
    p.x = clamp(p.x, 6, L - 6);
    p.y = clamp(p.y, 6, W - 6);
  }

  // ball
  if (b.state === "held") {
    syncHeld(g);
  } else if (b.state === "shot") {
    b.t += dt;
    const u = Math.min(1, b.t / b.dur);
    b.x = b.sx + (b.ex - b.sx) * u;
    b.y = b.sy + (b.ey - b.sy) * u;
    b.z = b.sz + (RIM_Z - b.sz) * u + b.arc * 4 * u * (1 - u);
    if (u >= 1) {
      const s = pl(g, b.shooter);
      if (b.made) scored(g, s, b.pts, false, b.perfect);
      else missed(g, s.team);
    }
  } else if (b.state === "pass") {
    const t = pl(g, b.target);
    const d = dist(b, t);
    const mv = 390 * dt;
    if (d <= Math.max(9, mv)) {
      b.lastPasser = b.passer;
      b.lastRecv = t.id;
      b.lastPassT = g.time;
      give(g, t);
    } else {
      b.x += ((t.x - b.x) / d) * mv;
      b.y += ((t.y - b.y) / d) * mv;
      if (Math.hypot(b.x - b.sx, b.y - b.sy) > 20) {
        for (const o of g.players) {
          if (o.team === t.team || o.stun > 0 || b.mask & (1 << o.id) || dist(o, b) > 9) continue;
          b.mask |= 1 << o.id;
          const isUser = input !== null && o.id === g.ctrl;
          if (g.rng() < (isUser ? 0.65 : 0.4)) {
            g.events.push({ type: "steal", team: o.team, name: o.name });
            give(g, o);
            break;
          }
        }
      }
    }
  } else if (b.state === "loose") {
    b.noPick -= dt;
    ballPhysics(g, dt);
    if (b.noPick <= 0) {
      let best: Player | null = null;
      let bd = 10;
      for (const p of g.players) {
        const d = dist(p, b);
        if (p.stun <= 0 && d < bd && b.z < p.z + 20) {
          bd = d;
          best = p;
        }
      }
      if (best) give(g, best);
    }
  }

  // who the pass button would find, and teammates calling for the ball
  g.passHint = -1;
  if (input && b.state === "held" && b.holder === g.ctrl) {
    g.passHint = pickPassTarget(g, pl(g, g.ctrl), input.mx, input.my).id;
  }
  g.talkT -= dt;
  if (g.talkT <= 0) {
    g.talkT = 0.6;
    if (b.state === "held") {
      const holder = pl(g, b.holder);
      if (holder.holdT > 2) {
        const h = hoopOf(holder.team);
        for (const m of g.players) {
          if (m.team !== holder.team || m === holder || m.bubbleT > 0) continue;
          const d = dist(m, h);
          if (d < 170 && nearestOpp(g, m, m.team) > 36 && g.rng() < 0.1) {
            say(m, d < 55 ? "OOP!!" : pick(g, ["pass!!", "open!!", "here!!", "me!!"]));
            break;
          }
        }
      }
    }
  }
}
