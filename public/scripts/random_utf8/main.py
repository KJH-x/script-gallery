import random

# print(list({i for i in range(1,2)}|{c for c in range(4,8)}))
# for e in range(1,30):
#     print(random.choice(list({i for i in range(1,2)}|{c for c in range(4,8)})),end="")


def generate_random_string(length:int):
    # Define ranges of Unicode characters excluding CJK and ASCII
    ranges = [
        # (0x00A1, 0x024F),  # Latin-1 Supplement and Latin Extended-A
#         (0x2C60, 0x2C7F),  # Latin Extended-C
        # (0x1E00, 0x1EFF),  # Latin Extended Additional
        (0x0370, 0x03FF),  # Greek and Coptic
        (0x0400, 0x04FF),  # Cyrillic
        (0x0500, 0x052F),  # Cyrillic Supplement
        (0x0530, 0x058F),  # Armenian
        (0x10A0, 0x10FF),  # Georgian
        (0x1D00, 0x1D7F),  # Phonetic Extensions
        (0x1D80, 0x1DBF),  # Phonetic Extensions Supplement
        # (0x1E00, 0x1EFF),  # Latin Extended Additional
        (0x1F00, 0x1FFF),  # Greek Extended
        (0x2000, 0x206F),  # General Punctuation
        (0x2070, 0x209F),  # Superscripts and Subscripts
        (0x20A0, 0x20CF),  # Currency Symbols
        (0x2100, 0x214F),  # Letterlike Symbols
        (0x2150, 0x218F),  # Number Forms
        (0x2190, 0x21FF),  # Arrows
        (0x2200, 0x22FF),  # Mathematical Operators
        (0x2300, 0x23FF),  # Miscellaneous Technical
        (0x2500, 0x257F),  # Box Drawing
        (0x2580, 0x259F),  # Block Elements
        (0x25A0, 0x25FF),  # Geometric Shapes
        (0x2600, 0x26FF),  # Miscellaneous Symbols
        (0x2700, 0x27BF),  # Dingbats
        (0x2B00, 0x2BFF),  # Miscellaneous Symbols and Arrows
        # (0x2E80, 0x2EFF),  # CJK Radicals Supplement
        # (0x2F00, 0x2FDF),  # Kangxi Radicals
        (0x2FF0, 0x2FFF),  # Ideographic Description Characters
        # (0x3000, 0x303F),  # CJK Symbols and Punctuation
        # (0x3040, 0x309F),  # Hiragana
        # (0x30A0, 0x30FF),  # Katakana
        # (0x3100, 0x312F),  # Bopomofo
        (0x3130, 0x318F),  # Hangul Compatibility Jamo
        (0x3190, 0x319F),  # Kanbun
        # (0x31A0, 0x31BF),  # Bopomofo Extended
        # (0x31C0, 0x31EF),  # CJK Strokes
        (0x31F0, 0x31FF),  # Katakana Phonetic Extensions
        # (0x3200, 0x32FF),  # Enclosed CJK Letters and Months
        # (0x3300, 0x33FF),  # CJK Compatibility
        # (0x3400, 0x4DBF),  # CJK Unified Ideographs Extension A
        # (0x4E00, 0x9FFF),  # CJK Unified Ideographs
        # (0xA000, 0xA48F),  # Yi Syllables
        # (0xA490, 0xA4CF),  # Yi Radicals
        # (0xAC00, 0xD7AF),  # Hangul Syllables
        # (0xD800, 0xDB7F),  # High Surrogates
        # (0xDB80, 0xDBFF),  # High Private Use Surrogates
        # (0xDC00, 0xDFFF),  # Low Surrogates
        # (0xE000, 0xF8FF),  # Private Use Area
        # (0xF900, 0xFAFF),  # CJK Compatibility Ideographs
        (0xFB00, 0xFB4F),  # Alphabetic Presentation Forms
        # (0xFB50, 0xFDFF),  # Arabic Presentation Forms-A
        (0xFE20, 0xFE2F),  # Combining Half Marks
        # (0xFE30, 0xFE4F),  # CJK Compatibility Forms
        (0xFE50, 0xFE6F),  # Small Form Variants
        # (0xFE70, 0xFEFF),  # Arabic Presentation Forms-B
        # (0xFF00, 0xFFEF),  # Halfwidth and Fullwidth Forms
        (0xFFF0, 0xFFFF),  # Specials
    ]

    # Generate random characters
    string = ""
    code_string=""
    sequence:set[int]={0}
    for start, end in ranges:
        tmp:set[int]=set([i for i in range(start, end)])
        sequence|=tmp
    
    # for _ in range(length):
    #     choice=random.choice(list(sequence))
    #     code_string+=f"{choice:04X}\t"
    #     string += chr(choice)+"\t"
        
    for _ in range(length):
        choice=random.choice(list(sequence))
        code_string+=f"{choice:04X}"
        string += chr(choice)

    return string+"\n"+code_string

# Example usage
random_string = generate_random_string(20)
print(random_string)
