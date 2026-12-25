import { DateTime } from "luxon";
import { requireContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DistanceHeartbeatExperience } from "@/components/distance/DistanceHeartbeatExperience";

export default async function DistancePage() {
  const context = await requireContext();
  const currentMonth = DateTime.now().setZone(context.household.timezone).toFormat("yyyy-MM");
  const firstDay = DateTime.now()
    .setZone(context.household.timezone)
    .minus({ months: 11 })
    .startOf("month")
    .toISODate()!;

  const [memberships, consents, records] = await Promise.all([
    prisma.householdMember.findMany({
      where: { householdId: context.household.id },
      include: {
        user: {
          select: { id: true, displayName: true, avatarMediaId: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.locationConsent.findMany({
      where: { householdId: context.household.id },
      select: { userId: true, enabled: true },
    }),
    prisma.distanceHeartbeat.findMany({
      where: {
        householdId: context.household.id,
        dayKey: { gte: firstDay },
      },
      orderBy: { dayKey: "asc" },
      select: {
        userAId: true,
        userBId: true,
        dayKey: true,
        sampleCount: true,
        totalDistanceMeters: true,
        minDistanceMeters: true,
        maxDistanceMeters: true,
        lastDistanceMeters: true,
        lastMeasuredAt: true,
      },
    }),
  ]);

  const consentMap = new Map(consents.map((item) => [item.userId, item.enabled]));
  const members = memberships.map((membership) => ({
    id: membership.user.id,
    name: membership.user.displayName,
    avatarUrl: membership.user.avatarMediaId
      ? `/api/media/${membership.user.avatarMediaId}/thumb`
      : null,
    sharing: consentMap.get(membership.user.id) ?? false,
  }));
  const dailyRecords = records.map((record) => ({
    userAId: record.userAId,
    userBId: record.userBId,
    dayKey: record.dayKey,
    sampleCount: record.sampleCount,
    totalDistanceMeters: record.totalDistanceMeters,
    averageDistanceMeters:
      record.sampleCount > 0 ? record.totalDistanceMeters / record.sampleCount : 0,
    minDistanceMeters: record.minDistanceMeters,
    maxDistanceMeters: record.maxDistanceMeters,
    lastDistanceMeters: record.lastDistanceMeters,
    lastMeasuredAt: record.lastMeasuredAt.toISOString(),
    lastMeasuredAtLabel: DateTime.fromJSDate(record.lastMeasuredAt)
      .setZone(context.household.timezone)
      .setLocale("zh-CN")
      .toFormat("M月d日 HH:mm"),
  }));
  const currentUserEnabled = consentMap.get(context.user.id) ?? false;

  return (
    <DistanceHeartbeatExperience
      currentUserEnabled={currentUserEnabled}
      members={members}
      records={dailyRecords}
      currentMonth={currentMonth}
    />
  );
}
