"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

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
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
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

function formatSolar(value: SolarYmd): string {
  return `${value.year}年${value.month}月${value.day}日`;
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
  placeholder = "选择日期",
  disabled = false,
  required = false,
  triggerId,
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
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  triggerId?: string;
}) {
  const currentYear = new Date().getFullYear();
  const [fromYear, toYear] = yearRange ?? [1900, currentYear + 30];
  const minYear = Math.min(fromYear, toYear);
  const maxYear = Math.max(fromYear, toYear);
  const selectedSolar = parseDate(solarValue);
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [solarView, setSolarView] = useState(() => ({
    year: selectedSolar?.year ?? today.getFullYear(),
    month: selectedSolar?.month ?? today.getMonth() + 1,
  }));
  const initialLunarMonth = lunarInitial
    ? (lunarInitial.leap ? -Math.abs(lunarInitial.month) : Math.abs(lunarInitial.month))
    : 1;
  const [lunarYear, setLunarYear] = useState(lunarInitial?.year ?? currentYear);
  const [lunarMonth, setLunarMonth] = useState(initialLunarMonth);
  const [lunarDay, setLunarDay] = useState(lunarInitial?.day ?? 1);
  const [lunarViewYear, setLunarViewYear] = useState(lunarInitial?.year ?? currentYear);
  const [lunarViewMonth, setLunarViewMonth] = useState(initialLunarMonth);
  const [hasLunarSelection, setHasLunarSelection] = useState(Boolean(lunarInitial));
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

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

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
        setLunarViewYear(lunar.getYear());
        setLunarViewMonth(lunar.getMonth());
        setHasLunarSelection(true);
      }
    } else if (mode === "LUNAR" && !lunarInitial) {
      const date = parseDate(solarValue);
      if (date) {
        const lunar = lunarApi.Solar.fromYmd(date.year, date.month, date.day).getLunar();
        setLunarYear(lunar.getYear());
        setLunarMonth(lunar.getMonth());
        setLunarDay(lunar.getDay());
        setLunarViewYear(lunar.getYear());
        setLunarViewMonth(lunar.getMonth());
        setHasLunarSelection(true);
      }
    }
    lastMode.current = mode;
  }, [lunarApi, mode, solarValue, lunarInitial]);

  useEffect(() => {
    if (!lunarApi) return;
    try {
      const months = lunarApi.LunarYear.fromYear(lunarViewYear).getMonthsInYear().map((item) => ({
        value: item.getMonth(),
        label: `${item.isLeap() ? "闰" : ""}${MONTH_NAMES[Math.abs(item.getMonth()) - 1]}`,
        days: item.getDayCount(),
      }));
      if (months.length === 0) throw new Error("No lunar months");
      setLunarMonths(months);
      const visibleMonth = months.find((item) => item.value === lunarViewMonth)
        ?? months.find((item) => item.value === Math.abs(lunarViewMonth))
        ?? months[0];
      if (visibleMonth.value !== lunarViewMonth) setLunarViewMonth(visibleMonth.value);
    } catch {
      setLoadError(true);
      setLunarMonths([]);
    }
  }, [lunarApi, lunarViewYear, lunarViewMonth]);

  useEffect(() => {
    if (mode !== "SOLAR" || !selectedSolar) return;
    setSolarView({ year: selectedSolar.year, month: selectedSolar.month });
  }, [mode, selectedSolar?.year, selectedSolar?.month, selectedSolar?.day]);

  const lunarMonthOption = lunarMonths.find((item) => item.value === lunarViewMonth);
  const lunarPreview = useMemo<SolarYmd | null>(() => {
    if (!lunarApi || mode !== "LUNAR" || !hasLunarSelection) return null;
    try {
      const selectedMonthInfo = lunarApi.LunarYear.fromYear(lunarYear).getMonth(lunarMonth);
      if (!selectedMonthInfo || lunarDay > selectedMonthInfo.getDayCount()) return null;
      const solar = lunarApi.Lunar.fromYmd(lunarYear, lunarMonth, lunarDay).getSolar();
      return { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() };
    } catch {
      return null;
    }
  }, [lunarApi, mode, lunarYear, lunarMonth, lunarDay, hasLunarSelection]);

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
      const firstSolar = lunarApi.Lunar.fromYmd(lunarViewYear, lunarViewMonth, 1).getSolar();
      return weekdayOf({ year: firstSolar.getYear(), month: firstSolar.getMonth(), day: firstSolar.getDay() });
    } catch {
      return 0;
    }
  }, [mode, solarView.year, solarView.month, lunarApi, lunarViewMonth, lunarViewYear, lunarMonthOption]);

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
    { length: maxYear - minYear + 1 },
    (_, index) => maxYear - index,
  );

  const dayCells = useMemo(() => cells.map((day) => {
    if (day === null) return null;
    let solar: SolarYmd | null = null;
    let secondary = "";
    try {
      if (mode === "SOLAR") {
        solar = { year: solarView.year, month: solarView.month, day };
        if (lunarApi) {
          const lunar = lunarApi.Solar.fromYmd(solar.year, solar.month, solar.day).getLunar();
          secondary = lunar.getDay() === 1 ? lunar.getMonthInChinese() : lunar.getDayInChinese();
        }
      } else if (lunarApi) {
        const converted = lunarApi.Lunar.fromYmd(lunarViewYear, lunarViewMonth, day).getSolar();
        solar = { year: converted.getYear(), month: converted.getMonth(), day: converted.getDay() };
        secondary = String(converted.getDay());
      }
    } catch {
      secondary = "";
    }
    const isToday = Boolean(solar && solar.year === today.getFullYear()
      && solar.month === today.getMonth() + 1 && solar.day === today.getDate());
    const inRange = Boolean(solar && solar.year >= minYear && solar.year <= maxYear);
    const selected = mode === "SOLAR"
      ? Boolean(selectedSolar && solar && selectedSolar.year === solar.year
        && selectedSolar.month === solar.month && selectedSolar.day === solar.day)
      : Boolean(hasLunarSelection && lunarYear === lunarViewYear
        && lunarMonth === lunarViewMonth && lunarDay === day);
    return { day, solar, secondary, isToday, inRange, selected };
  }), [cells, mode, solarView.year, solarView.month, lunarApi, lunarViewYear, lunarViewMonth,
    today.getFullYear(), today.getMonth(), today.getDate(), minYear, maxYear, selectedSolar?.year,
    selectedSolar?.month, selectedSolar?.day, hasLunarSelection, lunarYear, lunarMonth, lunarDay]);

  const viewYear = mode === "SOLAR" ? solarView.year : lunarViewYear;
  const selectedMonthName = lunarMonth < 0 ? `闰${MONTH_NAMES[Math.abs(lunarMonth) - 1]}` : MONTH_NAMES[lunarMonth - 1];
  const selectedTitle = mode === "LUNAR" && hasLunarSelection
    ? `${lunarYear}年${selectedMonthName}${DAY_NAMES[lunarDay - 1] || ""}`
    : selectedSolar ? formatSolar(selectedSolar) : placeholder;
  const selectedSubtitle = mode === "LUNAR"
    ? lunarPreview ? `对应公历 · ${formatSolar(lunarPreview)}` : hasLunarSelection ? "正在核对农历日期…" : "选择一个农历日期"
    : solarLunarLabel || (selectedSolar ? "公历日期" : showModeToggle ? "支持公历与农历切换" : "快速选择公历日期");

  function selectSolarDay(day: number) {
    const next = { year: solarView.year, month: solarView.month, day };
    if (next.year < minYear || next.year > maxYear) return;
    onSolarChange(dateString(next));
    setOpen(false);
  }

  function selectLunarDay(day: number) {
    if (!lunarApi || !lunarMonthOption || day > lunarMonthOption.days) return;
    setLunarYear(lunarViewYear);
    setLunarMonth(lunarViewMonth);
    setLunarDay(day);
    setHasLunarSelection(true);
    try {
      const solar = lunarApi.Lunar.fromYmd(lunarViewYear, lunarViewMonth, day).getSolar();
      if (solar.getYear() < minYear || solar.getYear() > maxYear) return;
      onSolarChange(dateString({ year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }));
      setOpen(false);
    } catch {
      setLoadError(true);
    }
  }

  function selectToday() {
    const todayDate = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
    if (mode === "SOLAR") {
      setSolarView({ year: todayDate.year, month: todayDate.month });
      onSolarChange(dateString(todayDate));
      setOpen(false);
      return;
    }
    if (!lunarApi) return;
    try {
      const lunar = lunarApi.Solar.fromYmd(todayDate.year, todayDate.month, todayDate.day).getLunar();
      setLunarYear(lunar.getYear());
      setLunarMonth(lunar.getMonth());
      setLunarDay(lunar.getDay());
      setLunarViewYear(lunar.getYear());
      setLunarViewMonth(lunar.getMonth());
      setHasLunarSelection(true);
      onSolarChange(dateString(todayDate));
      setOpen(false);
    } catch {
      setLoadError(true);
    }
  }

  function changeLunarMonth(value: number) {
    if (!lunarMonths.some((item) => item.value === value)) return;
    setLunarViewMonth(value);
  }

  function moveMonth(direction: -1 | 1) {
    if (mode === "SOLAR") {
      const next = new Date(Date.UTC(solarView.year, solarView.month - 1 + direction, 1));
      if (next.getUTCFullYear() < minYear || next.getUTCFullYear() > maxYear) return;
      setSolarView({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 });
      return;
    }
    const index = lunarMonths.findIndex((item) => item.value === lunarViewMonth);
    const nextIndex = index + direction;
    if (nextIndex >= 0 && nextIndex < lunarMonths.length) {
      changeLunarMonth(lunarMonths[nextIndex].value);
      return;
    }
    const nextYear = lunarViewYear + direction;
    if (nextYear < minYear || nextYear > maxYear) return;
    try {
      const targetMonths = lunarApi?.LunarYear.fromYear(nextYear).getMonthsInYear() ?? [];
      const target = direction > 0 ? targetMonths[0] : targetMonths[targetMonths.length - 1];
      if (!target) return;
      setLunarViewYear(nextYear);
      setLunarViewMonth(target.getMonth());
    } catch {
      setLoadError(true);
    }
  }

  function chooseYear(event: ChangeEvent<HTMLSelectElement>) {
    const nextYear = Number(event.target.value);
    if (nextYear < minYear || nextYear > maxYear) return;
    if (mode === "SOLAR") {
      setSolarView((current) => ({ ...current, year: nextYear }));
      return;
    }
    const targetMonths = lunarApi?.LunarYear.fromYear(nextYear).getMonthsInYear() ?? [];
    const target = targetMonths.find((item) => item.getMonth() === lunarViewMonth)
      ?? targetMonths.find((item) => Math.abs(item.getMonth()) === Math.abs(lunarViewMonth))
      ?? targetMonths[0];
    if (!target) return;
    setLunarViewYear(nextYear);
    setLunarViewMonth(target.getMonth());
  }

  function chooseSolarMonth(event: ChangeEvent<HTMLSelectElement>) {
    const nextMonth = Number(event.target.value);
    setSolarView((current) => ({ ...current, month: nextMonth }));
  }

  const dialog = open && typeof document !== "undefined"
    ? createPortal(
        <div
          className="date-picker-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="date-picker-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="date-picker-title"
          >
            <div className="date-picker-handle" />
            <header className="date-picker-dialog-header">
              <div className="min-w-0">
                <p className="date-picker-kicker">选择日期</p>
                <h2 id="date-picker-title" className="date-picker-selected-title">{selectedTitle}</h2>
                <p className="date-picker-selected-subtitle">{selectedSubtitle}</p>
              </div>
              <button
                type="button"
                className="date-picker-close"
                onClick={() => setOpen(false)}
                aria-label="关闭日期选择器"
              >
                <X size={18} />
              </button>
            </header>

            {showModeToggle ? (
              <div className="date-picker-mode-switch" role="group" aria-label="日期历法">
                {(["SOLAR", "LUNAR"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onModeChange(value)}
                    aria-pressed={mode === value}
                  >
                    {value === "SOLAR" ? "公历" : "农历"}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="date-picker-calendar">
              <div className="date-picker-month-nav">
                <button
                  type="button"
                  onClick={() => moveMonth(-1)}
                  className="date-picker-nav-button"
                  aria-label="上个月"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="date-picker-month-controls">
                  <select
                    aria-label={mode === "SOLAR" ? "公历年份" : "农历年份"}
                    value={viewYear}
                    onChange={chooseYear}
                    className="date-picker-select date-picker-year"
                  >
                    {years.map((value) => <option key={value} value={value}>{value}年</option>)}
                  </select>
                  {mode === "SOLAR" ? (
                    <select
                      aria-label="公历月份"
                      className="date-picker-select"
                      value={solarView.month}
                      onChange={chooseSolarMonth}
                    >
                      {MONTH_NAMES.map((_, index) => <option key={index + 1} value={index + 1}>{index + 1}月</option>)}
                    </select>
                  ) : (
                    <select
                      aria-label="农历月份"
                      className="date-picker-select"
                      value={lunarViewMonth}
                      onChange={(event) => changeLunarMonth(Number(event.target.value))}
                      disabled={!lunarApi || lunarMonths.length === 0}
                    >
                      {lunarMonths.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => moveMonth(1)}
                  className="date-picker-nav-button"
                  aria-label="下个月"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              <div className="date-picker-grid">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="date-picker-weekday">周{day}</span>
                ))}
                {dayCells.map((cell, index) => {
                  if (!cell) return <span key={`blank-${index}`} className="date-picker-empty" />;
                  return (
                    <button
                      key={cell.day}
                      type="button"
                      onClick={() => mode === "SOLAR" ? selectSolarDay(cell.day) : selectLunarDay(cell.day)}
                      aria-pressed={cell.selected}
                      aria-label={mode === "SOLAR"
                        ? `${solarView.year}年${solarView.month}月${cell.day}日，${cell.secondary}`
                        : `${lunarViewYear}年${selectedMonthName}${DAY_NAMES[cell.day - 1]}`}
                      disabled={!cell.inRange}
                      className={[
                        "date-picker-day",
                        cell.selected ? "is-selected" : "",
                        cell.isToday ? "is-today" : "",
                        !cell.inRange ? "is-disabled" : "",
                      ].filter(Boolean).join(" ")}
                    >
                      <span className="date-picker-day-main">
                        {mode === "SOLAR" ? cell.day : DAY_NAMES[cell.day - 1]}
                      </span>
                      <span className="date-picker-day-sub">{cell.secondary}</span>
                    </button>
                  );
                })}
              </div>

              {loadError ? (
                <p className="date-picker-status is-error">历法数据暂时无法加载，请刷新页面后重试。</p>
              ) : mode === "LUNAR" ? (
                <p className="date-picker-status">
                  {lunarApi && lunarPreview
                    ? `所选农历日期对应公历 ${formatSolar(lunarPreview)}`
                    : lunarApi ? "请选择有效的农历日期" : "正在加载农历数据…"}
                </p>
              ) : (
                <p className="date-picker-status">{solarLunarLabel || "可切换农历查看对应日期"}</p>
              )}
            </div>

            <footer className="date-picker-dialog-footer">
              <button
                type="button"
                className="date-picker-today"
                onClick={selectToday}
                disabled={today.getFullYear() < minYear || today.getFullYear() > maxYear}
              >
                今天
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
                完成
              </button>
            </footer>
          </section>
        </div>,
        document.body,
      )
    : null;

  return (
    <div className={`unified-date-picker ${className}`}>
      <button
        id={triggerId}
        type="button"
        className="date-picker-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <span className="date-picker-trigger-icon"><CalendarDays size={17} /></span>
        <span className="date-picker-trigger-copy">
          <span className={selectedSolar || (mode === "LUNAR" && hasLunarSelection) ? "date-picker-trigger-value" : "date-picker-trigger-placeholder"}>
            {selectedTitle}
          </span>
          <span className="date-picker-trigger-subtitle">{selectedSubtitle}</span>
        </span>
        <span className="date-picker-trigger-action">{showModeToggle ? "公历 / 农历" : "选择"}</span>
      </button>
      {namePrefix ? (
        <>
          <input type="hidden" name={`${namePrefix}Year`} value={mode === "LUNAR" && lunarApi && hasLunarSelection ? lunarYear : ""} />
          <input type="hidden" name={`${namePrefix}Month`} value={mode === "LUNAR" && lunarApi && hasLunarSelection ? Math.abs(lunarMonth) : ""} />
          <input type="hidden" name={`${namePrefix}Day`} value={mode === "LUNAR" && lunarApi && hasLunarSelection ? lunarDay : ""} />
          <input type="hidden" name={`${namePrefix}Leap`} value={mode === "LUNAR" && lunarApi && hasLunarSelection && lunarMonth < 0 ? "true" : "false"} />
        </>
      ) : null}
      {dialog}
    </div>
  );
}
