import { z } from "zod";
import { draftSchema, workloadSchema } from "./schema";

export const MAX_DESCRIPTION = 2_000;
export const SPEND_BANDS = ["Under $500", "$500 to $5,000", "$5,000 to $50,000", "Over $50,000"] as const;
export const LEAD_KINDS = ["report", "call", "alert"] as const;

export const intakeRequest = z.object({ text: z.string().trim().min(10).max(MAX_DESCRIPTION) });
export const intakeResponse = z.object({ lines: z.array(draftSchema).min(1) });

export const reportRequest = z.object({ lines: workloadSchema });
export const reportCreated = z.object({ id: z.string() });

const optionalText = z.string().trim().max(100).optional();
export const leadRequest = z.object({
  reportId: z.string().regex(/^[A-Za-z0-9]{12}$/),
  kind: z.enum(LEAD_KINDS),
  email: z.email().max(254),
  company: optionalText,
  role: optionalText,
  spendBand: z.enum(SPEND_BANDS).optional(),
  /** Hidden field. People leave it empty; simple bots fill it. */
  website: z.string().max(200).optional(),
});
export type LeadRequest = z.infer<typeof leadRequest>;
export const leadResponse = z.object({ emailed: z.boolean() });

export const apiError = z.object({ error: z.string() });
