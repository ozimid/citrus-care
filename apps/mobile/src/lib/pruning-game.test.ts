import { describe, expect, it } from "vitest";
import { targetAt } from "./harvest";
import { createOrchard } from "./orchard";
import { branches, decide, focusAngle, newRound, nextBranch } from "./pruning-game";

describe("Citrus pruning", () => {
  it("protects live growth and counts each decision once, even after a retry", () => {
    const initial = newRound();
    const missed = decide(initial, 1, "prune");
    expect(missed.finished).toEqual([]);
    expect(missed.mistakes).toEqual([1]);
    expect(decide(missed, 1, "prune").mistakes).toEqual([1]);
    const kept = decide(missed, 1, "keep");
    expect(kept.finished).toEqual([1]);
    expect(decide(kept, 1, "prune")).toBe(kept);
    expect(decide(kept, -1, "keep")).toBe(kept);
    expect(initial).toEqual(newRound());
  });

  it("wraps in either direction, skips solved branches and ends after six", () => {
    expect(nextBranch(0, [], -1)).toBe(5);
    expect(nextBranch(3, [4, 5, 0], 1)).toBe(1);
    let state = newRound();
    for (const index of [5, 2, 1, 4, 3, 0]) {
      state = decide(state, index, branches[index].answer);
    }
    expect(state.finished).toHaveLength(6);
    expect(state.mistakes).toHaveLength(0);
    expect(nextBranch(0, state.finished, 1)).toBe(-1);
  });

  it.each([[320, 640], [414, 920], [1220, 850]])("frames all six targets at %ix%i and restores them on replay", (w, h) => {
    const orchard = createOrchard(w / h, "prune");
    const finished: number[] = [];
    for (const i of branches.keys()) {
      orchard.pose(focusAngle(i), finished, 1, i);
      const targets = orchard.targets(w, h);
      const { x, y, z } = targets[i];
      expect(z).toBeGreaterThan(0);
      expect(x).toBeGreaterThan(24);
      expect(x).toBeLessThan(w - 24);
      expect(y).toBeGreaterThan(h * 0.2);
      expect(y).toBeLessThan(h * 0.74);
      expect(targetAt(targets, finished, x, y, 24)).toBe(i);
      finished.push(i);
      orchard.pose(focusAngle(i), finished);
      expect(orchard.items[i].visible).toBe(branches[i].answer === "keep");
    }
    orchard.pose(0, []);
    expect(orchard.items.every((item) => item.visible)).toBe(true);
    orchard.dispose();
  });
});
