import { readdirSync, readFileSync, existsSync } from "fs";
import { join, resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const scriptsDir = resolve(__dirname, "../public/scripts");

// Also scan the candidate directory and app files
const dirs = [scriptsDir, resolve(__dirname, "../public/assets")];

const allChars = new Set();

function extractFromFile(filePath) {
  try {
    const content = readFileSync(filePath, "utf-8");
    for (const ch of content) {
      const cp = ch.codePointAt(0);
      // CJK Unified Ideographs + Extensions + Compatibility
      if ((cp >= 0x4E00 && cp <= 0x9FFF) ||
          (cp >= 0x3400 && cp <= 0x4DBF) ||
          (cp >= 0x20000 && cp <= 0x2A6DF) ||
          (cp >= 0xF900 && cp <= 0xFAFF)) {
        allChars.add(ch);
      }
    }
  } catch {}
}

function walk(dir) {
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(json|md|js|html|css|py)$/i.test(entry.name)) {
        extractFromFile(fullPath);
      }
    }
  } catch {}
}

for (const dir of dirs) {
  walk(dir);
}

console.log(`Found ${allChars.size} unique Chinese characters:`);
console.log([...allChars].sort((a, b) => a.localeCompare(b, "zh-Hans-CN")).join(" "));
