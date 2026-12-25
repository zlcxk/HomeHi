import Link from "next/link";
import { ArrowLeft, ArrowRight, BookHeart } from "lucide-react";
import { DateTime } from "luxon";
import { requireContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/PageHeader";
import { YearbookExperience } from "@/components/yearbook/YearbookExperience";
import { buildYearbookDraft } from "@/lib/yearbook-data";
import type { YearbookSnapshot } from "@/lib/yearbook-curation";
import { canFinalizeYearbook } from "@/lib/yearbook-policy";

export default async function YearbookPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const context = await requireContext();
  const timezone = context.household.timezone;
  const currentYear = DateTime.now().setZone(timezone).year;
  const params = await searchParams;
  const requestedYear = Number(params.year);
  const year =
    Number.isInteger(requestedYear) && requestedYear >= 2000 && requestedYear <= currentYear
      ? requestedYear
      : currentYear;

  const savedRecord = await prisma.yearbook.findUnique({
    where: {
      householdId_year: {
        householdId: context.household.id,
        year,
      },
    },
    select: {
      title: true,
      snapshot: true,
      snapshotVersion: true,
      savedAt: true,
    },
  });

  let snapshot: YearbookSnapshot | null = null;
  let snapshotInvalid = false;
  if (savedRecord) {
    try {
      const parsed = JSON.parse(savedRecord.snapshot) as YearbookSnapshot;
      if (parsed.version !== 1 || parsed.year !== year) throw new Error("Unsupported yearbook snapshot");
      snapshot = parsed;
    } catch {
      // Never replace or disguise a broken frozen snapshot with newly generated content.
      snapshotInvalid = true;
    }
  } else {
    snapshot = await buildYearbookDraft(
      { userId: context.user.id, householdId: context.household.id },
      year,
      timezone,
    );
  }

  const saved = Boolean(savedRecord);
  const finalizationAvailable = canFinalizeYearbook(year, currentYear);
  const previousYear = year - 1;
  const nextYear = year + 1;

  return (
    <div className="page-yearbook space-y-5">
      <PageHeader
        title="年度回忆"
        eyebrow="A year in memories"
        description={
          saved
            ? "这是一份已确认保存的家庭年度档案。"
            : finalizationAvailable
              ? "这一年已经结束。可继续调整精选内容，并保存为家庭年度档案。"
              : `这是 ${year} 年的进行中预览。可以随时浏览和调整，正式保存将在 ${year + 1} 年 1 月 1 日开放。`
        }
        action={
          <div className="flex items-center gap-1.5">
            {year > 2000 ? (
              <Link
                href={`/yearbook?year=${previousYear}`}
                className="icon-btn icon-btn-plain"
                aria-label={`${previousYear}年`}
              >
                <ArrowLeft size={16} />
              </Link>
            ) : null}
            {year < currentYear ? (
              <Link
                href={`/yearbook?year=${nextYear}`}
                className="icon-btn icon-btn-plain"
                aria-label={`${nextYear}年`}
              >
                <ArrowRight size={16} />
              </Link>
            ) : null}
          </div>
        }
      />

      {savedRecord ? (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] text-muted">
          <BookHeart size={14} className="shrink-0 text-accent" />
          <span>
            {savedRecord.title}
          </span>
          <span className="ml-auto shrink-0 tabular-nums">
            {DateTime.fromJSDate(savedRecord.savedAt).setZone(timezone).toFormat("yyyy年M月d日")}
          </span>
        </div>
      ) : null}

      {snapshotInvalid ? (
        <div role="alert" className="rounded-2xl border border-danger/25 bg-danger/5 p-4 text-[12px] leading-relaxed text-danger">
          已保存的年度回忆快照暂时无法读取。原始记录没有被覆盖；请保留数据库备份并检查快照数据后再恢复。
        </div>
      ) : snapshot ? (
        <YearbookExperience
          key={year}
          initialSnapshot={snapshot}
          saved={saved}
          finalizationAvailable={finalizationAvailable}
          savedAt={
            savedRecord
              ? DateTime.fromJSDate(savedRecord.savedAt).setZone(timezone).toFormat("yyyy年M月d日 HH:mm")
              : null
          }
          householdName={context.household.name}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-muted">
        <Link href="/photos" className="transition hover:text-ink">
          返回照片
        </Link>
      </div>
    </div>
  );
}
