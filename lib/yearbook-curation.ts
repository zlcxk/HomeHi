export type YearbookMedia = {
  id: string;
  mediaType: "IMAGE" | "VIDEO";
  date: string;
  month: number;
  thumbUrl: string | null;
  caption: string | null;
  favorite: boolean;
};

export type YearbookHighlight = {
  id: string;
  kind: "entry" | "event" | "birthday" | "trip";
  date: string;
  title: string;
  description: string | null;
  location: string | null;
  mediaIds: string[];
  profileIds: string[];
  profileNames: string[];
};

export type YearbookMonth = {
  month: number;
  label: string;
  mediaIds: string[];
  highlightCount: number;
};

export type YearbookProfile = {
  id: string;
  name: string;
  profileType: string;
  momentCount: number;
  photoCount: number;
  coverMediaId: string | null;
};

export type YearbookSnapshot = {
  version: 1;
  year: number;
  title: string;
  generatedAt: string;
  coverMediaId: string | null;
  media: YearbookMedia[];
  months: YearbookMonth[];
  highlights: YearbookHighlight[];
  profiles: YearbookProfile[];
  counts: {
    photos: number;
    videos: number;
    entries: number;
    calendarEvents: number;
    completedTasks: number;
    visitedPlaces: number;
    activeMonths: number;
  };
};

export type YearbookMediaCandidate = YearbookMedia & {
  capturedAt: string;
  width: number | null;
  height: number | null;
};

export type YearbookEntryCandidate = {
  id: string;
  date: string;
  title: string | null;
  entryType: string;
  body: string | null;
  mediaIds: string[];
  profileIds: string[];
  profileNames: string[];
};

export type YearbookEventCandidate = {
  id: string;
  date: string;
  title: string;
  description: string | null;
  location: string | null;
  profileIds: string[];
  profileNames: string[];
};

export type YearbookTripCandidate = {
  id: string;
  date: string;
  title: string;
  location: string | null;
  note: string | null;
  mediaIds: string[];
};

export type YearbookProfileCandidate = {
  id: string;
  name: string;
  profileType: string;
};

export type YearbookCurationInput = {
  year: number;
  generatedAt: string;
  media: YearbookMediaCandidate[];
  entries: YearbookEntryCandidate[];
  events: YearbookEventCandidate[];
  birthdays: YearbookEventCandidate[];
  trips: YearbookTripCandidate[];
  profiles: YearbookProfileCandidate[];
  photoCount: number;
  videoCount: number;
  entryCount: number;
  completedTasks: number;
  visitedPlaces: number;
};

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function dateScore(date: string, eventDates: Set<string>): number {
  return eventDates.has(date) ? 3 : 0;
}

function entryLabel(entry: YearbookEntryCandidate): string {
  if (entry.title?.trim()) return entry.title.trim();
  if (entry.entryType === "STORY") return "一篇家庭手记";
  if (entry.entryType === "EVENT_RECAP") return "一次特别记录";
  if (entry.entryType === "MOMENT") return "一个生活瞬间";
  return "一段家庭记录";
}

/**
 * Deterministic, explainable curation:
 * - pick up to three moments per month to preserve the year-round rhythm;
 * - prefer favorites, media attached to entries/trips, captions and event dates;
 * - limit same-day selections so a burst cannot dominate a chapter;
 * - never infer people, places or emotions from pixels.
 */
