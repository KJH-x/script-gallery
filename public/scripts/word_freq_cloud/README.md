# 词频云图

读取 CSV 文本列，中文分词后并行生成词云图片。

## 运行

```bash
python main.py comments.csv --font SourceHanSansSC-Medium.otf
```

使用 `--text-column-index` 选择文本列，使用 `--output` 设置输出文件名前缀。

## 依赖

- jieba_next（中文分词）
- wordcloud
- requests

## 用途

从文本数据生成中文词云可视化。
