#!/usr/bin/env python3
"""Build a compact, browser-ready USDA FoodData Central calorie database."""
import csv
import glob
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATASETS = [
    (ROOT / 'data/raw/usda/FoodData_Central_sr_legacy_food_csv_2018-04', 'USDA SR Legacy, April 2018'),
    (ROOT / 'data/raw/foundation/FoodData_Central_foundation_food_csv_2026-04-30', 'USDA Foundation Foods, April 2026'),
]
NUTRIENTS = {'1008': 'c', '1003': 'p', '1005': 'carb', '1004': 'f'}


def read_csv(path):
    with path.open(newline='', encoding='utf-8') as handle:
        yield from csv.DictReader(handle)


def build_dataset(directory, source):
    foods = {
        row['fdc_id']: {'id': row['fdc_id'], 'n': row['description'].strip(), 's': source}
        for row in read_csv(directory / 'food.csv')
        if row['description'].strip()
    }
    for row in read_csv(directory / 'food_nutrient.csv'):
        key = NUTRIENTS.get(row['nutrient_id'])
        food = foods.get(row['fdc_id'])
        if key and food and row['amount']:
            food[key] = round(float(row['amount']), 2)
    return [food for food in foods.values() if food.get('c') is not None]


def main():
    foods = []
    for directory, source in DATASETS:
        if not directory.exists():
            raise SystemExit(f'Missing extracted USDA source: {directory}')
        foods.extend(build_dataset(directory, source))
    foods.sort(key=lambda food: food['n'].casefold())
    output = {
        'version': '2026-04',
        'recordCount': len(foods),
        'sources': [
            {'name': 'USDA FoodData Central SR Legacy', 'release': '2018-04', 'url': 'https://fdc.nal.usda.gov/download-datasets.html'},
            {'name': 'USDA FoodData Central Foundation Foods', 'release': '2026-04', 'url': 'https://fdc.nal.usda.gov/download-datasets.html'},
        ],
        'foods': foods,
    }
    target = ROOT / 'data/usda-foods-2026-04.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'Wrote {len(foods):,} foods to {target} ({target.stat().st_size / 1024 / 1024:.2f} MiB)')


if __name__ == '__main__':
    main()
