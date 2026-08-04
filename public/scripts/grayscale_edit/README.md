# 灰度编辑（纯黑化）

逐像素将图片转换为纯黑色。

## 运行

```bash
python main.py ./photos --output ./photos/modified
```

## 依赖

- Pillow

未指定 `--output` 时，结果写入输入文件夹下的 `modified` 子目录。
为避免覆盖源图片，输出文件夹不能与输入文件夹相同。
