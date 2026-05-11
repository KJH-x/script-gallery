import pyperclip


def digit_to_chinese(num):
    chinese_nums = {
        '0': '零',
        '1': '壹',
        '2': '贰',
        '3': '叁',
        '4': '肆',
        '5': '伍',
        '6': '陆',
        '7': '柒',
        '8': '捌',
        '9': '玖'
    }

    chinese_units = ['', '拾', '佰', '仟', '万', '拾', '佰', '仟', '亿']

    num_str = str(num)
    length = len(num_str)
    result = ''

    # 处理整数部分
    if '.' in num_str:
        integer_part, decimal_part = num_str.split('.')
        integer_length = len(integer_part)

        for i, digit in enumerate(integer_part):
            unit_index = integer_length - i - 1
            if digit != '0':
                result += chinese_nums[digit] + chinese_units[unit_index % 9]

        # 去除连续的零
        while '零零' in result:
            result = result.replace('零零', '零')

        result += '元'
    else:
        integer_part = num_str
        integer_length = len(integer_part)

        for i, digit in enumerate(integer_part):
            unit_index = integer_length - i - 1
            if digit != '0':
                result += chinese_nums[digit] + chinese_units[unit_index % 9]

        # 去除连续的零
        while '零零' in result:
            result = result.replace('零零', '零')

        result += '元'

    # 处理小数部分
    if '.' in num_str and decimal_part != '00' and len(decimal_part)==2:
        if decimal_part[0] != '0':
            result += chinese_nums[decimal_part[0]] + '角'
        if decimal_part[1] != '0':
            result += chinese_nums[decimal_part[1]] + '分'
    elif '.' in num_str and decimal_part == '0':
        result += '整'

    return result


while True:
    num = input("请输入一个金额（阿拉伯数字，例如 1234 或 1234.56）（输入'q'退出）：")
    if num.lower() == 'q':
        break
    try:
        num = float(num)
        chinese_num = digit_to_chinese(num)
        pyperclip.copy(chinese_num)
        print("中文大写金额：", chinese_num)
        print("已将结果复制到剪贴板！")
    except ValueError:
        print("输入无效，请输入一个有效的金额！")
