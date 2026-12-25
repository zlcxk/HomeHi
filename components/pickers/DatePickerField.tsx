"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { UnifiedCalendarDatePicker } from "@/components/pickers/UnifiedCalendarDatePicker";

type DateValueProps = {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  yearRange?: [number, number];
  disabled?: boolean;
  required?: boolean;
  allowClear?: boolean;
  className?: string;
};

function useDateValue(value?: string, defaultValue = "", onChange?: (value: string) => void) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = value === undefined ? internalValue : value;

  function update(nextValue: string) {
    if (value === undefined) setInternalValue(nextValue);
    onChange?.(nextValue);
  }

  return [currentValue, update] as const;
}

export function DatePickerField({
  name,
  id,
  value,
  defaultValue = "",
  onChange,
  placeholder = "选择日期",
  yearRange,
  disabled = false,
  required = false,
  allowClear = false,
  className = "",
}: DateValueProps) {
  const [currentValue, update] = useDateValue(value, defaultValue, onChange);

  return (
    <div className={`date-field ${className}`}>
      {name ? <input type="hidden" name={name} value={currentValue} /> : null}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <UnifiedCalendarDatePicker
            mode="SOLAR"
            onModeChange={() => undefined}
            solarValue={currentValue}
            onSolarChange={update}
            showModeToggle={false}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            yearRange={yearRange}
            triggerId={id}
          />
        </div>
        {allowClear && currentValue ? (
          <button
            type="button"
            className="date-field-clear"
            onClick={() => update("")}
            aria-label="清除日期"
            title="清除日期"
          >
            <X size={15} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function DateTimePickerField({
  name,
  id,
  value,
  defaultValue = "",
  onChange,
  placeholder = "选择日期",
  yearRange,
  disabled = false,
  allowClear = false,
  includeTime = true,
  defaultTime = "09:00",
  required = false,
  className = "",
}: DateValueProps & {
  includeTime?: boolean;
  defaultTime?: string;
}) {
  const [currentValue, update] = useDateValue(value, defaultValue, onChange);
  const date = currentValue.slice(0, 10);
  const time = currentValue.includes("T") ? currentValue.slice(11, 16) : defaultTime;

  function updateDate(nextDate: string) {
    update(nextDate ? (includeTime ? `${nextDate}T${time || defaultTime}` : nextDate) : "");
  }

  function updateTime(nextTime: string) {
    if (!date) return;
    update(`${date}T${nextTime}`);
  }

  return (
    <div className={`date-time-field ${className}`}>
      {name ? (
        <input
          type="hidden"
          name={name}
          value={date ? (includeTime ? `${date}T${time || defaultTime}` : date) : ""}
        />
      ) : null}
      <div className={includeTime ? "grid grid-cols-[minmax(0,1fr)_116px] gap-2" : "min-w-0"}>
        <div className="min-w-0">
          <UnifiedCalendarDatePicker
            mode="SOLAR"
            onModeChange={() => undefined}
            solarValue={date}
            onSolarChange={updateDate}
            showModeToggle={false}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            yearRange={yearRange}
            triggerId={id}
          />
        </div>
        {includeTime ? (
          <label className="date-time-input-wrap">
            <span>时间</span>
            <input
              id={id ? `${id}-time` : undefined}
              type="time"
              value={time}
              onChange={(event) => updateTime(event.target.value)}
              disabled={disabled || !date}
              className="date-time-input"
              aria-label="选择时间"
            />
          </label>
        ) : null}
      </div>
      {allowClear && currentValue ? (
        <button
          type="button"
          className="date-time-clear"
          onClick={() => update("")}
        >
          <X size={13} /> 清除日期时间
        </button>
      ) : null}
    </div>
  );
}
