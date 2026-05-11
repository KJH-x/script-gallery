from PIL import Image
import os

# 输入文件夹路径
input_folder = r'C:\Users\Morlamu\Desktop\GBT153852022'

# 输出文件夹路径
output_folder = r'C:\Users\Morlamu\Desktop\GBT153852022\modified'

# 创建输出文件夹（如果不存在）
os.makedirs(output_folder, exist_ok=True)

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

# 遍历输入文件夹中的所有图片
for filename in os.listdir(input_folder):
    if filename.endswith('.jpg'):
        print(f"Processing {filename}")
        input_path = os.path.join(input_folder, filename)
        output_path = os.path.join(output_folder, filename)
        
        process_image(input_path, output_path)
        print(f"Done Processing {filename}")

print("图像处理完成。")
