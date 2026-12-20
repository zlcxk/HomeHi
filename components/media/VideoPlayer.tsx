"use client";

import { useState, type CSSProperties, type SyntheticEvent } from "react";
import { Play } from "lucide-react";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  originalSrc?: string | null;
  width?: number | null;
  height?: number | null;
  /** 最大显示高度；宽度按视频比例自适应，竖屏视频不再出现左右黑边。 */
  maxHeight?: string;
  className?: string;
};

/**
 * 默认只显示封面，用户点击后才挂载 video 元素。
 * 这样列表和详情首屏不会为了一个没点开的视频下载完整文件。
 */
export function VideoPlayer({
  src,
  poster,
  originalSrc,
  width,
  height,
  maxHeight = "64vh",
  className = "",
}: VideoPlayerProps) {
  const [active, setActive] = useState(false);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(
    width && height ? { width, height } : null,
  );

  function syncDims(event: SyntheticEvent<HTMLVideoElement | HTMLImageElement>) {
    const target = event.currentTarget;
    const w = target instanceof HTMLVideoElement ? target.videoWidth : target.naturalWidth;
    const h = target instanceof HTMLVideoElement ? target.videoHeight : target.naturalHeight;
    if (w > 0 && h > 0) setDims({ width: w, height: h });
  }

  const ratio = dims ? dims.width / dims.height : null;
  // 同时约束宽高：按视频比例算出的最大宽度 = 最大高度 × 宽高比，
  // 这样容器不会比画面更宽，原先的左右黑边就不会出现。
  const frameStyle: CSSProperties = ratio
    ? {
        aspectRatio: `${dims!.width} / ${dims!.height}`,
        maxWidth: `min(100%, calc(${maxHeight} * ${Number(ratio.toFixed(4))}))`,
      }
    : {
        width: "fit-content",
        maxWidth: "100%",
        maxHeight,
      };

  if (active) {
    return (
      <div
        style={frameStyle}
        className={`relative mx-auto w-full overflow-hidden rounded-[22px] bg-black ${className}`}
      >
        <video
          controls
          autoPlay
          playsInline
          preload="metadata"
          poster={poster || undefined}
          src={src}
          onLoadedMetadata={syncDims}
          style={ratio ? undefined : { maxHeight }}
          className={
            ratio ? "block h-full w-full object-contain" : "block max-w-full w-auto"
          }
        />
        {originalSrc && originalSrc !== src ? (
          <a
            href={originalSrc}
            target="_blank"
            rel="noreferrer"
            className="absolute right-2.5 top-2.5 rounded-full bg-black/50 px-3 py-1.5 text-[10px] text-white backdrop-blur transition hover:bg-black/70"
          >
            原视频
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActive(true)}
      style={frameStyle}
      className={`group relative mx-auto block w-full overflow-hidden rounded-[22px] bg-black text-left ${className}`}
      aria-label="播放视频"
    >
      {poster ? (
        <img
          src={poster}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={syncDims}
          style={ratio ? undefined : { maxHeight }}
          className={
            ratio ? "block h-full w-full object-contain" : "block max-w-full w-auto"
          }
        />
      ) : (
        <div
          className={
            ratio
              ? "h-full w-full bg-[radial-gradient(circle_at_30%_20%,#34302a,#111_65%)]"
              : "aspect-video w-full bg-[radial-gradient(circle_at_30%_20%,#34302a,#111_65%)]"
          }
        />
      )}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] backdrop-blur transition duration-300 group-hover:scale-105 group-hover:bg-black/60">
          <Play size={20} fill="currentColor" className="ml-0.5" />
        </span>
      </span>
    </button>
  );
}
