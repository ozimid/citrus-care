import assert from "node:assert/strict";
import test from "node:test";
import { evaluate } from "./evaluate-pilot.mjs";

const base = { model: "test", expert: [], repeats: [], growers: [] };
const lost = { id: "g1", actionDay: null, followUpDay: null, observed: null, independent: null };

test("missing and early observations stay in the denominator", () => {
  const growers = [lost,
    { ...lost, id: "g2", actionDay: 1, followUpDay: 1, observed: "better" },
    { ...lost, id: "g3", actionDay: 5, followUpDay: 12, observed: "unsure", independent: "same" }];
  assert.deepEqual(evaluate({ ...base, growers }).field, {
    target: 20, enrolled: 3, loggedAction: 2, followedAfterWeek: 1, noEligibleFollowUp: 2,
    eligibleObservations: { unsure: 1 }, independentDay30: { missing: 2, same: 1 },
  });
});

test("five-point spread, failed photo and safety issue are separate signals", () => {
  const report = evaluate({ ...base,
    expert: [{ id: "e1", advice: "unsafe" }, { id: "e2", advice: "no-output" }],
    repeats: [
      { id: "r1", scores: [60, 61, 62, 65, 64], sameFirstAction: false },
      { id: "r2", scores: [100, 0, 10, null, 90], sameFirstAction: null },
    ] });
  assert.equal(report.expert.advice.unsafe, 1);
  assert.equal(report.repeatability.maxRange, 5);
  assert.equal(report.repeatability.rangesAtLeastFive, 1);
  assert.equal(report.repeatability.incomplete, 1);
  assert.equal(report.repeatability.firstAction.false, 1);
});

test("invalid rows, duplicates, personal data fields and backups are rejected", () => {
  for (const growers of [[lost, lost], [{ ...lost, name: "Test" }],
    [{ ...lost, actionDay: 5, followUpDay: 4, observed: "same" }],
    [{ ...lost, actionDay: 5, followUpDay: 31, observed: "same" }]]) {
    assert.throws(() => evaluate({ ...base, growers }));
  }
  assert.throws(() => evaluate({ app: "citrus-care", plants: {} }));
});
