import { describe, expect, it } from "vitest";
import { updateExerciseSchema } from "./adminSchema";

const base = { id: "oro-1", name: "Squat", weightMaleKg: null, weightFemaleKg: null };

describe("updateExerciseSchema photo fields", () => {
  it("accepts an https URL with a credit and trims them", () => {
    const parsed = updateExerciseSchema.parse({
      ...base,
      imageUrl: "  https://images.example.com/squat.jpg ",
      imageCredit: " Photo by Ana ",
    });
    expect(parsed.imageUrl).toBe("https://images.example.com/squat.jpg");
    expect(parsed.imageCredit).toBe("Photo by Ana");
  });

  it("treats missing and blank values as no photo", () => {
    expect(updateExerciseSchema.parse(base).imageUrl).toBeUndefined();
    const blank = updateExerciseSchema.parse({ ...base, imageUrl: "  ", imageCredit: "" });
    expect(blank.imageUrl).toBeNull();
    expect(blank.imageCredit).toBeNull();
  });

  it.each(["http://example.com/a.jpg", "javascript:alert(1)", "data:image/png;base64,AAAA", "not a url", "//example.com/a.jpg"])(
    "rejects %s",
    (imageUrl) => {
      expect(updateExerciseSchema.safeParse({ ...base, imageUrl }).success).toBe(false);
    },
  );

  it("rejects over-long values", () => {
    expect(updateExerciseSchema.safeParse({ ...base, imageUrl: `https://a.co/${"x".repeat(500)}` }).success).toBe(false);
    expect(updateExerciseSchema.safeParse({ ...base, imageCredit: "x".repeat(201) }).success).toBe(false);
  });
});
