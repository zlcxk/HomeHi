"use client";

import { useActionState, useState } from "react";
import { saveEventAction } from "@/app/actions/events";
import { ComposeHeader } from "@/components/compose/ComposeHeader";
import { SaveBar } from "@/components/compose/SaveBar";
import { ProfilePicker, type ProfileOption } from "@/components/pickers/ProfilePicker";
import { AssetPicker } from "@/components/pickers/AssetPicker";
import { LocationField } from "@/components/pickers/LocationField";
import { UnifiedCalendarDatePicker, type CalendarLunarInitial } from "@/components/pickers/UnifiedCalendarDatePicker";
import { DatePickerField } from "@/components/pickers/DatePickerField";
import type { AssetOption } from "@/lib/view";
import { RecurrencePicker } from "@/components/pickers/RecurrencePicker";
import { ReminderPicker } from "@/components/pickers/ReminderPicker";
import { VisibilityControl } from "@/components/pickers/VisibilityControl";
import { SubmitButton } from "@/components/SubmitButton";
import { FormMessage } from "@/components/FormMessage";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

export type EventInitial = {
  id: string;
  title: string;
  description: string;
  location: string;
  isAllDay: boolean;
  isLunar: boolean;
  lunarDate: CalendarLunarInitial | null;
  start: string;
  end: string;
  recurrenceType: string;
  recurrenceInterval: number;
  recurrenceUntil: string;
  visibility: string;
  reminderOffsets: number[];
  relatedProfileIds: string[];
  relatedAssetIds: string[];
};

