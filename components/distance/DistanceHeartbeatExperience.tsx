"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";

type Member = {
  id: string;
  name: string;
  avatarUrl: string | null;
  sharing: boolean;
};

type DailyRecord = {
  userAId: string;
  userBId: string;
  dayKey: string;
  sampleCount: number;
  totalDistanceMeters: number;
  averageDistanceMeters: number;
  minDistanceMeters: number;
  maxDistanceMeters: number;
  lastDistanceMeters: number;
  lastMeasuredAt: string;
  lastMeasuredAtLabel: string;
};

type Pair = {
  key: string;
  userAId: string;
  userBId: string;
  memberA: Member;
  memberB: Member;
  sharing: boolean;
};

function pairKey(a: string, b: string) {
  return [a, b].sort().join(":");
}

function formatDistance(meters: number | null | undefined) {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return "—";
  if (meters > 0 && meters < 1) return "不足 1 米";
  if (meters < 1000) return `${Math.round(meters)} 米`;
  const km = meters / 1000;
  return `${km.toFixed(km >= 100 ? 0 : 1)} 公里`;
}

function monthLabel(month: string) {
  const [year, value] = month.split("-").map(Number);
  return `${year} 年 ${value} 月`;
}

function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(year, value - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(month: string) {
  const [year, value] = month.split("-").map(Number);
  return new Date(year, value, 0).getDate();
}

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const middle = (current.x + next.x) / 2;
    path += ` C ${middle} ${current.y}, ${middle} ${next.y}, ${next.x} ${next.y}`;
  }
  return path;
}

function buildSegments(
  records: DailyRecord[],
  month: string,
  totalDays: number,
  maxValue: number,
) {
  const byDay = new Map(
    records
      .filter((record) => record.dayKey.startsWith(month))
      .map((record) => [Number(record.dayKey.slice(-2)), record]),
  );
  const segments: { x: number; y: number; day: number; value: number; record: DailyRecord }[][] = [];
  let current: { x: number; y: number; day: number; value: number; record: DailyRecord }[] = [];

  for (let day = 1; day <= totalDays; day += 1) {
    const record = byDay.get(day);
    if (!record) {
      if (current.length) segments.push(current);
      current = [];
      continue;
    }
    const x = 38 + ((day - 1) / Math.max(1, totalDays - 1)) * 684;
    const value = record.averageDistanceMeters;
    const y = 178 - (value / maxValue) * 132;
    current.push({ x, y, day, value, record });
  }
  if (current.length) segments.push(current);
  return segments;
}

