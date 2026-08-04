import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateMetaEntry } from "../tools/generate-index.mjs";

const tempRoots = [];

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), "script-gallery-generator-"));
  tempRoots.push(root);
  const dirPath = join(root, "public", "scripts", "demo");
  mkdirSync(dirPath, { recursive: true });
  writeFileSync(join(dirPath, "main.py"), "print('ok')\n", "utf8");
  return { dirPath };
}

function validMeta() {
  return {
    id: "demo",
    name: "Demo",
    language: "python",
    tags: [],
    files: [{ label: "main.py", path: "scripts/demo/main.py", downloadName: "demo.py" }],
  };
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("generate-index metadata validation", () => {
  it("accepts a file contained by the matching script directory", () => {
    const { dirPath } = createFixture();
    expect(validateMetaEntry(validMeta(), "demo", dirPath)).toEqual([]);
  });

  it("rejects ID drift and missing files", () => {
    const { dirPath } = createFixture();
    const meta = validMeta();
    meta.id = "other";
    meta.files[0].path = "scripts/demo/missing.py";
    const errors = validateMetaEntry(meta, "demo", dirPath);
    expect(errors.some((error) => error.includes("目录名"))).toBe(true);
    expect(errors.some((error) => error.includes("不存在"))).toBe(true);
  });

  it("rejects traversal, duplicate paths, and path-like download names", () => {
    const { dirPath } = createFixture();
    const meta = validMeta();
    meta.files = [
      { label: "escape", path: "scripts/demo/%2e%2e/escape.py", downloadName: "../escape.py" },
      { label: "main", path: "scripts/demo/main.py" },
      { label: "duplicate", path: "scripts/demo/main.py" },
    ];
    const errors = validateMetaEntry(meta, "demo", dirPath);
    expect(errors.some((error) => error.includes("上级目录"))).toBe(true);
    expect(errors.some((error) => error.includes("downloadName"))).toBe(true);
    expect(errors.some((error) => error.includes("重复"))).toBe(true);
  });

  it("rejects malformed tag, requirement, and file elements without throwing", () => {
    const { dirPath } = createFixture();
    const meta = validMeta();
    meta.tags = ["valid", null];
    meta.requires = ["stdlib", { name: "bad" }];
    meta.files = [null];

    const errors = validateMetaEntry(meta, "demo", dirPath);
    expect(errors.some((error) => error.includes("tags"))).toBe(true);
    expect(errors.some((error) => error.includes("requires"))).toBe(true);
    expect(errors.some((error) => error.includes("files"))).toBe(true);
  });
});
