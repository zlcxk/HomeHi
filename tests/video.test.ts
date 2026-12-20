import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL ??= `file:${path.join(os.tmpdir(), "homehi-video-test.db")}`;

type VideoModule = typeof import("@/lib/video");

let video: VideoModule;
let tempDir: string;
let ffmpeg: string | null;

beforeAll(async () => {
  video = await import("@/lib/video");
  ffmpeg = await video.resolveFfmpeg();
  tempDir = await mkdtemp(path.join(os.tmpdir(), "homehi-cover-test-"));
});

afterAll(async () => {
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

describe("coverCandidateTimes", () => {
  it("samples deterministic mid-video points and avoids the very end", () => {
    const times = video.coverCandidateTimes(10);
    expect(times).toEqual([2.5, 5, 1.5, 7, 4]);
    expect(video.coverCandidateTimes(10)).toEqual(times);
    expect(times.every((time) => time > 0 && time <= 9.9)).toBe(true);
    expect(video.coverCandidateTimes(10)).not.toContain(0);
  });

  it("handles unknown, tiny and short durations", () => {
    expect(video.coverCandidateTimes(null)).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(video.coverCandidateTimes(0.4)).toEqual([0, 0.2]);
    const short = video.coverCandidateTimes(1);
    expect(short.length).toBeGreaterThan(0);
    expect(short.every((time) => time >= 0 && time < 1)).toBe(true);
  });
});

describe("video cover frame", () => {
  it("skips a black intro and picks a visible frame", async () => {
    if (!ffmpeg) return;
    const input = path.join(tempDir, "black-intro.mp4");
    execFileSync(
      ffmpeg,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=black:s=320x180:d=2:r=10",
        "-f",
        "lavfi",
        "-i",
        "color=c=0x3366cc:s=320x180:d=4:r=10",
        "-filter_complex",
        "[0:v][1:v]concat=n=2:v=1:a=0",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        input,
      ],
      { stdio: "pipe" },
    );

    const probe = await video.probeVideoInfo(ffmpeg, input);
    expect(probe.codec).toBe("h264");
    expect(probe.durationSeconds).toBeGreaterThan(5);

    // 第一个候选点（25% = 1.5s）正好落在黑场里，必须跳过它。
    const poster = await video.pickCoverFrame(ffmpeg, input, tempDir, probe.durationSeconds);
    const luminance = await video.frameLuminance(poster);
    expect(luminance).toBeGreaterThan(18);
  });
});
