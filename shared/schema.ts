import { z } from "zod";

export const documentSchema = z.object({
  id: z.string(),
  filename: z.string(),
  originalText: z.string(),
  uploadedAt: z.string(),
});

export type Document = z.infer<typeof documentSchema>;

export const diffSegmentSchema = z.object({
  value: z.string(),
  added: z.boolean().optional(),
  removed: z.boolean().optional(),
});

export type DiffSegment = z.infer<typeof diffSegmentSchema>;

export const comparisonResultSchema = z.object({
  originalText: z.string(),
  proposedText: z.string(),
  diff: z.array(diffSegmentSchema),
  addedCount: z.number(),
  removedCount: z.number(),
});

export type ComparisonResult = z.infer<typeof comparisonResultSchema>;

// Detected citation from uploaded document
export const detectedCitationSchema = z.object({
  title: z.string(),
  section: z.string(),
  citation: z.string(),
  context: z.string().optional(),
});

export type DetectedCitation = z.infer<typeof detectedCitationSchema>;

export const uploadResponseSchema = z.object({
  success: z.boolean(),
  text: z.string().optional(),
  error: z.string().optional(),
  filename: z.string().optional(),
  citations: z.array(detectedCitationSchema).optional(),
});

export type UploadResponse = z.infer<typeof uploadResponseSchema>;

export const compareRequestSchema = z.object({
  originalText: z.string().min(1, "Original statute text is required"),
  proposedText: z.string().min(1, "Proposed text is required"),
});

export type CompareRequest = z.infer<typeof compareRequestSchema>;

export const uscLookupRequestSchema = z.object({
  title: z.string().min(1, "Title number is required"),
  section: z.string().min(1, "Section number is required"),
});

export type UscLookupRequest = z.infer<typeof uscLookupRequestSchema>;

export const uscLookupResponseSchema = z.object({
  success: z.boolean(),
  text: z.string().optional(),
  citation: z.string().optional(),
  error: z.string().optional(),
});

export type UscLookupResponse = z.infer<typeof uscLookupResponseSchema>;

// USC Browser types for hierarchical navigation
export interface UscNode {
  id: string;
  label: string;
  type: "title" | "chapter" | "subchapter" | "part" | "section";
  href: string;
}

export const uscTitleSchema = z.object({
  number: z.string(),
  name: z.string(),
  href: z.string(),
});

export type UscTitle = z.infer<typeof uscTitleSchema>;

export const uscTitlesResponseSchema = z.object({
  success: z.boolean(),
  titles: z.array(uscTitleSchema).optional(),
  error: z.string().optional(),
});

export type UscTitlesResponse = z.infer<typeof uscTitlesResponseSchema>;

export const uscTitleContentsResponseSchema = z.object({
  success: z.boolean(),
  titleNumber: z.string().optional(),
  titleName: z.string().optional(),
  items: z.array(z.object({
    label: z.string(),
    href: z.string(),
    type: z.string(),
  })).optional(),
  error: z.string().optional(),
});

export type UscTitleContentsResponse = z.infer<typeof uscTitleContentsResponseSchema>;

export const users = {} as any;
export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = { id: string; username: string; password: string };
