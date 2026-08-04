import argparse
import csv
import os
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, as_completed

import jieba_next as jieba
import requests
from wordcloud import WordCloud

STOPWORDS_URL = "https://raw.githubusercontent.com/goto456/stopwords/master/cn_stopwords.txt"


def load_chinese_stopwords(file_path: str = "chinese_stopwords.txt") -> set[str]:
    """Load Chinese stopwords from local file; download and cache if missing."""
    stopwords: set[str] = set()

    if os.path.exists(file_path):
        try:
            with open(file_path, "r", encoding="utf-8") as handle:
                stopwords.update(handle.read().splitlines())
            print(f"成功加载本地停用词文件: {file_path}")
            return stopwords
        except OSError as exc:
            print(f"读取本地停用词文件失败: {exc}，将尝试下载。")

    try:
        response = requests.get(STOPWORDS_URL, timeout=10)
        response.encoding = "utf-8"
        if response.status_code != 200:
            print(f"下载中文停用词失败，状态码: {response.status_code}。将使用空停用词表。")
            return stopwords

        with open(file_path, "w", encoding="utf-8") as handle:
            handle.write(response.text)

        stopwords.update(response.text.splitlines())
        print("成功下载并保存中文停用词列表。")
        return stopwords
    except requests.exceptions.RequestException as exc:
        print(f"网络请求中文停用词失败: {exc}。将使用空停用词表。")
        return stopwords


def _generate_single_wordcloud(
    word_frequencies: dict[str, int],
    font_path: str,
    output_filename: str,
    background_color: str,
    max_words: int,
    colormap: str,
    colormap_suffix: str,
) -> str:
    """Worker process: generate one wordcloud image and save to file."""
    wordcloud = WordCloud(
        font_path=font_path,
        width=3840,
        height=2160,
        background_color=background_color,
        max_words=max_words,
        colormap=colormap,
        collocations=False,
    )
    wordcloud.generate_from_frequencies(word_frequencies)

    base_name, extension = os.path.splitext(output_filename)
    final_output_filename = (
        f"{base_name}_bg{background_color}_mw{max_words}_cm{colormap}{colormap_suffix}{extension}"
    )
    try:
        wordcloud.to_file(final_output_filename)
        return f"成功生成热度图并保存为: {os.path.abspath(final_output_filename)}"
    except OSError as exc:
        return f"生成 {final_output_filename} 失败: {exc}"


def generate_wordclouds_parallel(
    word_frequencies: dict[str, int],
    font_path: str,
    output_filename: str,
    max_workers: int | None = None,
) -> None:
    """Generate multiple wordclouds in parallel across parameter combinations."""
    background_colors = ["black", "white"]
    max_words_list = [50, 100, 500, 1000, 5000]
    colormaps_light = ["viridis", "plasma", "inferno", "magma", "cividis"]
    colormaps_dark = ["viridis_r", "plasma_r", "inferno_r", "magma_r", "cividis_r"]

    tasks: list[tuple[dict[str, int], str, str, str, int, str, str]] = []
    for background_color in background_colors:
        if background_color == "white":
            colormap_list = colormaps_light
            colormap_suffix = ""
        else:
            colormap_list = colormaps_dark
            colormap_suffix = "_r"

        for max_words in max_words_list:
            for colormap in colormap_list:
                tasks.append(
                    (
                        word_frequencies,
                        font_path,
                        output_filename,
                        background_color,
                        max_words,
                        colormap,
                        colormap_suffix,
                    )
                )

    print(f"总共创建了 {len(tasks)} 个热度图生成任务。")

    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        futures = [executor.submit(_generate_single_wordcloud, *args) for args in tasks]
        for future in as_completed(futures):
            print(future.result())


def generate_chinese_wordclouds_from_csv(
    csv_file_path: str,
    *,
    text_column_index: int = 4,
    font_path: str = "SimHei.ttf",
    top_n_words: int = 100,
    output_filename: str = "chinese_wordcloud_4k.png",
    stopwords_file_path: str = "chinese_stopwords.txt",
    max_workers: int | None = 16,
) -> None:
    """Extract a text column from CSV, tokenize, count, then generate wordcloud images."""
    print(f"--- 1. 开始处理 CSV 文件: {csv_file_path} ---")

    text_fragments: list[str] = []
    try:
        with open(csv_file_path, "r", encoding="utf-8") as handle:
            reader = csv.reader(handle)
            next(reader, None)
            for row in reader:
                if len(row) > text_column_index:
                    text_fragments.append(row[text_column_index])
    except FileNotFoundError:
        print(f"错误: 未找到文件 {csv_file_path}")
        return
    except OSError as exc:
        print(f"读取文件时发生错误: {exc}")
        return

    text_data = " ".join(text_fragments)

    raw_words = jieba.lcut(text_data)
    cleaned_words = [
        word.strip()
        for word in raw_words
        if (stripped := word.strip()) and len(stripped) > 1 and stripped != "\ufeff"
    ]

    stopwords = load_chinese_stopwords(stopwords_file_path)
    filtered_words = [word for word in cleaned_words if word not in stopwords]

    print("--- 2. 词频统计中 ---")
    word_counts: Counter[str] = Counter(filtered_words)
    top_words = word_counts.most_common(top_n_words)
    print(f"已筛选出频率最高的 {len(top_words)} 个词汇:")

    preview_table: list[str] = ["| 排名 | 词汇 | 频次 |", "| :---: | :---: | :---: |"]
    for index, (word, count) in enumerate(top_words[:10], start=1):
        preview_table.append(f"| {index} | {word} | {count} |")
    print("\n".join(preview_table))
    print()

    print("--- 3. 热度图生成与保存 ---")
    if not os.path.exists(font_path):
        print(f"警告: 找不到指定的字体文件 {font_path}，热度图可能出现乱码。")

    word_frequencies: dict[str, int] = dict(top_words)
    generate_wordclouds_parallel(
        word_frequencies,
        font_path,
        output_filename,
        max_workers=max_workers,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="从 CSV 文本列生成中文词云图片")
    parser.add_argument("csv_file", help="输入 CSV 文件")
    parser.add_argument("--font", required=True, help="支持中文的字体文件")
    parser.add_argument("--text-column-index", type=int, default=4, help="文本列索引，默认 4")
    parser.add_argument("--top-n", type=int, default=1000, help="参与统计的高频词数量")
    parser.add_argument("--output", default="chinese_wordcloud_4k.png", help="输出文件名前缀")
    parser.add_argument("--stopwords", default="chinese_stopwords.txt", help="停用词缓存文件")
    parser.add_argument("--max-workers", type=int, default=16, help="并行进程数")
    args = parser.parse_args()

    generate_chinese_wordclouds_from_csv(
        args.csv_file,
        text_column_index=args.text_column_index,
        font_path=args.font,
        top_n_words=args.top_n,
        output_filename=args.output,
        stopwords_file_path=args.stopwords,
        max_workers=args.max_workers,
    )
