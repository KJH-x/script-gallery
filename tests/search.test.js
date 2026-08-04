import { describe, it, expect } from "vitest";
import {
  escapeHtml,
  normalizeText,
  buildSearchText,
  getFilteredScripts,
  validateScriptEntry,
  highlightCode,
} from "../public/assets/search.js";

// ─── escapeHtml ─────────────────────────────────────────────────

describe("escapeHtml", () => {
  it("returns empty string for nullish", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });

  it("escapes & < > \" '", () => {
    expect(escapeHtml('<script>alert("xss & attack")</script>'))
      .toBe("&lt;script&gt;alert(&quot;xss &amp; attack&quot;)&lt;/script&gt;");
  });

  it("leaves normal text unchanged", () => {
    expect(escapeHtml("hello world")).toBe("hello world");
  });

  it("converts non-string values", () => {
    expect(escapeHtml(123)).toBe("123");
  });
});

// ─── normalizeText ───────────────────────────────────────────────

describe("normalizeText", () => {
  it("trims and lowercases", () => {
    expect(normalizeText("  Hello World  ")).toBe("hello world");
  });

  it("handles empty/null", () => {
    expect(normalizeText("")).toBe("");
    expect(normalizeText(null)).toBe("");
  });

  it("preserves non-ascii lowercased", () => {
    expect(normalizeText("ÄÖÜ")).toBe("äöü");
  });
});

// ─── buildSearchText ─────────────────────────────────────────────

describe("buildSearchText", () => {
  const script = {
    id: "watermark-tool",
    name: "水印工具",
    language: "python",
    tags: ["图片处理", "水印"],
    description: {
      summary: "批量给图片添加水印",
      usage: ["python main.py input.png"],
      params: [{ name: "--text", desc: "水印文字" }],
    },
    files: [{ label: "main.py", path: "scripts/watermark-tool/main.py", downloadName: "watermark.py" }],
  };

  it("includes name, language, summary, tags, usage, params", () => {
    const text = buildSearchText(script);
    expect(text).toContain("水印工具");
    expect(text).toContain("python");
    expect(text).toContain("批量给图片添加水印");
    expect(text).toContain("图片处理");
    expect(text).toContain("python main.py input.png");
    expect(text).toContain("--text");
    expect(text).toContain("水印文字");
    expect(text).toContain("watermark-tool");
    expect(text).toContain("main.py");
    expect(text).toContain("watermark.py");
  });

  it("includes pinyin for Chinese characters", () => {
    const text = buildSearchText({ name: "水印", language: "py", tags: [], description: {} });
    expect(text).toContain("shuiyin");
  });

  it("lowercases everything", () => {
    const text = buildSearchText({ name: "HELLO", language: "JS", tags: [], description: {} });
    expect(text).toBe("hello js hello js");
  });
});

// ─── getFilteredScripts ──────────────────────────────────────────

