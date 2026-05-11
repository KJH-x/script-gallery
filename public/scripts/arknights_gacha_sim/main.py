import csv
import random

from tqdm import tqdm


def gacha_simulation():
    results = []
    simulations = 10000000
    
    for _ in tqdm(range(simulations), desc="Simulating Gacha Pulls"):
        pulls = 0
        rarity_pulls = 0
        probability = 0.02  # 初始概率 2%
        obtained_A = False
        obtained_B = False
        
        while not (obtained_A and obtained_B):
            pulls += 1
            rarity_pulls += 1
            
            if random.random() < probability:  # 抽到“目标稀有度”
                outcome = random.random()
                if outcome < 0.35:
                    obtained_A = True  # 抽到目标A
                elif outcome < 0.70:
                    obtained_B = True  # 抽到目标B
                
                rarity_pulls = 0  # 重新开始计算“目标稀有度”
                probability = 0.02  # 未同时抽到A和B，重置初始概率
            
            if rarity_pulls >= 50:
                probability = min(1.0, (rarity_pulls - 48) * 0.02)  # 51抽开始，每次增加2%
        
        results.append([pulls])
    
    # 写入CSV文件
    with open("gacha_results.csv", "w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["Pulls Needed"])
        writer.writerows(results)

if __name__ == "__main__":
    gacha_simulation()
    print("Simulation completed and saved to gacha_results.csv")