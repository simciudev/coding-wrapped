import { statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { WrappedStats } from "../shared/types.js";
import { enterCacheDir } from "./browser.js";
import type { Renderer } from "./browser.js";
import { done, fail, log, step, update, warn } from "./log.js";

export type Quality = "small" | "normal" | "high";

const CRF: Record<Quality, number> = { small: 28, normal: 24, high: 19 };

interface RenderOptions {
  stats: WrappedStats;
  out: string;
  serveUrl: string | null;
  entry: string;
  concurrency?: number;
  quality: Quality;
  renderer: Renderer;
  music: boolean;
}

type BrowserOptions = {
  browserExecutable: string | null;
  chromeMode: "headless-shell" | "chrome-for-testing";
  chromiumOptions: { gl: "angle" };
};

export const renderVideos = async ({ stats, out, serveUrl, entry, concurrency, quality, renderer, music }: RenderOptions) => {
  const { renderMedia, renderStill, selectComposition, ensureBrowser } = await import("@remotion/renderer");

  let url = serveUrl;
  if (!url) {
    step("Bundling the video", 0);
    const { bundle } = await import("@remotion/bundler");
    url = await bundle({ entryPoint: path.resolve(entry), onProgress: (pct) => update(pct / 100) });
    done("Video bundled");
  }

  const leaveCacheDir = enterCacheDir();
  try {
    const headless = async (): Promise<BrowserOptions> => {
      step("Getting headless Chrome ready", null);
      await ensureBrowser({
        onBrowserDownload: () => ({
          version: null,
          onProgress: ({ percent, downloadedBytes, totalSizeInBytes, alreadyAvailable }) => {
            if (alreadyAvailable) return;
            update(percent, `downloading ${Math.round(downloadedBytes / 1e6)} / ${Math.round(totalSizeInBytes / 1e6)} MB`);
          },
        }),
      });
      done("Rendering with headless Chrome");
      return { browserExecutable: null, chromeMode: "headless-shell", chromiumOptions: { gl: "angle" } };
    };

    let browser: BrowserOptions;
    const inputProps = { stats, music };
    if (renderer.kind === "system") {
      step(`Starting ${renderer.name}`);
      browser = { browserExecutable: renderer.executable, chromeMode: "chrome-for-testing", chromiumOptions: { gl: "angle" } };
      try {
        await selectComposition({ serveUrl: url, id: "wrapped", inputProps, ...browser, logLevel: "error" });
        done(`Rendering with ${renderer.name} (no download)`);
      } catch (error) {
        fail(`${renderer.name} couldn't render`);
        warn(
          `${renderer.executable} failed: ${(error as Error).message.split(/\r?\n/)[0]}`,
          "Falling back to the headless Chrome download (130 MB, once)."
        );
        browser = await headless();
      }
    } else {
      browser = await headless();
    }

    const composition = await selectComposition({ serveUrl: url, id: "wrapped", inputProps, ...browser });
    const file = path.join(out, `coding-wrapped-${stats.year}.mp4`);
    const total = composition.durationInFrames;
    step("Rendering your video", 0);
    await renderMedia({
      serveUrl: url,
      composition,
      codec: "h264",
      crf: CRF[quality],
      x264Preset: "slow",
      pixelFormat: "yuv420p",
      audioCodec: "aac",
      audioBitrate: "128k",
      imageFormat: "png",
      ffmpegOverride: ({ args }) => {
        const at = args.indexOf("-c:v");
        if (at === -1) return args;
        return [...args.slice(0, at + 2), "-tune", "animation", ...args.slice(at + 2)];
      },
      outputLocation: file,
      inputProps,
      concurrency: concurrency ?? Math.max(1, Math.floor(os.cpus().length / 2)),
      ...browser,
      onProgress: ({ progress, renderedFrames, stitchStage }) => {
        update(progress, stitchStage === "muxing" || renderedFrames >= total ? "encoding mp4" : `frame ${renderedFrames}/${total}`);
      },
    });
    done(`Video saved (${(statSync(file).size / 1e6).toFixed(1)} MB)`);
    log(`    ${file}`);

    step("Saving your summary card");
    const card = await selectComposition({ serveUrl: url, id: "card", inputProps, ...browser });
    const cardFile = path.join(out, `coding-wrapped-${stats.year}.png`);
    await renderStill({
      serveUrl: url,
      composition: card,
      frame: card.durationInFrames - 1,
      output: cardFile,
      imageFormat: "png",
      inputProps,
      ...browser,
    });
    done(`Summary card saved (${(statSync(cardFile).size / 1e6).toFixed(1)} MB)`);
    log(`    ${cardFile}`);
  } finally {
    leaveCacheDir();
  }
};
