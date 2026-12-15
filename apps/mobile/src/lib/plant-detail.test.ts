import { describe, expect, it } from "vitest";
import {
  attachLocalPhotos,
  formatTimelineDate,
  mapTimelineRows,
  parseTimelineDiagnosis,
  sliderPair,
  subjectLabel,
  subjectOf,
  type TimelineRow,
} from "./plant-detail";
import { upsertPhoto, type PhotoIndex } from "./photo-store";

// Reverse-chron fixture, the order the timeline query returns rows in:
// newest first, the plant's very first assessment last.
function rows(): TimelineRow[] {
  return [
    {
      id: "a3",
      created_at: "2026-07-10T09:00:00Z",
      health_score: 82,
      is_cut_care: false,
      diagnosis: { summary: "Recovering well", comparison: { delta: "better", notes: "n" } },
    },
    {
      id: "a2",
      created_at: "2026-06-26T09:00:00Z",
      health_score: 61,
      is_cut_care: false,
      diagnosis: { summary: "About the same", comparison: { delta: "same", notes: "n" } },
    },
    {
      id: "a1",
      created_at: "2026-06-12T09:00:00Z",
      health_score: 58,
      is_cut_care: true,
      diagnosis: { summary: "Early chlorosis" },
    },
  ];
}

function indexFor(ids: Record<string, string>): PhotoIndex {
  let index: PhotoIndex = {};
  for (const [assessmentId, localUri] of Object.entries(ids)) {
    index = upsertPhoto(index, assessmentId, {
      localUri,
      plantId: "p1",
      engine: "gemini",
      createdAt: "2026-07-15T10:00:00Z",
    });
  }
  return index;
}

describe("formatTimelineDate", () => {
  it("formats as 'Mon D, YYYY' (UTC, deterministic)", () => {
    expect(formatTimelineDate("2026-06-12T09:00:00Z")).toBe("Jun 12, 2026");
    expect(formatTimelineDate("2026-01-01T00:00:00Z")).toBe("Jan 1, 2026");
  });
});

describe("mapTimelineRows", () => {
  it("does not present old claims as observations", () => {
    for (const entry of mapTimelineRows(rows())) {
      expect(entry).not.toHaveProperty("delta");
      expect(entry).not.toHaveProperty("deltaLabel");
    }
  });

  it("maps score, cut flag, summary and date label; localUri starts null", () => {
    const [latest, , first] = mapTimelineRows(rows());
    expect(latest.score).toBe(82);
    expect(latest.summary).toBe("Recovering well");
    expect(latest.dateLabel).toBe("Jul 10, 2026");
    expect(latest.isCutCare).toBe(false);
    expect(latest.localUri).toBeNull();
    expect(first.isCutCare).toBe(true);
  });

  it("tolerates null diagnosis and null is_cut_care", () => {
    const entries = mapTimelineRows([{ ...rows()[0], diagnosis: null, is_cut_care: null }]);
    expect(entries[0].summary).toBe("");
    expect(entries[0].isCutCare).toBe(false);
  });

  it("returns [] for null/undefined data", () => {
    expect(mapTimelineRows(null)).toEqual([]);
    expect(mapTimelineRows(undefined)).toEqual([]);
  });
});

describe("subjectOf", () => {
  it("extracts a valid subject from the untrusted diagnosis jsonb", () => {
    expect(subjectOf({ subject: "whole_plant" })).toBe("whole_plant");
    expect(subjectOf({ subject: "bogus" })).toBeNull();
    expect(subjectOf({})).toBeNull();
    expect(subjectOf(null)).toBeNull();
  });
});

describe("attachLocalPhotos", () => {
  it("joins entries to local uris by assessment id via the photo index", () => {
    const entries = mapTimelineRows(rows());
    const joined = attachLocalPhotos(
      entries,
      indexFor({ a3: "file:///photos/p1/3.jpg", a1: "file:///photos/p1/1.jpg" }),
    );
    expect(joined.map((e) => e.localUri)).toEqual([
      "file:///photos/p1/3.jpg",
      null, // no local photo (old row / other device) → placeholder, no error
      "file:///photos/p1/1.jpg",
    ]);
  });

  it("leaves every entry photo-less with an empty index", () => {
    const joined = attachLocalPhotos(mapTimelineRows(rows()), {});
    expect(joined.every((e) => e.localUri === null)).toBe(true);
  });
});

describe("visual follow-ups", () => {
  function photos() {
    const records = rows().map(r => ({ ...r, takenAt: r.created_at, diagnosis: { subject: "leaf" } }));
    return attachLocalPhotos(mapTimelineRows(records), indexFor({ a3: "file:///3.jpg", a2: "file:///2.jpg", a1: "file:///1.jpg" }));
  }

  it("finds the closest earlier photo of the same subject, skipping other views", () => {
    const list = photos();
    expect(sliderPair(list)?.before.id).toBe("a2");
    list[1].diagnosis = { subject: "whole_plant" };
    expect(sliderPair(list)?.before.id).toBe("a1");
  });

  it.each(["whole_plant", "cut", "not_a_plant", undefined])("does not compare a leaf with %s", subject => {
    const [later, earlier] = photos();
    expect(sliderPair([later, { ...earlier, diagnosis: { subject } }])).toBeNull();
  });

  it("never uses a five-point increase as proof of recovery", () => {
    const [later, earlier] = photos();
    const different = { ...later, score: 65, diagnosis: { subject: "whole_plant" } };
    expect(sliderPair([different, { ...earlier, score: 60 }])).toBeNull();
    expect(different).not.toHaveProperty("delta");
  });

  it("excludes the same walk, duplicate photos, missing files, unknown dates and rapid retakes", () => {
    const [later, earlier] = photos();
    expect(sliderPair([{ ...later, walkId: "a" }, { ...earlier, walkId: "a" }])).toBeNull();
    for (const change of [{ localUri: later.localUri }, { localUri: null }, { takenAt: undefined },
      { takenAt: "bad" }, { takenAt: "2026-07-10T08:00:00Z" }, { takenAt: "2026-07-12T08:00:00Z" }]) {
      expect(sliderPair([later, { ...earlier, ...change }])).toBeNull();
    }
    expect(sliderPair([{ ...later, localUri: null }, earlier])).toBeNull();
    expect(sliderPair([])).toBeNull();
  });
});

// The "Detected: …" chip on DiagnosisScreen reads these.
describe("subjectLabel", () => {
  it("names each subject in plain English", () => {
    expect(subjectLabel("leaf")).toBe("leaf");
    expect(subjectLabel("whole_plant")).toBe("whole plant");
    expect(subjectLabel("cut")).toBe("pruning cut");
    expect(subjectLabel("not_a_plant")).toBe("not a plant");
  });
});

describe("parseTimelineDiagnosis", () => {
  const valid = {
    health_score: 82,
    summary: "Recovering well",
    symptoms: [],
    causes: [],
    recommendations: [],
  };

  it("parses a valid stored diagnosis with the shared schema", () => {
    expect(parseTimelineDiagnosis(valid)?.health_score).toBe(82);
  });

  it("returns null (never throws) for malformed jsonb", () => {
    expect(parseTimelineDiagnosis({ health_score: "high" })).toBeNull();
    expect(parseTimelineDiagnosis(null)).toBeNull();
  });
});
