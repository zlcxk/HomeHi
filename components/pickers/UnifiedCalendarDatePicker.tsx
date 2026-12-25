"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";

export type CalendarDateMode = "SOLAR" | "LUNAR";
export type CalendarLunarInitial = {
  year: number;
  month: number;
  day: number;
  leap?: boolean;
};

type LunarMonthOption = { value: number; label: string; days: number };
type SolarYmd = { year: number; month: number; day: number };

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
const MONTH_NAMES = [
  "正月", "二月", "三月", "四月", "五月", "六月",
  "七月", "八月", "九月", "十月", "冬月", "腊月",
];
const DAY_NAMES = [
  "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateString(value: SolarYmd): string {
  return `${value.year}-${pad(value.month)}-${pad(value.day)}`;
}

function parseDate(value: string): SolarYmd | null {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() + 1 !== month ||
    candidate.getUTCDate() !== day
  ) return null;
  return { year, month, day };
}

function weekdayOf(value: SolarYmd): number {
  return new Date(Date.UTC(value.year, value.month - 1, value.day)).getUTCDay();
}

function solarMonthDays(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function monthName(value: number): string {
  return `${value < 0 ? "闰" : ""}${MONTH_NAMES[Math.abs(value) - 1] ?? ""}`;
}

export function UnifiedCalendarDatePicker({
  mode,
  onModeChange,
  solarValue,
  onSolarChange,
  lunarInitial,
  namePrefix,
  yearRange,
  showModeToggle = true,
  className = "",
}: {
  mode: CalendarDateMode;
  onModeChange: (mode: CalendarDateMode) => void;
  /** yyyy-MM-dd or yyyy-MM-ddTHH:mm; time is left untouched by this picker. */
  solarValue: string;
  onSolarChange: (date: string) => void;
  lunarInitial?: CalendarLunarInitial | null;
  namePrefix?: string;
  yearRange?: [number, number];
  showModeToggle?: boolean;
  className?: string;
}) {
  const currentYear = new Date().getFullYear();
  const [from, to] = yearRange ?? [currentYear - 1, currentYear + 10];
  const selectedSolar = parseDate(solarValue);
  const today = new Date();
  const [solarView, setSolarView] = useState(() => ({
    year: selectedSolar?.year ?? today.getFullYear(),
    month: selectedSolar?.month ?? today.getMonth() + 1,
  }));
  const [lunarYear, setLunarYear] = useState(lunarInitial?.year ?? currentYear);
  const [lunarMonth, setLunarMonth] = useState(
    lunarInitial ? (lunarInitial.leap ? -Math.abs(lunarInitial.month) : Math.abs(lunarInitial.month)) : 1,
  );
  const [lunarDay, setLunarDay] = useState(lunarInitial?.day ?? 1);
  const [lunarMonths, setLunarMonths] = useState<LunarMonthOption[]>([]);
  const [lunarApi, setLunarApi] = useState<typeof import("lunar-typescript") | null>(null);
  const [loadError, setLoadError] = useState(false);
  const lastMode = useRef(mode);

  useEffect(() => {
    let cancelled = false;
    import("lunar-typescript")
      .then((api) => {
        if (cancelled) return;
        setLunarApi(api);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => { cancelled = true; };
  }, []);

  // 首次进入农历模式时，从当前公历值精确反算；从公历切换回来时也沿用同一实际日期。
  useEffect(() => {
    if (!lunarApi) return;
    if (mode === "LUNAR" && lastMode.current !== mode) {
      const date = parseDate(solarValue);
      if (date) {
        const lunar = lunarApi.Solar.fromYmd(date.year, date.month, date.day).getLunar();
        setLunarYear(lunar.getYear());
        setLunarMonth(lunar.getMonth());
        setLunarDay(lunar.getDay());
      }
    } else if (mode === "LUNAR" && !lunarInitial) {
      const date = parseDate(solarValue);
      if (date) {
        const lunar = lunarApi.Solar.fromYmd(date.year, date.month, date.day).getLunar();
        setLunarYear(lunar.getYear());
        setLunarMonth(lunar.getMonth());
        setLunarDay(lunar.getDay());
      }
    }
    lastMode.current = mode;
  }, [lunarApi, mode, solarValue, lunarInitial]);

  useEffect(() => {
    if (!lunarApi) return;
    try {
      const months = lunarApi.LunarYear.fromYear(lunarYear).getMonthsInYear().map((item) => ({
        value: item.getMonth(),
        label: `${item.isLeap() ? "闰" : ""}${MONTH_NAMES[Math.abs(item.getMonth()) - 1]}`,
        days: item.getDayCount(),
      }));
      if (months.length === 0) throw new Error("No lunar months");
      setLunarMonths(months);
      const selected = months.find((item) => item.value === lunarMonth)
        ?? months.find((item) => item.value === Math.abs(lunarMonth))
        ?? months[0];
      if (selected.value !== lunarMonth) setLunarMonth(selected.value);
      if (lunarDay > selected.days) setLunarDay(selected.days);
    } catch {
      setLoadError(true);
      setLunarMonths([]);
    }
  }, [lunarApi, lunarYear, lunarMonth, lunarDay]);

  useEffect(() => {
    if (mode !== "SOLAR" || !selectedSolar) return;
    setSolarView({ year: selectedSolar.year, month: selectedSolar.month });
  }, [mode, selectedSolar?.year, selectedSolar?.month, selectedSolar?.day]);

  const lunarMonthOption = lunarMonths.find((item) => item.value === lunarMonth);
  const lunarPreview = useMemo<SolarYmd | null>(() => {
    if (!lunarApi || mode !== "LUNAR" || !lunarMonthOption || lunarDay > lunarMonthOption.days) return null;
    try {
      const solar = lunarApi.Lunar.fromYmd(lunarYear, lunarMonth, lunarDay).getSolar();
      return { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() };
    } catch {
      return null;
    }
  }, [lunarApi, mode, lunarYear, lunarMonth, lunarDay, lunarMonthOption]);

  const solarLunarLabel = useMemo(() => {
    if (!lunarApi || mode !== "SOLAR" || !selectedSolar) return "";
    try {
      const lunar = lunarApi.Solar.fromYmd(selectedSolar.year, selectedSolar.month, selectedSolar.day).getLunar();
      return `农历 ${lunar.getMonthInChinese()}${lunar.getDayInChinese()}`;
    } catch {
      return "";
    }
  }, [lunarApi, mode, selectedSolar?.year, selectedSolar?.month, selectedSolar?.day]);

  const firstDayOffset = useMemo(() => {
    if (mode === "SOLAR") {
      return weekdayOf({ year: solarView.year, month: solarView.month, day: 1 });
    }
    if (!lunarApi || !lunarMonthOption) return 0;
    try {
      const firstSolar = lunarApi.Lunar.fromYmd(lunarYear, lunarMonth, 1).getSolar();
      return weekdayOf({ year: firstSolar.getYear(), month: firstSolar.getMonth(), day: firstSolar.getDay() });
    } catch {
      return 0;
    }
  }, [mode, solarView.year, solarView.month, lunarApi, lunarMonth, lunarYear, lunarMonthOption]);

  const dayCount = mode === "SOLAR"
    ? solarMonthDays(solarView.year, solarView.month)
    : lunarMonthOption?.days ?? 0;
  const cells = Array.from(
    { length: Math.ceil((firstDayOffset + dayCount) / 7) * 7 },
    (_, index) => {
      const day = index - firstDayOffset + 1;
      return day >= 1 && day <= dayCount ? day : null;
    },
  );
  const years = Array.from(
    { length: Math.max(1, Math.max(to, lunarYear, solarView.year) - Math.min(from, lunarYear, solarView.year) + 1) },
    (_, index) => Math.max(from, Math.min(lunarYear, solarView.year)) + index,
  ).reverse();

  function selectSolarDay(day: number) {
    const next = { year: solarView.year, month: solarView.month, day };
    onSolarChange(dateString(next));
  }

  function selectLunarDay(day: number) {
    if (!lunarApi || !lunarMonthOption || day > lunarMonthOption.days) return;
    setLunarDay(day);
    try {
      const solar = lunarApi.Lunar.fromYmd(lunarYear, lunarMonth, day).getSolar();
      onSolarChange(dateString({ year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }));
    } catch {
      setLoadError(true);
    }
  }

  function changeLunarMonth(value: number) {
    const option = lunarMonths.find((item) => item.value === value);
    if (!option) return;
    setLunarMonth(value);
    if (lunarDay > option.days) setLunarDay(option.days);
    if (lunarApi) {
      const day = Math.min(lunarDay, option.days);
      const solar = lunarApi.Lunar.fromYmd(lunarYear, value, day).getSolar();
      onSolarChange(dateString({ year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }));
    }
  }

  function moveMonth(direction: -1 | 1) {
    if (mode === "SOLAR") {
      const next = new Date(Date.UTC(solarView.year, solarView.month - 1 + direction, 1));
      setSolarView({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 });
      return;
    }
    const index = lunarMonths.findIndex((item) => item.value === lunarMonth);
    const nextIndex = index + direction;
    if (nextIndex >= 0 && nextIndex < lunarMonths.length) {
      changeLunarMonth(lunarMonths[nextIndex].value);
      return;
    }
    const nextYear = lunarYear + direction;
    try {
      const targetMonths = lunarApi?.LunarYear.fromYear(nextYear).getMonthsInYear() ?? [];
      const target = direction > 0 ? targetMonths[0] : targetMonths[targetMonths.length - 1];
      if (!target) return;
      setLunarYear(nextYear);
      setLunarMonth(target.getMonth());
      const day = Math.min(lunarDay, target.getDayCount());
      setLunarDay(day);
      const solar = lunarApi?.Lunar.fromYmd(nextYear, target.getMonth(), day).getSolar();
      if (solar) onSolarChange(dateString({ year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }));
    } catch {
      setLoadError(true);
    }
  }

  function chooseYear(event: ChangeEvent<HTMLSelectElement>) {
    const nextYear = Number(event.target.value);
    if (mode === "SOLAR") {
      setSolarView((current) => ({ ...current, year: nextYear }));
      const day = Math.min(selectedSolar?.day ?? 1, solarMonthDays(nextYear, solarView.month));
      onSolarChange(dateString({ year: nextYear, month: solarView.month, day }));
      return;
    }
    const targetMonths = lunarApi?.LunarYear.fromYear(nextYear).getMonthsInYear() ?? [];
    const target = targetMonths.find((item) => item.getMonth() === lunarMonth)
      ?? targetMonths.find((item) => Math.abs(item.getMonth()) === Math.abs(lunarMonth))
      ?? targetMonths[0];
    if (!target) return;
    const day = Math.min(lunarDay, target.getDayCount());
    setLunarYear(nextYear);
    setLunarMonth(target.getMonth());
    setLunarDay(day);
    const solar = lunarApi?.Lunar.fromYmd(nextYear, target.getMonth(), day).getSolar();
    if (solar) onSolarChange(dateString({ year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }));
  }

  function chooseSolarMonth(event: ChangeEvent<HTMLSelectElement>) {
    const nextMonth = Number(event.target.value);
    const day = Math.min(selectedSolar?.day ?? 1, solarMonthDays(solarView.year, nextMonth));
    setSolarView((current) => ({ ...current, month: nextMonth }));
    onSolarChange(dateString({ year: solarView.year, month: nextMonth, day }));
  }

  const viewYear = mode === "SOLAR" ? solarView.year : lunarYear;
  const viewMonthLabel = mode === "SOLAR"
    ? `${solarView.year}年${solarView.month}月`
    : `${lunarYear}年${lunarMonthOption?.label ?? monthName(lunarMonth)}`;
  const selectedLunarDay = mode === "LUNAR" && lunarPreview
    ? lunarDay
    : null;

  return (
    <div className={className}>
      {showModeToggle ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium text-muted">选择日期</span>
          <div className="flex rounded-full border border-line bg-surface p-0.5" role="group" aria-label="日期历法">
            {(["SOLAR", "LUNAR"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onModeChange(value)}
                aria-pressed={mode === value}
                className={`rounded-full px-3 py-1.5 text-[11px] transition ${mode === value ? "bg-ink text-paper" : "text-muted hover:bg-raised"}`}
              >
                {value === "SOLAR" ? "公历" : "农历"}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => moveMonth(-1)} className="icon-btn icon-btn-plain h-8 w-8" aria-label="上个月">‹</button>
          <div className="flex min-w-0 items-center gap-2">
            <select
              aria-label={mode === "SOLAR" ? "公历年份" : "农历年份"}
              className="field min-w-0 px-2 py-1.5 text-[12px]"
              value={viewYear}
              onChange={chooseYear}
            >
              {years.map((value) => <option key={value} value={value}>{value}年</option>)}
            </select>
            {mode === "SOLAR" ? (
              <select
                aria-label="公历月份"
                className="field min-w-0 px-2 py-1.5 text-[12px]"
                value={solarView.month}
                onChange={chooseSolarMonth}
              >
                {MONTH_NAMES.map((_, index) => <option key={index + 1} value={index + 1}>{index + 1}月</option>)}
              </select>
            ) : (
              <select
                aria-label="农历月份"
                className="field min-w-0 px-2 py-1.5 text-[12px]"
                value={lunarMonth}
                onChange={(event) => changeLunarMonth(Number(event.target.value))}
                disabled={!lunarApi || lunarMonths.length === 0}
              >
                {lunarMonths.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            )}
          </div>
          <button type="button" onClick={() => moveMonth(1)} className="icon-btn icon-btn-plain h-8 w-8" aria-label="下个月">›</button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <span key={day} className="py-1 text-center text-[10px] font-medium text-faint">周{day}</span>
          ))}
          {cells.map((day, index) => {
            if (day === null) return <span key={`blank-${index}`} className="aspect-square" />;
            const selected = mode === "SOLAR"
              ? Boolean(selectedSolar && selectedSolar.year === solarView.year && selectedSolar.month === solarView.month && selectedSolar.day === day)
              : Boolean(selectedLunarDay === day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => mode === "SOLAR" ? selectSolarDay(day) : selectLunarDay(day)}
                aria-pressed={selected}
                className={`flex aspect-square min-h-9 flex-col items-center justify-center rounded-xl text-[12px] tabular-nums transition ${selected ? "bg-ink font-semibold text-paper" : "text-ink hover:bg-raised"}`}
              >
                <span>{mode === "SOLAR" ? day : DAY_NAMES[day - 1]}</span>
              </button>
            );
          })}
        </div>

        <p className={`mt-3 min-h-5 text-[11px] ${loadError ? "text-danger" : "text-muted"}`}>
          {loadError
            ? "历法数据暂时无法加载，请刷新页面后重试。"
            : mode === "LUNAR"
              ? lunarApi && lunarPreview
                ? `公历 ${lunarPreview.year}年${lunarPreview.month}月${lunarPreview.day}日`
                : lunarApi ? "请选择有效的农历日期" : "正在加载农历数据…"
              : solarLunarLabel || " "}
        </p>
      </div>

      {namePrefix ? (
        <>
          <input type="hidden" name={`${namePrefix}Year`} value={mode === "LUNAR" && lunarApi ? lunarYear : ""} />
          <input type="hidden" name={`${namePrefix}Month`} value={mode === "LUNAR" && lunarApi ? Math.abs(lunarMonth) : ""} />
          <input type="hidden" name={`${namePrefix}Day`} value={mode === "LUNAR" && lunarApi ? lunarDay : ""} />
          <input type="hidden" name={`${namePrefix}Leap`} value={mode === "LUNAR" && lunarApi && lunarMonth < 0 ? "true" : "false"} />
        </>
      ) : null}
    </div>
  );
}
