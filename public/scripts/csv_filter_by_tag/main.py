import csv
import re

# Read the input CSV file
input_file = input("input_file:")
output_file = input("output_file:")


def parse_row(row):
    """Parse a row and extract key-value pairs."""
    pattern = r'([^\|]*?)\s=\s([^\|]*)(?=\|\|)'
    matches = re.findall(pattern, row)
    return dict(matches)


def refactor_csv(input_file, output_file):
    # Read and parse the input file
    all_tags = set()
    parsed_rows = []

    with open(input_file, 'r', encoding='utf-8') as infile:
        for line in infile:
            line = line.strip()
            if line:  # Ensure line is not empty
                parsed_row = parse_row(line)  # Assumes single column CSV
                parsed_rows.append(parsed_row)
                all_tags.update(parsed_row.keys())

    # Write the refactored CSV
    with open(output_file, 'w', newline='', encoding='utf-8') as outfile:
        outfile.write(",".join(f'"{tag}"' for tag in sorted(all_tags)) + "\n")
        for parsed_row in parsed_rows:
            row = [f'"{parsed_row.get(tag, '')}"' for tag in sorted(all_tags)]
            outfile.write(",".join(row) + "\n")


# Call the function to refactor the CSV
refactor_csv(input_file, output_file)

print(f"Refactored CSV written to {output_file}")
