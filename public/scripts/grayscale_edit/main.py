import argparse
from pathlib import Path

from PIL import Image


def process_image(input_path, output_path):
    # 打开图像文件
    image = Image.open(input_path)
    
    # 获取图像的宽度和高度
    width, height = image.size
    
    # 遍历每个像素
    for x in range(width):
        for y in range(height):
            # 获取像素的颜色
            pixel_color = image.getpixel((x, y))
            
            # 检查颜色是否小于等于 #252525
            if pixel_color <= (25, 25, 25):  # 25对应16进制的25
                new_color = (0, 0, 0)  # 转换为 #000000
            else:
                new_color = (0, 0, 0)  # 转换为 #000000
            
            # 设置新的像素颜色
            image.putpixel((x, y), new_color)
    
    # 保存修改后的图像
    image.save(output_path)


def process_folder(input_folder: Path, output_folder: Path) -> None:
    input_folder = input_folder.resolve()
    output_folder = output_folder.resolve()
    if input_folder == output_folder:
        raise ValueError("输出文件夹不能与输入文件夹相同，以免覆盖源图片")

    output_folder.mkdir(parents=True, exist_ok=True)
    for input_path in input_folder.iterdir():
        if input_path.suffix.lower() not in {".jpg", ".jpeg"}:
            continue

        print(f"Processing {input_path.name}")
        process_image(input_path, output_folder / input_path.name)
        print(f"Done Processing {input_path.name}")

    print("图像处理完成。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="将文件夹中的 JPG 图片转换为纯黑色")
    parser.add_argument("input_folder", type=Path, help="输入图片文件夹")
    parser.add_argument("--output", type=Path, help="输出文件夹，默认 input_folder/modified")
    args = parser.parse_args()

    if not args.input_folder.is_dir():
        parser.error(f"输入文件夹不存在: {args.input_folder}")

    try:
        process_folder(args.input_folder, args.output or args.input_folder / "modified")
    except ValueError as exc:
        parser.error(str(exc))
