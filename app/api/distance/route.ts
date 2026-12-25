import { DateTime } from "luxon";
import { NextResponse } from "next/server";
import { getApiContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { haversineDistanceMeters, isValidCoordinate } from "@/lib/distance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ACCURACY_METERS = 100;
const MAX_PEER_LOCATION_AGE_MS = 20 * 60 * 1000;
const MIN_SAMPLE_INTERVAL_MS = 5 * 60 * 1000;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: Request) {
  const context = await getApiContext();
  if (!context) return jsonError("请先登录", 401);

  const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
  if (typeof body?.enabled !== "boolean") return jsonError("共享设置无效", 400);

  const enabled = body.enabled;
  await prisma.locationConsent.upsert({
    where: {
      householdId_userId: {
        householdId: context.household.id,
        userId: context.user.id,
      },
    },
    create: {
      householdId: context.household.id,
      userId: context.user.id,
      enabled,
    },
    update: enabled
      ? { enabled: true }
      : {
          enabled: false,
          latitude: null,
          longitude: null,
          accuracyMeters: null,
          locationUpdatedAt: null,
        },
  });

  return NextResponse.json({ ok: true, enabled });
}

export async function POST(request: Request) {
  const context = await getApiContext();
  if (!context) return jsonError("请先登录", 401);

  const body = (await request.json().catch(() => null)) as {
    latitude?: unknown;
    longitude?: unknown;
    accuracyMeters?: unknown;
  } | null;
  const latitude = body?.latitude;
  const longitude = body?.longitude;
  const accuracyMeters = body?.accuracyMeters;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    typeof accuracyMeters !== "number" ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0 ||
    !isValidCoordinate({ latitude, longitude })
  ) {
    return jsonError("定位数据无效", 400);
  }
  if (accuracyMeters > MAX_ACCURACY_METERS) {
    return NextResponse.json(
      { saved: false, reason: "LOW_ACCURACY", error: "当前定位精度不足，本次没有计入心跳。" },
      { status: 422 },
    );
  }

  const now = new Date();
  const dayKey =
    DateTime.fromJSDate(now).setZone(context.household.timezone).toISODate() ||
    now.toISOString().slice(0, 10);

  const result = await prisma.$transaction(async (tx) => {
    const ownConsent = await tx.locationConsent.findUnique({
      where: {
        householdId_userId: {
          householdId: context.household.id,
          userId: context.user.id,
        },
      },
    });
    if (!ownConsent?.enabled) return { allowed: false, measuredPairs: 0 };

    if (
      ownConsent.locationUpdatedAt &&
      now.getTime() - ownConsent.locationUpdatedAt.getTime() < MIN_SAMPLE_INTERVAL_MS
    ) {
      return { allowed: true, measuredPairs: 0 };
    }

    await tx.locationConsent.update({
      where: {
        householdId_userId: {
          householdId: context.household.id,
          userId: context.user.id,
        },
      },
      data: {
        latitude,
        longitude,
        accuracyMeters,
        locationUpdatedAt: now,
      },
    });

    const peers = await tx.locationConsent.findMany({
      where: {
        householdId: context.household.id,
        enabled: true,
        userId: { not: context.user.id },
        latitude: { not: null },
        longitude: { not: null },
        accuracyMeters: { lte: MAX_ACCURACY_METERS },
        locationUpdatedAt: { gte: new Date(now.getTime() - MAX_PEER_LOCATION_AGE_MS) },
      },
      select: {
        userId: true,
        latitude: true,
        longitude: true,
        locationUpdatedAt: true,
      },
    });

    let measuredPairs = 0;
    for (const peer of peers) {
      if (
        peer.latitude === null ||
        peer.longitude === null ||
        !peer.locationUpdatedAt ||
        Math.abs(now.getTime() - peer.locationUpdatedAt.getTime()) > MAX_PEER_LOCATION_AGE_MS
      ) {
        continue;
      }

      const [userAId, userBId] = [context.user.id, peer.userId].sort();
      const distanceMeters = haversineDistanceMeters(
        { latitude, longitude },
        { latitude: peer.latitude, longitude: peer.longitude },
      );
      const where = {
        householdId_userAId_userBId_dayKey: {
          householdId: context.household.id,
          userAId,
          userBId,
          dayKey,
        },
      };
      const existing = await tx.distanceHeartbeat.findUnique({ where });
      if (
        existing &&
        now.getTime() - existing.lastMeasuredAt.getTime() < MIN_SAMPLE_INTERVAL_MS
      ) {
        continue;
      }

      if (existing) {
        await tx.distanceHeartbeat.update({
          where,
          data: {
            sampleCount: { increment: 1 },
            totalDistanceMeters: { increment: distanceMeters },
            minDistanceMeters: Math.min(existing.minDistanceMeters, distanceMeters),
            maxDistanceMeters: Math.max(existing.maxDistanceMeters, distanceMeters),
            lastDistanceMeters: distanceMeters,
            lastMeasuredAt: now,
          },
        });
      } else {
        await tx.distanceHeartbeat.create({
          data: {
            householdId: context.household.id,
            userAId,
            userBId,
            dayKey,
            sampleCount: 1,
            totalDistanceMeters: distanceMeters,
            minDistanceMeters: distanceMeters,
            maxDistanceMeters: distanceMeters,
            lastDistanceMeters: distanceMeters,
            lastMeasuredAt: now,
          },
        });
      }
      measuredPairs += 1;
    }

    return { allowed: true, measuredPairs };
  });

  if (!result.allowed) return jsonError("请先开启距离共享", 403);
  return NextResponse.json({ saved: true, measuredPairs: result.measuredPairs });
}
