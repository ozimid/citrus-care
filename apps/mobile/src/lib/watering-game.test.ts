import { describe, expect, it } from "vitest";
import { createOrchard } from "./orchard";
import { draining, newWaterRound, visits, waterStep, type WaterAction, type WaterRound } from "./watering-game";

const play = (start: WaterRound, ...actions: WaterAction[]) => actions.reduce(waterStep, start);

describe("Citrus watering", () => {
  it("checks below the surface first and prevents watering damp mix", () => {
    const initial = newWaterRound();
    expect(play(initial, "pour", "stop", "empty", "wait", "next")).toBe(initial);
    const hot = waterStep({ ...initial, visit: 1 }, "check");
    const mistake = waterStep(hot, "pour");
    expect(mistake.hint).toContain("damp");
    expect(mistake.pours).toBe(0);
    expect(waterStep(mistake, "wait")).toMatchObject({ phase: "solved", score: 0 });
    expect(waterStep(hot, "wait")).toMatchObject({ phase: "solved", score: 1 });
  });

  it("allows retries, guards against stopping early and never overfills a pot", () => {
    const dry = waterStep(newWaterRound(), "check");
    const early = play(dry, "wait", "pour", "stop");
    expect(early).toMatchObject({ pours: 1, missed: true, phase: "checked" });
    expect(early.hint).toContain("lower roots");
    const full = play(early, "pour", "pour");
    expect(draining(full)).toBe(true);
    expect(full.hint).toBe("");
    expect(waterStep(full, "pour")).toMatchObject({ pours: 3, missed: true });
    expect(play(full, "stop", "next")).toMatchObject({ phase: "saucer" });
    expect(play(full, "stop", "empty", "empty")).toMatchObject({ phase: "solved", score: 0 });
    expect(play(full, "stop", "empty", "next")).toMatchObject({ visit: 1, pours: 0, missed: false, hint: "" });
  });

  it("uses different volumes, scores each visit once and ends after the last saucer", () => {
    let round = newWaterRound();
    for (const [index, count] of [3, 0, 2, 0, 4].entries()) {
      expect(round.visit).toBe(index);
      round = waterStep(round, "check");
      for (let i = 0; i < count; i++) {
        expect(draining(round)).toBe(false);
        round = waterStep(round, "pour");
      }
      round = count ? play(round, "stop", "empty") : waterStep(round, "wait");
      expect(round).toMatchObject({ score: index + 1, phase: "solved", pours: count });
      expect(play(round, "empty", "wait", "check", "pour")).toBe(round);
      round = waterStep(round, "next");
    }
    expect(round.visit).toBe(visits.length - 1);
    expect(round.phase).toBe("solved");
  });

  it("soaks the 3D cutaway top to bottom, then drains and clears the saucer", () => {
    const scene = createOrchard(320 / 640, "water");
    const pot = scene.pot!;
    const first = play(newWaterRound(), "check", "pour");
    pot.pose(first, 0.5);
    expect(pot.drops.visible).toBe(true);
    pot.pose(first);
    expect(pot.drops.visible).toBe(false);
    const { index, attributes, drawRange } = pot.damp.geometry;
    const heights = Array.from(index!.array.slice(0, drawRange.count), (i) => attributes.position.getY(i));
    expect(Math.min(...heights)).toBeGreaterThan(0);
    expect(pot.waterInTray.visible).toBe(false);
    const full = play(first, "pour", "pour");
    pot.pose(full);
    expect(drawRange.count).toBe(index!.count);
    expect(pot.waterInTray.visible).toBe(true);
    pot.pose(play(full, "stop", "empty"));
    expect(pot.waterInTray.visible).toBe(false);
    pot.pose(newWaterRound());
    expect(pot.damp.visible).toBe(false);
    scene.dispose();
  });
});
