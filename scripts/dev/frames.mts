import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
const [outDir, statsFile, list] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/video/index.ts") });
const base = await selectComposition({ serveUrl, id: "wrapped" });
const stats = statsFile !== "-" ? JSON.parse(readFileSync(statsFile, "utf8")) : (base.defaultProps as any).stats;
const inputProps = { stats };
const composition = await selectComposition({ serveUrl, id: "wrapped", inputProps, chromiumOptions: { gl: "angle" } });
for (const f of list.split(",").map(Number)) {
  const output = path.join(outDir, `f-${String(f).padStart(5, "0")}-${f}.png`);
  await renderStill({ serveUrl, composition, frame: f, output, inputProps, chromiumOptions: { gl: "angle" } });
}
console.log("done");
