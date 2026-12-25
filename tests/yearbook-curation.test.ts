import { describe, expect, it } from "vitest";
import {
  curateYearbook,
  finalizeYearbookSnapshot,
  type YearbookCurationInput,
  type YearbookMediaCandidate,
} from "@/lib/yearbook-curation";
import { canFinalizeYearbook } from "@/lib/yearbook-policy";

function media(
  id: string,
  month: number,
  day: number,
  options: Partial<YearbookMediaCandidate> = {},
): YearbookMediaCandidate {
  const date = `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    id,
    mediaType: "IMAGE",
    date,
    month,
    capturedAt: `${date}T10:00:00.000Z`,
    thumbUrl: `/api/media/${id}/thumb`,
    caption: null,
    favorite: false,
    width: 1600,
    height: 1200,
    ...options,
  };
}

function input(overrides: Partial<YearbookCurationInput> = {}): YearbookCurationInput {
  return {
    year: 2026,
    generatedAt: "2026-12-25T00:00:00.000Z",
    media: [],
    entries: [],
    events: [],
    birthdays: [],
    trips: [],
    profiles: [],
    photoCount: 0,
    videoCount: 0,
    entryCount: 0,
    completedTasks: 0,
    visitedPlaces: 0,
    ...overrides,
  };
}

describe("yearbook finalization window", () => {
  it("keeps the current calendar year in preview mode", () => {
    expect(canFinalizeYearbook(2026, 2026)).toBe(false);
  });

  it("allows finalization from January 1 of the following year", () => {
    expect(canFinalizeYearbook(2026, 2027)).toBe(true);
  });

  it("does not allow future years or invalid year values", () => {
    expect(canFinalizeYearbook(2027, 2026)).toBe(false);
    expect(canFinalizeYearbook(1999, 2026)).toBe(false);
    expect(canFinalizeYearbook(2026.5, 2027)).toBe(false);
  });
});

describe("yearbook auto curation", () => {
  it("creates twelve month chapters and keeps each month balanced", () => {
    const candidates = [
      media("favorite", 1, 4, { favorite: true }),
      media("regular-1", 1, 5),
      media("regular-2", 1, 6),
      media("extra", 1, 7),
      media("spring", 3, 12),
    ];
    const result = curateYearbook(input({ media: candidates, photoCount: 5 }));
    expect(result.months).toHaveLength(12);
    expect(result.months[0].mediaIds).toHaveLength(3);
    expect(result.months[1].mediaIds).toEqual([]);
    expect(result.months[2].mediaIds).toEqual(["spring"]);
    expect(result.media.map((item) => item.id)).toContain("favorite");
    expect(result.coverMediaId).toBe("favorite");
  });

  it("prioritizes media linked to a real entry over otherwise equivalent media", () => {
    const candidates = [media("plain", 4, 2), media("linked", 4, 3)];
    const result = curateYearbook(
      input({
        media: candidates,
        entries: [{
          id: "entry-1",
          date: "2026-04-03",
          title: "春日散步",
          entryType: "MOMENT",
          body: null,
          mediaIds: ["linked"],
          profileIds: [],
          profileNames: [],
        }],
      }),
    );
    expect(result.coverMediaId).toBe("linked");
  });

  it("prefers a visible thumbnail for the annual cover over a video without one", () => {
    const result = curateYearbook(input({
      media: [
        media("video-no-thumb", 1, 1, { mediaType: "VIDEO", thumbUrl: null, favorite: true }),
        media("image-thumb", 1, 2),
      ],
    }));
    expect(result.coverMediaId).toBe("image-thumb");
  });

  it("limits a single day to two photos in a monthly chapter", () => {
    const candidates = [
      media("day-a", 7, 7, { favorite: true }),
      media("day-b", 7, 7, { caption: "同一天的另一张" }),
      media("day-c", 7, 7),
      media("day-d", 7, 8),
    ];
    const result = curateYearbook(input({ media: candidates }));
    expect(result.months[6].mediaIds).toHaveLength(3);
    expect(result.months[6].mediaIds.filter((id) => id.startsWith("day-") && id !== "day-d")).toHaveLength(2);
  });

  it("filters the final selection without changing the original generated draft", () => {
    const draft = curateYearbook(input({
      media: [media("keep", 2, 1, { favorite: true }), media("remove", 3, 2)],
      photoCount: 2,
    }));
    const saved = finalizeYearbookSnapshot(draft, ["keep", "not-in-draft"], "  我们的特别一年  ");
    expect(saved.media.map((item) => item.id)).toEqual(["keep"]);
    expect(saved.months[1].mediaIds).toEqual(["keep"]);
    expect(saved.months[2].mediaIds).toEqual([]);
    expect(saved.counts.activeMonths).toBe(1);
    expect(saved.coverMediaId).toBe("keep");
    expect(saved.title).toBe("我们的特别一年");
    expect(draft.media).toHaveLength(2);
  });

  it("still creates a usable annual recap when there are no photos", () => {
    const result = curateYearbook(input({
      entries: [{
        id: "entry-2",
        date: "2026-10-01",
        title: "一起吃晚饭",
        entryType: "STORY",
        body: "一个普通的周末。",
        mediaIds: [],
        profileIds: [],
        profileNames: [],
      }],
      entryCount: 1,
    }));
    expect(result.coverMediaId).toBeNull();
    expect(result.media).toEqual([]);
    expect(result.highlights[0].title).toBe("一起吃晚饭");
    expect(result.counts.entries).toBe(1);
  });
});
