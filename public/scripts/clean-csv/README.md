# CSV 数据清洗

从 CSV 文件中清洗数据：去除多余空白、移除空行、可选择过滤列。

## 运行

```bash
node main.js data.csv
node main.js data.csv --columns name,email,phone
node main.js data.csv --output cleaned.csv
```

## 参数

| 参数        | 必填 | 说明                     |
| ----------- | ---- | ------------------------ |
| input       | 是   | 输入 CSV 文件路径        |
| --columns   | 否   | 逗号分隔的保留列名列表   |
| --output    | 否   | 输出文件路径，默认 stdout |
| --delimiter | 否   | CSV 分隔符，默认逗号     |

## 注意

- 需要 Node.js 环境
- 仅处理 UTF-8 编码文件
- 首行必须为表头
