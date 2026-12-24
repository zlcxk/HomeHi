"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Contrast, Moon, Sun } from "lucide-react";
import { updateAppearanceAction } from "@/app/actions/settings";

type VisualStyle = "editorial" | "memphis" | "pop-art" | "clay" | "swiss";
type AppearanceMode = "light" | "dark" | "system";

const STYLES: { value: VisualStyle; label: string; description: string }[] = [
  { value: "editorial", label: "温暖编辑", description: "纸张质感 · 衬线排版 · 克制留白" },
  { value: "memphis", label: "孟菲斯", description: "几何图形 · 撞色块面 · 趣味装饰" },
  { value: "pop-art", label: "波普艺术", description: "漫画网点 · 粗描边 · 高饱和色彩" },
  { value: "clay", label: "粘土拟态", description: "柔软材质 · 立体阴影 · 圆润控件" },
  { value: "swiss", label: "瑞士编辑", description: "严格网格 · 清晰层级 · 理性留白" },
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
    <div className="space-y-7">
      <section>
        <div className="mb-3">
          <h2 className="text-[13px] font-semibold">视觉风格</h2>
          <p className="mt-1 text-[11.5px] text-faint">切换会改变卡片、字体、边框、按钮和背景的整体设计，而不只是颜色。</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STYLES.map((option) => {
            const active = style === option.value;
            return (
              <button key={option.value} type="button" onClick={() => chooseStyle(option.value)}
                disabled={pending} aria-pressed={active}
                className={`style-option rounded-2xl border p-2.5 text-left transition ${active ? "style-option-active" : "border-line bg-surface hover:border-line-strong"}`}>
                <span className={`style-preview style-preview--${option.value}`} aria-hidden="true">
                  <span className="style-preview-top"><span/><span/><span/></span>
                  <span className="style-preview-heading"/>
                  <span className="style-preview-card"><span/><span/></span>
                  <span className="style-preview-actions"><span/><span/></span>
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
          <p className="mt-1 text-[11.5px] text-faint">明暗模式独立于视觉风格，每种风格都有对应的深色设计。</p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1" role="group" aria-label="显示模式">
          {modes.map((option) => {
            const Icon = option.icon;
            const active = mode === option.value;
            return (
              <button key={option.value} type="button" onClick={() => chooseMode(option.value)}
                disabled={pending} aria-pressed={active}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11.5px] transition sm:text-[12.5px] ${active ? "bg-ink text-paper" : "text-muted hover:bg-raised"}`}>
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
