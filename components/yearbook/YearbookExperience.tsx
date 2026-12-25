"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode, TouchEvent as ReactTouchEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookHeart,
  CalendarDays,
  Check,
  Film,
  Heart,
  LockKeyhole,
  MapPin,
  Pencil,
  Users,
} from "lucide-react";
import { saveYearbookAction } from "@/app/actions/yearbook";
import {
  finalizeYearbookSnapshot,
  type YearbookSnapshot,
} from "@/lib/yearbook-curation";

type Slide =
  | { kind: "cover" }
  | { kind: "month"; month: number }
  | { kind: "closing" };

const KIND_LABEL: Record<string, string> = {
  entry: "生活记录",
  event: "日历时刻",
  birthday: "生日",
  trip: "旅行足迹",
};

export function YearbookExperience({
  initialSnapshot,
  saved,
  savedAt,
  householdName,
  finalizationAvailable,
}: {
  initialSnapshot: YearbookSnapshot;
  saved: boolean;
  savedAt: string | null;
  householdName: string;
  finalizationAvailable: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialSnapshot.title);
  const [selectedMediaIds, setSelectedMediaIds] = useState(
    initialSnapshot.media.map((item) => item.id),
  );
  const [editing, setEditing] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const snapshot = useMemo(
    () => finalizeYearbookSnapshot(initialSnapshot, selectedMediaIds, title),
    [initialSnapshot, selectedMediaIds, title],
  );

  const slides: Slide[] = [
    { kind: "cover" },
    ...snapshot.months
      .filter((item) => item.mediaIds.length > 0 || item.highlightCount > 0)
      .map((item) => ({ kind: "month" as const, month: item.month })),
    { kind: "closing" },
  ];
  const displayIndex = Math.min(slideIndex, slides.length - 1);
  const currentSlide = slides[displayIndex] ?? slides[0];
  const mediaById = useMemo(
    () => new Map(snapshot.media.map((item) => [item.id, item])),
    [snapshot.media],
  );
  const activeMonth =
    currentSlide.kind === "month"
      ? snapshot.months.find((item) => item.month === currentSlide.month)
      : null;
  const activeMonthHighlights =
    currentSlide.kind === "month"
      ? snapshot.highlights.filter((item) => Number(item.date.slice(5, 7)) === currentSlide.month)
      : [];
  const activeMonthHighlight = activeMonthHighlights[0] ?? null;
  const activeMediaCandidate =
    currentSlide.kind === "month"
      ? activeMonth?.mediaIds.map((id) => mediaById.get(id)).find((item) => Boolean(item?.thumbUrl)) ?? null
      : mediaById.get(snapshot.coverMediaId ?? "") ?? null;
  const activeMedia = activeMediaCandidate;
  const activeMediaUrl = activeMedia?.thumbUrl ?? null;
  const canSave =
    finalizationAvailable &&
    (snapshot.media.length > 0 ||
      snapshot.highlights.length > 0 ||
      snapshot.counts.completedTasks > 0 ||
      snapshot.counts.visitedPlaces > 0);

  function moveSlide(direction: -1 | 1) {
    setSlideIndex(Math.max(0, Math.min(slides.length - 1, displayIndex + direction)));
  }

  function handleTouchStart(event: ReactTouchEvent<HTMLElement>) {
    const touch = event.changedTouches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 52 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;

    moveSlide(deltaX < 0 ? 1 : -1);
  }

  function toggleMedia(id: string) {
    setSelectedMediaIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function confirmYearbook() {
    setError("");
    startTransition(async () => {
      const result = await saveYearbookAction({
        year: snapshot.year,
        title: title.trim() || snapshot.title,
        selectedMediaIds,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  const year = snapshot.year;
  const heroTitle =
    currentSlide.kind === "cover"
      ? snapshot.title
      : currentSlide.kind === "closing"
        ? "这一年，值得珍藏"
        : `${year}年${currentSlide.month}月`;
  const heroSubtitle =
    currentSlide.kind === "cover"
      ? `${householdName} · 把这一年的生活留在这里`
      : currentSlide.kind === "closing"
        ? `${snapshot.counts.activeMonths} 个月有记录 · ${snapshot.highlights.length} 个精选时刻`
        : activeMonth
          ? activeMonth.mediaIds.length > 0
            ? `这个月，留下了 ${activeMonth.mediaIds.length} 组精选影像`
            : "这一月的故事，藏在日历与生活记录里"
          : "";

  return (
    <div className="yearbook-experience space-y-7">
      <section
        className="relative isolate touch-pan-y overflow-hidden rounded-[28px] bg-ink text-white shadow-sm"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStart.current = null; }}
      >
        {activeMedia && activeMediaUrl ? (
          <img
            key={activeMedia.id}
            src={activeMediaUrl}
            alt=""
            className="absolute inset-0 -z-20 h-full w-full object-cover"
            fetchPriority="high"
          />
        ) : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
        <div className="flex min-h-[430px] flex-col justify-between gap-8 p-5 sm:min-h-[520px] sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
              HomeHi · Year in Review
            </p>
            {saved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/20 px-2.5 py-1 text-[10px] text-white/85 backdrop-blur">
                <LockKeyhole size={11} /> 已保存
              </span>
            ) : (
              <span className="rounded-full border border-white/25 bg-black/20 px-2.5 py-1 text-[10px] text-white/85 backdrop-blur">
                {finalizationAvailable ? "年度已结束 · 可正式保存" : "年度进行中 · 预览模式"}
              </span>
            )}
          </div>

          <div className="max-w-[680px]">
            <div className="mb-5 flex gap-1" aria-label={`第 ${displayIndex + 1} 页，共 ${slides.length} 页`}>
              {slides.map((slide, index) => (
                <span
                  key={slide.kind === "month" ? `month-${slide.month}` : slide.kind}
                  className={`h-1 flex-1 rounded-full ${index <= displayIndex ? "bg-white" : "bg-white/35"}`}
                />
              ))}
            </div>
            <p className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-white/75">
              {currentSlide.kind === "cover"
                ? "A YEAR TO REMEMBER"
                : currentSlide.kind === "closing"
                  ? "THE YEAR WE SHARED"
                  : `CHAPTER ${String(currentSlide.month).padStart(2, "0")}`}
            </p>
            <h2 className="font-display text-[38px] leading-[1.04] tracking-tight sm:text-[56px]">
              {heroTitle}
            </h2>
            <p className="mt-3 max-w-[520px] text-[13px] leading-relaxed text-white/85 sm:text-[15px]">
              {heroSubtitle}
            </p>
            {currentSlide.kind === "cover" ? (
              <div className="mt-6 flex flex-wrap gap-2 text-[11px] text-white/90">
                <span className="rounded-full border border-white/30 bg-black/20 px-3 py-1.5 backdrop-blur">
                  {snapshot.counts.photos.toLocaleString()} 张照片
                </span>
                <span className="rounded-full border border-white/30 bg-black/20 px-3 py-1.5 backdrop-blur">
                  {snapshot.counts.videos.toLocaleString()} 段视频
                </span>
                <span className="rounded-full border border-white/30 bg-black/20 px-3 py-1.5 backdrop-blur">
                  {snapshot.counts.calendarEvents.toLocaleString()} 个日程时刻
                </span>
              </div>
            ) : null}
            {currentSlide.kind === "month" && activeMonthHighlight ? (
              <div className="mt-5 max-w-[540px] rounded-2xl border border-white/25 bg-black/25 px-4 py-3 backdrop-blur-sm">
                <p className="text-[9px] font-semibold tracking-[0.16em] text-white/65">
                  {KIND_LABEL[activeMonthHighlight.kind] ?? "家庭时刻"} · {activeMonthHighlight.date.slice(5).replace("-", "/")}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-white">
                  {activeMonthHighlight.title}
                </p>
                {activeMonthHighlight.location ? (
                  <p className="mt-1 text-[10px] text-white/75">{activeMonthHighlight.location}</p>
                ) : null}
              </div>
            ) : null}
            {currentSlide.kind === "month" && activeMonth?.mediaIds.length ? (
              <div className="mt-4 flex gap-2">
                {activeMonth.mediaIds
                  .filter((id) => id !== activeMedia?.id)
                  .map((id) => ({ id, item: mediaById.get(id) }))
                  .filter((entry) => Boolean(entry.item?.thumbUrl))
                  .slice(0, 3)
                  .map(({ id, item }) => (
                    <img
                      key={id}
                      src={item?.thumbUrl ?? ""}
                      alt={item?.caption || ""}
                      className="h-14 w-14 rounded-xl border border-white/35 object-cover shadow-lg sm:h-[72px] sm:w-[72px]"
                      loading="lazy"
                    />
                  ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1" role="group" aria-label="年度回忆翻页">
            <button
              type="button"
              onClick={() => moveSlide(-1)}
              disabled={displayIndex === 0}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-black/20 text-white/90 shadow-sm backdrop-blur-md transition hover:border-white/45 hover:bg-white/15 active:scale-95 disabled:cursor-default disabled:opacity-20"
              aria-label="上一页"
              title="上一页"
            >
              <ArrowLeft size={16} strokeWidth={1.8} />
            </button>
            <span
              className="min-w-[3.5rem] select-none text-center text-[9px] font-medium tracking-[0.18em] text-white/50 tabular-nums"
              role="status"
              aria-live="polite"
              aria-label={`第 ${displayIndex + 1} 页，共 ${slides.length} 页`}
            >
              <span className="text-white/85">{String(displayIndex + 1).padStart(2, "0")}</span>
              <span className="mx-1 text-white/35">/</span>
              {String(slides.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => moveSlide(1)}
              disabled={displayIndex === slides.length - 1}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-black/20 text-white/90 shadow-sm backdrop-blur-md transition hover:border-white/45 hover:bg-white/15 active:scale-95 disabled:cursor-default disabled:opacity-20"
              aria-label="下一页"
              title="下一页"
            >
              <ArrowRight size={16} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={<Heart size={16} />} value={snapshot.counts.photos} label="照片记录" />
        <StatCard icon={<Film size={16} />} value={snapshot.counts.videos} label="视频记录" />
        <StatCard icon={<BookHeart size={16} />} value={snapshot.counts.entries} label="生活记录" />
        <StatCard icon={<CalendarDays size={16} />} value={snapshot.counts.calendarEvents} label="日历时刻" />
        <StatCard icon={<Check size={16} />} value={snapshot.counts.completedTasks} label="待办完成次数" />
        <StatCard icon={<MapPin size={16} />} value={snapshot.counts.visitedPlaces} label="旅行打卡" />
      </section>

      {snapshot.months.some((item) => item.mediaIds.length > 0 || item.highlightCount > 0) ? (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">The year in moments</p>
              <h2 className="font-display mt-1 text-[24px]">十二个月的片段</h2>
            </div>
            <span className="text-[11px] text-muted">{snapshot.counts.activeMonths} 个月有记录</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {snapshot.months.map((month) => {
              const monthCover = month.mediaIds
                .map((id) => mediaById.get(id))
                .find((item) => Boolean(item?.thumbUrl));
              return (
                <button
                  key={month.month}
                  type="button"
                  onClick={() => {
                    const index = slides.findIndex(
                      (slide) => slide.kind === "month" && slide.month === month.month,
                    );
                    if (index >= 0) setSlideIndex(index);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="group overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-sm"
                >
                  {monthCover?.thumbUrl ? (
                    <img
                      src={monthCover.thumbUrl}
                      alt=""
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.025]"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center bg-raised text-faint">
                      <CalendarDays size={22} strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="p-3">
                    <p className="text-[13px] font-semibold">{month.label}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {month.mediaIds.length} 组精选 · {month.highlightCount} 个时刻
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {snapshot.highlights.length > 0 ? (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">The moments we kept</p>
              <h2 className="font-display mt-1 text-[24px]">值得记住的日子</h2>
            </div>
            <span className="text-[11px] text-muted">{snapshot.highlights.length} 个精选</span>
          </div>
          <div className="card divide-y divide-line overflow-hidden">
            {snapshot.highlights.map((item) => (
              <div key={item.id} className="flex items-start gap-3 px-4 py-3.5">
                <div className="w-[54px] shrink-0 pt-0.5">
                  <p className="text-[11px] font-semibold tabular-nums text-muted">
                    {item.date.slice(5).replace("-", "/")}
                  </p>
                  <p className="mt-0.5 text-[9px] text-faint">{KIND_LABEL[item.kind] ?? "家庭时刻"}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{item.title}</p>
                  {item.description ? (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">{item.description}</p>
                  ) : null}
                  {item.location ? (
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-faint">
                      <MapPin size={10} /> {item.location}
                    </p>
                  ) : null}
                  {item.profileNames.length > 0 ? (
                    <p className="mt-1 text-[10px] text-faint">{item.profileNames.join(" · ")}</p>
                  ) : null}
                </div>
                {item.mediaIds[0] && mediaById.get(item.mediaIds[0])?.thumbUrl ? (
                  <img
                    src={mediaById.get(item.mediaIds[0])!.thumbUrl!}
                    alt=""
                    loading="lazy"
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {snapshot.profiles.length > 0 ? (
        <section>
          <div className="mb-3">
            <p className="eyebrow">Our people</p>
            <h2 className="font-display mt-1 text-[24px]">家庭成员的这一年</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {snapshot.profiles.map((profile) => {
              const cover = profile.coverMediaId ? mediaById.get(profile.coverMediaId) : null;
              return (
                <div key={profile.id} className="card flex items-center gap-3 p-3.5">
                  {cover?.thumbUrl ? (
                    <img src={cover.thumbUrl} alt="" className="h-12 w-12 rounded-2xl object-cover" loading="lazy"/>
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raised text-muted">
                      <Users size={19} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{profile.name}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {profile.momentCount} 个关联时刻 · {profile.photoCount} 张精选照片
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="yearbook-selection space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Curated moments</p>
            <h2 className="font-display mt-1 text-[24px]">年度精选影像</h2>
            <p className="mt-1 text-[11px] text-muted">
              {snapshot.media.length} / {initialSnapshot.media.length} 张精选影像
            </p>
          </div>
          {!saved ? (
            <button
              type="button"
              onClick={() => setEditing((value) => !value)}
              className="btn btn-outline btn-sm"
              aria-pressed={editing}
            >
              <Pencil size={13} /> {editing ? "完成选择" : "编辑精选"}
            </button>
          ) : null}
        </div>

        {editing && !saved ? (
          <p className="rounded-xl bg-raised px-3 py-2 text-[11px] text-muted">
            点选影像可将其从年度回忆中移除或恢复。这里只调整精选，不会删除原始媒体。
          </p>
        ) : null}

        {initialSnapshot.media.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {initialSnapshot.media.map((item) => {
              const selected = selectedMediaIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (editing && !saved ? toggleMedia(item.id) : undefined)}
                  disabled={!editing || saved}
                  aria-pressed={selected}
                  aria-label={`${selected ? "从年度回忆中移除" : "恢复到年度回忆"}${item.mediaType === "VIDEO" ? "视频" : "照片"} ${item.caption || item.date}`}
                  className={`group relative aspect-square overflow-hidden rounded-xl bg-raised text-left outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${selected ? "" : "opacity-35"} ${editing ? "cursor-pointer" : "cursor-default"}`}
                >
                  {item.thumbUrl ? (
                    <img
                      src={item.thumbUrl}
                      alt={item.caption || ""}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-white/75">
                      <Film size={22} />
                    </span>
                  )}
                  {item.mediaType === "VIDEO" ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-1.5 py-1 text-white">
                      <Film size={11} />
                    </span>
                  ) : null}
                  {item.favorite ? (
                    <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/45 p-1 text-white">
                      <Heart size={11} fill="currentColor" />
                    </span>
                  ) : null}
                  {editing ? (
                    <span className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border text-white ${selected ? "border-white bg-black/65" : "border-white/70 bg-black/20"}`}>
                      {selected ? <Check size={12} /> : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-[12px] text-muted">
            这一年暂时没有可用的照片或视频精选。
          </p>
        )}
      </section>

      <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          {saved ? (
            <>
              <div className="flex items-center gap-2 text-[13px] font-semibold">
                <LockKeyhole size={15} /> 这份年度回忆已固定保存
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {savedAt ? `保存于 ${savedAt}` : "已保存为家庭年度档案"}。之后新增的照片不会改变精选列表；原始媒体被彻底删除后，其影像仍可能无法显示。
              </p>
            </>
          ) : (
            <>
              <label htmlFor="yearbook-title" className="mb-1 block text-[11px] font-semibold text-muted">
                年度回忆标题
              </label>
              <input
                id="yearbook-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={64}
                className="field w-full max-w-[320px]"
              />
              <p className="mt-1 text-[10.5px] text-muted">
                {finalizationAvailable
                  ? "确认后固定当前精选与顺序；原始媒体仍由照片库管理，彻底删除源文件可能导致回忆中的影像无法显示。"
                  : `当前年度尚未结束。你可以继续预览和调整，但这些调整不会固定为最终档案；请在 ${year + 1} 年 1 月 1 日后重新检查并保存。 `}
              </p>
            </>
          )}
        </div>
        {!saved ? (
          <button
            type="button"
            onClick={confirmYearbook}
            disabled={isPending || !canSave}
            className="btn btn-primary shrink-0"
            title={!finalizationAvailable ? `次年 1 月 1 日起开放正式保存` : undefined}
          >
            <BookHeart size={15} /> {isPending ? "正在保存…" : finalizationAvailable ? "保存年度回忆" : "次年开放保存"}
          </button>
        ) : null}
      </section>

      {error ? (
        <p role="alert" className="rounded-xl border border-danger/25 bg-danger/5 px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function StatCard({
  icon,
  value,
  label,
}: {
  icon: ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="card flex items-center gap-2.5 p-3 sm:gap-3 sm:p-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-raised text-muted">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[19px] font-semibold tabular-nums leading-tight">{value.toLocaleString()}</span>
        <span className="mt-0.5 block truncate text-[10px] text-muted">{label}</span>
      </span>
    </div>
  );
}
