import "server-only";

import { prisma } from "@/lib/db";
import type { AppContext } from "@/lib/auth";
import { assetWhere, profileWhere } from "@/lib/access";
import type { ProfileOption } from "@/components/pickers/ProfilePicker";

export async function profileOptions(context: AppContext): Promise<ProfileOption[]> {
  const profiles = await prisma.familyProfile.findMany({
    where: profileWhere({ userId: context.user.id, householdId: context.household.id }),
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      profileType: true,
      avatarMediaId: true,
    },
  });
  // 记录时通常先选家人，再是好友，最后是宠物。
  const typeOrder: Record<string, number> = { PERSON: 0, FRIEND: 1, PET: 2 };
  profiles.sort(
    (a, b) => (typeOrder[a.profileType] ?? 3) - (typeOrder[b.profileType] ?? 3),
  );

  const avatarIds = profiles.map((profile) => profile.avatarMediaId).filter((id): id is string => Boolean(id));
  const avatars = avatarIds.length
    ? await prisma.media.findMany({
        where: {
          id: { in: avatarIds },
          householdId: context.household.id,
          status: "ACTIVE",
          OR: [{ visibility: "HOUSEHOLD" }, { uploadedBy: context.user.id }],
        },
        select: { id: true },
      })
    : [];
  const allowed = new Set(avatars.map((avatar) => avatar.id));

  return profiles.map((profile) => ({
    id: profile.id,
    name: profile.name,
    profileType: profile.profileType,
    avatarUrl:
      profile.avatarMediaId && allowed.has(profile.avatarMediaId)
        ? `/api/media/${profile.avatarMediaId}/thumb`
        : null,
  }));
}

export type AssetOption = {
  id: string;
  name: string;
  category: string;
  photoUrl?: string | null;
};

export async function assetOptions(context: AppContext): Promise<AssetOption[]> {
  const assets = await prisma.asset.findMany({
    where: assetWhere({ userId: context.user.id, householdId: context.household.id }),
    orderBy: [{ category: "asc" }, { name: "asc" }],
    take: 200,
    select: { id: true, name: true, category: true, photoMediaId: true },
  });

  const photoIds = assets
    .map((asset) => asset.photoMediaId)
    .filter((id): id is string => Boolean(id));
  const photos = photoIds.length
    ? await prisma.media.findMany({
        where: {
          id: { in: photoIds },
          householdId: context.household.id,
          status: "ACTIVE",
          OR: [{ visibility: "HOUSEHOLD" }, { uploadedBy: context.user.id }],
        },
        select: { id: true },
      })
    : [];
  const allowed = new Set(photos.map((photo) => photo.id));

  return assets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    category: asset.category,
    photoUrl:
      asset.photoMediaId && allowed.has(asset.photoMediaId)
        ? `/api/media/${asset.photoMediaId}/thumb`
        : null,
  }));
}

/** 从最近用过的地点里给几个建议，避免每次手动输入。 */
export async function recentLocations(context: AppContext): Promise<string[]> {
  const visibility = {
    householdId: context.household.id,
    OR: [{ visibility: "HOUSEHOLD" }, { createdBy: context.user.id }],
  };
  const [events, tasks, entries] = await Promise.all([
    prisma.calendarEvent.findMany({
      where: { ...visibility, location: { not: null } },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { location: true },
    }),
    prisma.task.findMany({
      where: { ...visibility, location: { not: null } },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { location: true },
    }),
    prisma.entry.findMany({
      where: { ...visibility, location: { not: null } },
      orderBy: { occurredAt: "desc" },
      take: 30,
      select: { location: true },
    }),
  ]);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const row of [...events, ...tasks, ...entries]) {
    const value = row.location?.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
    if (result.length >= 6) break;
  }
  return result;
}

export async function householdTags(context: AppContext): Promise<string[]> {
  const tags = await prisma.tag.findMany({
    where: { householdId: context.household.id },
    orderBy: { name: "asc" },
    take: 60,
    select: { name: true },
  });
  return tags.map((tag) => tag.name);
}

export async function memberOptions(
  context: AppContext,
): Promise<{ id: string; name: string; role: string }[]> {
  const members = await prisma.householdMember.findMany({
    where: { householdId: context.household.id },
    include: { user: { select: { id: true, displayName: true } } },
    orderBy: { createdAt: "asc" },
  });
  return members.map((member) => ({
    id: member.user.id,
    name: member.user.displayName,
    role: member.role,
  }));
}
