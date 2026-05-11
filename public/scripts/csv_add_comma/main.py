import re

with open(file_path := input(), 'r') as fpr:
    with open(file_path+".csv", 'w') as fpw:
        lines = fpr.readlines()
        pattern = re.compile(r'((?:\d+(?:\.\d+)?,){'+str(len(lines))+r'})')
        fpw.write(
            "\n".join([re.sub(pattern, r'\1,', line.removesuffix("\n")) for line in lines]))
