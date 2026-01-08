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

export const uploadResponseSchema = z.object({
  success: z.boolean(),
  text: z.string().optional(),
  error: z.string().optional(),
  filename: z.string().optional(),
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

export const users = {} as any;
export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = { id: string; username: string; password: string };
