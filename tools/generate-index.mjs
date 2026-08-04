import { readdirSync, readFileSync, existsSync, writeFileSync, statSync } from "fs";
import { resolve, join, dirname, relative, isAbsolute, basename } from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";

const modulePath = fileURLToPath(import.meta.url);
const __dirname = dirname(modulePath);
const scriptsDir = resolve(__dirname, "../public/scripts");
const outputPath = join(scriptsDir, "index.json");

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
    const result = execFileSync(
      "git",
      ["log", "-1", "--format=%aI", "--", relPath],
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

export function validateMetaEntry(meta, dirName, dirPath) {
  const ERR = (msg) => `[${dirName}] ${msg}`;
  const errors = [];

  if (!meta || typeof meta !== "object") {
    errors.push(ERR("meta.json 内容必须是对象"));
    return errors;
  }

  if (!meta.id || typeof meta.id !== "string") {
    errors.push(ERR("缺少 id 字段"));
  } else if (meta.id !== dirName) {
    errors.push(ERR("id 必须与目录名一致"));
  }
  if (!meta.name || typeof meta.name !== "string") errors.push(ERR("缺少 name 字段"));
  if (!meta.language || typeof meta.language !== "string") errors.push(ERR("缺少 language 字段"));
  if (!Array.isArray(meta.tags)) {
    errors.push(ERR("tags 必须是数组"));
  } else if (meta.tags.some((tag) => typeof tag !== "string" || !tag.trim())) {
    errors.push(ERR("tags 只能包含非空字符串"));
  }
  if (!Array.isArray(meta.files)) errors.push(ERR("files 必须是数组"));

  if (meta.description !== undefined && meta.description !== null && typeof meta.description !== "object") {
    errors.push(ERR("description 必须是对象"));
  }

  const seenPaths = new Set();
  for (const file of (Array.isArray(meta.files) ? meta.files : [])) {
    if (!file || typeof file !== "object" || Array.isArray(file)) {
      errors.push(ERR("files 只能包含对象"));
      continue;
    }
    if (!file.path || typeof file.path !== "string") {
      errors.push(ERR("file 缺少 path"));
    } else {
      const normalizedPath = file.path.replaceAll("\\", "/");
      const expectedPrefix = `scripts/${dirName}/`;
      let decodedPath = normalizedPath;
      try {
        decodedPath = decodeURIComponent(normalizedPath);
      } catch {
        errors.push(ERR(`file.path 不是有效 URL 路径: ${file.path}`));
      }

      if (normalizedPath !== file.path || !normalizedPath.startsWith(expectedPrefix)) {
        errors.push(ERR(`file.path 必须位于 ${expectedPrefix}`));
      } else if (decodedPath.split(/[\\/]/).includes("..")) {
        errors.push(ERR(`file.path 不允许上级目录: ${file.path}`));
      } else if (seenPaths.has(normalizedPath)) {
        errors.push(ERR(`file.path 重复: ${file.path}`));
      } else {
        seenPaths.add(normalizedPath);
        if (dirPath) {
          const publicDir = dirname(dirname(dirPath));
          const resolvedFile = resolve(publicDir, normalizedPath);
          const relativePath = relative(dirPath, resolvedFile);
          if (!relativePath || relativePath.startsWith("..") || isAbsolute(relativePath)) {
            errors.push(ERR(`file.path 必须指向当前脚本目录中的文件: ${file.path}`));
          } else {
            try {
              if (!existsSync(resolvedFile) || !statSync(resolvedFile).isFile()) {
                errors.push(ERR(`file.path 指向的文件不存在: ${file.path}`));
              }
            } catch {
              errors.push(ERR(`file.path 无法读取: ${file.path}`));
            }
          }
        }
      }
    }
    if (!file.label || typeof file.label !== "string") errors.push(ERR("file 缺少 label"));
    if (file.downloadName !== undefined && (
      typeof file.downloadName !== "string" ||
      !file.downloadName ||
      basename(file.downloadName) !== file.downloadName
    )) {
      errors.push(ERR("downloadName 必须是文件名，不能包含路径"));
    }
  }

  if (meta.requires !== undefined) {
    if (!Array.isArray(meta.requires)) {
      errors.push(ERR("requires 必须是数组"));
    } else if (meta.requires.some((item) => typeof item !== "string" || !item.trim())) {
      errors.push(ERR("requires 只能包含非空字符串"));
    }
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
    throw new Error(`${metaPath} 解析失败: ${error.message}`);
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

export function generate() {
  console.log("[generate-index] 扫描目录:", scriptsDir);
  const scripts = [];
  let autoCount = 0;
  let errorCount = 0;

  let entries;
  try {
    entries = readdirSync(scriptsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  } catch (error) {
    console.error("[generate-index] 无法读取 scripts 目录:", error.message);
    process.exit(1);
  }

  const seenIds = new Map();
  for (const entry of entries) {
    const dirPath = join(scriptsDir, entry.name);
    let meta;
    try {
      meta = readMetaJson(dirPath);
    } catch (error) {
      errorCount++;
      console.warn(`  [验证失败] ${entry.name}: ${error.message}`);
      continue;
    }

    if (meta) {
      const errors = validateMetaEntry(meta, entry.name, dirPath);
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

    const script = scripts.at(-1);
    if (script && seenIds.has(script.id)) {
      errorCount++;
      console.warn(`  [验证失败] ${entry.name}: id 与 ${seenIds.get(script.id)} 重复`);
    } else if (script) {
      seenIds.set(script.id, entry.name);
    }
  }

  if (errorCount > 0) {
    console.error(`[generate-index] 发现 ${errorCount} 个验证问题，未写入 index.json`);
    process.exitCode = 1;
    return false;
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
  console.log("[generate-index] 提示: 每个脚本子目录下的 meta.json 是元数据源。");
  console.log("[generate-index]       编辑 meta.json 后运行 npm run generate:index 重新聚合。");
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === modulePath) {
  generate();
}
