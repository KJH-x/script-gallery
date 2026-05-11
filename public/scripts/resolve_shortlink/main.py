import re
from typing import Optional

import requests


def resolve_short_link(short_url: str, max_redirects: int = 10) -> Optional[str]:
    """
    解析短链接到原始链接，不下载网页内容。

    参数:
    - `short_url` (str): 需要解析的短链接。
    - `max_redirects` (int): 最大重定向次数限制。

    返回:
    str: 原始的（最终的）长链接，如果解析失败则返回 None。
    """
    current_url = short_url
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
    }

    try:
        status_code = 0
        for _ in range(max_redirects):
            response = requests.head(current_url, allow_redirects=False, timeout=5, headers=headers)
            status_code = response.status_code

            # 重定向状态码 (3xx) -> 下一个网址
            if status_code in [301, 302, 303, 307, 308]:
                next_url = response.headers.get('Location')
                if next_url:
                    current_url = next_url
                    continue
                else:
                    break

            # 成功状态码 200 最终的链接已找到
            elif status_code == 200:
                return current_url

            else:
                break

        if status_code == 200:
            return current_url
        else:
            # 如果最后一次响应不是 200，则返回 None 或当前 URL
            return None

    except requests.exceptions.RequestException as e:
        print(f"解析 {short_url} 时发生错误: {e}")
        return None


def parse_link(string: str)-> Optional[dict[str,str]]:
    string = string.strip().strip("\"")

    # Short link:
    original_link = string
    # btv (bilibili shortlink) 【《明日方舟》EP - Secret Escape-哔哩哔哩】 https://b23.tv/Vkf9SVz
    if (short_link:= re.match(r".*(https://)?(b[^/]+tv)/([\w]+).*",original_link)):
        if not (original_link := resolve_short_link(f"https://{short_link.group(2)}/{short_link.group(3)}")):
            raise ValueError(f"Cannot resolve from short link {original_link}")
    
    # youtu.be (youtube shortlink) https://youtu.be/QtxVdC7pBQM?si=gzTkBt0Ql1qPz8Gm
    elif (short_link:= re.match(r".*(https://)?youtu.be/([\w]+).*",original_link)):
        if not (original_link := resolve_short_link(f"https://youtu.be/{short_link.group(2)}")):
            raise ValueError(f"Cannot resolve from short link {original_link}")

    # original link
    # 1. bilibili / BV https://www.bilibili.com/video/BV19WUnBTEBo/?...
    if (BV_code := re.match(r".*?bilibili.*?(BV\w{12}).*",original_link)):
        download_link = f"https://www.bilibili.com/video/{BV_code.group(1)}/"
        return {"type":"bilibili", "link":download_link}

    # 2. youtube / watch v https://www.youtube.com/watch?v=QtxVdC7pBQM&...
    elif (youtube_vid:= re.match (r".*?youtube.com.*?/watch?v=([^&]+)",original_link)):
        download_link = f"https://www.youtube.com/watch?v={youtube_vid.group(1)}"
        return {"type":"youtube", "link":download_link}
    
    else:
        return None
    

import yt_dlp

yt_dlp.YoutubeDL()
