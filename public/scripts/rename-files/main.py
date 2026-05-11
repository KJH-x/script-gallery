#!/usr/bin/env python3
"""批量重命名文件 - 按规则统一前缀、后缀和序号格式"""

import argparse
import os
import sys


def get_files(directory):
    files = []
    for entry in sorted(os.listdir(directory)):
        full_path = os.path.join(directory, entry)
        if os.path.isfile(full_path):
            files.append(entry)
    return files


def build_new_name(original, prefix, suffix, index, start):
    ext = os.path.splitext(original)[1]
    name = f"{prefix}{index:04d}{suffix}{ext}"
    return name


def main():
    parser = argparse.ArgumentParser(description="批量重命名文件")
    parser.add_argument("path", help="目标文件夹路径")
    parser.add_argument("--prefix", default="", help="给新文件名添加前缀")
    parser.add_argument("--suffix", default="", help="给新文件名添加后缀（不含扩展名）")
    parser.add_argument("--start", type=int, default=1, help="序号起始值，默认 1")
    parser.add_argument("--dry-run", action="store_true", help="只预览，不真正重命名")

    args = parser.parse_args()

    if not os.path.isdir(args.path):
        print(f"错误：路径不存在或不是目录 - {args.path}", file=sys.stderr)
        sys.exit(1)

    files = get_files(args.path)

    if not files:
        print("目录中没有文件。")
        return

    print(f"找到 {len(files)} 个文件：\n")

    for i, fname in enumerate(files, start=args.start):
        new_name = build_new_name(fname, args.prefix, args.suffix, i, args.start)
        old_path = os.path.join(args.path, fname)
        new_path = os.path.join(args.path, new_name)

        if args.dry_run:
            print(f"  [预览] {fname}  ->  {new_name}")
        else:
            os.rename(old_path, new_path)
            print(f"  [完成] {fname}  ->  {new_name}")

    if args.dry_run:
        print("\n（dry-run 模式，未实际修改文件。去掉 --dry-run 以执行重命名。）")


if __name__ == "__main__":
    main()
