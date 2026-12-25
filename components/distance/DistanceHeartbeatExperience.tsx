"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  HeartPulse,
  LocateFixed,
  MapPin,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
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
  const sharingCount = members.filter((member) => member.sharing).length;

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
            setNotice(payload.error || "当前定位精度不足，本次没有计入心跳。");
            return;
          }
          if (!response.ok) {
            setNotice(payload.error || "位置记录失败，请稍后重试。");
            return;
          }
          if (payload.saved) {
            setNotice("距离心跳已更新。");
            router.refresh();
          }
        } catch {
          setNotice("暂时无法提交位置，请检查网络后重试。");
        }
      },
      (error) => {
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
    try {
      const response = await fetch("/api/distance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "更新共享设置失败");
      setEnabled(next);
      setNotice(
        next
          ? "已开启。打开此页面时会低频采样，切到后台后不会持续定位。"
          : "已暂停共享，当前设备保存的最新位置已清除。",
      );
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "更新共享设置失败");
    } finally {
      setSaving(false);
    }
  }

  const latestLabel = latestRecord
    ? new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(
        new Date(latestRecord.lastMeasuredAt),
      )
    : "等待下一次有效采样";

  return (
    <div className="page-distance space-y-6 pb-10">
      <PageHeader
        title="距离心跳"
        eyebrow="A LITTLE CLOSER, EVERY DAY"
        description="把真实的相隔，记录成一份轻柔的家庭日常。这里展示的是成员之间的直线距离，不是情感距离。"
        action={
          <button
            type="button"
            onClick={() => updateSharing(!enabled)}
            disabled={saving}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2.5 text-[12px] font-semibold transition disabled:opacity-50 ${
              enabled
                ? "border border-line bg-surface text-muted hover:bg-raised"
                : "bg-ink text-paper shadow-soft hover:-translate-y-0.5"
            }`}
          >
            {enabled ? <Pause size={14} /> : <Play size={14} />}
            {saving ? "保存中" : enabled ? "暂停共享" : "开启共享"}
          </button>
        }
      />

      <section className="relative overflow-hidden rounded-[30px] border border-line bg-surface px-5 py-5 shadow-card sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(231,93,49,0.12),transparent_68%)]" />
        <div className="pointer-events-none absolute -bottom-24 left-[28%] h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(91,135,113,0.12),transparent_70%)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <HeartPulse size={21} strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.12em] text-faint">FAMILY PULSE</p>
              <h2 className="mt-0.5 font-display text-[25px] leading-tight sm:text-[29px]">
                距离，也可以被温柔记住
              </h2>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] ${
            enabled
              ? "bg-sage-soft text-sage"
              : "bg-raised text-muted"
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${enabled ? "bg-sage" : "bg-faint"}`} />
            {enabled ? "你的共享已开启" : "你的共享已暂停"}
          </span>
        </div>

        <div className="relative mt-5 flex items-center gap-3 rounded-2xl bg-paper/75 px-4 py-3.5">
          <div className="flex -space-x-2">
            {members.slice(0, 3).map((member) => (
              <Avatar
                key={member.id}
                name={member.name}
                src={member.avatarUrl}
                size={32}
                className="ring-2 ring-surface"
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-ink">家庭成员共享状态</p>
            <p className="mt-0.5 text-[11px] text-muted">
              {sharingCount} / {members.length} 位成员已开启
            </p>
          </div>
          <Heart size={16} className="shrink-0 text-accent/75" />
        </div>
        <p className="relative mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-faint">
          <LocateFixed size={14} className="mt-0.5 shrink-0" />
          仅在你打开 HomeHi 页面且页面处于前台时采样，约每 15 分钟一次。浏览器进入后台后可能暂停定位，不承诺全天候追踪。
        </p>
      </section>

      {notice ? (
        <p role="status" className="rounded-2xl border border-line bg-surface px-4 py-3 text-[12px] leading-relaxed text-muted">
          {notice}
        </p>
      ) : null}

      {pairs.length > 0 ? (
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
                const selected = (selectedPair?.key ?? "") === pair.key;
                return (
                  <button
                    key={pair.key}
                    type="button"
                    onClick={() => setSelectedPairKey(pair.key)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? "border-accent/35 bg-accent-soft/55 shadow-sm"
                        : "border-line bg-surface hover:bg-raised"
                    }`}
                    aria-pressed={selected}
                  >
                    <div className="flex -space-x-2">
                      <Avatar name={pair.memberA.name} src={pair.memberA.avatarUrl} size={28} className="ring-2 ring-surface" />
                      <Avatar name={pair.memberB.name} src={pair.memberB.avatarUrl} size={28} className="ring-2 ring-surface" />
                    </div>
                    <span>
                      <span className="block text-[12px] font-semibold text-ink">{pair.memberA.name} · {pair.memberB.name}</span>
                      <span className="mt-0.5 block text-[10px] text-faint">{pair.sharing ? "双方共享中" : "历史心跳"}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {selectedPair ? (
            <>
              <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <MetricCard label="本月平均直线距离" value={formatDistance(averageDistance)} icon={<HeartPulse size={15} />} />
                <MetricCard label="本月最远一次" value={formatDistance(maxDistance)} icon={<ArrowUpRight size={15} />} />
                <MetricCard label="有效采样日" value={validDays ? `${validDays} 天` : "—"} icon={<Sparkles size={15} />} />
              </section>

              <section className="overflow-hidden rounded-[30px] border border-line bg-surface shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-5 sm:px-7 sm:pt-6">
                  <div>
                    <p className="eyebrow">MONTHLY HEARTBEAT</p>
                    <h2 className="font-display mt-1 text-[26px] leading-tight">你们之间的距离</h2>
                    <p className="mt-1 text-[11px] text-faint">每日有效采样的平均直线距离</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-line bg-paper/70 p-1">
                    <button
                      type="button"
                      className="icon-btn icon-btn-plain !h-8 !w-8"
                      onClick={() => setMonth(shiftMonth(month, -1))}
                      disabled={!canGoBack}
                      aria-label="上个月"
                    >
                      <ArrowLeft size={14} />
                    </button>
                    <span className="min-w-[88px] text-center text-[11px] font-semibold tabular-nums text-ink">
                      {monthLabel(month)}
                    </span>
                    <button
                      type="button"
                      className="icon-btn icon-btn-plain !h-8 !w-8"
                      onClick={() => setMonth(shiftMonth(month, 1))}
                      disabled={!canGoForward}
                      aria-label="下个月"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="px-2 pb-2 pt-1 sm:px-5">
                  {monthRecords.length > 0 ? (
                    <svg viewBox="0 0 760 232" role="img" aria-label={`${monthLabel(month)}每日家庭成员直线距离心跳图`} className="block h-auto w-full overflow-visible">
                      <defs>
                        <linearGradient id="heartbeat-area" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#e87953" stopOpacity="0.28" />
                          <stop offset="85%" stopColor="#e87953" stopOpacity="0.015" />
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
                        <path key={y} d={`M 30 ${y} C 190 ${y - 4}, 420 ${y + 4}, 730 ${y}`} fill="none" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 8" />
                      ))}
                      {segments.map((segment, index) => {
                        const line = smoothPath(segment);
                        const area = `${line} L ${segment[segment.length - 1].x} 178 L ${segment[0].x} 178 Z`;
                        return (
                          <g key={index}>
                            <path d={area} fill="url(#heartbeat-area)" />
                            <path d={line} fill="none" stroke="url(#heartbeat-line)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                            {segment.map((point) => (
                              <g key={point.day}>
                                <circle cx={point.x} cy={point.y} r="8" fill="#e87953" opacity="0.12" filter="url(#heartbeat-glow)" />
                                <circle cx={point.x} cy={point.y} r="4.5" fill="#fffaf3" stroke="#dd7653" strokeWidth="2.5" />
                                <title>{month}-${String(point.day).padStart(2, "0")} · 日均 ${formatDistance(point.value)} · ${point.record.sampleCount} 次有效采样</title>
                              </g>
                            ))}
                          </g>
                        );
                      })}
                      {[1, 7, 14, 21, totalDays].map((day) => {
                        const x = 38 + ((day - 1) / Math.max(1, totalDays - 1)) * 684;
                        return (
                          <text key={day} x={x} y="210" textAnchor="middle" fill="currentColor" fillOpacity="0.46" fontSize="11">
                            {day}
                          </text>
                        );
                      })}
                      {latestRecord && monthRecords.some((record) => record.dayKey === latestRecord.dayKey) ? (
                        <g transform={`translate(0 0)`}>
                          <circle cx="720" cy="20" r="4" fill="#7e9d82" />
                          <text x="708" y="24" textAnchor="end" fill="currentColor" fillOpacity="0.55" fontSize="10">最近一次心跳</text>
                        </g>
                      ) : null}
                    </svg>
                  ) : (
                    <div className="relative mx-3 my-3 flex min-h-[210px] flex-col items-center justify-center overflow-hidden rounded-[24px] bg-paper/75 px-6 text-center">
                      <div className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/10" />
                      <div className="pointer-events-none absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sage/15" />
                      <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <HeartPulse size={22} />
                      </span>
                      <p className="relative mt-3 font-display text-[21px] text-ink">这一页还在等第一声心跳</p>
                      <p className="relative mt-1 max-w-xs text-[11px] leading-relaxed text-faint">
                        当双方都开启共享，并在一段时间内完成有效定位，这里就会慢慢长出属于你们的距离曲线。
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-7">
                  <div className="flex items-center gap-2 text-[11px] text-faint">
                    <span className="h-2 w-2 rounded-full bg-[#df8968]" />
                    {validDays ? `${validDays} 天有有效记录` : "暂无有效记录"}
                    <span className="text-line-strong">·</span>
                    直线距离估算
                  </div>
                  <p className="text-[11px] text-muted">
                    最近更新：<span className="font-medium text-ink">{latestLabel}</span>
                  </p>
                </div>
              </section>
            </>
          ) : null}
        </>
      ) : (
        <section className="relative overflow-hidden rounded-[30px] border border-line bg-surface px-6 py-10 text-center shadow-card">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(231,93,49,0.12),transparent_70%)]" />
          <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-accent-soft text-accent">
            <MapPin size={23} />
          </span>
          <h2 className="font-display relative mt-4 text-[25px]">等家人一起加入</h2>
          <p className="relative mx-auto mt-2 max-w-sm text-[12px] leading-relaxed text-muted">
            你已经开启自己的共享。另一位家庭成员也开启后，HomeHi 才会开始计算你们之间的距离。
          </p>
        </section>
      )}

      <section className="rounded-[24px] border border-line bg-surface/70 px-4 py-4 sm:px-5">
        <div className="flex items-center gap-2">
          <Sparkles size={15} className="text-gold" />
          <h3 className="text-[12px] font-semibold text-ink">关于距离数据</h3>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-faint">
          只有双方都开启共享、且定位时间接近时才会生成记录。HomeHi 只保留每位成员最新的位置用于配对计算；月度心跳保存的是距离统计，不保存路线轨迹。关闭共享会清除你的最新位置，历史距离统计仍保留；移出家庭后，该成员相关数据会随成员关系一起删除。
        </p>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-[22px] border border-line bg-surface px-4 py-4 shadow-card">
      <div className="flex items-center justify-between gap-2 text-faint">
        <span className="text-[10px] sm:text-[11px]">{label}</span>
        <span className="text-accent/75">{icon}</span>
      </div>
      <p className="mt-3 font-display text-[25px] leading-none tracking-tight text-ink sm:text-[28px]">{value}</p>
    </div>
  );
}
