# Christian's Handy Dandy Calorie Tracker

**ChDCT** is a polished, local-first calorie and macro tracker. It runs entirely in your browser, keeps your records on your machine, and requires no account, subscription, backend, or nutrition API key.

## Highlights

- Daily calorie target, defaulting to **1,750 kcal**
- Sunday-to-Saturday weekly budget and adaptive daily recommendations
- Calories and available protein, carbohydrate, and fat tracking by meal
- **7,928** locally bundled USDA FoodData Central foods
- Human-friendly ranked search that tolerates misspellings, plurals, filler words, cooking terms, and queries such as `200g grilled chicken breast`
- Plain-food ranking that favors recognizable staples over processed or composite matches
- Automatic calorie and macro calculations from gram weight
- Manual food entry and a reusable personal food library
- Seven-day intake and finish-the-week charts
- JSON backup and restore
- Responsive interface with reduced-motion support

## Requirements

- macOS or Linux
- Python 3, used only to serve the static files locally
- Bash
- Node.js 22 or newer only if you want to run the tests

## Install

```bash
git clone https://github.com/christianKossmann2741/christians-handy-dandy-calorie-tracker.git
cd christians-handy-dandy-calorie-tracker
./install.sh
```

The installer links the `chdct` command into a writable directory already on your `PATH`—Homebrew's bin directory on a typical Apple Silicon Mac, or `~/.local/bin` when it is already configured. If it reports that its destination is not in your `PATH`, add the printed export line to your shell profile.

Then launch the tracker with:

```bash
chdct
```

ChDCT starts a local server at <http://127.0.0.1:8787> and opens it in your default browser. To use another port:

```bash
CHDCT_PORT=8788 chdct
```

No installation is required if you prefer to serve the repository manually:

```bash
python3 -m http.server 8787 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8787>.

## Using ChDCT

1. Set your daily calorie target if the default does not suit you.
2. Select a date and choose **Add food**.
3. Search naturally—for example, `150g normal chiken breast`—or enter a food manually.
4. Select the best USDA result. ChDCT applies any weight found in the query and calculates calories and available macros.
5. Choose a meal and save the entry.
6. Use **History** to compare recent intake with the plan for the rest of the week.
7. Use **Export data** periodically to create a portable JSON backup.

Daily intake may vary. ChDCT evaluates progress against the full Sunday-to-Saturday calorie allowance and adjusts its remaining-day recommendation accordingly.

## Privacy and storage

ChDCT has no backend and sends no food log or personal data anywhere. Entries, targets, and saved foods are stored in the current browser's Local Storage. The internal key remains `calorie-ledger-v1` for compatibility with installations from before the ChDCT rebrand.

Browser storage is specific to the browser profile and local origin. Clearing site data removes the local record, so use the JSON export feature for backups or browser migration.

The interface imports Google Fonts when internet access is available. Nutrition lookup and all tracking features remain local.

## Nutrition data and provenance

The checked-in database at `data/usda-foods-2026-04.json` is a compact browser-ready export containing exactly **7,928 foods**. It combines:

- [USDA FoodData Central SR Legacy](https://fdc.nal.usda.gov/download-datasets.html), April 2018
- [USDA FoodData Central Foundation Foods](https://fdc.nal.usda.gov/download-datasets.html), April 2026

Nutrition values are USDA-reported values per 100 g. ChDCT uses the USDA `Energy` nutrient in kcal and scales calories and available macros to the entered weight:

```text
serving kcal = round(kcal per 100 g × grams / 100)
```

The rapidly changing, gigabyte-scale Branded Foods catalogue is intentionally not bundled. The app therefore remains small, deterministic, and usable without network access.

### Rebuilding the food database

Raw USDA archives and extracted CSVs are deliberately excluded from Git. Download the two releases from the USDA page and extract them into these exact directories:

```text
data/raw/usda/FoodData_Central_sr_legacy_food_csv_2018-04/
data/raw/foundation/FoodData_Central_foundation_food_csv_2026-04-30/
```

Then run:

```bash
python3 scripts/build_usda_database.py
```

The builder writes `data/usda-foods-2026-04.json` and reports its record count and size.

## Development and tests

The app is plain HTML, CSS, and JavaScript. `core.js` contains pure date, nutrition, weekly-budget, and search-ranking logic; `app.js` handles browser state and rendering.

```bash
npm test
node --check app.js
node --check core.js
python3 -m py_compile scripts/build_usda_database.py
```

GitHub Actions runs the same checks on pushes and pull requests.

## License

The application code is available under the [MIT License](LICENSE). The bundled nutrition records are sourced from the United States Department of Agriculture; consult FoodData Central for source metadata and terms.
