# 批量调整图片尺寸

批量将图片按指定宽度或比例缩放，支持保持宽高比。

## 依赖

需要安装 Pillow：

```bash
pip install Pillow
```

## 运行

```bash
python main.py ./photos --width 800
python main.py ./photos --scale 50 --output ./resized
python main.py ./photos --width 1024 --format png
```

## 参数

| 参数      | 必填 | 说明                                      |
| --------- | ---- | ----------------------------------------- |
| path      | 是   | 图片所在目录路径                          |
| --width   | 否   | 目标宽度（像素），高度等比缩放            |
| --scale   | 否   | 缩放百分比，如 50 表示缩小到 50%          |
| --output  | 否   | 输出目录，默认在源目录下创建 resized 子目录 |
| --format  | 否   | 输出格式（如 png, jpg, webp），默认保持原格式 |

## 支持的格式

JPG, PNG, WebP, BMP, GIF

## 注意

- --width 和 --scale 不能同时指定，也不能都不指定
- 使用 LANCZOS 重采样保证图片质量
