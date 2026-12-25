import Link from "next/link";
import { DateTime } from "luxon";
import {
  ArrowRight,
  BookHeart,
  Cake,
  CalendarDays,
  Camera,
  CheckCircle2,
  MessagesSquare,
} from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requireContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishedEntryWhere } from "@/lib/access";
import { formatDayLabel, formatTime, greeting, localHourNow } from "@/lib/dates";
import { eventRule, occurrencesBetween } from "@/lib/recurrence";
import { birthdayLunarLabel, birthdayOccursOn } from "@/lib/birthdays";
import { entryCardInclude, toEntryCard } from "@/lib/entries-view";
import { DEMO_SETTING_KEY } from "@/lib/constants";
import { EntryCard } from "@/components/entries/EntryCard";

type AgendaItem = {
  key: string;
  kind: "event" | "task";
  title: string;
  at: Date | null;
  isAllDay: boolean;
  href: string;
  meta?: string;
  location?: string | null;
  overdue?: boolean;
};

export default async function TodayPage() {
  const context = await requireContext();
  const viewer = { userId: context.user.id, householdId: context.household.id };
  const timezone = context.household.timezone;
  const now = new Date();
  const dayStart = DateTime.now().setZone(timezone).startOf("day");
  const dayEnd = dayStart.endOf("day");
  const weekEnd = dayStart.plus({ days: 7 }).endOf("day");
  const dayStartUtc = dayStart.toUTC().toJSDate();
  const dayEndUtc = dayEnd.toUTC().toJSDate();
  const weekEndUtc = weekEnd.toUTC().toJSDate();

  const [events, overdueTasks, todayTasks, upcomingTasks, overdueTaskCount, profiles, topics, recentRows, onThisDayRows, photos, demoSetting] = await Promise.all([
    prisma.calendarEvent.findMany({
      where: {
        householdId: context.household.id,
        status: "ACTIVE",
        OR: [
          {
            recurrenceType: "NONE",
            startsAt: { gte: dayStartUtc, lte: weekEndUtc },
          },
          {
            recurrenceType: { not: "NONE" },
            startsAt: { lte: weekEndUtc },
            OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: dayStartUtc } }],
          },
        ],
      },
      orderBy: { startsAt: "asc" },
      select: {
        id: true,
        title: true,
        location: true,
        startsAt: true,
        isAllDay: true,
        recurrenceType: true,
        recurrenceInterval: true,
        recurrenceUntil: true,
        isLunar: true,
        lunarMonth: true,
        lunarDay: true,
        lunarLeap: true,
      },
    }),
    prisma.task.findMany({
      where: {
        householdId: context.household.id,
        status: "TODO",
        dueAt: { not: null, lt: dayStartUtc },
      },
      orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
      take: 8,
      select: { id: true, title: true, location: true, dueAt: true, priority: true, assigneeUserId: true },
    }),
    prisma.task.findMany({
      where: {
        householdId: context.household.id,
        status: "TODO",
        dueAt: { gte: dayStartUtc, lte: dayEndUtc },
      },
      orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
      take: 50,
      select: { id: true, title: true, location: true, dueAt: true, priority: true, assigneeUserId: true },
    }),
    prisma.task.findMany({
      where: {
        householdId: context.household.id,
        status: "TODO",
        dueAt: { gt: dayEndUtc, lte: weekEndUtc },
      },
      orderBy: [{ dueAt: "asc" }, { priority: "desc" }],
      take: 30,
      select: { id: true, title: true, location: true, dueAt: true, priority: true, assigneeUserId: true },
    }),
    prisma.task.count({
      where: { householdId: context.household.id, status: "TODO", dueAt: { not: null, lt: dayStartUtc } },
    }),
    prisma.familyProfile.findMany({
      where: { householdId: context.household.id, birthday: { not: null } },
      select: {
        id: true,
        name: true,
        birthday: true,
        birthdayCalendar: true,
        lunarMonth: true,
        lunarDay: true,
        lunarLeap: true,
        profileType: true,
      },
    }),
    prisma.topic.findMany({
      where: { householdId: context.household.id, status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        title: true,
        _count: { select: { notes: true, opinions: true, links: true, attachments: true } },
      },
    }),
    prisma.entry.findMany({
      where: publishedEntryWhere(viewer),
      include: entryCardInclude,
      orderBy: { occurredAt: "desc" },
      take: 3,
    }),
    (() => {
      const ranges: Prisma.EntryWhereInput[] = [];
      for (let year = dayStart.year - 1; year >= dayStart.year - 40; year -= 1) {
        const start = DateTime.fromObject(
          { year, month: dayStart.month, day: dayStart.day },
          { zone: timezone },
        );
        if (!start.isValid) continue;
        ranges.push({
          occurredAt: {
            gte: start.startOf("day").toUTC().toJSDate(),
            lte: start.endOf("day").toUTC().toJSDate(),
          },
        });
      }
      return prisma.entry.findMany({
        where: {
          ...publishedEntryWhere(viewer),
          AND: [{ OR: ranges }],
        },
        include: entryCardInclude,
        orderBy: { occurredAt: "desc" },
        take: 4,
      });
    })(),
    prisma.media.findMany({
      where: {
        householdId: context.household.id,
        status: "ACTIVE",
        mediaType: "IMAGE",
      },
      orderBy: [{ takenAt: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: { id: true, thumbnailKey: true },
    }),
    prisma.appSetting.findUnique({ where: { key: DEMO_SETTING_KEY } }),
  ]);

  // 首页年度回忆卡片：家庭时区内 12/25—12/31 预览当年，1/1—1/7 回顾上一年。
  const yearbookSeasonStart = dayStart.month === 12 && dayStart.day >= 25;
  const yearbookSeasonEnd = dayStart.month === 1 && dayStart.day <= 7;
  const yearbookTargetYear = yearbookSeasonStart ? dayStart.year : yearbookSeasonEnd ? dayStart.year - 1 : null;
  const yearbookRecord = yearbookTargetYear
    ? await prisma.yearbook.findUnique({
        where: { householdId_year: { householdId: context.household.id, year: yearbookTargetYear } },
        select: { title: true },
      })
    : null;

  const todayItems: AgendaItem[] = [];
  const upcomingItems: { key: string; title: string; at: Date; isAllDay: boolean; href: string }[] = [];

  for (const event of events) {
    const rule = eventRule(event);
    const todays = occurrencesBetween(event.startsAt, rule, dayStart.toJSDate(), dayEnd.toJSDate(), timezone, 4);
    for (const occurrence of todays) {
      todayItems.push({
        key: `event-${event.id}-${occurrence.toISOString()}`,
        kind: "event",
        title: event.title,
        at: occurrence,
        isAllDay: event.isAllDay,
        href: `/calendar?date=${dayStart.toFormat("yyyy-MM-dd")}`,
        meta: "日程",
        location: event.location,
      });
    }
    {
      const next = occurrencesBetween(
        event.startsAt,
        rule,
        dayStart.plus({ days: 1 }).startOf("day").toJSDate(),
        weekEnd.toJSDate(),
        timezone,
        2,
      );
      for (const occurrence of next) {
        upcomingItems.push({
          key: `event-${event.id}-${occurrence.toISOString()}`,
          title: event.title,
          at: occurrence,
          isAllDay: event.isAllDay,
          href: `/calendar?date=${DateTime.fromJSDate(occurrence, { zone: timezone }).toFormat("yyyy-MM-dd")}`,
        });
      }
    }
  }

  for (const task of [...overdueTasks, ...todayTasks]) {
    if (!task.dueAt) continue;
    todayItems.push({
      key: `task-${task.id}`,
      kind: "task",
      title: task.title,
      at: task.dueAt,
      isAllDay: false,
      href: "/tasks",
      meta: task.priority === "IMPORTANT" ? "重要待办" : "待办",
      location: task.location,
      overdue: task.dueAt.getTime() < dayStart.toMillis(),
    });
  }
  for (const task of upcomingTasks) {
    if (!task.dueAt) continue;
    upcomingItems.push({
      key: `task-${task.id}`,
      title: task.title,
      at: task.dueAt,
      isAllDay: false,
      href: "/tasks",
    });
  }

  todayItems.sort((a, b) => {
    if (!a.at) return 1;
    if (!b.at) return -1;
    return a.at.getTime() - b.at.getTime();
  });
  upcomingItems.sort((a, b) => a.at.getTime() - b.at.getTime());

  const birthdaysToday = profiles.filter((profile) =>
    birthdayOccursOn(profile, dayStart, timezone),
  );

  const recent = recentRows.map((entry) => toEntryCard(entry, viewer));
  const onThisDay = onThisDayRows.map((entry) => toEntryCard(entry, viewer));
  const nextUp = todayItems.find((item) => item.at && item.at.getTime() >= now.getTime());
  const overdueCount = overdueTaskCount;
  const firstName = context.user.displayName.trim().split(/\s+/)[0] || context.user.displayName;
  const dayIsEmpty = todayItems.length === 0 && birthdaysToday.length === 0;
  const lifeIsEmpty = recent.length === 0 && photos.length === 0;

  return (
    <div className="page-today">
      <header className="today-page-header mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{context.household.name} · HomeHi</p>
          <h1 className="font-display mt-1.5 text-[30px] leading-[1.04] tracking-[-0.02em] sm:text-[40px]">
            {greeting(localHourNow(timezone))}，{firstName}
          </h1>
          <p className="mt-1.5 text-[12px] text-faint">
            {dayStart.setLocale("zh-CN").toFormat("yyyy年M月d日 cccc")}
          </p>
        </div>
        <div className="hidden text-right sm:block">
          <span className="display-number block text-[42px] leading-none text-ink">
            {dayStart.toFormat("dd")}
          </span>
          <span className="text-[10px] tracking-[0.16em] text-faint uppercase">
            {dayStart.setLocale("en").toFormat("LLL yyyy")}
          </span>
        </div>
      </header>

      {demoSetting?.value === "true" ? (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-line bg-accent-soft/60 px-3.5 py-2.5">
          <p className="text-[11.5px] leading-relaxed text-muted">当前是示例数据，可随时清空。</p>
          <Link href="/settings/data" className="shrink-0 text-[11.5px] font-semibold text-accent">
            管理
          </Link>
        </div>
      ) : null}

      {yearbookTargetYear ? (
        <Link
          href={`/yearbook?year=${yearbookTargetYear}`}
          className="group mb-6 flex items-center gap-3.5 overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(115deg,var(--accent-soft),var(--paper)_68%)] p-4 transition hover:border-line-strong sm:p-5"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <BookHeart size={20} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">Year in memories · {yearbookTargetYear}</span>
            <span className="mt-1 block font-display text-[21px] leading-tight">{yearbookRecord ? yearbookRecord.title : `我们的 ${yearbookTargetYear}`}</span>
            {!yearbookRecord ? (
              <span className="mt-1 block text-[11.5px] text-muted">
                {yearbookSeasonStart ? "这一年快结束了，先预览并整理值得记住的时刻。" : "新的一年，回看去年留下的照片与家庭时刻。"}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 rounded-full bg-paper/70 px-3 py-2 text-[11px] font-semibold text-accent">{yearbookRecord ? "回看" : yearbookSeasonStart ? "预览" : "整理回忆"}<ArrowRight size={13} className="ml-1 inline" /></span>
        </Link>
      ) : null}

      <div className="today-layout grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="today-primary min-w-0">
      <section className="today-section today-agenda mb-8">
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-[19px] leading-tight">
            今天要做什么
            {todayItems.length > 0 ? (
              <span className="text-[11px] font-normal text-faint">{todayItems.length} 件</span>
            ) : null}
            {overdueCount > 0 ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
                {overdueCount} 件已过期
              </span>
            ) : null}
          </h2>
          <Link href="/calendar" className="text-[11.5px] text-faint transition hover:text-ink">
            日历
          </Link>
        </div>

        {dayIsEmpty ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-dashed border-line-strong px-4 py-3.5">
            <p className="text-[13px] text-muted">今天没有安排，想记点什么就记一点。</p>
            <div className="flex gap-2">
              <Link href="/compose/moment" className="btn btn-primary btn-sm">
                <Camera size={13} /> 记一个瞬间
              </Link>
              <Link href="/compose/event" className="btn btn-outline btn-sm">
                <CalendarDays size={13} /> 加日程
              </Link>
            </div>
          </div>
        ) : (
          <div className="card divide-y divide-line overflow-hidden">
            {birthdaysToday.map((profile) => (
              <div key={`birthday-${profile.id}`} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--gold)_16%,transparent)] text-gold">
                  <Cake size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{profile.name} 的生日</p>
                  <p className="text-[10.5px] text-faint">
                    {birthdayLunarLabel(profile) ||
                      (profile.profileType === "PET" ? "宠物生日" : "生日")}
                  </p>
                </div>
                <Link href={`/profiles/${profile.id}`} className="text-[11.5px] text-accent">
                  看看
                </Link>
              </div>
            ))}

            {todayItems.map((item) => {
              const isNext = item.key === nextUp?.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 transition hover:bg-raised/60 ${
                    isNext ? "bg-accent-soft/35" : ""
                  }`}
                >
                  <span className="w-[46px] shrink-0 text-[11.5px] tabular-nums text-muted">
                    {item.isAllDay ? "全天" : item.at ? formatTime(item.at, timezone) : "—"}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      item.kind === "event"
                        ? "bg-accent-soft text-accent"
                        : item.overdue
                          ? "bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger"
                          : "bg-sage-soft text-sage"
                    }`}
                  >
                    {item.kind === "event" ? <CalendarDays size={13} /> : <CheckCircle2 size={13} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-medium">{item.title}</span>
                      {isNext ? (
                        <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-0.5 text-[9.5px] font-medium text-accent">
                          接下来
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-[10.5px] text-faint">
                      {item.meta}
                      {item.location ? ` · ${item.location}` : ""}
                      {item.overdue ? " · 已过期" : ""}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {upcomingItems.length > 0 ? (
        <section className="today-section today-upcoming mb-8">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="font-display text-[19px] leading-tight">接下来几天</h2>
            <Link href="/calendar" className="text-[11.5px] text-faint transition hover:text-ink">
              全部
            </Link>
          </div>
          <div className="card divide-y divide-line overflow-hidden">
            {upcomingItems.slice(0, 4).map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-raised/60"
              >
                <span className="w-[46px] shrink-0 text-[11.5px] text-muted">
                  {formatDayLabel(item.at, timezone)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px]">{item.title}</span>
                <span className="shrink-0 text-[10.5px] text-faint">
                  {item.isAllDay ? "全天" : formatTime(item.at, timezone)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

        </div>
        <div className="today-secondary min-w-0">
      <section className="today-section today-recent mb-8">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="font-display text-[19px] leading-tight">最近的生活</h2>
          <Link href="/timeline" className="text-[11.5px] text-faint transition hover:text-ink">
            全部时光
          </Link>
        </div>

        {photos.length > 0 ? (
          <div className="mb-3 -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {photos.map((photo) => (
              <Link
                key={photo.id}
                href={`/photos/${photo.id}`}
                className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-2xl bg-raised sm:h-24 sm:w-24"
              >
                <img
                  src={`/api/media/${photo.id}/thumb?v=${encodeURIComponent(photo.thumbnailKey || "0")}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </Link>
            ))}
          </div>
        ) : null}

        {recent.length > 0 ? (
          <div className="space-y-3.5">
            {recent.map((entry) => (
              <EntryCard key={entry.id} entry={entry} timezone={timezone} compact />
            ))}
          </div>
        ) : lifeIsEmpty ? (
          <div className="rounded-[20px] border border-dashed border-line-strong px-4 py-5">
            <p className="text-[12.5px] text-muted">照片和瞬间会出现在这里。</p>
            <Link href="/compose/moment" className="btn btn-ghost btn-sm mt-2.5">
              <Camera size={13} /> 记一个瞬间
            </Link>
          </div>
        ) : null}
      </section>

      {topics.length > 0 ? (
        <section className="today-section today-topics mb-8">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="font-display text-[19px] leading-tight">家庭话题</h2>
            <Link href="/topics" className="text-[11.5px] text-faint transition hover:text-ink">
              全部
            </Link>
          </div>
          <div className="card divide-y divide-line overflow-hidden">
            {topics.map((topic) => (
              <Link
                key={topic.id}
                href={`/topics/${topic.id}`}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-raised/60"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <MessagesSquare size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{topic.title}</p>
                  <p className="mt-0.5 text-[10.5px] text-faint">
                    想法 {topic._count.notes} · 意见 {topic._count.opinions}
                  </p>
                </div>
                <ArrowRight size={14} className="shrink-0 text-faint" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {onThisDay.length > 0 ? (
        <section className="today-section today-memory mb-8">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="font-display text-[19px] leading-tight">那年今天</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {onThisDay.slice(0, 2).map((entry) => (
              <Link
                key={entry.id}
                href={`/entries/${entry.id}`}
                className="group relative overflow-hidden rounded-[22px] border border-line bg-raised"
              >
                {entry.media[0]?.thumbUrl ? (
                  <img
                    src={entry.media[0].thumbUrl}
                    alt=""
                    className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-raised">
                    <span className="text-[11px] text-faint">一段旧时光</span>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3.5 pt-10">
                  <p className="text-[10px] tracking-[0.14em] text-white/70 uppercase">
                    {formatDayLabel(entry.occurredAt, timezone)} · 那一年
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[13.5px] font-medium text-white">
                    {entry.title || entry.body || "一张照片"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
        </div>
      </div>
    </div>
  );
}
