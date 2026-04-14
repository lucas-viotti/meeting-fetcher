import { z } from "zod/v4";

// ─── Event Subtypes ────────────────────────────────────────────

export const EventSubtypeSchema = z.enum([
  "decision",
  "milestone",
  "blocker",
  "discovery",
  "risk",
  "commitment",
  "activity", // default for unclassifiable
]);
export type EventSubtype = z.infer<typeof EventSubtypeSchema>;

// ─── Meeting Extraction Item ───────────────────────────────────

export const MeetingExtractionItemSchema = z.object({
  subtype: EventSubtypeSchema,
  statement: z.string(),
  speaker: z.string().optional(),
  context: z.string().optional(),
});
export type MeetingExtractionItem = z.infer<typeof MeetingExtractionItemSchema>;

// ─── Pending Meeting Extraction ────────────────────────────────

export const PendingMeetingExtractionSchema = z.object({
  date: z.string(),
  slug: z.string(),
  meetingName: z.string(),
  filePath: z.string(),
  extractedAt: z.string(),
  attendees: z.array(z.string()),
  items: z.array(MeetingExtractionItemSchema),
});
export type PendingMeetingExtraction = z.infer<typeof PendingMeetingExtractionSchema>;

// ─── Pending Manifest ──────────────────────────────────────────

export const PendingManifestSchema = z.object({
  lastUpdated: z.string(),
  extractions: z.array(PendingMeetingExtractionSchema),
});
export type PendingManifest = z.infer<typeof PendingManifestSchema>;

// ─── Vault Chunk (for search indexing) ─────────────────────────

export interface VaultChunk {
  id: string;
  sourceFile: string;
  entityType: "meeting";
  date?: number; // epoch timestamp for range filtering
  chunkIndex: number;
  text: string;
  project?: string[]; // project tags
  person?: string[]; // person names
  meetingName?: string;
  sectionType?: string; // summary | detail | action_items
}
