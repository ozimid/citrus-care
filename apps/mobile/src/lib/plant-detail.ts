// Plant detail row + timeline mapping (pure, tested). D-17: the plant row and
// its assessments are reconstructed from the on-device stores by store-adapters
// and fed to these mappers; the thin read is fetchPlantDetail in plants-io.ts.
// Photos are local-only (D-16): entries join to on-phone uris through the
// photo-store index; entries without a local photo render a placeholder.

import type { CareEntry } from "./care-log";
import {
  assessmentDiagnosisSchema,
  assessmentSubjectSchema,
  type AssessmentDiagnosis,
  type AssessmentSubject,
  type Plant,
} from "@citrus/shared";
import { photoOnly } from "./assessment-store";
import type { ModelId } from "./model-catalogue";
import { photoForAssessment, type PhotoIndex } from "./photo-store";

export const PLANT_DETAIL_LOAD_ERROR = "Could not load this plant.";

export type PlantDetailRow = Pick<
  Plant,
  "id" | "name" | "plant_type" | "species" | "cultivar" | "location" | "zip_code" | "created_at"
> & {
  /** F20 jsonb — untrusted until parseStoredCareProfile validates it. */
  care_profile?: unknown;
  careLog?: CareEntry[];
  /** F39 (D-W4): the human tag, bound-code digests, tag photo basename and
   * lost-tag flag — what PlantTagsCard reads; edited only through plants-io. */
  tag?: string | null;
  codes?: string[] | null;
  tag_photo?: string | null;
  tag_missing?: boolean;
};

interface PhotoMetadata {
  takenAt?: string;
  walkId?: string;
  modelId?: ModelId;
}

export interface TimelineRow extends PhotoMetadata {
  id: string;
  created_at: string;
  health_score: number;
  /** jsonb straight from Postgres — untrusted until Zod-parsed. */
  diagnosis: unknown;
  is_cut_care: boolean | null;
}

export interface TimelineEntry extends PhotoMetadata {
  id: string;
  createdAt: string;
  dateLabel: string;
  score: number;
  summary: string;
  /** On-phone photo uri from the local index; null (placeholder) when this
   * device has no photo for the assessment (old rows, other devices). */
  localUri: string | null;
  isCutCare: boolean;
  /** Raw jsonb, parsed on tap via parseTimelineDiagnosis. */
  diagnosis: unknown;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Jul 10, 2026" — UTC-based for determinism (same convention as reminders.ts). */
export function formatTimelineDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "Unknown date";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** Safely pull the F21 subject out of the untrusted diagnosis jsonb. Null for
 * anything unrecognized AND for every pre-F21 row — those simply predate
 * detection, which is not the same as "the framing changed". */
export function subjectOf(diagnosis: unknown): AssessmentSubject | null {
  if (typeof diagnosis !== "object" || diagnosis === null) return null;
  const parsed = assessmentSubjectSchema.safeParse((diagnosis as { subject?: unknown }).subject);
  return parsed.success ? parsed.data : null;
}

const SUBJECT_LABELS: Record<AssessmentSubject, string> = {
  leaf: "leaf",
  whole_plant: "whole plant",
  cut: "pruning cut",
  not_a_plant: "not a plant",
};

/** Plain-English name for the "Detected: …" chip. */
export function subjectLabel(subject: AssessmentSubject): string {
  return SUBJECT_LABELS[subject];
}

function summaryOf(diagnosis: unknown): string {
  if (typeof diagnosis !== "object" || diagnosis === null) return "";
  const summary = (diagnosis as { summary?: unknown }).summary;
  return typeof summary === "string" ? summary : "";
}

/** Order is newest first; no model-generated outcome is attached. */
export function mapTimelineRows(rows: TimelineRow[] | null | undefined): TimelineEntry[] {
  return (rows ?? []).map((row) => ({
    takenAt: row.takenAt,
    walkId: row.walkId,
    modelId: row.modelId,
    id: row.id,
    createdAt: row.created_at,
    dateLabel: formatTimelineDate(row.created_at),
    score: row.health_score,
    summary: summaryOf(row.diagnosis),
    localUri: null,
    isCutCare: row.is_cut_care === true,
    diagnosis: row.diagnosis,
  }));
}

/** Join timeline entries to their on-phone photos via the photo-store index.
 * Entries with no local photo keep localUri null — placeholder, never an error. */
export function attachLocalPhotos(entries: TimelineEntry[], index: PhotoIndex): TimelineEntry[] {
  return entries.map((entry) => ({
    ...entry,
    localUri: photoForAssessment(index, entry.id)?.localUri ?? null,
  }));
}

/** A visual aid, not a health measurement. Require two known capture times,
 * not analysis timestamps. One day is a retake guard, not a recovery threshold.
 * Only the grower can tell whether these show the same leaf or cut. */
export function sliderPair(entries: TimelineEntry[]) {
  const after = entries[0];
  if (!after?.localUri || !after.takenAt) return null;
  const subject = subjectOf(after.diagnosis);
  if (!subject || subject === "not_a_plant") return null;
  const latest = Date.parse(after.takenAt);
  const before = entries.find((entry) =>
    entry.localUri && entry.localUri !== after.localUri && entry.takenAt &&
    (!after.walkId || entry.walkId !== after.walkId) &&
    subjectOf(entry.diagnosis) === subject &&
    latest - Date.parse(entry.takenAt) >= 86_400_000,
  );
  return before ? { before, after } : null;
}

/** Zod-parse a timeline row's stored diagnosis before opening DiagnosisScreen
 * (same shared-schema guard as the assess flow). Null = don't navigate. */
export function parseTimelineDiagnosis(raw: unknown): AssessmentDiagnosis | null {
  const parsed = assessmentDiagnosisSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("[parseTimelineDiagnosis] stored diagnosis failed schema:", parsed.error.message);
    return null;
  }
  return photoOnly(parsed.data);
}

export interface PlantDetailData {
  plant: PlantDetailRow;
  timeline: TimelineEntry[];
}
