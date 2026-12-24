import { describe, expect, it } from "vitest";
import {
  canEditEntry,
  canViewEntry,
  canViewMedia,
  canViewTrashEntry,
  profileWhere,
  trashEntryWhere,
} from "@/lib/access";

const owner = { userId: "user-a", householdId: "home-1" };
const partner = { userId: "user-b", householdId: "home-1" };
const stranger = { userId: "user-c", householdId: "home-2" };

const shared = { householdId: "home-1", createdBy: "user-a", visibility: "HOUSEHOLD", status: "PUBLISHED" };
const legacyPrivate = { householdId: "home-1", createdBy: "user-a", visibility: "PRIVATE", status: "PUBLISHED" };
const draft = { householdId: "home-1", createdBy: "user-a", visibility: "PRIVATE", status: "DRAFT" };

describe("household-wide content access", () => {
  it("shows shared and legacy-private entries to every household member", () => {
    expect(canViewEntry(shared, owner)).toBe(true);
    expect(canViewEntry(shared, partner)).toBe(true);
    expect(canViewEntry(legacyPrivate, partner)).toBe(true);
  });

  it("shares drafts inside the household while keeping deleted and cross-household content hidden", () => {
    expect(canViewEntry(draft, partner)).toBe(true);
    expect(canViewEntry({ ...shared, status: "DELETED" }, partner)).toBe(false);
    expect(canViewEntry(shared, stranger)).toBe(false);
  });

  it("allows every household member to edit household content, regardless of creator", () => {
    expect(canEditEntry(shared, owner)).toBe(true);
    expect(canEditEntry(shared, partner)).toBe(true);
    expect(canEditEntry(legacyPrivate, partner)).toBe(true);
    expect(canEditEntry(shared, stranger)).toBe(false);
  });

  it("limits profile queries to householdId only", () => {
    expect(profileWhere(owner)).toEqual({ householdId: "home-1" });
  });
});

describe("shared household recycle bin", () => {
  const deleted = {
    householdId: "home-1",
    createdBy: "user-a",
    visibility: "PRIVATE",
    status: "DELETED",
  };

  it("lets all household members see deleted entries, including legacy drafts", () => {
    expect(trashEntryWhere(owner)).toEqual({ householdId: "home-1", status: "DELETED" });
    expect(canViewTrashEntry({ ...deleted, deletedFromStatus: "DRAFT" }, partner)).toBe(true);
    expect(canViewTrashEntry({ ...deleted, deletedFromStatus: null }, partner)).toBe(true);
  });

  it("does not expose active or cross-household entries", () => {
    expect(canViewTrashEntry({ ...deleted, status: "PUBLISHED", deletedFromStatus: "PUBLISHED" }, partner)).toBe(false);
    expect(canViewTrashEntry({ ...deleted, deletedFromStatus: "PUBLISHED" }, stranger)).toBe(false);
  });
});

describe("media access", () => {
  const photo = { householdId: "home-1", uploadedBy: "user-a", visibility: "PRIVATE", status: "ACTIVE" };

  it("shares legacy-private media with every member of the household", () => {
    expect(canViewMedia(photo, owner)).toBe(true);
    expect(canViewMedia(photo, partner)).toBe(true);
  });

  it("hides deleted media and media from other households", () => {
    expect(canViewMedia({ ...photo, status: "DELETED" }, owner)).toBe(false);
    expect(canViewMedia(photo, stranger)).toBe(false);
  });
});
