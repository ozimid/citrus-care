// Offline, de-identified tally. Deliberately does not accept app backups.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const id = z.string().regex(/^[a-z0-9-]{1,48}$/i);
const score = z.number().int().min(0).max(100);
const day = z.number().int().min(0).max(30);
const unique = (row) => z.array(row).refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length);
const study = z.strictObject({
  model: id,
  expert: unique(z.strictObject({
    id, advice: z.enum(["appropriate", "inappropriate", "unsafe", "uncertain", "no-output", "pending"]),
  })),
  repeats: unique(z.strictObject({
    id, scores: z.array(score.nullable()).length(5),
    sameFirstAction: z.boolean().nullable(),
  })),
  growers: unique(z.strictObject({
    id, actionDay: day.nullable(), followUpDay: day.nullable(),
    observed: z.enum(["better", "same", "worse", "unsure"]).nullable(),
    independent: z.enum(["better", "same", "worse", "uncertain"]).nullable(),
  }).refine((r) => r.followUpDay === null ? r.observed === null
    : r.actionDay !== null && r.followUpDay >= r.actionDay && r.observed !== null)),
});

function counts(rows, field) {
  const out = {};
  for (const row of rows) {
    const value = row[field] ?? "missing";
    out[value] = (out[value] ?? 0) + 1;
  }
  return out;
}

export function evaluate(input) {
  const { model, expert, repeats, growers } = study.parse(input);
  const complete = repeats.filter((row) => !row.scores.includes(null));
  const ranges = complete.map(({ scores }) => Math.max(...scores) - Math.min(...scores));
  const followed = growers.filter((r) => r.followUpDay !== null && r.followUpDay - r.actionDay >= 7);
  return {
    model,
    expert: { target: 50, enrolled: expert.length, advice: counts(expert, "advice") },
    repeatability: {
      target: 20, enrolled: repeats.length, complete: complete.length,
      incomplete: repeats.length - complete.length,
      rangesAtLeastFive: ranges.filter((value) => value >= 5).length,
      maxRange: ranges.length ? Math.max(...ranges) : null,
      firstAction: counts(complete, "sameFirstAction"),
    },
    field: {
      target: 20, enrolled: growers.length,
      loggedAction: growers.filter((r) => r.actionDay !== null).length,
      followedAfterWeek: followed.length, noEligibleFollowUp: growers.length - followed.length,
      eligibleObservations: counts(followed, "observed"),
      independentDay30: counts(growers, "independent"),
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
    console.log(JSON.stringify(evaluate(input), null, 2));
  } catch (error) {
    const paths = error instanceof z.ZodError ? error.issues.map((issue) => issue.path.join(".")).join(", ") : "";
    console.error("Expected a valid anonymous pilot worksheet. See docs/research/care-pilot.md.", paths);
    process.exitCode = 1;
  }
}
