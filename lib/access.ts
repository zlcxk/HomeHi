import type { Prisma } from "@prisma/client";

type Viewer = { userId: string; householdId: string };

/**
 * HomeHi is a household-wide collaboration space. Household membership is
 * the content boundary; creator and uploader fields are attribution only.
 * Legacy visibility columns remain for migration compatibility.
 */
export function entryWhere(viewer: Viewer, includeDeleted = false): Prisma.EntryWhereInput {
  return { householdId: viewer.householdId, ...(includeDeleted ? {} : { status: { not: "DELETED" } }) };
}
export function publishedEntryWhere(viewer: Viewer): Prisma.EntryWhereInput {
  return { ...entryWhere(viewer), status: "PUBLISHED" };
}
export function mediaWhere(viewer: Viewer, includeDeleted = false): Prisma.MediaWhereInput {
  return { householdId: viewer.householdId, ...(includeDeleted ? {} : { status: "ACTIVE" }) };
}
export function eventWhere(viewer: Viewer): Prisma.CalendarEventWhereInput {
  return { householdId: viewer.householdId, status: "ACTIVE" };
}
export function taskWhere(viewer: Viewer): Prisma.TaskWhereInput {
  return { householdId: viewer.householdId };
}
export function profileWhere(viewer: Viewer): Prisma.FamilyProfileWhereInput {
  return { householdId: viewer.householdId };
}
export function assetWhere(viewer: Viewer): Prisma.AssetWhereInput {
  return { householdId: viewer.householdId };
}
export function tripWhere(viewer: Viewer): Prisma.TripWhereInput {
  return { householdId: viewer.householdId };
}
export function canViewEntry(
  entry: { householdId: string; createdBy: string; visibility: string; status?: string },
  viewer: Viewer,
): boolean {
  return entry.householdId === viewer.householdId && entry.status !== "DELETED";
}
export function trashEntryWhere(viewer: Viewer): Prisma.EntryWhereInput {
  return { householdId: viewer.householdId, status: "DELETED" };
}
export function canViewTrashEntry(
  entry: { householdId: string; createdBy: string; visibility: string; deletedFromStatus: string | null; status: string },
  viewer: Viewer,
): boolean {
  return entry.householdId === viewer.householdId && entry.status === "DELETED";
}
export function canViewMedia(
  media: { householdId: string; uploadedBy: string; visibility: string; status: string },
  viewer: Viewer,
): boolean {
  return media.householdId === viewer.householdId && media.status === "ACTIVE";
}
export function canEditEntry(
  entry: { householdId: string; createdBy: string; visibility: string },
  viewer: Viewer,
): boolean {
  return entry.householdId === viewer.householdId;
}
