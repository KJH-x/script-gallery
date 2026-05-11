# Script Gallery / 小脚本工具箱

集中展示常用小脚本，支持搜索、标签筛选、复制代码和下载源码。

## 本地运行

```bash
npm run dev
```

然后访问 http://localhost:8788

## 部署到 Cloudflare Pages

- **Framework preset**: None
- **Build command**: `exit 0`
- **Build output directory**: `public`

项目为纯静态文件，无需构建步骤。

## 主题

页面支持三种主题模式：

- **跟随系统**（默认）：自动匹配操作系统的浅色/深色偏好
- **浅色**：始终使用浅色主题
- **深色**：始终使用深色主题

主题选择会保存到 `localStorage`，刷新后保持。

## 新增脚本

1. 在 `public/scripts` 下创建子目录（如 `my-script/`）
2. 放入源码文件（如 `main.py`、`main.js`、`main.sh`）
3. 在 `public/scripts/index.json` 添加脚本条目（详见下方字段说明）

辅助工具：

```bash
npm run generate:index
```

该命令会扫描 `public/scripts` 下的子目录，生成 `scripts.generated.json` 作为基础模板，不会覆盖手工维护的 `index.json`。

## index.json 字段说明

### 顶层字段

| 字段        | 类型     | 说明                     |
| ----------- | -------- | ------------------------ |
| `version`   | number   | 数据格式版本号           |
| `title`     | string   | 工具箱标题               |
| `updatedAt` | string   | 索引文件更新日期         |
| `scripts`   | array    | 脚本条目数组             |

### scripts[] 字段

| 字段                    | 类型     | 说明                             |
| ----------------------- | -------- | -------------------------------- |
| `id`                    | string   | 脚本唯一标识（与目录名一致）     |
| `name`                  | string   | 脚本名称                         |
| `language`              | string   | 编程语言（python/javascript/shell 等） |
| `tags`                  | array    | 标签列表                         |
| `description.summary`   | string   | 一句话简介                       |
| `description.whatItDoes`| array    | 功能点列表                       |
| `description.usage`     | array    | 示例命令列表                     |
| `description.params`    | array    | 参数说明列表                     |
| `description.notes`     | array    | 注意事项列表                     |
| `files`                 | array    | 源码文件列表                     |
| `updatedAt`             | string   | 脚本更新日期                     |

### files[] 字段

| 字段           | 类型     | 说明               |
| -------------- | -------- | ------------------ |
| `label`        | string   | 显示名称           |
| `path`         | string   | 文件相对路径       |
| `downloadName` | string   | 下载时的文件名     |

### params[] 字段

| 字段       | 类型     | 说明             |
| ---------- | -------- | ---------------- |
| `name`     | string   | 参数名           |
| `required` | boolean  | 是否必填         |
| `desc`     | string   | 参数说明         |

## 复制与下载

- **复制**：hover 到代码区域后，点击「复制」按钮，代码即复制到剪贴板。
- **下载**：hover 到代码区域后，点击「下载」按钮，可下载源码文件。
