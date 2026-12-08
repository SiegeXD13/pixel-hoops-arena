import { useCallback, useEffect, useRef, useState } from "react";

import { initAudio, sfx } from "@/game/audio";
import { Renderer } from "@/game/render";
import { hoopOf, newGame, step, type DiffName, type Game, type GameEvent, type Input } from "@/game/sim";
import { drawTitleArt } from "@/game/sprites";

const STEP = 1 / 60;
const JOY_R = 46;

interface Hud {
  home: number;
  away: number;
  clock: number;
  shot: number;
  half: number;
  offense: number;
  a: string;
  b: string;
}

interface Banner {
  id: number;
  title: string;
  sub: string;
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

function labels(g: Game): [string, string] {
  const b = g.ball;
  const holder = b.state === "held" ? g.players[b.holder] : undefined;
  const me = g.players[g.ctrl];
  if (holder && me && holder.id === me.id) {
    const h = hoopOf(0);
    return [Math.hypot(me.x - h.x, me.y - h.y) < 32 ? "DUNK" : "SHOOT", "PASS"];
  }
  if (holder && holder.team === 1) return [holder.charge >= 0 || holder.dunk > 0 ? "BLOCK" : "STEAL", "SWITCH"];
  return ["JUMP", "SWITCH"];
}

function Jersey({ away }: { away?: boolean }) {
  return (
    <svg viewBox="0 0 8 8" className="h-6 w-6 shrink-0 sm:h-8 sm:w-8" shapeRendering="crispEdges" aria-hidden="true">
      <path
        d="M1 0h2v1h2V0h2v2h1v6H0V2h1z"
        className={away ? "fill-away" : "fill-home"}
        stroke="var(--ink)"
        strokeWidth="0.6"
      />
    </svg>
  );
}

function TitleArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawTitleArt(ref.current);
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pixelated absolute inset-0 h-full w-full object-cover object-[50%_35%]"
    />
  );
}

