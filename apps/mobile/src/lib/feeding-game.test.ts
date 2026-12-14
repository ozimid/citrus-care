import { describe, expect, it } from "vitest";
import { feedStep, feedVisits, newFeedRound, scoopLimit, type FeedAction, type FeedRound } from "./feeding-game";
import { createOrchard } from "./orchard";

const play = (start: FeedRound, ...actions: FeedAction[]) => actions.reduce(feedStep, start);

describe("Citrus fertilizing", () => {
  it.each([[1, "weeks"], [2, "Water first"], [4, "active growth"]] as const)(
    "prevents feeding on visit %i and explains why",
    (visit, clue) => {
      const round = { ...newFeedRound(), visit };
      const retry = play(round, "feed", "more", "apply", "next");
      expect(retry).toMatchObject({ visit, phase: "timing", missed: true, scoops: 0 });
      expect(retry.hint).toContain(clue);
      expect(play(retry, "wait")).toMatchObject({ phase: "solved", score: 0 });
    },
  );

  it("keeps wrong doses in the scoop, allows retries and bounds the controls", () => {
    const start = newFeedRound();
    expect(play(start, "more", "apply", "next")).toBe(start);
    const ready = play(start, "wait", "feed");
    expect(play(ready, "less", "wait", "apply")).toBe(ready);
    const low = play(ready, "more", "apply");
    expect(low.hint).toContain("Too little");
    const high = play(low, "more", "more", "more", "more", "apply");
    expect(high.hint).toContain("Too much");
    expect(high).toMatchObject({ scoops: scoopLimit, phase: "measure" });
    const correct = play(high, "less", "less", "apply");
    expect(correct).toMatchObject({ phase: "solved", score: 0 });
    expect(play(correct, "next")).toMatchObject({ visit: 1, missed: false, scoops: 0, hint: "" });
  });

  it("changes the dose with the pot and label, scoring each visit once", () => {
    let round = newFeedRound();
    for (const [visit, scoops] of [2, 0, 0, 3, 0, 1].entries()) {
      expect(round.visit).toBe(visit);
      round = play(round, scoops ? "feed" : "wait");
      for (let i = 0; i < scoops; i++) round = play(round, "more");
      if (scoops) round = play(round, "apply");
      expect(round).toMatchObject({ phase: "solved", score: visit + 1, scoops });
      expect(play(round, "wait", "more", "apply", "feed")).toBe(round);
      round = play(round, "next");
    }
    expect(round.phase).toBe("solved");
    expect(round.score).toBe(feedVisits.length);
  });

  it("moves only the chosen dose from the scoop to a ring clear of the trunk", () => {
    const scene = createOrchard(320 / 640, "feed");
    const feeder = scene.feeder!;
    const measured = play(newFeedRound(), "feed", "more", "more");
    const solved = play(measured, "apply");
    feeder.pose(measured);
    const visible = () => feeder.grains.children.filter(g => g.visible);
    const amount = visible().length;
    expect(amount).toBeGreaterThan(0);
    expect(visible().every(g => g.position.y > -1)).toBe(true);
    feeder.pose(solved, 0.5);
    expect(feeder.scoop.rotation.z).toBeGreaterThan(1);
    feeder.pose(solved);
    expect(visible()).toHaveLength(amount);
    for (const { position: { x, y, z } } of visible()) {
      expect(Math.hypot(x, z)).toBeGreaterThan(0.3);
      expect(Math.hypot(x, z)).toBeLessThan(0.95);
      expect(y).toBeCloseTo(-1.45);
    }
    feeder.pose(play(solved, "next"));
    expect(visible()).toHaveLength(0);
    scene.dispose();
  });
});
