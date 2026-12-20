import { describe, expect, it } from "vitest";
import { profileSchema } from "@/lib/validation";

const base = {
  name: "小林",
  visibility: "HOUSEHOLD",
};

describe("profileSchema", () => {
  it("accepts family members, friends and pets", () => {
    for (const profileType of ["PERSON", "FRIEND", "PET"]) {
      const result = profileSchema.safeParse({ ...base, profileType });
      expect(result.success, profileType).toBe(true);
    }
  });

  it("rejects unknown profile types", () => {
    expect(profileSchema.safeParse({ ...base, profileType: "COLLEAGUE" }).success).toBe(false);
  });
});