export function curateYearbook(input: YearbookCurationInput): YearbookSnapshot {
  const eventDates = new Set([
    ...input.events.map((item) => item.date),
    ...input.birthdays.map((item) => item.date),
    ...input.trips.map((item) => item.date),
  ]);
  const entryMediaIds = new Set(input.entries.flatMap((item) => item.mediaIds));
  const tripMediaIds = new Set(input.trips.flatMap((item) => item.mediaIds));
  const candidates = input.media.map((item) => {
    const score =
      (item.favorite ? 6 : 0) +
      (entryMediaIds.has(item.id) ? 7 : 0) +
      (tripMediaIds.has(item.id) ? 6 : 0) +
      dateScore(item.date, eventDates) +
      (item.caption?.trim() ? 1 : 0) +
      ((item.width ?? 0) * (item.height ?? 0) >= 1_000_000 ? 1 : 0);
    return { item, score };
  });

  const chosen: YearbookMediaCandidate[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const inMonth = candidates
      .filter(({ item }) => item.month === month)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.item.capturedAt.localeCompare(a.item.capturedAt) ||
          a.item.id.localeCompare(b.item.id),
      );
    const dailyCounts = new Map<string, number>();
    let added = 0;
    for (const candidate of inMonth) {
      if (added >= 3) break;
      const count = dailyCounts.get(candidate.item.date) ?? 0;
      if (count >= 2) continue;
      chosen.push(candidate.item);
      dailyCounts.set(candidate.item.date, count + 1);
      added += 1;
    }
  }

  chosen.sort(
    (a, b) =>
      a.capturedAt.localeCompare(b.capturedAt) ||
      a.id.localeCompare(b.id),
  );
  const media: YearbookMedia[] = chosen.map(({ capturedAt: _capturedAt, width: _width, height: _height, ...item }) => item);
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const coverMediaId =
    [...candidates]
      .filter(({ item }) => mediaById.has(item.id))
      .sort(
        (a, b) =>
          Number(Boolean(b.item.thumbUrl)) - Number(Boolean(a.item.thumbUrl)) ||
          b.score - a.score ||
          a.item.capturedAt.localeCompare(b.item.capturedAt) ||
          a.item.id.localeCompare(b.item.id),
      )[0]?.item.id ?? null;

  const rawHighlights: Array<{ item: YearbookHighlight; score: number }> = [];
  for (const entry of input.entries) {
    rawHighlights.push({
      item: {
        id: `entry:${entry.id}`,
        kind: "entry",
        date: entry.date,
        title: entryLabel(entry),
        description: entry.body?.trim().slice(0, 180) || null,
        location: null,
        mediaIds: entry.mediaIds.filter((id) => mediaById.has(id)),
        profileIds: entry.profileIds,
        profileNames: entry.profileNames,
      },
      score: 8 + Math.min(entry.mediaIds.length, 4) * 2,
    });
  }
  for (const event of input.events) {
    rawHighlights.push({
      item: {
        id: `event:${event.id}:${event.date}`,
        kind: "event",
        date: event.date,
        title: event.title,
        description: event.description?.trim().slice(0, 120) || null,
        location: event.location,
        mediaIds: [],
        profileIds: event.profileIds,
        profileNames: event.profileNames,
      },
      score: 7,
    });
  }
  for (const birthday of input.birthdays) {
    rawHighlights.push({
      item: {
        id: birthday.id,
        kind: "birthday",
        date: birthday.date,
        title: birthday.title,
        description: null,
        location: null,
        mediaIds: [],
        profileIds: birthday.profileIds,
        profileNames: birthday.profileNames,
      },
      score: 8,
    });
  }
  for (const trip of input.trips) {
    rawHighlights.push({
      item: {
        id: `trip:${trip.id}`,
        kind: "trip",
        date: trip.date,
        title: trip.title,
        description: trip.note?.trim().slice(0, 120) || null,
        location: trip.location,
        mediaIds: trip.mediaIds.filter((id) => mediaById.has(id)),
        profileIds: [],
        profileNames: [],
      },
      score: 9 + Math.min(trip.mediaIds.length, 3),
    });
  }

  const highlights = rawHighlights
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.item.date.localeCompare(b.item.date) ||
        a.item.id.localeCompare(b.item.id),
    )
    .slice(0, 18)
    .map(({ item }) => item)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  const profileStats = new Map<
    string,
    { momentCount: number; mediaIds: string[] }
  >();
  for (const highlight of highlights) {
    for (const profileId of highlight.profileIds) {
      const current = profileStats.get(profileId) ?? { momentCount: 0, mediaIds: [] };
      current.momentCount += 1;
      current.mediaIds.push(...highlight.mediaIds);
      profileStats.set(profileId, current);
    }
  }
  const profiles = input.profiles
    .map((profile) => {
      const stats = profileStats.get(profile.id) ?? { momentCount: 0, mediaIds: [] };
      const associatedMedia = unique(stats.mediaIds)
        .map((id) => mediaById.get(id))
        .filter((item) => Boolean(item));
      const associatedPhotos = associatedMedia.filter((item) => item?.mediaType === "IMAGE");
      return {
        id: profile.id,
        name: profile.name,
        profileType: profile.profileType,
        momentCount: stats.momentCount,
        photoCount: associatedPhotos.length,
        coverMediaId: associatedMedia[0]?.id ?? null,
      };
    })
    .filter((profile) => profile.momentCount > 0 || profile.photoCount > 0)
    .sort(
      (a, b) =>
        a.profileType.localeCompare(b.profileType) ||
        a.name.localeCompare(b.name),
    );

  const months: YearbookMonth[] = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const mediaIds = media.filter((item) => item.month === month).map((item) => item.id);
    const highlightCount = highlights.filter(
      (item) => Number(item.date.slice(5, 7)) === month,
    ).length;
    return { month, label: `${month}月`, mediaIds, highlightCount };
  });

  const activeMonths = new Set([
    ...media.map((item) => item.month),
    ...highlights.map((item) => Number(item.date.slice(5, 7))),
  ]).size;

  return {
    version: 1,
    year: input.year,
    title: `我们的 ${input.year}`,
    generatedAt: input.generatedAt,
    coverMediaId,
    media,
    months,
    highlights,
    profiles,
    counts: {
      photos: input.photoCount,
      videos: input.videoCount,
      entries: input.entryCount,
      calendarEvents: input.events.length,
      completedTasks: input.completedTasks,
      visitedPlaces: input.visitedPlaces,
      activeMonths,
    },
  };
}

