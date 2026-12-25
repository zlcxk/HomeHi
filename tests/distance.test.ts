import { describe, expect, it } from "vitest";
import { haversineDistanceMeters, isValidCoordinate } from "@/lib/distance";

describe("distance helpers", () => {
  it("returns zero for the same point", () => {
    expect(
      haversineDistanceMeters(
        { latitude: 31.2304, longitude: 121.4737 },
        { latitude: 31.2304, longitude: 121.4737 },
      ),
    ).toBe(0);
  });

  it("calculates a plausible straight-line distance", () => {
    const distance = haversineDistanceMeters(
      { latitude: 31.2304, longitude: 121.4737 },
      { latitude: 31.2243, longitude: 121.4768 },
    );
    expect(distance).toBeGreaterThan(650);
    expect(distance).toBeLessThan(750);
  });

  it("rejects coordinates outside latitude and longitude bounds", () => {
    expect(isValidCoordinate({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: 181 })).toBe(false);
    expect(isValidCoordinate({ latitude: 31, longitude: 121 })).toBe(true);
  });
});
