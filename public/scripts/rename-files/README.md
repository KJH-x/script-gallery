# 批量重命名文件

按规则批量重命名指定目录下的文件。

## 运行

```bash
python main.py /path/to/dir --prefix my_prefix_ --dry-run
python main.py /path/to/dir --prefix trip_ --start 100
```

## 参数

| 参数        | 必填 | 说明                       |
| ----------- | ---- | -------------------------- |
| path        | 是   | 目标文件夹路径             |
| --prefix    | 否   | 新文件名前缀               |
| --suffix    | 否   | 新文件名后缀（不含扩展名） |
| --start     | 否   | 序号起始值，默认 1         |
| --dry-run   | 否   | 预览模式，不实际重命名     |

## 注意

- 首次运行建议加 `--dry-run`
- 不会递归处理子目录
- 扩展名保持原样
