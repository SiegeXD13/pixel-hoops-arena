import { describe, expect, it } from "vitest";

import { HOOP_X, L, W, isThree, newGame, shotChance, step } from "@/game/sim";

describe("basketball rules", () => {
  it("counts shots from beyond the arc or the corners as threes", () => {
    const hx = L - HOOP_X;
    expect(isThree(0, hx - 60, W / 2)).toBe(false);
    expect(isThree(0, hx - 150, W / 2)).toBe(true);
    expect(isThree(0, hx - 10, W / 2 + 135)).toBe(true);
    expect(isThree(1, HOOP_X + 150, W / 2)).toBe(true);
  });

  it("rewards good timing and open looks", () => {
    expect(shotChance(150, true, 1, 60)).toBeGreaterThan(shotChance(150, true, 0.3, 60));
    expect(shotChance(60, false, 0.7, 60)).toBeGreaterThan(shotChance(60, false, 0.7, 5));
    expect(shotChance(20, false, 1, 60)).toBeLessThanOrEqual(0.96);
  });

  it("plays a full bot game to the final buzzer with both teams scoring", () => {
    const g = newGame(42, "normal");
    let made = 0;
    let guard = 0;
    while (g.phase !== "over" && guard++ < 60 * 60 * 10) {
      const before = g.score[0] + g.score[1];
      step(g, 1 / 60, null);
      const gained = g.score[0] + g.score[1] - before;
      expect([0, 2, 3]).toContain(gained);
      if (gained) made++;
      g.events.length = 0;
    }
    expect(g.phase).toBe("over");
    expect(g.half).toBe(2);
    expect(g.score[0]).toBeGreaterThan(0);
    expect(g.score[1]).toBeGreaterThan(0);
    expect(made).toBeGreaterThan(8);
    for (const p of g.players) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(L);
    }
  });
});
