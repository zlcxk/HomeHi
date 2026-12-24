"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Contrast, Moon, Sun } from "lucide-react";
import { updateAppearanceAction } from "@/app/actions/settings";

type VisualStyle = "editorial" | "memphis" | "pop-art" | "clay" | "swiss";
type AppearanceMode = "light" | "dark" | "system";

const STYLES: { value: VisualStyle; label: string; description: string }[] = [
  { value: "editorial", label: "基础 · Classic", description: "保留 HomeHi 原有布局与视觉习惯" },
  { value: "memphis", label: "Memphis · 趣味生活", description: "几何拼贴 · 非对称卡片 · 明快节奏" },
  { value: "pop-art", label: "Pop Art · 活力生活", description: "漫画分镜 · 粗描边 · 强烈视觉焦点" },
  { value: "clay", label: "Clay · 柔和生活", description: "柔软层次 · 凹凸表面 · 触感控件" },
  { value: "swiss", label: "Swiss · 理性生活", description: "严格网格 · 编辑式时间轴 · 信息优先" },
];

function applyStyle(style: VisualStyle) {
  document.documentElement.dataset.style = style;
  localStorage.setItem("homehi-style", style);
}
function applyMode(mode: AppearanceMode) {
  const resolved = mode === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : mode;
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem("homehi-theme", mode);
}

export function ThemePreferenceSync({ visualStyle, appearanceMode }: {
  visualStyle: VisualStyle;
  appearanceMode: AppearanceMode;
}) {
  useEffect(() => {
    applyStyle(visualStyle);
    applyMode(appearanceMode);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (appearanceMode === "system") document.documentElement.dataset.theme = media.matches ? "dark" : "light";
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [visualStyle, appearanceMode]);
  return null;
}

export function ThemeToggle({ initialStyle, initialMode }: {
  initialStyle: VisualStyle;
  initialMode: AppearanceMode;
}) {
  const [style, setStyle] = useState<VisualStyle>(initialStyle);
  const [mode, setMode] = useState<AppearanceMode>(initialMode);
  const [pending, startTransition] = useTransition();

  function chooseStyle(next: VisualStyle) {
    setStyle(next);
    applyStyle(next);
    startTransition(async () => { await updateAppearanceAction(next, mode); });
  }
  function chooseMode(next: AppearanceMode) {
    setMode(next);
    applyMode(next);
    startTransition(async () => { await updateAppearanceAction(style, next); });
  }

  const modes: { value: AppearanceMode; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "浅色", icon: Sun },
    { value: "dark", label: "深色", icon: Moon },
    { value: "system", label: "跟随系统", icon: Contrast },
  ];

  return (
    <div className="appearance-settings space-y-8">
      <section>
        <div className="mb-3">
          <h2 className="text-[13px] font-semibold">视觉风格</h2>
          <p className="mt-1 text-[11.5px] text-faint">
            基础主题保持 HomeHi 原貌；其他风格拥有独立的页面构图、模块形态与交互反馈。
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STYLES.map((option) => {
            const active = style === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => chooseStyle(option.value)}
                disabled={pending}
                aria-pressed={active}
                className={`style-option rounded-2xl border p-2.5 text-left transition ${active ? "style-option-active" : "border-line bg-surface hover:border-line-strong"}`}
              >
                <span className={`style-preview style-preview--${option.value}`} aria-hidden="true">
                  <span className="preview-topbar">
                    <span className="preview-brand-mark" />
                    <span className="preview-window-dots"><i /><i /><i /></span>
                  </span>
                  <span className="preview-canvas">
                    <span className="preview-main">
                      <span className="preview-title" />
                      <span className="preview-kicker" />
                      <span className="preview-feature">
                        <span className="preview-feature-image" />
                        <span className="preview-feature-copy"><i /><i /></span>
                      </span>
                      <span className="preview-row"><i /><i /><i /></span>
                    </span>
                    <span className="preview-aside">
                      <i /><i /><i />
                    </span>
                  </span>
                </span>
                <span className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold">{option.label}</span>
                  {active ? <Check size={15} strokeWidth={2.5} /> : null}
                </span>
                <span className="mt-0.5 block text-[10.5px] text-faint">{option.description}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <div className="mb-3">
          <h2 className="text-[13px] font-semibold">显示模式</h2>
          <p className="mt-1 text-[11.5px] text-faint">明暗模式独立于视觉风格，每种风格都保留完整的对比度与可读性。</p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1" role="group" aria-label="显示模式">
          {modes.map((option) => {
            const Icon = option.icon;
            const active = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => chooseMode(option.value)}
                disabled={pending}
                aria-pressed={active}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11.5px] transition sm:text-[12.5px] ${active ? "bg-ink text-paper" : "text-muted hover:bg-raised"}`}
              >
                <Icon size={14} strokeWidth={1.8} />{option.label}
              </button>
            );
          })}
        </div>
      </section>
      {pending ? <p className="text-[10.5px] text-faint" aria-live="polite">正在保存外观偏好…</p> : null}
    </div>
  );
}
