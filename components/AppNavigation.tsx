"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Boxes,
  CalendarDays,
  Camera,
  ChevronRight,
  Compass,
  Images,
  HeartPulse,
  ListTodo,
  MessagesSquare,
  PenLine,
  Plus,
  Search,
  Settings,
  Sunrise,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { Avatar } from "@/components/Avatar";

const mobileItems = [
  { href: "/today", label: "今日", icon: Sunrise, match: ["/today"] },
  { href: "/timeline", label: "时光", icon: BookOpen, match: ["/timeline", "/entries"] },
  { href: "/photos", label: "照片", icon: Images, match: ["/photos"] },
  { href: "/my", label: "我的", icon: UserRound, match: ["/my", "/settings"] },
];

const sideGroups = [
  {
    label: "日常",
    items: [
      { href: "/today", label: "今日", icon: Sunrise },
      { href: "/calendar", label: "日历", icon: CalendarDays },
      { href: "/tasks", label: "待办", icon: ListTodo },
    ],
  },
  {
    label: "记忆",
    items: [
      { href: "/timeline", label: "时光", icon: BookOpen },
      { href: "/photos", label: "照片", icon: Images },
      { href: "/yearbook", label: "年度回忆", icon: BookHeart },
      { href: "/travel", label: "旅行", icon: Compass },
    ],
  },
  {
    label: "家庭",
    items: [
      { href: "/topics", label: "家庭议题", icon: MessagesSquare },
      { href: "/profiles", label: "成员与好友", icon: Users },
      { href: "/distance", label: "距离心跳", icon: HeartPulse },
      { href: "/assets", label: "物品与资产", icon: Boxes },
    ],
  },
  {
    label: "探索",
    items: [{ href: "/search", label: "搜索", icon: Search }],
  },
];

function active(pathname: string, href: string, match?: string[]) {
  const targets = match || [href];
  return targets.some((target) => pathname === target || pathname.startsWith(`${target}/`));
}

export function AppNavigation({
  userName,
  userEmail,
  householdName,
  avatarUrl,
}: {
  userName: string;
  userEmail: string;
  householdName: string;
  avatarUrl?: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );

    focusable()[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (nodes.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [open]);

  return (
    <>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-[254px] flex-col border-r border-line bg-paper px-5 py-7 lg:flex">
        <Brand />

        <button type="button" className="app-sidebar-create btn btn-primary mt-7 w-full" onClick={() => setOpen(true)}>
          <Plus size={17} strokeWidth={2.2} />
          记录一点
        </button>

        <nav className="app-sidebar-nav mt-6 flex flex-col gap-4" aria-label="主导航">
          {sideGroups.map((group) => (
            <section key={group.label} className="app-nav-group">
              <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-[0.14em] text-faint">{group.label}</p>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = active(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      className={`app-nav-link group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition ${
                        isActive
                          ? "bg-accent-soft/80 font-semibold text-ink"
                          : "text-muted hover:bg-raised hover:text-ink"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <Icon size={17} strokeWidth={1.8} className={isActive ? "text-accent" : ""} />
                      {item.label}
                      {isActive ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" /> : null}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>

        <div className="mt-auto space-y-3 pt-6">
          <Link
            href="/settings/profile"
            className="app-sidebar-profile flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-2.5 transition hover:bg-raised"
          >
            <Avatar name={userName} src={avatarUrl} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{userName}</span>
              <span className="block truncate text-[11px] text-faint">{householdName}</span>
            </span>
            <Settings size={15} className="text-faint" />
          </Link>
          <p className="px-1 text-[10.5px] leading-relaxed text-faint">
            HomeHi · 家庭共同空间
            <br />
            {userEmail}
          </p>
        </div>
      </aside>

      <nav className="app-mobile-nav tabbar glassbar lg:hidden" aria-label="主导航">
        <TabItem item={mobileItems[0]} pathname={pathname} />
        <TabItem item={mobileItems[1]} pathname={pathname} />
        <button
          type="button"
          className="tabbar-create"
          onClick={() => setOpen(true)}
          aria-label="记录一点"
        >
          <Plus size={25} strokeWidth={2} />
        </button>
        <TabItem item={mobileItems[2]} pathname={pathname} />
        <TabItem item={mobileItems[3]} pathname={pathname} />
      </nav>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="选择记录方式"
        >
          <button
            type="button"
            className="animate-fade absolute inset-0 bg-[rgba(22,17,10,0.42)] backdrop-blur-[3px]"
            onClick={() => setOpen(false)}
            aria-label="关闭"
          />
          <div ref={dialogRef} tabIndex={-1} className="animate-sheet relative w-full max-w-[480px] px-3 pb-[calc(12px+env(safe-area-inset-bottom))] outline-none sm:px-4 sm:pb-0">
            <div className="sheet p-5 sm:mb-6 sm:rounded-[32px]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="eyebrow">新的一笔</p>
                  <h2 className="font-display mt-1 text-[27px] leading-none">记下什么？</h2>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-plain"
                  onClick={() => setOpen(false)}
                  aria-label="关闭"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="grid gap-1.5">
                <ComposerLink
                  href="/compose/moment"
                  onClick={() => setOpen(false)}
                  icon={<Camera size={20} strokeWidth={1.8} />}
                  tone="bg-accent-soft text-accent"
                  title="一个瞬间"
                />
                <ComposerLink
                  href="/compose/story"
                  onClick={() => setOpen(false)}
                  icon={<PenLine size={20} strokeWidth={1.8} />}
                  tone="bg-sage-soft text-sage"
                  title="一篇手记"
                />
              </div>

              <div className="mt-4 grid grid-cols-4 gap-1 border-t border-line pt-3">
                {[
                  { href: "/photos/upload", label: "上传照片", icon: Images },
                  { href: "/calendar", label: "日历", icon: CalendarDays },
                  { href: "/tasks", label: "待办", icon: ListTodo },
                  { href: "/topics", label: "议题", icon: MessagesSquare },
                  { href: "/profiles", label: "成员", icon: Users },
                  { href: "/assets", label: "物品", icon: Boxes },
                  { href: "/travel", label: "旅行", icon: Compass },
                  { href: "/distance", label: "距离心跳", icon: HeartPulse },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      onClick={() => setOpen(false)}
                      className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] text-muted transition hover:bg-raised hover:text-ink"
                    >
                      <Icon size={17} strokeWidth={1.8} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function TabItem({
  item,
  pathname,
}: {
  item: (typeof mobileItems)[number];
  pathname: string;
}) {
  const Icon = item.icon;
  const isActive = active(pathname, item.href, item.match);
  return (
    <Link
      href={item.href}
      prefetch
      className="tabbar-item"
      data-active={isActive}
      aria-current={isActive ? "page" : undefined}
    >
      <Icon size={20} strokeWidth={isActive ? 2 : 1.7} />
      {item.label}
    </Link>
  );
}

function ComposerLink({
  href,
  icon,
  tone,
  title,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  tone: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="group flex items-center gap-3.5 rounded-2xl px-2 py-2.5 transition hover:bg-raised"
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] ${tone}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-[14.5px] font-semibold leading-tight">{title}</span>
      <ChevronRight size={17} className="text-faint transition group-hover:translate-x-0.5 group-hover:text-muted" />
    </Link>
  );
}
