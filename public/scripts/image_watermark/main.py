import math
from typing import Optional

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from PIL.Image import Image as ImageType
from PIL.ImageDraw import ImageDraw as ImageDrawType
from PIL.ImageFont import FreeTypeFont


def decrease_brightness(file_path: str, intensity: float, font_path: Optional[str] = None, print_text: Optional[str] = None) -> ImageType:
    # 以hsv 读取图片
    h, s, v = Image.open(file_path).convert("HSV").split()
    # 处理v通道
    v = Image.fromarray(
        np.clip(np.array(v) * intensity, 0, 255).astype(np.uint8)
    )
    image: ImageType = Image.merge("HSV", (h, s, v)).convert("RGBA")

    if font_path is not None:
        layer_txt = Image.new("RGBA", image.size, (255, 255, 255, 0))

        w, h = layer_txt.size
        # Determine font size and margins
        font_size = math.ceil(3.5 / 100 * h)  # 3.5% of image height
        margin = math.ceil(0.2 / 100 * h)    # 0.2% of image height

        # Load the font
        font: FreeTypeFont = ImageFont.truetype(font_path, font_size)

        # Create a drawing context
        draw: ImageDrawType = ImageDraw.Draw(layer_txt, mode="RGBA")

        # Determine text size
        text_bbox = draw.textbbox((0, 0), print_text, font=font)
        text_width = text_bbox[2] - text_bbox[0]  # Width of the text
        text_height = text_bbox[3] - text_bbox[1]  # Height of the text

        # Calculate position for bottom-right alignment with margins
        x_position = w - text_width - 2*margin
        y_position = h - text_height - 8*margin

        # Draw text
        draw.text(
            (x_position, y_position),
            print_text,
            fill=(255, 255, 255, 25),  # White with 20% opacity
            font=font
        )
        image = Image.alpha_composite(image, layer_txt)

        # Save or show the image
        # image.show()  # Or save using image.save("output_path.jpg")
        # input()
    # 返回图片（类）
    return image.convert("RGB")
