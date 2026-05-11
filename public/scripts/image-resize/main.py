#!/usr/bin/env python3
"""批量调整图片尺寸 - 按指定宽度或比例缩放，支持保持宽高比"""

import argparse
import os
import sys

try:
    from PIL import Image
except ImportError:
    print("错误：需要安装 Pillow 库。请运行: pip install Pillow", file=sys.stderr)
    sys.exit(1)


SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}


def get_image_files(directory):
    files = []
    for entry in sorted(os.listdir(directory)):
        full_path = os.path.join(directory, entry)
        if os.path.isfile(full_path):
            ext = os.path.splitext(entry)[1].lower()
            if ext in SUPPORTED_EXTENSIONS:
                files.append(entry)
    return files


def calc_new_size(orig_w, orig_h, target_width=None, scale=None):
    if scale is not None:
        ratio = scale / 100.0
        return int(orig_w * ratio), int(orig_h * ratio)

    if target_width is not None:
        ratio = target_width / orig_w
        return target_width, int(orig_h * ratio)

    return orig_w, orig_h


def get_output_ext(original_ext, output_format):
    if output_format:
        ext = output_format.lower()
        if not ext.startswith("."):
            ext = "." + ext
        return ext
    return original_ext


def main():
    parser = argparse.ArgumentParser(description="批量调整图片尺寸")
    parser.add_argument("path", help="图片所在目录路径")
    parser.add_argument("--width", type=int, help="目标宽度（像素），高度等比缩放")
    parser.add_argument("--scale", type=float, help="缩放百分比，如 50 表示缩小到 50%%")
    parser.add_argument("--output", help="输出目录，默认在源目录下创建 resized 子目录")
    parser.add_argument("--format", help="输出格式（如 png, jpg, webp），默认保持原格式")

    args = parser.parse_args()

    if not os.path.isdir(args.path):
        print(f"错误：路径不存在或不是目录 - {args.path}", file=sys.stderr)
        sys.exit(1)

    if args.width and args.scale:
        print("错误：--width 和 --scale 不能同时指定", file=sys.stderr)
        sys.exit(1)

    if not args.width and not args.scale:
        print("错误：必须指定 --width 或 --scale", file=sys.stderr)
        sys.exit(1)

    files = get_image_files(args.path)

    if not files:
        print("目录中没有支持的图片文件。")
        return

    output_dir = args.output or os.path.join(args.path, "resized")
    os.makedirs(output_dir, exist_ok=True)

    processed = 0
    for fname in files:
        original_path = os.path.join(args.path, fname)
        orig_ext = os.path.splitext(fname)[1].lower()
        out_ext = get_output_ext(orig_ext, args.format)
        out_name = os.path.splitext(fname)[0] + out_ext
        output_path = os.path.join(output_dir, out_name)

        try:
            with Image.open(original_path) as img:
                new_size = calc_new_size(img.width, img.height, args.width, args.scale)
                resized = img.resize(new_size, Image.LANCZOS)
                resized.save(output_path)
                print(f"  [完成] {fname} ({img.width}x{img.height}) -> {out_name} ({new_size[0]}x{new_size[1]})")
                processed += 1
        except Exception as e:
            print(f"  [失败] {fname}: {e}", file=sys.stderr)

    print(f"\n处理完成：{processed}/{len(files)} 个文件，输出目录: {output_dir}")


if __name__ == "__main__":
    main()
