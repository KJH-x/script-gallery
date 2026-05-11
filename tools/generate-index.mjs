import { readdirSync, readFileSync, existsSync, writeFileSync } from "fs";
import { resolve, join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const scriptsDir = resolve(__dirname, "../public/scripts");
const outputPath = join(scriptsDir, "index.json");

console.log("[generate-index] 扫描目录:", scriptsDir);

function findMainFile(dirPath) {
  try {
    const entries = readdirSync(dirPath);
    for (const entry of entries) {
      if (/^main\./.test(entry)) {
        return entry;
      }
    }
  } catch {
    return null;
  }
  return null;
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

function readMetaJson(dirPath) {
  const metaPath = join(dirPath, "meta.json");
  if (!existsSync(metaPath)) return null;

  try {
    const raw = readFileSync(metaPath, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`  [警告] ${metaPath} 解析失败: ${error.message}`);
    return null;
  }
}

function buildFallbackEntry(dirName, dirPath) {
  const mainFile = findMainFile(dirPath);

  const entry = {
    id: dirName,
    name: dirName,
    language: detectLanguage(mainFile) || "unknown",
    tags: [],
    requires: [],
    description: {
      summary: "",
      whatItDoes: [],
      usage: [],
      params: [],
      notes: [],
    },
    files: [],
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  if (mainFile) {
    entry.files.push({
      label: mainFile,
      path: `scripts/${dirName}/${mainFile}`,
      downloadName: `${dirName}-${mainFile}`,
    });
  }

  return entry;
}

function generate() {
  const scripts = [];
  let autoCount = 0;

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
    const meta = readMetaJson(dirPath);

    if (meta) {
      if (!meta.id) meta.id = entry.name;
      if (!meta.files || meta.files.length === 0) {
        const mainFile = findMainFile(dirPath);
        if (mainFile) {
          meta.files = [{
            label: mainFile,
            path: `scripts/${entry.name}/${mainFile}`,
            downloadName: `${entry.name}-${mainFile}`,
          }];
        }
      }
      scripts.push(meta);
    } else {
      console.warn(`  [自动生成] ${entry.name} (无 meta.json，使用自动检测)`);
      scripts.push(buildFallbackEntry(entry.name, dirPath));
      autoCount++;
    }
  }

  const output = {
    version: 1,
    title: "小脚本工具箱",
    updatedAt: new Date().toISOString().slice(0, 10),
    scripts,
  };

  writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf-8");
  console.log(`[generate-index] 已生成: ${outputPath}`);
  console.log(`[generate-index] 包含 ${scripts.length} 个脚本条目（meta.json: ${scripts.length - autoCount}, 自动检测: ${autoCount}）`);
  console.log("[generate-index] 提示: 每个脚本子目录下的 meta.json 是元数据源。");
  console.log("[generate-index]       编辑 meta.json 后运行 npm run generate:index 重新聚合。");
}

generate();
