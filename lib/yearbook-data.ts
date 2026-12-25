import "server-only";

import type { Prisma } from "@prisma/client";
import { DateTime } from "luxon";
import { prisma } from "@/lib/db";
import { eventWhere, publishedEntryWhere } from "@/lib/access";
import { eventRule, occurrencesBetween } from "@/lib/recurrence";
import { birthdayOccursOn } from "@/lib/birthdays";
import { parseStringArray } from "@/lib/json";
import {
  curateYearbook,
  type YearbookCurationInput,
  type YearbookSnapshot,
} from "@/lib/yearbook-curation";

const MEDIA_CANDIDATE_LIMIT = 1_200;
const ENTRY_CANDIDATE_LIMIT = 500;
const EVENT_CANDIDATE_LIMIT = 500;
const TRIP_VISIT_LIMIT = 400;

type Viewer = { userId: string; householdId: string };

export async function buildYearbookDraft(
  viewer: Viewer,
  year: number,
  timezone: string,
): Promise<YearbookSnapshot> {
  const localStart = DateTime.fromObject({ year, month: 1, day: 1 }, { zone: timezone }).startOf("day");
  const naturalYearEnd = localStart.plus({ years: 1 }).minus({ milliseconds: 1 });
  const localNow = DateTime.now().setZone(timezone);
  const localEnd = year === localNow.year && localNow < naturalYearEnd ? localNow : naturalYearEnd;
  const start = localStart.toUTC().toJSDate();
  const end = localEnd.toUTC().toJSDate();
  const mediaDateWhere: Prisma.MediaWhereInput = {
    householdId: viewer.householdId,
    status: "ACTIVE",
    OR: [
      { takenAt: { gte: start, lte: end } },
      { takenAt: null, createdAt: { gte: start, lte: end } },
    ],
  };
  const entryWhere: Prisma.EntryWhereInput = {
    ...publishedEntryWhere(viewer),
    occurredAt: { gte: start, lte: end },
  };

  const monthRanges = Array.from({ length: 12 }, (_, index) => {
    const monthStart = localStart.plus({ months: index });
    const naturalMonthEnd = monthStart.plus({ months: 1 }).minus({ milliseconds: 1 });
    const monthEnd = naturalMonthEnd > localEnd ? localEnd : naturalMonthEnd;
    return {
      start: monthStart.toUTC().toJSDate(),
      end: monthEnd.toUTC().toJSDate(),
    };
  });

  const [
    photoCount,
    videoCount,
    monthlyMediaRows,
    entries,
    entryCount,
    eventRows,
    profiles,
    completedTasks,
    visits,
    visitedPlaces,
  ] = await Promise.all([
    prisma.media.count({ where: { ...mediaDateWhere, mediaType: "IMAGE" } }),
    prisma.media.count({ where: { ...mediaDateWhere, mediaType: "VIDEO" } }),
    Promise.all(
      monthRanges.map(({ start: monthStart, end: monthEnd }) =>
        prisma.media.findMany({
          where: {
            householdId: viewer.householdId,
            status: "ACTIVE",
            mediaType: { in: ["IMAGE", "VIDEO"] },
            OR: [
              { takenAt: { gte: monthStart, lte: monthEnd } },
              {
                takenAt: null,
                createdAt: { gte: monthStart, lte: monthEnd },
              },
            ],
          },
          orderBy: [
            { favorite: "desc" },
            { takenAt: "desc" },
            { createdAt: "desc" },
            { id: "asc" },
          ],
          take: MEDIA_CANDIDATE_LIMIT / 12,
          select: {
            id: true,
            mediaType: true,
            thumbnailKey: true,
            caption: true,
            favorite: true,
            takenAt: true,
            createdAt: true,
            width: true,
            height: true,
          },
        }),
      ),
    ),
    prisma.entry.findMany({
      where: entryWhere,
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      take: ENTRY_CANDIDATE_LIMIT,
      select: {
        id: true,
        title: true,
        entryType: true,
        body: true,
        occurredAt: true,
        media: {
          where: { media: { householdId: viewer.householdId, status: "ACTIVE", mediaType: { in: ["IMAGE", "VIDEO"] } } },
          select: { mediaId: true },
        },
        profiles: {
          select: {
            profile: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.entry.count({ where: entryWhere }),
    prisma.calendarEvent.findMany({
      where: {
        ...eventWhere(viewer),
        recurrenceType: { in: ["NONE", "MONTHLY", "YEARLY"] },
        startsAt: { lte: end },
        OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: start } }],
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      take: EVENT_CANDIDATE_LIMIT,
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        startsAt: true,
        recurrenceType: true,
        recurrenceInterval: true,
        recurrenceUntil: true,
        isLunar: true,
        lunarMonth: true,
        lunarDay: true,
        lunarLeap: true,
        relatedProfileIds: true,
      },
    }),
    prisma.familyProfile.findMany({
      where: { householdId: viewer.householdId },
      orderBy: [{ profileType: "asc" }, { name: "asc" }],
      take: 100,
      select: {
        id: true,
        name: true,
        profileType: true,
        birthday: true,
        birthdayCalendar: true,
        lunarMonth: true,
        lunarDay: true,
        lunarLeap: true,
      },
    }),
    prisma.taskCompletion.count({
      where: {
        completedAt: { gte: start, lte: end },
        task: { householdId: viewer.householdId },
      },
    }),
    prisma.tripVisit.findMany({
      where: {
        visitedAt: { gte: start, lte: end },
        place: { trip: { householdId: viewer.householdId } },
      },
      orderBy: [{ visitedAt: "asc" }, { id: "asc" }],
      take: TRIP_VISIT_LIMIT,
      select: {
        id: true,
        visitedAt: true,
        location: true,
        note: true,
        place: {
          select: {
            name: true,
            region: true,
            address: true,
            trip: { select: { title: true } },
          },
        },
        photos: { select: { mediaId: true } },
      },
    }),
    prisma.tripVisit.count({
      where: {
        visitedAt: { gte: start, lte: end },
        place: { trip: { householdId: viewer.householdId } },
      },
    }),
  ]);

  const mediaRows = monthlyMediaRows.flat();
  const profileNames = new Map(profiles.map((profile) => [profile.id, profile.name]));
  const media = mediaRows.map((row) => {
    const capturedAt = row.takenAt ?? row.createdAt;
    const local = DateTime.fromJSDate(capturedAt).setZone(timezone);
    return {
      id: row.id,
      mediaType: row.mediaType === "VIDEO" ? "VIDEO" as const : "IMAGE" as const,
      date: local.toISODate() ?? local.toFormat("yyyy-MM-dd"),
      month: local.month,
      capturedAt: capturedAt.toISOString(),
      thumbUrl:
        row.thumbnailKey || row.mediaType === "IMAGE"
          ? `/api/media/${row.id}/thumb?v=${encodeURIComponent(row.thumbnailKey ?? "0")}`
          : null,
      caption: row.caption,
      favorite: row.favorite,
      width: row.width,
      height: row.height,
    };
  });

  const entryCandidates = entries.map((entry) => {
    const linkedProfiles = entry.profiles.map((link) => link.profile);
    const local = DateTime.fromJSDate(entry.occurredAt).setZone(timezone);
    return {
      id: entry.id,
      date: local.toISODate() ?? local.toFormat("yyyy-MM-dd"),
      title: entry.title,
      entryType: entry.entryType,
      body: entry.body,
      mediaIds: entry.media.map((link) => link.mediaId),
      profileIds: linkedProfiles.map((profile) => profile.id),
      profileNames: linkedProfiles.map((profile) => profile.name),
    };
  });

  const eventCandidates: YearbookCurationInput["events"] = [];
  for (const event of eventRows) {
    // 高频重复提醒不是纪念事件。保留单次、每月和每年的显式日程。
    if (!["NONE", "MONTHLY", "YEARLY"].includes(event.recurrenceType)) continue;
    const occurrences = occurrencesBetween(
      event.startsAt,
      eventRule(event),
      start,
      end,
      timezone,
      event.recurrenceType === "MONTHLY" ? 12 : 1,
    );
    const profileIds = parseStringArray(event.relatedProfileIds).filter((id) => profileNames.has(id));
    for (const occurrence of occurrences) {
      const local = DateTime.fromJSDate(occurrence).setZone(timezone);
      eventCandidates.push({
        id: event.id,
        date: local.toISODate() ?? local.toFormat("yyyy-MM-dd"),
        title: event.title,
        description: event.description,
        location: event.location,
        profileIds,
        profileNames: profileIds.map((id) => profileNames.get(id)).filter((name): name is string => Boolean(name)),
      });
    }
  }

  const birthdays: YearbookCurationInput["birthdays"] = [];
  const peopleWithBirthdays = profiles.filter(
    (profile) => profile.birthday && ["PERSON", "PET"].includes(profile.profileType),
  );
  for (const profile of peopleWithBirthdays) {
    const daysToScan = Math.floor(localEnd.startOf("day").diff(localStart, "days").days) + 1;
    for (let offset = 0; offset < daysToScan; offset += 1) {
      const day = localStart.plus({ days: offset });
      if (!birthdayOccursOn(profile, day, timezone)) continue;
      birthdays.push({
        id: `birthday:${profile.id}:${day.toFormat("yyyy-MM-dd")}`,
        date: day.toFormat("yyyy-MM-dd"),
        title: `${profile.name}的生日`,
        description: null,
        location: null,
        profileIds: [profile.id],
        profileNames: [profile.name],
      });
    }
  }

  const tripCandidates = visits.map((visit) => {
    const local = DateTime.fromJSDate(visit.visitedAt).setZone(timezone);
    return {
      id: visit.id,
      date: local.toISODate() ?? local.toFormat("yyyy-MM-dd"),
      title: visit.place.trip.title,
      location: visit.location || visit.place.name || visit.place.address || visit.place.region,
      note: visit.note,
      mediaIds: visit.photos.map((photo) => photo.mediaId),
    };
  });

  return curateYearbook({
    year,
    generatedAt: new Date().toISOString(),
    media,
    entries: entryCandidates,
    events: eventCandidates,
    birthdays,
    trips: tripCandidates,
    profiles: profiles.map(({ id, name, profileType }) => ({ id, name, profileType })),
    photoCount,
    videoCount,
    entryCount,
    completedTasks,
    visitedPlaces,
  });
}
