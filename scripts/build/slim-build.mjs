import { readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2] ?? "build");
const size = (p) => statSync(p).size;
let before = 0;
let after = 0;
for (const name of readdirSync(dir)) {
  const file = path.join(dir, name);
  if (!statSync(file).isFile()) continue;
  before += size(file);
  if (/^\d+\.bundle\.js(\.map)?$/.test(name)) {
    rmSync(file);
    continue;
  }
  if (name === "bundle.js.map") {
    writeFileSync(file, JSON.stringify({ version: 3, sources: [], names: [], mappings: "" }));
  }
  after += size(file);
}
console.log(`slim build: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB (plus public/)`);
