import { z } from "zod";
import { isSafeRecordId, newestFirst } from "./local-id";

export const NOTE_LIMIT = 240;
export const results = { better: "Better", same: "No change", worse: "Worse", unsure: "Not sure" } as const;
export type Result = keyof typeof results;

const text = z.string().trim().min(1).max(NOTE_LIMIT);
const timestamp = z.iso.datetime({ precision: 3 });
const record = z.object({ id: z.string().refine(isSafeRecordId), action: text, createdAt: timestamp });
const observation = z.object({ result: z.enum(Object.keys(results) as Result[]), note: text, recordedAt: timestamp });

export type CareEntry = z.infer<typeof record> & { followUp?: z.infer<typeof observation> };
export type CareChange =
  | { type: "add"; id: string; action: string }
  | { type: "edit"; id: string; action: string }
  | { type: "observe"; id: string; result: Result; note: string }
  | { type: "delete"; id: string };

function byDate(a: CareEntry, b: CareEntry) {
  return newestFirst(a.createdAt, a.id, b.createdAt, b.id);
}

// A damaged observation in an import shouldn't erase a valid action.
export function parseCareLog(raw: unknown): CareEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries = new Map<string, CareEntry>();
  for (const value of raw) {
    const action = record.safeParse(value);
    if (!action.success || entries.has(action.data.id)) continue;
    const entry: CareEntry = action.data;
    const followUp = observation.safeParse(value.followUp);
    if (followUp.success && followUp.data.recordedAt >= entry.createdAt) entry.followUp = followUp.data;
    entries.set(entry.id, entry);
  }
  return [...entries.values()].sort(byDate);
}

export function changeCareLog(entries: CareEntry[], change: CareChange, now: string): CareEntry[] {
  const current = entries.find((entry) => entry.id === change.id);
  if (change.type === "add") {
    if (current) throw new Error("Duplicate entry");
    return [record.parse({ ...change, createdAt: now }), ...entries].sort(byDate);
  }
  if (!current) throw new Error("Care entry not found");
  if (change.type === "delete") return entries.filter((entry) => entry !== current);
  const updated = { ...current };
  if (change.type === "edit") {
    updated.action = text.parse(change.action);
  } else {
    const recordedAt = current.followUp?.recordedAt ?? now;
    if (recordedAt < current.createdAt) throw new Error("Observation predates care");
    updated.followUp = observation.parse({ ...change, recordedAt });
  }
  return entries.map((entry) => entry === current ? updated : entry);
}

export function checkAt(entry: CareEntry): number {
  return Date.parse(entry.createdAt) + 7 * 86_400_000;
}

// A check-in prompt, not a recommendation to repeat the action.
export function nextCheck(entries: CareEntry[]): number | undefined {
  const oldest = entries.findLast((entry) => !entry.followUp);
  return oldest ? checkAt(oldest) : undefined;
}
