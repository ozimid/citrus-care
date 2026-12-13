import { describe, expect, it } from "vitest";
import { crop, goal, pick, targetAt } from "./harvest";
import { createOrchard } from "./orchard";

describe("Citrus harvest", () => {
  it("counts each ripe orange once and leaves unripe fruit on the tree", () => {
    const ripe = crop.findIndex((fruit) => fruit.ripe);
    const green = crop.findIndex((fruit) => !fruit.ripe);
    const basket = pick([], ripe);
    expect(basket).toEqual([ripe]);
    expect(pick(basket, ripe)).toBe(basket);
    expect(pick(basket, green)).toBe(basket);
    expect(pick(basket, -1)).toBe(basket);
  });

  it.each([[320, 640], [414, 920], [960, 720]])("can finish and replay at %ix%i", (w, h) => {
    const orchard = createOrchard(w / h);
    const radius = 0.4 * w / orchard.width;
    const round = () => {
      let basket: number[] = [];
      for (const angle of [0, Math.PI]) {
        orchard.pose(angle, basket);
        const targets = orchard.targets(w, h);
        targets.forEach(({ x, y, z }, i) => {
          if (z < 0 || !crop[i].ripe) return;
          expect(x).toBeGreaterThan(radius);
          expect(x).toBeLessThan(w - radius);
          expect(y).toBeGreaterThan(0.18 * h);
          expect(y).toBeLessThan(0.82 * h);
          const hit = targetAt(targets, basket, x, y, radius);
          expect(hit).toBe(i);
          basket = pick(basket, hit);
        });
      }
      orchard.pose(Math.PI, basket);
      return basket;
    };
    expect(goal).toBe(6);
    const first = round();
    expect(first).toHaveLength(goal);
    expect(round()).toEqual(first);
    orchard.dispose();
  });

  it("ignores empty space, fruit behind the trunk and fruit already picked", () => {
    const targets = [
      { x: 15, y: 20, z: -1 },
      { x: 16, y: 20, z: 1 },
      { x: 15, y: 20, z: 2 },
    ];
    expect(targetAt(targets, [], 200, 150, 22)).toBe(-1);
    expect(targetAt(targets, [], 15, 20, 22)).toBe(2);
    expect(targetAt(targets, [2], 15, 20, 22)).toBe(1);
    expect(targetAt(targets, [1, 2], 15, 20, 22)).toBe(-1);
  });
});