export function DistanceHeartbeatExperience({
  currentUserEnabled,
  members,
  records,
  currentMonth,
}: {
  currentUserEnabled: boolean;
  members: Member[];
  records: DailyRecord[];
  currentMonth: string;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(currentUserEnabled);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [successNotice, setSuccessNotice] = useState("");
  const [month, setMonth] = useState(currentMonth);
  const [selectedPairKey, setSelectedPairKey] = useState("");

  const pairs = useMemo(() => {
    const byId = new Map(members.map((member) => [member.id, member]));
    const keys = new Set(records.map((record) => pairKey(record.userAId, record.userBId)));
    const enabledMembers = members.filter((member) => member.sharing);
    for (let left = 0; left < enabledMembers.length; left += 1) {
      for (let right = left + 1; right < enabledMembers.length; right += 1) {
        keys.add(pairKey(enabledMembers[left].id, enabledMembers[right].id));
      }
    }

    return Array.from(keys)
      .map((key) => {
        const [userAId, userBId] = key.split(":");
        const memberA = byId.get(userAId);
        const memberB = byId.get(userBId);
        if (!memberA || !memberB) return null;
        return {
          key,
          userAId,
          userBId,
          memberA,
          memberB,
          sharing: memberA.sharing && memberB.sharing,
        };
      })
      .filter((pair): pair is Pair => Boolean(pair));
  }, [members, records]);

  const selectedPair = pairs.find((pair) => pair.key === selectedPairKey) ?? pairs[0] ?? null;
  const pairRecords = useMemo(
    () =>
      selectedPair
        ? records.filter(
            (record) =>
              record.userAId === selectedPair.userAId &&
              record.userBId === selectedPair.userBId,
          )
        : [],
    [records, selectedPair],
  );
  const monthRecords = pairRecords.filter((record) => record.dayKey.startsWith(month));
  const monthlySampleCount = monthRecords.reduce((sum, record) => sum + record.sampleCount, 0);
  const monthlyAverage =
    monthlySampleCount > 0
      ? monthRecords.reduce((sum, record) => sum + record.totalDistanceMeters, 0)
      : null;
  const averageDistance =
    monthlyAverage !== null && monthlySampleCount > 0 ? monthlyAverage / monthlySampleCount : null;
  const maxDistance =
    monthRecords.length > 0
      ? Math.max(...monthRecords.map((record) => record.maxDistanceMeters))
      : null;
  const latestRecord = pairRecords.reduce<DailyRecord | null>((latest, record) => {
    if (!latest || new Date(record.lastMeasuredAt).getTime() > new Date(latest.lastMeasuredAt).getTime()) {
      return record;
    }
    return latest;
  }, null);

  const minimumMonth = shiftMonth(currentMonth, -11);
  const canGoBack = month > minimumMonth;
  const canGoForward = month < currentMonth;
  const totalDays = daysInMonth(month);
  const chartMax = Math.max(1000, ...monthRecords.map((record) => record.averageDistanceMeters)) * 1.18;
  const segments = buildSegments(pairRecords, month, totalDays, chartMax);
  const validDays = monthRecords.length;

  const sampleLocation = useCallback(async () => {
    if (!enabled || document.visibilityState !== "visible" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await fetch("/api/distance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracyMeters: position.coords.accuracy,
            }),
          });
          const payload = (await response.json().catch(() => ({}))) as {
            saved?: boolean;
            error?: string;
          };
          if (response.status === 422) {
            setSuccessNotice("");
            setNotice(payload.error || "定位精度不足，未记录本次距离。");
            return;
          }
          if (!response.ok) {
            setSuccessNotice("");
            setNotice(payload.error || "位置记录失败，请稍后重试。");
            return;
          }
          if (payload.saved) {
            setNotice("");
            setSuccessNotice("距离心跳已更新。");
            router.refresh();
          }
        } catch {
          setSuccessNotice("");
          setNotice("暂时无法提交位置，请检查网络后重试。");
        }
      },
      (error) => {
        setSuccessNotice("");
        const message =
          error.code === error.PERMISSION_DENIED
            ? "你尚未允许 HomeHi 使用位置。可在浏览器设置中授权后重试。"
            : error.code === error.TIMEOUT
              ? "定位超时，请稍后再试。"
              : "暂时无法获取位置，请检查设备定位设置。";
        setNotice(message);
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 15_000 },
    );
  }, [enabled, router]);

  useEffect(() => {
    if (!successNotice) return;
    const timeout = window.setTimeout(() => setSuccessNotice(""), 2200);
    return () => window.clearTimeout(timeout);
  }, [successNotice]);

  useEffect(() => {
    if (!enabled) return;
    sampleLocation();
    const interval = window.setInterval(sampleLocation, 15 * 60 * 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") sampleLocation();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, sampleLocation]);

  async function updateSharing(next: boolean) {
    setSaving(true);
    setNotice("");
    setSuccessNotice("");
    try {
      const response = await fetch("/api/distance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "更新共享设置失败");
      setEnabled(next);
      setSuccessNotice(next ? "已开启位置共享。" : "已暂停位置共享。");
      router.refresh();
    } catch (error) {
      setSuccessNotice("");
      setNotice(error instanceof Error ? error.message : "更新共享设置失败");
    } finally {
      setSaving(false);
    }
  }

  const latestLabel = latestRecord?.lastMeasuredAtLabel ?? "暂无记录";

  return (
    <div className="page-distance space-y-5 pb-8">
      <PageHeader
        title="距离心跳"
        eyebrow="A LITTLE CLOSER, EVERY DAY"
        description="记录家庭成员之间的日常直线距离。"
        action={
          <button
            type="button"
            onClick={() => updateSharing(!enabled)}
            disabled={saving}
            className={"inline-flex items-center gap-2 rounded-full px-3.5 py-2.5 text-[12px] font-semibold transition disabled:opacity-50 " + (
              enabled
                ? "border border-line bg-surface text-muted hover:bg-raised"
                : "bg-ink text-paper shadow-soft hover:-translate-y-0.5"
            )}
          >
            {enabled ? <Pause size={14} /> : <Play size={14} />}
            {saving ? "保存中" : enabled ? "暂停共享" : "开启共享"}
          </button>
        }
      />

      {notice ? (
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-[12px] text-muted">
          {notice}
        </p>
      ) : null}
      {successNotice ? (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-4 z-[80] -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-surface/95 px-4 py-2.5 text-[12px] font-medium text-ink shadow-card backdrop-blur"
        >
          {successNotice}
        </div>
      ) : null}

      {pairs.length > 0 && selectedPair ? (
        <>
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">TWO PEOPLE, ONE PULSE</p>
                <h2 className="font-display mt-1 text-[25px] leading-tight">选择一组家人</h2>
              </div>
              <span className="text-[11px] text-faint">{pairs.length} 组关系</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {pairs.map((pair) => {
                const selected = selectedPair.key === pair.key;
                return (
                  <button
                    key={pair.key}
                    type="button"
                    onClick={() => setSelectedPairKey(pair.key)}
                    aria-pressed={selected}
                    className={"flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition " + (
                      selected
                        ? "border-accent/35 bg-accent-soft/55 shadow-sm"
                        : "border-line bg-surface hover:bg-raised"
                    )}
                  >
                    <div className="flex -space-x-2">
                      <Avatar name={pair.memberA.name} src={pair.memberA.avatarUrl} size={28} className="ring-2 ring-surface" />
                      <Avatar name={pair.memberB.name} src={pair.memberB.avatarUrl} size={28} className="ring-2 ring-surface" />
                    </div>
                    <span>
                      <span className="block text-[12px] font-semibold text-ink">
                        {pair.memberA.name} · {pair.memberB.name}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-faint">
                        {pair.sharing ? "双方共享中" : "历史心跳"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex items-end justify-between gap-4 rounded-[24px] border border-line bg-surface px-5 py-4 shadow-card sm:px-6">
            <div className="min-w-0">
              <p className="text-[11px] text-faint">本月平均距离</p>
              <p className="mt-1 font-display text-[32px] leading-none tracking-tight text-ink sm:text-[36px]">
                {formatDistance(averageDistance)}
              </p>
            </div>
            <div className="shrink-0 pb-0.5 text-right">
              <p className="text-[11px] text-faint">本月最远</p>
              <p className="mt-1 text-[15px] font-semibold tabular-nums text-ink">
                {formatDistance(maxDistance)}
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-[26px] border border-line bg-surface shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
              <h2 className="font-display text-[20px] leading-tight text-ink">每日平均距离</h2>
              <div className="flex items-center gap-0.5 rounded-full border border-line bg-paper/70 p-0.5">
                <button
                  type="button"
                  className="icon-btn icon-btn-plain !h-7 !w-7"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                  disabled={!canGoBack}
                  aria-label="上个月"
                >
                  <ArrowLeft size={12} />
                </button>
                <span className="min-w-[78px] text-center text-[10px] font-semibold tabular-nums text-ink">
                  {monthLabel(month)}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-plain !h-7 !w-7"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                  disabled={!canGoForward}
                  aria-label="下个月"
                >
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>

            <div className="px-2 pb-2 pt-1 sm:px-4">
              {monthRecords.length > 0 ? (
                <svg viewBox="0 0 760 232" role="img" aria-label={monthLabel(month) + "每日平均直线距离"} className="block h-auto w-full overflow-visible">
                  <defs>
                    <radialGradient id="heartbeat-halo">
                      <stop offset="0%" stopColor="#e87953" stopOpacity="0.2" />
                      <stop offset="65%" stopColor="#e87953" stopOpacity="0.07" />
                      <stop offset="100%" stopColor="#e87953" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="heartbeat-area" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#e87953" stopOpacity="0.24" />
                      <stop offset="85%" stopColor="#e87953" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="heartbeat-line" x1="0" x2="1" y1="0" y2="0">
                      <stop offset="0%" stopColor="#d9a16c" />
                      <stop offset="48%" stopColor="#e66f4a" />
                      <stop offset="100%" stopColor="#7e9d82" />
                    </linearGradient>
                    <filter id="heartbeat-glow" x="-100%" y="-100%" width="300%" height="300%">
                      <feGaussianBlur stdDeviation="4" result="blur" />
                      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                    </filter>
                  </defs>
                  {[46, 90, 134, 178].map((y) => (
                    <path key={y} d={"M 30 " + y + " C 190 " + (y - 4) + ", 420 " + (y + 4) + ", 730 " + y} fill="none" stroke="currentColor" strokeOpacity="0.07" strokeDasharray="3 8" />
                  ))}
                  {monthRecords.length === 1 && segments[0]?.[0] ? (
                    (() => {
                      const point = segments[0][0];
                      const dateLabel = month + "-" + String(point.day).padStart(2, "0");
                      return (
                        <g>
                          <path
                            d={"M " + point.x + " " + (point.y + 18) + " L " + point.x + " 178"}
                            fill="none"
                            stroke="#df8968"
                            strokeOpacity="0.32"
                            strokeWidth="1.5"
                            strokeDasharray="3 6"
                          />
                          <circle cx={point.x} cy={point.y} r="34" fill="url(#heartbeat-halo)" />
                          <circle cx={point.x} cy={point.y} r="18" fill="#e87953" opacity="0.08" />
                          <circle cx={point.x} cy={point.y} r="8" fill="#e87953" opacity="0.16" filter="url(#heartbeat-glow)" />
                          <circle cx={point.x} cy={point.y} r="5" fill="#fffaf3" stroke="#dd7653" strokeWidth="2.5" />
                          <text
                            x={point.x}
                            y={Math.max(24, point.y - 27)}
                            textAnchor="middle"
                            fill="currentColor"
                            fillOpacity="0.82"
                            fontSize="13"
                            fontWeight="600"
                          >
                            {formatDistance(point.value)}
                          </text>
                          <text
                            x={point.x}
                            y={Math.max(39, point.y - 11)}
                            textAnchor="middle"
                            fill="currentColor"
                            fillOpacity="0.48"
                            fontSize="9"
                          >
                            {dateLabel}
                          </text>
                          <title>{dateLabel + " · 日均 " + formatDistance(point.value)}</title>
                        </g>
                      );
                    })()
                  ) : (
                    segments.map((segment, index) => {
                      const line = smoothPath(segment);
                      const area = line + " L " + segment[segment.length - 1].x + " 178 L " + segment[0].x + " 178 Z";
                      return (
                        <g key={index}>
                          <path d={area} fill="url(#heartbeat-area)" />
                          <path d={line} fill="none" stroke="url(#heartbeat-line)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                          {segment.map((point) => (
                            <g key={point.day}>
                              <circle cx={point.x} cy={point.y} r="8" fill="#e87953" opacity="0.1" filter="url(#heartbeat-glow)" />
                              <circle cx={point.x} cy={point.y} r="4.5" fill="#fffaf3" stroke="#dd7653" strokeWidth="2.5" />
                              <title>
                                {month + "-" + String(point.day).padStart(2, "0") + " · 日均 " + formatDistance(point.value)}
                              </title>
                            </g>
                          ))}
                        </g>
                      );
                    })
                  )}
                  {[1, 7, 14, 21, totalDays].map((day) => {
                    const x = 38 + ((day - 1) / Math.max(1, totalDays - 1)) * 684;
                    return (
                      <text key={day} x={x} y="210" textAnchor="middle" fill="currentColor" fillOpacity="0.46" fontSize="11">
                        {day}
                      </text>
                    );
                  })}
                </svg>
              ) : (
                <div className="mx-3 my-3 flex min-h-[190px] flex-col items-center justify-center rounded-[22px] bg-paper/70 px-6 text-center">
                  <p className="font-display text-[20px] text-ink">暂无距离记录</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">
                    双方开启共享并完成定位后，这里会显示每日距离。
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 sm:px-6">
              <span className="text-[11px] text-faint">
                {validDays ? validDays + " 天有记录" : "暂无记录"}
              </span>
              {latestRecord ? (
                <span className="text-[11px] text-faint">
                  最近更新：{latestLabel}
                </span>
              ) : null}
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-[24px] border border-line bg-surface px-6 py-9 text-center shadow-card">
          <h2 className="font-display text-[22px] text-ink">还没有距离记录</h2>
          <p className="mx-auto mt-2 max-w-xs text-[12px] leading-relaxed text-muted">
            {enabled
              ? "让另一位家庭成员也开启位置共享。"
              : "开启位置共享，并邀请家人也开启。"}
          </p>
        </section>
      )}

      <p className="px-1 text-[11px] text-faint">
        仅在页面打开时采样 · 只保存距离统计，不记录路线轨迹
      </p>
    </div>
  );
}