export function EventComposer({
  profiles,
  assets = [],
  locations = [],
  defaultVisibility,
  smtpConfigured,
  defaultStart,
  initial,
  backHref = "/calendar",
}: {
  profiles: ProfileOption[];
  assets?: AssetOption[];
  locations?: string[];
  defaultVisibility: string;
  smtpConfigured: boolean;
  defaultStart: string;
  initial?: EventInitial;
  backHref?: string;
}) {
  const [state, action] = useActionState(saveEventAction, initialState);
  const [allDay, setAllDay] = useState(initial?.isAllDay ?? false);
  const [mode, setMode] = useState<"SOLAR" | "LUNAR">(initial?.isLunar ? "LUNAR" : "SOLAR");
  const [start, setStart] = useState(initial?.start || defaultStart);
  const [end, setEnd] = useState(initial?.end || "");
  const initialTimeValue = initial?.start || defaultStart;
  const [eventTime, setEventTime] = useState(
    initialTimeValue.includes("T") ? initialTimeValue.slice(11, 16) : "09:00",
  );
  const [visibility, setVisibility] = useState(
    initial?.visibility || (defaultVisibility === "PRIVATE" ? "PRIVATE" : "HOUSEHOLD"),
  );
  const [dirty, setDirty] = useState(false);
  const editing = Boolean(initial);

  function toggleAllDay() {
    if (!allDay) {
      setEventTime("09:00");
      setStart((value) => (value.includes("T") ? value.slice(0, 10) : value));
      setEnd((value) => (value.includes("T") ? value.slice(0, 10) : value));
    } else {
      setEventTime("09:00");
      setStart((value) => (value.includes("T") ? value : `${value}T09:00`));
      setEnd((value) => (value.includes("T") ? value : value ? `${value}T10:00` : ""));
    }
    setAllDay((value) => !value);
  }

  return (
    <>
      <ComposeHeader
        title={editing ? "编辑日程" : "新建日程"}
        eyebrow={editing ? "Edit event" : "New event"}
        backHref={backHref}
        dirty={dirty}
      />

      <form action={action} onInput={() => setDirty(true)}>
        {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
        <input type="hidden" name="isAllDay" value={allDay ? "true" : "false"} />

        <div className="pt-6">
          <input
            name="title"
            defaultValue={initial?.title || ""}
            placeholder="要记住的这件事"
            maxLength={120}
            required
            className="w-full border-0 bg-transparent p-0 font-display text-[32px] leading-[1.15] outline-none placeholder:text-faint sm:text-[38px]"
            aria-label="日程标题"
          />
        </div>

        <div className="card mt-5 p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-medium">全天</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allDay}
              onClick={toggleAllDay}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                allDay ? "bg-accent" : "bg-line-strong"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  allDay ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="hairline mt-4 pt-4">
            <input type="hidden" name="isLunar" value={mode === "LUNAR" ? "true" : "false"} />
            <input type="hidden" name="start" value={start} />

            <UnifiedCalendarDatePicker
              mode={mode}
              onModeChange={setMode}
              solarValue={start}
              onSolarChange={(date) =>
                setStart((value) => value.includes("T") ? `${date}${value.slice(10)}` : allDay ? date : `${date}T09:00`)
              }
              lunarInitial={initial?.lunarDate}
              namePrefix="lunar"
              yearRange={[new Date().getFullYear() - 5, new Date().getFullYear() + 10]}
            />

            {mode === "SOLAR" ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="event-solar-time">时间</label>
                  <input
                    id="event-solar-time"
                    type="time"
                    value={eventTime}
                    onChange={(event) => {
                      setEventTime(event.target.value);
                      setStart((value) => `${value.slice(0, 10)}T${event.target.value}`);
                    }}
                    disabled={allDay}
                    className="field"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="event-end">
                    结束 <span className="font-normal text-faint">可选</span>
                  </label>
                  {allDay ? (
                    <DatePickerField
                      id="event-end"
                      name="end"
                      value={end}
                      onChange={setEnd}
                      placeholder="选择结束日期"
                      allowClear
                    />
                  ) : (
                    <input
                      id="event-end"
                      name="end"
                      type="datetime-local"
                      value={end}
                      onChange={(event) => setEnd(event.target.value)}
                      className="field"
                    />
                  )}
                </div>
              </div>
            ) : (
              <>
                {allDay ? (
                  <input type="hidden" name="lunarTime" value="09:00" />
                ) : (
                  <div className="mt-2.5 max-w-[160px]">
                    <label className="label" htmlFor="event-lunar-time">时间</label>
                    <input
                      id="event-lunar-time"
                      name="lunarTime"
                      type="time"
                      value={eventTime}
                      onChange={(event) => {
                        setEventTime(event.target.value);
                        setStart((value) => `${value.slice(0, 10)}T${event.target.value}`);
                      }}
                      className="field"
                    />
                  </div>
                )}
                <p className="field-hint">按农历日期记录；每年重复时也按农历计算。</p>
              </>
            )}
          </div>

          <div className="hairline mt-4 pt-4">
            <LocationField defaultValue={initial?.location || ""} suggestions={locations} />
          </div>

          <div className="hairline mt-4 pt-4">
            <label className="label" htmlFor="event-description">
              备注 <span className="font-normal text-faint">可选</span>
            </label>
            <textarea
              id="event-description"
              name="description"
              defaultValue={initial?.description || ""}
              rows={3}
              maxLength={4000}
              placeholder="需要提前准备的、要带的东西、想说的话…"
              className="field"
            />
          </div>
        </div>

        <div className="mt-6 space-y-5">
          <RecurrencePicker
            initialType={initial?.recurrenceType || "NONE"}
            initialInterval={initial?.recurrenceInterval || 1}
            initialUntil={initial?.recurrenceUntil || ""}
          />
          <ReminderPicker initial={initial?.reminderOffsets || []} smtpConfigured={smtpConfigured} />
          <ProfilePicker options={profiles} initialIds={initial?.relatedProfileIds || []} label="和谁有关" />
          <AssetPicker options={assets} initialIds={initial?.relatedAssetIds || []} />
          <VisibilityControl initial={visibility} onChange={setVisibility} />
        </div>

        <div className="mt-5">
          <FormMessage error={state.error} />
        </div>

        <SaveBar>
          <SubmitButton className="btn btn-primary btn-lg w-full sm:w-auto">
            {editing ? "保存日程" : "创建日程"}
          </SubmitButton>
        </SaveBar>
      </form>
    </>
  );
}