/** Applies the user's final selection to a generated draft before it is frozen. */
export function finalizeYearbookSnapshot(
  snapshot: YearbookSnapshot,
  selectedMediaIds: string[],
  title: string,
): YearbookSnapshot {
  const allowed = new Set(snapshot.media.map((item) => item.id));
  const selected = new Set(selectedMediaIds.filter((id) => allowed.has(id)));
  const media = snapshot.media.filter((item) => selected.has(item.id));
  const mediaIds = new Set(media.map((item) => item.id));
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const highlights = snapshot.highlights.map((item) => ({
    ...item,
    mediaIds: item.mediaIds.filter((id) => mediaIds.has(id)),
  }));
  const months = snapshot.months.map((item) => ({
    ...item,
    mediaIds: item.mediaIds.filter((id) => mediaIds.has(id)),
  }));
  const profileMedia = new Map<string, string[]>();
  for (const highlight of highlights) {
    for (const profileId of highlight.profileIds) {
      const current = profileMedia.get(profileId) ?? [];
      current.push(...highlight.mediaIds);
      profileMedia.set(profileId, current);
    }
  }
  const profiles = snapshot.profiles.map((profile) => {
    const ids = unique(profileMedia.get(profile.id) ?? []).filter((id) => mediaIds.has(id));
    const photoCount = ids.filter((id) => mediaById.get(id)?.mediaType === "IMAGE").length;
    return { ...profile, photoCount, coverMediaId: ids[0] ?? null };
  });
  const coverMediaId =
    snapshot.coverMediaId && mediaIds.has(snapshot.coverMediaId)
      ? snapshot.coverMediaId
      : media.find((item) => item.thumbUrl)?.id ?? media[0]?.id ?? null;
  const activeMonths = new Set([
    ...media.map((item) => item.month),
    ...highlights.map((item) => Number(item.date.slice(5, 7))),
  ]).size;
  return {
    ...snapshot,
    title: title.trim().slice(0, 64) || snapshot.title,
    coverMediaId,
    media,
    months,
    highlights,
    profiles,
    counts: { ...snapshot.counts, activeMonths },
  };
}
