# pyright:reportUnknownMemberType=false
# pyright:reportUnknownVariableType=false
# pyright:reportUnknownArgumentType=false
import os
import sys
from datetime import datetime

import matplotlib.pyplot as plt
import pandas as pd
from matplotlib.axes import Axes
from matplotlib.backend_bases import Event as matEvent
from matplotlib.backend_bases import MouseEvent
from matplotlib.figure import Figure
from numpy import ndarray

# 设置matplotlib使用交互式后端
# 在某些环境中，可能需要更改或省略此行。例如，在VS Code中运行，默认可能就是正确的。
# plt.ion()

# 设置matplotlib字体为思源黑体
# 使用思源黑体和SimHei作为备用
plt.rcParams["font.family"] = "sans-serif"
plt.rcParams["font.sans-serif"] = ["SourceHanSansSC-Bold", "SimHei"]
plt.rcParams["axes.unicode_minus"] = False


class ScatterTracer:
    """
    交互式散点描摹程序类。
    用于在图片上定义坐标系，描摹散点并映射到实际坐标，最后输出结果。
    """

    def __init__(self, image_path: str, scale_factor: float = 1.0):
        self.image_path = image_path
        self.scale_factor = scale_factor
        self.original_img = None
        self.fig = None
        self.ax = None
        self.state = 0  # 0: 原点, 1: X轴末端, 2: Y轴末端, 3: 准备描点, 4: 描点中

        self.plot_origin_img = (None, None)      # 像素原点 (x0, y0)
        self.plot_xmax_img = (None, None)        # X轴末端点像素坐标 (xx, yx)
        self.plot_ymax_img = (None, None)        # Y轴末端点像素坐标 (xy, yy)
        self.x_plot_max = None                   # X轴实际坐标值
        self.y_plot_max = None                   # Y轴实际坐标值

        self.scatter_points_img: list[tuple[float, float]] = []     # 描摹的散点像素坐标 [(x1, y1), ...]
        self.scatter_points_plot = []    # 映射后的散点实际坐标 [(x1_plot, y1_plot), ...]

    def load_image(self):
        """加载图片并调整大小"""
        try:
            self.original_img = plt.imread(self.image_path)
        except FileNotFoundError:
            print(f"错误：图片文件未找到，路径为 {self.image_path}")
            sys.exit(1)
        except Exception as e:
            print(f"错误：加载图片时发生异常: {e}")
            sys.exit(1)

        if self.scale_factor != 1.0:
            from skimage.transform import rescale
            self.original_img = rescale(self.original_img, self.scale_factor, channel_axis=-1, anti_aliasing=True)

    def on_click(self, event: matEvent):
        """鼠标点击事件的回调函数"""
        if not isinstance(event, MouseEvent):
            raise TypeError(f"回调事件类型为 {type(self.ax)}, 期望为 (MouseEvent);")
        if event.inaxes != self.ax or not self.ax:
            raise ValueError(f"回调坐标轴 event.inaxes 不是 self.ax, 或 self.ax 未定义")
        x_pixel, y_pixel = event.xdata, event.ydata
        if not x_pixel or not y_pixel :
            raise ValueError(f"回调坐标至少一个为空 event.xdata, event.ydata = {event.xdata}, {event.ydata}")

        # 确保坐标为整数（像素坐标）
        x_pixel, y_pixel = int(round(x_pixel)), int(round(y_pixel))

        if self.state == 0:
            # 1. 点击原点
            self.plot_origin_img = (x_pixel, y_pixel)
            self.state = 1
            self.ax.set_title("2. 点击X轴末端点")
            print(f"✅ 原点像素坐标: ({x_pixel}, {y_pixel})")
            print("2. 请点击X轴末端点")
            self.draw_point(x_pixel, y_pixel, 'go', 'O')

        elif self.state == 1:
            # 2. 点击X轴末端点
            self.plot_xmax_img = (x_pixel, y_pixel)

            # 仅取x，y坐标以原点y为准
            x_x = self.plot_xmax_img[0]
            y_base = self.plot_origin_img[1]
            self.plot_xmax_img = (x_x, y_base)

            self.state = 2
            if not x_x or not y_base:
                raise ValueError(x_x, y_base)
            self.ax.set_title("3. 点击Y轴末端点")
            print(f"✅ X轴末端点像素坐标 (相对交互坐标): ({x_x}, {y_base})")
            print("3. 请点击Y轴末端点：")
            self.draw_point(x_x, y_base, 'bs', 'X')

        elif self.state == 2:
            # 3. 点击Y轴末端点
            self.plot_ymax_img = (x_pixel, y_pixel)

            # 仅取y，x坐标以原点x为准
            x_base = self.plot_origin_img[0]
            y_y = self.plot_ymax_img[1]
            self.plot_ymax_img = (x_base, y_y)

            self.state = 3
            if not x_base or not y_y:
                raise ValueError(x_base, y_y)
            self.ax.set_title("4. 记住实际值并关闭窗口")
            print(f"✅ Y轴末端点像素坐标 (相对交互坐标): ({x_base}, {y_y})")
            print("4. 坐标系校准完成，记住实际值并关闭窗口。")
            self.draw_point((x_base), (y_y), 'rs', 'Y')

        elif self.state == 4:
            # 5. 循环描点
            self.scatter_points_img.append((x_pixel, y_pixel))
            # print(f"记录描点 No.{len(self.scatter_points_img)}: {x_pixel, y_pixel}")
            print(f".", end='')
            self.draw_point(x_pixel, y_pixel, 'r+', size=10, update=True)

    # def on_key_press(self, event: matEvent):
    #     if not isinstance(event, KeyEvent):
    #         return

    #     """键盘事件的回调函数"""
    #     pass

    def draw_point(self, x: float, y: float, marker: str, label: str = '', size: float = 5, update: bool = False):
        """在图上绘制一个点并更新图表"""
        if not isinstance(self.ax, Axes) or not isinstance(self.fig, Figure):
            raise TypeError(f"self.ax 类型为 {type(self.ax)}, 期望为 (Axes); self.fig 类型为 {type(self.fig)}, 期望为 (Figure)")
        self.ax.plot(x, y, marker, markersize=size)
        if label:
            self.ax.text(x + 5, y + 5, label, color=marker[0], fontsize=12)

        if update:
            self.fig.canvas.draw_idle()
        else:
            self.fig.canvas.draw()

    def pixel_to_plot_mapping(self):
        """将像素坐标映射到实际坐标"""
        if not self.x_plot_max or not self.y_plot_max:
            raise ValueError("错误：坐标系未完整校准。无法进行映射。")

        # 像素原点 (x0, y0)
        x0, y0 = self._check_xy(self.plot_origin_img)
        _ym_x0, _ym_y0 = self._check_xy(self.plot_ymax_img)
        _xm_x0, _xm_y0 = self._check_xy(self.plot_xmax_img)

        # X轴像素跨度 (xx - x0)
        # Y轴像素跨度 (y0 - yy) (注意：Y轴向上为正，图片Y轴向下为正)
        delta_x_img = _xm_x0 - x0
        delta_y_img = y0 - _ym_y0

        if delta_x_img == 0 or delta_y_img == 0:
            raise ValueError("错误：X轴或Y轴像素跨度为零！")

        # 缩放比例
        scale_x = self.x_plot_max / delta_x_img
        scale_y = self.y_plot_max / delta_y_img

        # 计算实际坐标
        self.scatter_points_plot: list[tuple[float, float]] = []
        for x_pixel, y_pixel in self.scatter_points_img:
            x_plot = (x_pixel - x0) * scale_x
            y_plot = (y0 - y_pixel) * scale_y
            self.scatter_points_plot.append((x_plot, y_plot))

        # 6. 按x排序散点
        self.scatter_points_plot.sort(key=lambda p: p[0])
        print(f"\n✅ 散点坐标映射完成，共 {len(self.scatter_points_plot)} 个点。")

    def visualize_and_output(self):
        """7. 新建窗口显示结果 & 8. 打印散点坐标并输出文件"""
        if not self.scatter_points_plot:
            raise ValueError("没有描摹的散点,  scatter_points_plot 为空")

        # 7. 新建窗口显示结果
        # fig_result, ax_result = plt.subplots(figsize=(10, 10))
        _, ax_result = plt.subplots(figsize=(10, 10))
        if isinstance(self.original_img, ndarray) and self.original_img.any():
            ax_result.imshow(self.original_img)

        x_plot_coords = [p[0] for p in self.scatter_points_plot]
        y_plot_coords = [p[1] for p in self.scatter_points_plot]

        # 将实际坐标映射回像素坐标以在图上绘制
        x0, y0 = self.plot_origin_img
        x0, y0 = self._check_xy(self.plot_origin_img)
        _ym_x0, _ym_y0 = self._check_xy(self.plot_ymax_img)
        _xm_x0, _xm_y0 = self._check_xy(self.plot_xmax_img)

        delta_x_img = _xm_x0 - x0
        delta_y_img = y0 - _ym_y0
        if not self.x_plot_max or not self.y_plot_max:
            raise ValueError("错误：坐标系未完整校准。无法进行映射。")
        scale_x = self.x_plot_max / delta_x_img
        scale_y = self.y_plot_max / delta_y_img

        # 逆映射:
        # x_pixel = x0 + x_plot / scale_x
        # y_pixel = y0 - y_plot / scale_y

        x_pixel_coords = [x0 + x / scale_x for x in x_plot_coords]
        y_pixel_coords = [y0 - y / scale_y for y in y_plot_coords]

        # 绘制描摹的点 (红色十字)，连接散点的细线
        ax_result.plot(x_pixel_coords, y_pixel_coords, 'r+', markersize=10, markeredgewidth=2, label='描摹散点')
        ax_result.plot(x_pixel_coords, y_pixel_coords, 'k-', linewidth=0.5, label='连接线')

        ax_result.set_title("描摹结果 (红色十字: 散点, 灰色线: 连接线)")
        ax_result.set_xlabel("X 像素坐标")
        ax_result.set_ylabel("Y 像素坐标")
        ax_result.legend()
        plt.show(block=False)

        # 8. 打印散点坐标，输出文件
        data = pd.DataFrame(self.scatter_points_plot, columns=['x_plot', 'y_plot'])
        data.index.name = 'index'

        print("\n==================================================")
        print("📊 散点映射后的实际坐标 (按x_plot排序):")
        print(data)
        print("==================================================")

        # 构造输出文件名: 图片路径/名称_{完成时间}_{描点个数}.csv
        base, _ = os.path.splitext(self.image_path)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"{base}_{timestamp}_{len(self.scatter_points_plot)}.csv"

        # 确保输出目录存在
        output_dir = os.path.dirname(output_filename)
        if output_dir and not os.path.exists(output_dir):
            os.makedirs(output_dir)

        data.to_csv(output_filename)
        print(f"\n💾 数据已成功保存到: {output_filename}")

    def _check_xy(self, xy: tuple[float | None, float | None] | None) -> tuple[float, float]:
        if not xy:
            raise ValueError(f"{xy} is None")
        x, y = xy
        if not x or not y:
            raise ValueError(f"At least one of {x, y} is None")
        return x, y

    def run(self):
        """程序主入口"""
        self.load_image()

        self.fig, self.ax = plt.subplots(figsize=(10, 10))
        if not isinstance(self.original_img, ndarray):
            raise ValueError(f"{self.original_img} is not an ndarry object")
        self.ax.imshow(self.original_img)
        self.ax.set_title("1. 点击原点 O")

        # 连接鼠标和键盘事件
        self.fig.canvas.mpl_connect('button_press_event', self.on_click)
        # self.fig.canvas.mpl_connect('key_press_event', self.on_key_press)

        print("==================================================")
        print(f"已打开图片")
        print("1. 请在图上点击 原点 O (鼠标左键点击):")
        print("==================================================")

        try:
            plt.show()
        except KeyboardInterrupt:
            print("\n❌ 坐标校准被键盘中断 (Ctrl+C)。")
            sys.exit(0)
        finally:
            plt.close(self.fig)

        # 在控制台获取实际坐标值
        while True:
            try:
                x_plot_max_input = input("请输入X轴末端点对应的实际坐标值: ")
                self.x_plot_max = float(x_plot_max_input)
                if self.x_plot_max <= 0:
                    raise ValueError("X轴实际坐标值必须大于0")
                break
            except ValueError as e:
                print(f"输入无效: {e}。请重新输入。")

        while True:
            try:
                y_plot_max_input = input("请输入Y轴末端点对应的实际坐标值: ")
                self.y_plot_max = float(y_plot_max_input)
                if self.y_plot_max <= 0:
                    raise ValueError("Y轴实际坐标值必须大于0")
                break
            except ValueError as e:
                print(f"输入无效: {e}。请重新输入。")

        print("\n==================================================")
        print("5. 描点模式启动。请在图上点击需要描摹的散点。")
        print("   完成后，关闭图窗或按 Ctrl+C 进行下一步")
        print("==================================================")

        # 重新创建窗口进入描点模式
        self.fig, self.ax = plt.subplots(figsize=(10, 10))
        self.ax.imshow(self.original_img)
        self.ax.set_title(label="散点描摹程序 - 描点模式")

        # 校准点
        x0, y0 = self._check_xy(self.plot_origin_img)
        _xm_x0, _xm_y0 = self._check_xy(self.plot_xmax_img)
        _ym_x0, _ym_y0 = self._check_xy(self.plot_ymax_img)
        self.draw_point(x0, y0, 'go', 'O')
        self.draw_point(_xm_x0, _xm_y0, 'bs', 'X')
        self.draw_point(_ym_x0, _ym_y0, 'rs', 'Y')

        # 连接鼠标事件进行描点
        self.state = 4  # 描点模式
        self.fig.canvas.mpl_connect('button_press_event', self.on_click)

        try:
            plt.show()
        except KeyboardInterrupt:
            print("\n🛑 描点循环被键盘中断 (Ctrl+C)，描点结束。")
        finally:
            plt.close(self.fig)
            print("")

        # 6. 坐标映射与处理
        self.pixel_to_plot_mapping()

        # 7. 结果可视化与输出
        self.visualize_and_output()

        print("\n✅ 所有任务完成。请关闭结果窗口以退出程序。")
        plt.show()


if __name__ == '__main__':
    base_image_path = input("请输入图片路径: ").strip().strip("\"'")
    magnification = 1.0

    if not os.path.exists(base_image_path):
        raise ValueError(f"图片 {base_image_path} 不存在")

    try:
        tracer = ScatterTracer(base_image_path, magnification)
        tracer.run()
    except KeyboardInterrupt:
        print("KeyboardInterrupt")
    finally:
        sys.exit(0)
