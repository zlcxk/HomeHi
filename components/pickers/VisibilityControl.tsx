"use client";

import { useEffect } from "react";
import { Users } from "lucide-react";

export function VisibilityControl({
  name = "visibility",
  compact = false,
  label = "内容范围",
  onChange,
}: {
  initial?: string;
  name?: string;
  compact?: boolean;
  label?: string;
  onChange?: (value: "HOUSEHOLD" | "PRIVATE") => void;
}) {
  useEffect(() => onChange?.("HOUSEHOLD"), [onChange]);
  return (
    <div>
      {!compact ? <span className="label">{label}</span> : null}
      <input type="hidden" name={name} value="HOUSEHOLD" />
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-3 text-[12.5px] text-muted">
        <Users size={15} className="shrink-0 text-accent" />
        <span>家庭共享 · 所有家庭成员均可查看和共同维护</span>
      </div>
    </div>
  );
}