export function PixelBasketball() {
  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [gameId, setGameId] = useState(0);
  const [diff, setDiff] = useState<DiffName>("normal");
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState<{ home: number; away: number; pts: number } | null>(null);
  const [hud, setHud] = useState<Hud>({ home: 0, away: 0, clock: 120, shot: 20, half: 1, offense: 0, a: "SHOOT", b: "PASS" });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [touch, setTouch] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const pausedRef = useRef(false);
  const keys = useRef(new Set<string>());
  const pad = useRef({ a: false, b: false, jx: 0, jy: 0, id: -1, ox: 0, oy: 0 });
  const joyBase = useRef<HTMLDivElement>(null);
  const joyKnob = useRef<HTMLDivElement>(null);
  const bannerId = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const showBanner = useCallback((title: string, sub: string, delay = 0) => {
    const fire = () => {
      const id = ++bannerId.current;
      setBanner({ id, title, sub });
      timers.current.push(window.setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 1700));
    };
    if (delay) timers.current.push(window.setTimeout(fire, delay));
    else fire();
  }, []);

  const start = useCallback(() => {
    initAudio();
    gameRef.current = newGame((Date.now() % 100000) + 1, diff);
    setOver(null);
    setPaused(false);
    setBanner(null);
    setScreen("game");
    setGameId((n) => n + 1);
  }, [diff]);

  const quit = useCallback(() => {
    gameRef.current = null;
    setPaused(false);
    setOver(null);
    setScreen("menu");
  }, []);

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        if (gameRef.current && gameRef.current.phase !== "over") setPaused((p) => !p);
        return;
      }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code) && gameRef.current) e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // game loop
  useEffect(() => {
    if (screen !== "game") return;
    const canvas = canvasRef.current;
    const g = gameRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !g || !ctx) return;
    const renderer = new Renderer(g);
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let sig = "";
    let vertical = false;
    let scale = 2;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      vertical = h > w;
      scale = Math.max(1, Math.round((Math.min(w, h) / 250) * 2) / 2) * dpr;
    };
    resize();
    window.addEventListener("resize", resize);

    const readInput = (): Input => {
      const k = keys.current;
      const p = pad.current;
      let sx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
      let sy = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
      const len = Math.hypot(sx, sy);
      if (len > 0) {
        sx /= len;
        sy /= len;
      } else {
        sx = p.jx;
        sy = p.jy;
      }
      return {
        mx: vertical ? -sy : sx,
        my: vertical ? sx : sy,
        a: p.a || k.has("Space") || k.has("KeyJ"),
        b: p.b || k.has("KeyK") || k.has("KeyE") || k.has("ShiftLeft"),
      };
    };

    const handle = (e: GameEvent) => {
      renderer.onEvent(e);
      switch (e.type) {
        case "score":
          if (e.dunk) sfx.thunder();
          else sfx.swish();
          sfx.score();
          showBanner(e.dunk ? "DUNK!" : e.pts === 3 ? "3 POINTER!" : e.perfect ? "PERFECT!" : "BUCKET!", e.name);
          if (e.assist) showBanner("ASSIST!", e.assist, 1100);
          break;
        case "steal":
          sfx.steal();
          showBanner("STEAL!", e.name);
          break;
        case "block":
          sfx.block();
          showBanner("BLOCKED!", e.name);
          break;
        case "shot":
          sfx.shot();
          break;
        case "rim":
          sfx.rim();
          break;
        case "bounce":
          sfx.bounce();
          break;
        case "pass":
          sfx.pass();
          break;
        case "buzzer":
          sfx.buzzer();
          break;
        case "shotclock":
          sfx.buzzer();
          showBanner("SHOT CLOCK!", g.offense === 0 ? "AWAY BALL" : "HOME BALL");
          break;
        case "half":
          showBanner("HALFTIME", `${g.score[0]} - ${g.score[1]}`);
          break;
        case "over":
          setOver({ home: g.score[0], away: g.score[1], pts: g.players[0]?.pts ?? 0 });
          break;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        acc += dt;
        const input = readInput();
        while (acc >= STEP) {
          step(g, STEP, input);
          acc -= STEP;
        }
        for (const e of g.events) handle(e);
        g.events.length = 0;
      }
      renderer.draw(ctx, g, canvas.width, canvas.height, scale, vertical, pausedRef.current ? 0 : dt);
      const [a, b] = labels(g);
      const next = `${g.score[0]}|${g.score[1]}|${Math.ceil(g.clock)}|${Math.ceil(g.shotClock)}|${g.half}|${g.offense}|${a}|${b}`;
      if (next !== sig) {
        sig = next;
        setHud({
          home: g.score[0],
          away: g.score[1],
          clock: Math.ceil(g.clock),
          shot: Math.max(0, Math.ceil(g.shotClock)),
          half: g.half,
          offense: g.offense,
          a,
          b,
        });
      }
      wrapRef.current?.setAttribute("data-scene-ready", "true");
    };
    raf = requestAnimationFrame(frame);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)["__game"] = {
        g,
        sim: (seconds: number) => {
          for (let i = 0; i < seconds * 60; i++) step(g, STEP, null);
        },
      };
    }
    const pending = timers.current;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      pending.forEach((t) => window.clearTimeout(t));
      pending.length = 0;
    };
  }, [screen, gameId, showBanner]);

  // touch joystick
  const joyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pad.current;
    if (p.id !== -1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    p.id = e.pointerId;
    p.ox = e.clientX;
    p.oy = e.clientY;
    if (joyBase.current) {
      joyBase.current.style.opacity = "1";
      joyBase.current.style.left = `${e.clientX - JOY_R}px`;
      joyBase.current.style.top = `${e.clientY - JOY_R}px`;
    }
  };
  const joyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pad.current;
    if (e.pointerId !== p.id) return;
    let dx = e.clientX - p.ox;
    let dy = e.clientY - p.oy;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) {
      dx = (dx / d) * JOY_R;
      dy = (dy / d) * JOY_R;
    }
    p.jx = d < 6 ? 0 : dx / JOY_R;
    p.jy = d < 6 ? 0 : dy / JOY_R;
    if (joyKnob.current) joyKnob.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const joyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pad.current;
    if (e.pointerId !== p.id) return;
    p.id = -1;
    p.jx = 0;
    p.jy = 0;
    if (joyBase.current) joyBase.current.style.opacity = "0";
    if (joyKnob.current) joyKnob.current.style.transform = "translate(0px, 0px)";
  };
  const hold = (key: "a" | "b") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset["down"] = "true";
      pad.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.dataset["down"] = "false";
      pad.current[key] = false;
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.dataset["down"] = "false";
      pad.current[key] = false;
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  if (screen === "menu") {
    return (
      <main className="fixed inset-0 flex select-none flex-col items-center justify-end overflow-hidden bg-background font-pixel">
        <TitleArt />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ink via-ink/70 to-transparent" />
        <div className="relative flex w-full max-w-md flex-col items-center gap-5 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <h1 className="text-center leading-[1.35]">
            <span data-text="PIXEL" className="pixel-title block text-4xl sm:text-5xl">
              PIXEL
            </span>
            <span data-text="BASKETBALL" className="pixel-title mt-1 block text-[1.6rem] sm:text-4xl">
              BASKETBALL
            </span>
          </h1>
          <p className="text-center text-[10px] leading-relaxed tracking-widest text-gold">5 V 5 STREETBALL · TAKE THE COURT</p>
          <div className="flex w-full flex-col items-center gap-2">
            <span className="text-[9px] text-muted-foreground">BOT DIFFICULTY</span>
            <div className="grid w-full grid-cols-3 gap-2">
              {(["easy", "normal", "hard"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={diff === d}
                  onClick={() => setDiff(d)}
                  className={`pixel-btn py-3 text-[10px] uppercase ${
                    diff === d ? "bg-gold text-ink" : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <p className="text-center text-[8px] leading-relaxed text-cream/75">{diff === "easy" ? "CHILL RUN · MORE ROOM TO SHOOT" : diff === "hard" ? "PRO LEVEL · TIGHT DEFENCE" : "BALANCED MATCH · BRING YOUR BEST"}</p>
          <button type="button" onClick={start} className="pixel-btn menu-play w-full bg-primary py-4 text-lg text-primary-foreground">
            PLAY
          </button>
          <p className="hidden text-center text-[9px] leading-loose text-muted-foreground sm:block">
            WASD / ARROWS MOVE · SPACE SHOOT (HOLD, RELEASE ON GREEN) / STEAL · E PASS / SWITCH
          </p>
          <p className="text-center text-[9px] leading-loose text-muted-foreground sm:hidden">
            DRAG LEFT SIDE TO MOVE · HOLD SHOOT, LET GO ON GREEN
          </p>
        </div>
      </main>
    );
  }

  return (
    <main ref={wrapRef} className="fixed inset-0 touch-none select-none overflow-hidden bg-background font-pixel">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Basketball court" />

      {/* scoreboard */}
      <div className="pointer-events-none absolute inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] flex flex-col items-center">
        <div className="flex items-center gap-1 rounded-md bg-ink p-1" data-testid="scoreboard">
          <Jersey />
          <div className="flex h-8 items-center gap-2 bg-home px-2 text-[9px] text-cream sm:h-10 sm:px-3 sm:text-xs">
            <span>HOME</span>
            {hud.offense === 0 && <span className="h-2 w-2 rounded-full bg-primary ring-1 ring-ink" />}
            <span className="text-sm text-gold sm:text-xl" data-testid="home-score">
              {hud.home}
            </span>
          </div>
          <div className="flex h-8 w-16 flex-col items-center justify-center bg-navy text-cream sm:h-10 sm:w-20">
            <span className="text-[6px] text-muted-foreground sm:text-[7px]">{hud.half === 1 ? "1ST" : "2ND"}</span>
            <span className="text-[11px] sm:text-sm" data-testid="clock">
              {fmt(hud.clock)}
            </span>
          </div>
          <div className="flex h-8 items-center gap-2 bg-away px-2 text-[9px] text-cream sm:h-10 sm:px-3 sm:text-xs">
            <span className="text-sm sm:text-xl" data-testid="away-score">
              {hud.away}
            </span>
            {hud.offense === 1 && <span className="h-2 w-2 rounded-full bg-primary ring-1 ring-ink" />}
            <span>AWAY</span>
          </div>
          <Jersey away />
        </div>
        <div className="mt-1 flex flex-col items-center gap-1 rounded-b-md bg-ink px-2 pb-2 pt-1">
          <span className={`text-[7px] ${hud.shot <= 5 ? "text-home" : "text-gold"}`}>SHOT CLOCK · {hud.shot}</span>
          <div className="h-1 w-20 overflow-hidden bg-secondary"><div className={`h-full ${hud.shot <= 5 ? "bg-home" : "bg-gold"}`} style={{ width: `${(hud.shot / 20) * 100}%` }} /></div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused(true)}
        aria-label="Pause"
        className="pixel-btn absolute right-2 top-[max(0.5rem,env(safe-area-inset-top))] bg-secondary px-2 py-2 text-[10px] text-secondary-foreground"
      >
        II
      </button>

      {/* event banner */}
      {banner && (
        <div key={banner.id} className="banner-anim pointer-events-none absolute inset-x-0 top-[17%] flex flex-col items-center gap-2">
          <div className="banner px-6 py-2 sm:px-10 sm:py-3">
            <span
              data-text={banner.title}
              className="pixel-title block whitespace-nowrap text-xl italic sm:text-4xl"
              data-testid="banner"
            >
              {banner.title}
            </span>
          </div>
          <span className="rounded-sm border-2 border-ink bg-navy px-3 py-1 text-[9px] text-cream sm:text-xs">{banner.sub}</span>
        </div>
      )}

      {/* controls */}
      {touch ? (
        <>
          <div
            className="absolute bottom-0 left-0 top-20 w-[55%]"
            onPointerDown={joyDown}
            onPointerMove={joyMove}
            onPointerUp={joyUp}
            onPointerCancel={joyUp}
          />
          <div
            ref={joyBase}
            className="pointer-events-none fixed h-[92px] w-[92px] rounded-full border-4 border-ink bg-cream/20 opacity-0"
          >
            <div ref={joyKnob} className="absolute left-[22px] top-[22px] h-10 w-10 rounded-full border-4 border-ink bg-cream/80" />
          </div>
        </>
      ) : (
        <p className="pointer-events-none absolute bottom-3 left-3 text-[8px] leading-loose text-muted-foreground">
          WASD MOVE · SPACE {hud.a} · E {hud.b} · ESC PAUSE
        </p>
      )}
      <div className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 flex items-end gap-3">
        <button
          type="button"
          {...hold("b")}
          className="pixel-btn h-16 w-16 rounded-full bg-away text-[8px] text-cream sm:h-20 sm:w-20 sm:text-[10px]"
          data-testid="btn-b"
        >
          {hud.b}
        </button>
        <button
          type="button"
          {...hold("a")}
          className="pixel-btn mb-8 h-20 w-20 rounded-full bg-primary text-[10px] text-primary-foreground sm:h-24 sm:w-24 sm:text-xs"
          data-testid="btn-a"
        >
          {hud.a}
        </button>
      </div>

      {paused && !over && (
        <div className="absolute inset-0 flex items-center justify-center bg-ink/70 p-6">
          <div className="pixel-panel flex w-full max-w-xs flex-col gap-4 bg-navy p-6 text-center">
            <h2 className="text-lg text-gold">PAUSED</h2>
            <button type="button" onClick={() => setPaused(false)} className="pixel-btn bg-primary py-3 text-xs text-primary-foreground">
              RESUME
            </button>
            <button type="button" onClick={quit} className="pixel-btn bg-secondary py-3 text-xs text-secondary-foreground">
              QUIT
            </button>
          </div>
        </div>
      )}

      {over && (
        <div className="absolute inset-0 flex items-center justify-center bg-ink/75 p-6">
          <div className="pixel-panel flex w-full max-w-xs flex-col gap-4 bg-navy p-6 text-center">
            <h2
              className={`text-xl leading-relaxed ${over.home > over.away ? "text-win" : over.home < over.away ? "text-home" : "text-gold"}`}
              data-testid="result"
            >
              {over.home > over.away ? "YOU WIN!" : over.home < over.away ? "YOU LOSE" : "TIE GAME"}
            </h2>
            <p className="text-sm text-cream">
              <span className="text-home">{over.home}</span> - <span className="text-away">{over.away}</span>
            </p>
            <p className="text-[9px] text-muted-foreground">YOUR POINTS: {over.pts}</p>
            <button type="button" onClick={start} className="pixel-btn bg-primary py-3 text-xs text-primary-foreground">
              PLAY AGAIN
            </button>
            <button type="button" onClick={quit} className="pixel-btn bg-secondary py-3 text-xs text-secondary-foreground">
              MENU
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
