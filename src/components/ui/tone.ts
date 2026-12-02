import type { DeltaTone } from "@/domain/stats";

export const TONE_CLASS: Record<DeltaTone, string> = {
  positive: "text-positive",
  negative: "text-negative",
  neutral: "text-muted",
};
