import csv

import matplotlib.pyplot as plt
import numpy as np


def analyze_gacha_results():
    data = []
    
    # 读取CSV文件
    with open("gacha_results.csv", "r") as file:
        reader = csv.reader(file)
        next(reader)  # 跳过标题行
        for row in reader:
            data.append(int(row[0]))
    
    # 计算平均值
    mean_value = np.mean(data)
    print(f"Average pulls needed: {mean_value:.2f}")
    
    # 统计大于80的个数
    count_above_80 = sum(1 for x in data if x > 300)
    print(f"Number of pulls greater than 300: {count_above_80}")
    
    # 绘制直方图（频率）
    plt.hist(data, bins=20, range=(1, 300), edgecolor='black', alpha=0.7, density=True)
    plt.xlabel("Number of Pulls")
    plt.ylabel("Probability Density")
    plt.title("Gacha Pulls Distribution")
    plt.grid(axis='y', linestyle='--', alpha=0.7)
    plt.show()

if __name__ == "__main__":
    analyze_gacha_results()
