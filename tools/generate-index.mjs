import { readdirSync, readFileSync, existsSync, writeFileSync, statSync } from "fs";
import { resolve, join, dirname } from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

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

function getGitTimestamp(dirPath) {
  try {
    const relPath = `public/scripts/${dirPath.split(/[/\\]scripts[/\\]/)[1]}`;
    const result = execSync(
      `git log -1 --format=%aI -- "${relPath}"`,
      { encoding: "utf-8", cwd: resolve(__dirname, ".."), stdio: ["pipe", "pipe", "pipe"] }
    ).trim();
    if (result) return result.slice(0, 10);
  } catch {
    // not a git repo or no commits for this path – fall through
  }
  return null;
}

function getFileMtime(dirPath) {
  let latest = 0;
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const fullPath = join(dirPath, entry.name);
      try {
        const { mtimeMs } = statSync(fullPath);
        if (mtimeMs > latest) latest = mtimeMs;
      } catch {}
    }
  } catch {}
  if (latest > 0) {
    return new Date(latest).toISOString().slice(0, 10);
  }
  return null;
}

function resolveUpdatedAt(dirPath) {
  const git = getGitTimestamp(dirPath);
  if (git) return git;
  const mtime = getFileMtime(dirPath);
  if (mtime) return mtime;
  return new Date().toISOString().slice(0, 10);
}

// ─── Schema validation ────────────────────────────────────────

function validateMetaEntry(meta, dirName) {
  const ERR = (msg) => `[${dirName}] ${msg}`;
  const errors = [];

  if (!meta || typeof meta !== "object") {
    errors.push(ERR("meta.json 内容必须是对象"));
    return errors;
  }

  if (!meta.id || typeof meta.id !== "string") errors.push(ERR("缺少 id 字段"));
  if (!meta.name || typeof meta.name !== "string") errors.push(ERR("缺少 name 字段"));
  if (!meta.language || typeof meta.language !== "string") errors.push(ERR("缺少 language 字段"));
  if (!Array.isArray(meta.tags)) errors.push(ERR("tags 必须是数组"));
  if (!Array.isArray(meta.files)) errors.push(ERR("files 必须是数组"));

  if (meta.description !== undefined && meta.description !== null && typeof meta.description !== "object") {
    errors.push(ERR("description 必须是对象"));
  }

  for (const file of (meta.files || [])) {
    if (!file.path || typeof file.path !== "string") errors.push(ERR("file 缺少 path"));
    if (!file.label || typeof file.label !== "string") errors.push(ERR("file 缺少 label"));
  }

  if (meta.requires !== undefined && !Array.isArray(meta.requires)) {
    errors.push(ERR("requires 必须是数组"));
  }

  return errors;
}

// ─── Main ─────────────────────────────────────────────────────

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
    updatedAt: resolveUpdatedAt(dirPath),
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
  let errorCount = 0;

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
      const errors = validateMetaEntry(meta, entry.name);
      if (errors.length > 0) {
        errorCount += errors.length;
        console.warn(`  [验证失败] ${entry.name}:`);
        errors.forEach((e) => console.warn(`    - ${e}`));
      }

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

      // Use per-entry updatedAt, resolved from git or file system
      meta.updatedAt = meta.updatedAt || resolveUpdatedAt(dirPath);

      scripts.push(meta);
    } else {
      console.warn(`  [自动生成] ${entry.name} (无 meta.json，使用自动检测)`);
      scripts.push(buildFallbackEntry(entry.name, dirPath));
      autoCount++;
    }
  }

  const topUpdatedAt = scripts
    .map((s) => s.updatedAt)
    .filter(Boolean)
    .sort()
    .pop() || new Date().toISOString().slice(0, 10);

  const output = {
    version: 1,
    title: "小脚本工具箱",
    updatedAt: topUpdatedAt,
    scripts,
  };

  writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf-8");
  console.log(`[generate-index] 已生成: ${outputPath}`);
  console.log(`[generate-index] 包含 ${scripts.length} 个脚本条目（meta.json: ${scripts.length - autoCount}, 自动检测: ${autoCount}）`);
  if (errorCount > 0) {
    console.warn(`[generate-index] ⚠ 发现 ${errorCount} 个数据校验问题，请检查 meta.json 文件`);
  }
  console.log("[generate-index] 提示: 每个脚本子目录下的 meta.json 是元数据源。");
  console.log("[generate-index]       编辑 meta.json 后运行 npm run generate:index 重新聚合。");
}

generate();
