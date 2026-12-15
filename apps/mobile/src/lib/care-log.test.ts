import { describe, expect, it } from "vitest";
import { buildBackup, parseBackup, serializeBackup } from "./backup";
import { changeCareLog, nextCheck, parseCareLog, type CareEntry } from "./care-log";
import { mapPlantRows } from "./plants";
import { plantDetailRowFromStore, plantRowsFromStore } from "./store-adapters";

const day = "2026-08-12T15:34:00.000Z";
const week = "2026-08-19T15:34:00.000Z";
const later = "2026-08-26T15:34:00.000Z";
const id = "c1-00000001";
const first = changeCareLog([], { type: "add", id, action: "  Moved to morning sun  " }, day);
const seen = changeCareLog(first, { type: "observe", id, result: "unsure", note: " One new leaf " }, week);

describe("grower care log", () => {
  it("never infers an outcome, and only prompts for an open action", () => {
    expect(first).toEqual([{ id, action: "Moved to morning sun", createdAt: day }]);
    expect(nextCheck(first)).toBe(Date.parse(week));
    expect(nextCheck(seen)).toBeUndefined();
    expect(seen[0].followUp).toEqual({ result: "unsure", note: "One new leaf", recordedAt: week });
  });

  it("keeps the original dates on corrections", () => {
    const edit = changeCareLog(seen, { type: "edit", id, action: "Moved outside" }, later);
    expect(edit[0].followUp).toEqual(seen[0].followUp);
    const recheck = changeCareLog(edit, { type: "observe", id, result: "same", note: "No new growth" }, later);
    expect(recheck[0]).toMatchObject({ action: "Moved outside", createdAt: day, followUp: { result: "same", recordedAt: week } });
  });

  it("links each observation or deletion to just one action", () => {
    const both = changeCareLog(first, { type: "add", id: "c2-00000001", action: "Repotted" }, week);
    expect(nextCheck(both)).toBe(Date.parse(week));
    const updated = changeCareLog(both, { type: "observe", id, result: "worse", note: "Dropped leaves" }, week);
    expect(updated[0].followUp).toBeUndefined();
    expect(nextCheck(updated)).toBe(Date.parse(later));
    expect(changeCareLog(updated, { type: "delete", id }, later)).toEqual([both[0]]);
  });

  it("rejects missing, duplicate, invalid, or out-of-order writes", () => {
    expect(() => changeCareLog([], { type: "delete", id }, day)).toThrow();
    expect(() => changeCareLog(first, { type: "add", id, action: "Duplicate" }, day)).toThrow();
    expect(() => changeCareLog(first, { type: "edit", id, action: " " }, week)).toThrow();
    expect(() => changeCareLog(first, { type: "observe", id, note: " ", result: "better" }, week)).toThrow();
    expect(() => changeCareLog(first, { type: "observe", id, note: "No spots", result: "better" }, "2025-01-01T00:00:00.000Z")).toThrow();
  });

  it("repairs damaged entries without dropping the whole log or guessing a result", () => {
    expect(parseCareLog({})).toEqual([]);
    expect(parseCareLog([null, {}, { ...first[0], createdAt: "bad" }, { ...first[0], id: "bad" },
      { ...first[0], followUp: { ...seen[0].followUp, result: "maybe" } }, ...seen])).toEqual(first);
  });

  it("restores through the actual backup, list and detail adapters", () => {
    function restore(careLog: CareEntry[]) {
      const plant = { id, name: "Meyer", plant_type: "tree", species: null, cultivar: null, location: null,
        zip_code: null, cover_assessment_id: null, care_profile: null, created_at: day, careLog };
      const doc = buildBackup({ plants: { [id]: plant }, assessments: {}, chat: {}, photoIndex: {}, wateringLog: {} }, later);
      return parseBackup(serializeBackup(doc))!.stores.plants[id];
    }
    expect(plantDetailRowFromStore(restore(seen)).careLog).toEqual(seen);
    expect(mapPlantRows(plantRowsFromStore([restore(first)], []))[0].checkAt).toBe(Date.parse(week));
    expect(mapPlantRows(plantRowsFromStore([restore(seen)], []))[0].checkAt).toBeUndefined();
  });
});
