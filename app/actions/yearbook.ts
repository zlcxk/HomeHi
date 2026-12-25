"use server";

import { revalidatePath } from "next/cache";
import { DateTime } from "luxon";
import { z } from "zod";
import { getContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildYearbookDraft } from "@/lib/yearbook-data";
import { finalizeYearbookSnapshot } from "@/lib/yearbook-curation";
import { canFinalizeYearbook } from "@/lib/yearbook-policy";

const saveSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  title: z.string().trim().min(1).max(64),
  selectedMediaIds: z.array(z.string().min(8).max(64)).max(36),
});

export type SaveYearbookResult =
  | { ok: true; savedAt: string }
  | { ok: false; error: string };

/** Confirm a generated draft once; the stored snapshot no longer changes with later uploads. */
export async function saveYearbookAction(
  input: z.infer<typeof saveSchema>,
): Promise<SaveYearbookResult> {
  const context = await getContext();
  if (!context) return { ok: false, error: "登录已失效，请重新登录。" };

  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "年度回忆参数无效，请刷新后重试。" };
  const { year, title, selectedMediaIds } = parsed.data;

  const currentYear = DateTime.now().setZone(context.household.timezone).year;
  if (year > currentYear) return { ok: false, error: "还不能生成未来年份的回忆。" };
  if (!canFinalizeYearbook(year, currentYear)) {
    return { ok: false, error: `年度 ${year} 仍在进行中。请在 ${year + 1} 年 1 月 1 日起再正式保存；现在可以继续预览和调整。` };
  }

  const existing = await prisma.yearbook.findUnique({
    where: { householdId_year: { householdId: context.household.id, year } },
    select: { savedAt: true },
  });
  if (existing) {
    return { ok: false, error: "这份年度回忆已经保存。刷新页面即可查看固定版本。" };
  }

  const draft = await buildYearbookDraft(
    { userId: context.user.id, householdId: context.household.id },
    year,
    context.household.timezone,
  );
  const snapshot = finalizeYearbookSnapshot(draft, selectedMediaIds, title);
  const hasContent =
    snapshot.media.length > 0 ||
    snapshot.highlights.length > 0 ||
    snapshot.counts.completedTasks > 0 ||
    snapshot.counts.visitedPlaces > 0;
  if (!hasContent) {
    return { ok: false, error: "这一年还没有足够的家庭记录可以保存。" };
  }

  try {
    const saved = await prisma.yearbook.create({
      data: {
        householdId: context.household.id,
        year,
        title: snapshot.title,
        snapshot: JSON.stringify(snapshot),
        snapshotVersion: snapshot.version,
        mediaCount: snapshot.media.length,
        highlightCount: snapshot.highlights.length,
      },
      select: { savedAt: true },
    });
    revalidatePath("/yearbook");
    return { ok: true, savedAt: saved.savedAt.toISOString() };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { ok: false, error: "这份年度回忆刚刚已被保存，请刷新页面。" };
    }
    throw error;
  }
}
