import { readdirSync, readFileSync, statSync, writeFileSync } from "fs";
import { resolve, join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const scriptsDir = resolve(__dirname, "../public/scripts");
const outputPath = join(scriptsDir, "scripts.generated.json");

console.log("[generate-index] 扫描目录:", scriptsDir);

function findMainFile(dirPath) {
  const entries = readdirSync(dirPath);
  for (const entry of entries) {
    if (/^main\./.test(entry)) {
      return entry;
    }
  }
  return null;
}

function readReadme(dirPath) {
  try {
    return readFileSync(join(dirPath, "README.md"), "utf-8");
  } catch {
    return null;
  }
}

function detectLanguage(filename) {
  if (!filename) return null;
  const ext = filename.split(".").pop().toLowerCase();
  const map = {
    py: "python",
    js: "javascript",
    sh: "shell",
    rb: "ruby",
    go: "go",
    rs: "rust",
    ts: "typescript",
    ps1: "powershell",
    bat: "batch",
  };
  return map[ext] || ext;
}

function generate() {
  const scripts = [];

  let entries;
  try {
    entries = readdirSync(scriptsDir, { withFileTypes: true });
  } catch (error) {
    console.error("[generate-index] 无法读取 scripts 目录:", error.message);
    process.exit(1);
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const dirPath = join(scriptsDir, entry.name);
    const mainFile = findMainFile(dirPath);
    const readmeContent = readReadme(dirPath);

    const scriptEntry = {
      id: entry.name,
      name: entry.name,
      language: detectLanguage(mainFile) || "unknown",
      tags: [],
      description: {
        summary: readmeContent
          ? (readmeContent.match(/^# (.+)$/m) || [])[1]?.trim() || ""
          : "",
        whatItDoes: [],
        usage: [],
        params: [],
        notes: [],
      },
      files: [],
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    if (mainFile) {
      scriptEntry.files.push({
        label: mainFile,
        path: `scripts/${entry.name}/${mainFile}`,
        downloadName: `${entry.name}-${mainFile}`,
      });
    }

    if (readmeContent) {
      const readmeLines = readmeContent.split("\n");
      let inUsage = false;
      let inParams = false;
      let inWhat = false;

      for (const line of readmeLines) {
        const trimmed = line.trim();

        if (/^## 运行|^## Usage|^## 用法/i.test(trimmed)) {
          inUsage = true;
          inWhat = false;
          inParams = false;
          continue;
        }

        if (/^## 参数|^## 选项|^## Options/i.test(trimmed)) {
          inParams = true;
          inUsage = false;
          inWhat = false;
          continue;
        }

        if (/^## 功能|^## 注意|^## 说明/i.test(trimmed)) {
          inUsage = false;
          inParams = false;
          inWhat = false;
          continue;
        }

        if (inUsage && trimmed.startsWith("```")) {
          continue;
        }

        if (inUsage && trimmed && !trimmed.startsWith("```") && !trimmed.startsWith("#")) {
          scriptEntry.description.usage.push(trimmed);
        }
      }
    }

    scripts.push(scriptEntry);
  }

  const output = {
    version: 1,
    title: "小脚本工具箱（自动生成）",
    updatedAt: new Date().toISOString().slice(0, 10),
    scripts,
  };

  writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf-8");
  console.log(`[generate-index] 已生成: ${outputPath}`);
  console.log(`[generate-index] 包含 ${scripts.length} 个脚本条目`);
  console.log("[generate-index] 注意：这是辅助工具生成的模板文件，不会覆盖 index.json。");
  console.log("[generate-index] 如需用于生产，请将内容合并到 index.json 并手工完善字段。");
}

generate();