describe("getFilteredScripts", () => {
  const scripts = [
    { id: "a", name: "图片水印", language: "python", tags: ["图片处理", "水印"], requires: ["Pillow"], updatedAt: "2026-01-01" },
    { id: "b", name: "BPM 计算器", language: "python", tags: ["音频", "工具"], requires: [], updatedAt: "2026-05-01" },
    { id: "c", name: "CSV 清洗", language: "javascript", tags: ["数据处理", "CSV"], requires: [], updatedAt: "2026-03-15" },
  ];

  it("returns all scripts with default opts", () => {
    const result = getFilteredScripts(scripts, {});
    expect(result).toHaveLength(3);
  });

  it("filters by query (Chinese)", () => {
    const result = getFilteredScripts(scripts, { query: "水印" });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("a");
  });

  it("filters by pinyin query", () => {
    const result = getFilteredScripts(scripts, { query: "shuiyin" });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("a");
  });

  it("filters by language", () => {
    const result = getFilteredScripts(scripts, { language: "javascript" });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("c");
  });

  it("filters by tag", () => {
    const result = getFilteredScripts(scripts, { selectedTags: new Set(["工具"]) });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("b");
  });

  it("filters by multiple tags (AND)", () => {
    const result = getFilteredScripts(scripts, { selectedTags: new Set(["图片处理", "水印"]) });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("a");
  });

  it("filters stdlib-only", () => {
    const result = getFilteredScripts(scripts, { dependency: "stdlib" });
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual(["b", "c"]);
  });

  it("filters favorites only", () => {
    const result = getFilteredScripts(scripts, { favoritesOnly: true, favorites: new Set(["a", "c"]) });
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.id)).toEqual(["c", "a"]);
  });

  it("sorts by updatedAt desc (default)", () => {
    const result = getFilteredScripts(scripts, {});
    expect(result.map((s) => s.id)).toEqual(["b", "c", "a"]);
  });

  it("sorts by name asc", () => {
    const result = getFilteredScripts(scripts, { sort: "name-asc" });
    expect(result.map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("sorts by language", () => {
    const result = getFilteredScripts(scripts, { sort: "language-asc" });
    expect(result.map((s) => s.id)).toEqual(["c", "a", "b"]);
  });

  it("returns empty array when no match", () => {
    const result = getFilteredScripts(scripts, { query: "zzzzz" });
    expect(result).toHaveLength(0);
  });
});

// ─── validateScriptEntry ─────────────────────────────────────────

describe("validateScriptEntry", () => {
  it("returns no errors for valid script", () => {
    const errors = validateScriptEntry({
      id: "test",
      name: "Test",
      language: "python",
      tags: ["a"],
      files: [{ label: "main.py", path: "scripts/test/main.py" }],
    });
    expect(errors).toHaveLength(0);
  });

  it("reports missing id", () => {
    const errors = validateScriptEntry({ name: "x", language: "py", tags: [], files: [] });
    expect(errors.some((e) => e.includes("id"))).toBe(true);
  });

  it("reports non-array tags", () => {
    const errors = validateScriptEntry({ id: "x", name: "x", language: "py", tags: "oops", files: [] });
    expect(errors.some((e) => e.includes("tags"))).toBe(true);
  });

  it("reports files missing path", () => {
    const errors = validateScriptEntry({
      id: "x", name: "x", language: "py", tags: [],
      files: [{ label: "main.py" }],
    });
    expect(errors.some((e) => e.includes("path"))).toBe(true);
  });

  it("reports malformed tag, file, and requirement elements without throwing", () => {
    const errors = validateScriptEntry({
      id: "x", name: "x", language: "py", tags: ["valid", null],
      files: [null], requires: ["stdlib", {}],
    });
    expect(errors.some((e) => e.includes("tags"))).toBe(true);
    expect(errors.some((e) => e.includes("files"))).toBe(true);
    expect(errors.some((e) => e.includes("requires"))).toBe(true);
  });

  it("handles null input", () => {
    const errors = validateScriptEntry(null);
    expect(errors.length).toBeGreaterThan(0);
  });
});

// ─── highlightCode ───────────────────────────────────────────────

describe("highlightCode", () => {
  it("escapes HTML in plain code", () => {
    const result = highlightCode("<script>", "python");
    expect(result).toContain("&lt;script&gt;");
  });

  it("wraps Python keywords in keyword span", () => {
    const result = highlightCode("def foo(): pass", "python");
    expect(result).toContain('<span class="hl-keyword">def</span>');
    expect(result).toContain('<span class="hl-keyword">pass</span>');
  });

  it("wraps Python comments in comment span", () => {
    const result = highlightCode("# this is a comment", "python");
    expect(result).toContain('<span class="hl-comment"># this is a comment</span>');
  });

  it("wraps Python strings in string span", () => {
    const result = highlightCode('print("hello")', "python");
    expect(result).toContain('<span class="hl-string">&quot;hello&quot;</span>');
  });

  it("wraps JS keywords", () => {
    const result = highlightCode("const x = 1; let y;", "javascript");
    expect(result).toContain('<span class="hl-keyword">const</span>');
    expect(result).toContain('<span class="hl-keyword">let</span>');
  });

  it("wraps numbers", () => {
    const result = highlightCode("x = 42; y = 3.14", "javascript");
    expect(result).toContain('<span class="hl-number">42</span>');
    expect(result).toContain('<span class="hl-number">3.14</span>');
  });

  it("handles unknown language gracefully", () => {
    const result = highlightCode("some code", "unknown");
    expect(result).toBe("some code");
  });
});
