#!/usr/bin/env node
/** CSV 数据清洗 - 去除多余空白、移除空行、可选过滤列 */

const fs = require("fs");
const path = require("path");

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    input: null,
    columns: null,
    output: null,
    delimiter: ",",
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--columns":
        options.columns = (args[++i] || "").split(",").map((c) => c.trim());
        break;
      case "--output":
        options.output = args[++i] || null;
        break;
      case "--delimiter":
        options.delimiter = args[++i] || ",";
        break;
      default:
        options.input = args[i];
    }
  }

  return options;
}

function parseCSV(text, delimiter) {
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = lines[0].split(delimiter).map((h) => h.trim());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "") continue;

    const fields = line.split(delimiter).map((f) => f.trim());

    if (fields.every((f) => f === "")) continue;

    const row = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = fields[j] !== undefined ? fields[j] : "";
    }
    rows.push(row);
  }

  return { headers, rows };
}

function writeCSV(headers, rows, delimiter) {
  const headerLine = headers.join(delimiter);
  const dataLines = rows.map((row) =>
    headers.map((h) => row[h] || "").join(delimiter)
  );

  return [headerLine, ...dataLines].join("\n");
}

function main() {
  const options = parseArgs();

  if (!options.input) {
    console.error("用法: node main.js <csv文件> [选项]");
    console.error("选项:");
    console.error("  --columns <col1,col2>  保留的列");
    console.error("  --output <file>        输出文件路径");
    console.error("  --delimiter <char>     CSV 分隔符，默认逗号");
    process.exit(1);
  }

  const inputPath = path.resolve(options.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`文件不存在: ${inputPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(inputPath, "utf-8");
  let { headers, rows } = parseCSV(raw, options.delimiter);

  if (options.columns) {
    headers = options.columns;
  }

  const output = writeCSV(headers, rows, options.delimiter);

  if (options.output) {
    fs.writeFileSync(path.resolve(options.output), output, "utf-8");
    console.log(`已输出到: ${options.output}`);
  } else {
    console.log(output);
  }
}

main();
