// Automated design-system guard enforcing design/SYSTEM.md prohibitions.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "src");
const files = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p, ext) : ext.test(n) ? [p] : [];
  });
const css = files(join(SRC, "styles"), /\.css$/).concat(join(SRC, "index.css")).filter((p) => { try { return statSync(p).isFile(); } catch { return false; } });
const tsx = files(SRC, /\.tsx$/).filter((p) => !p.endsWith(".test.tsx"));
const tsAndTsx = files(SRC, /\.tsx?$/).filter((p) => !p.endsWith(".test.ts") && !p.endsWith(".test.tsx"));
const hits = (paths: string[], re: RegExp) =>
  paths.flatMap((p) => readFileSync(p, "utf8").split("\n").flatMap((line, i) => (re.test(line) ? [`${p.replace(SRC, "src")}:${i + 1}: ${line.trim().slice(0, 120)}`] : [])));

describe("Design system prohibitions (Astryx Neutral)", () => {
  it("forbids left accent bars (inset left shadow or thick left borders)", () => {
    expect(hits(css, /box-shadow:\s*inset\s+[1-9][\d.]*px\s+0\s+0/).filter((l) => !l.includes(".pj-g-grid i.today"))).toEqual([]);
    expect(hits(css, /border-left:\s*([2-9]|\d{2,})px/)).toEqual([]);
    expect(hits(css, /border-left-color|border-inline-start/)).toEqual([]);
    expect(hits(tsAndTsx, /borderLeft(Color|Width)?\s*:|inset\s+[1-9]px\s+0\s+0/)).toEqual([]);
  });

  it("forbids raw color literals in stylesheets (use design/tokens.css)", () => {
    expect(hits(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(/)).toEqual([]);
  });

  it("forbids raw hex/rgb color literals and <input type=\"color\"> pickers in TSX components", () => {
    expect(hits(tsx, /#[0-9a-fA-F]{3,8}\b|rgba?\(/)).toEqual([]);
    expect(hits(tsx, /type\s*=\s*["']color["']/)).toEqual([]);
  });

  it("forbids gradients, glows, and heavy drop shadows", () => {
    expect(hits(css, /(?<!repeating-)linear-gradient|radial-gradient|text-shadow|drop-shadow/)).toEqual([]);
  });
});
