## 本地运行

```bash
npm run dev
```

然后访问 http://localhost:8788

## 测试

```bash
npm test
```

## 部署到 Cloudflare Pages

- **Framework preset**: None
- **Build command**: `exit 0`
- **Build output directory**: `public`

项目为纯静态文件，无需构建步骤。

## 功能

- **全文搜索** — 搜索脚本名称、描述、标签、用法示例、参数名
- **拼音搜索** — 支持中文拼音匹配（搜索 `shuiyin` 可找到水印相关脚本）
- **标签筛选** — 点击标签云或卡片内标签进行 AND 组合过滤
- **语言筛选** — 按编程语言过滤
- **依赖过滤** — 仅显示纯标准库脚本
- **收藏夹** — 星标收藏，localStorage 持久化
- **主题切换** — 跟随系统（默认）/ 浅色 / 深色，localStorage 持久化
- **URL 状态同步** — 所有筛选参数反映在 URL query string 中，可书签可分享
- **代码高亮** — Python / JavaScript 内置语法高亮，悬停显示复制和下载按钮
- **键盘导航** — `/` 聚焦搜索、`j`/`k` 上下移动、`Enter` 展开卡片、`Esc` 重置筛选
- **分页** — 每页 12 个脚本
- **PWA** — Service Worker 缓存 + Web App Manifest，支持离线访问
- **响应式** — 移动端单列、平板双列、桌面三列

## 新增脚本

1. 在 `public/scripts` 下创建子目录（如 `my-script/`）
2. 放入源码文件（如 `main.py`、`main.js`）
3. 创建 `meta.json` 作为元数据源（格式见下方）
4. 运行 `npm run generate:index` 聚合到 `index.json`

```bash
npm run generate:index
```

该命令扫描 `public/scripts` 下所有包含 `meta.json` 的子目录，聚合生成 `index.json`。自动检测 `main.*` 文件路径和语言类型。无 `meta.json` 的目录会基于文件系统自动生成基础条目。

## meta.json 字段说明

```json
{
  "id": "my-script",
  "name": "我的脚本",
  "language": "python",
  "tags": ["标签1", "标签2"],
  "requires": ["package-name"],
  "description": {
    "summary": "一句话简介",
    "whatItDoes": ["功能1", "功能2"],
    "usage": ["python main.py --flag"],
    "params": [
      { "name": "--output", "required": false, "desc": "输出路径" }
    ],
    "notes": ["注意事项"]
  },
  "files": [
    { "label": "main.py", "path": "scripts/my-script/main.py", "downloadName": "my-script.py" }
  ],
  "updatedAt": "2026-05-11"
}
```

### 顶层字段

| 字段        | 类型     | 说明                     |
| ----------- | -------- | ------------------------ |
| `version`   | number   | 数据格式版本号           |
| `title`     | string   | 工具箱标题               |
| `updatedAt` | string   | 最新脚本更新日期         |
| `scripts`   | array    | 脚本条目数组             |

### scripts[] 字段

| 字段                    | 类型     | 说明                             |
| ----------------------- | -------- | -------------------------------- |
| `id`                    | string   | 脚本唯一标识（与目录名一致）     |
| `name`                  | string   | 脚本名称                         |
| `language`              | string   | 编程语言（python/javascript/shell 等） |
| `tags`                  | array    | 标签列表                         |
| `requires`              | array    | 外部依赖包名列表                 |
| `description.summary`   | string   | 一句话简介                       |
| `description.whatItDoes`| array    | 功能点列表                       |
| `description.usage`     | array    | 示例命令列表                     |
| `description.params`    | array    | 参数说明列表                     |
| `description.notes`     | array    | 注意事项列表                     |
| `files`                 | array    | 源码文件列表                     |
| `updatedAt`             | string   | 脚本最后更新日期（由 generator 从 git log 自动获取） |
