# SIOP Conference Data Visualization

How has AI-related discussion changed across SIOP conference programs?

This project looks at public session information from the Society for Industrial and Organizational Psychology's 2022–2026 conferences. It combines data collection and cleaning with an interactive view of where AI appears, the topics around it, and the session examples behind the patterns.

**[Open the interactive visualization](https://tristowww.github.io/siop-conference-data-viz/)** · [Explore the saved data](app/data/siop_ai_story.json) · [Data workflow and build notes](docs/DEVELOPMENT.md)

## SIOP Wrapped

Pick a year from 2022 to 2026 and flip through five cards on AI in the program. See what share of the collected records were AI-related, which themes led, and a session example from each of the top three. Download a square recap of the edition you choose.

**[Play SIOP Wrapped](https://tristowww.github.io/siop-conference-data-viz/wrapped.html)** · [Read the SQL](scripts/siop_wrapped.sql) · [Download the offline demo](https://github.com/tristowww/siop-conference-data-viz/releases/download/siop-wrapped-v1/siop-wrapped.html)

Open the downloaded HTML file in your browser to play. It includes all five editions and works offline.

[<img src="docs/siop-wrapped-2026.png" alt="2026 recap card showing that 30.6% of collected program records were AI-related" width="340">](https://github.com/tristowww/siop-conference-data-viz/releases/tag/siop-wrapped-v1)

The recap is a small SQLite analysis of the [processed session records](data/processed/siop_ai_story_sessions.csv). The query counts the records, uses `LAG` for year-over-year changes, and uses `ROW_NUMBER` to rank themes within each year. [A Python standard-library script](scripts/build_siop_wrapped.py) exports the results as [JSON](app/data/siop_wrapped.json) for the static site. Rebuild it from the repository root with `python scripts/build_siop_wrapped.py`.

## SIOP AI Explorer

[![SIOP AI Explorer Map showing the 2026 theme bubbles, I/O context labels, and focus tray](docs/siop-explorer-preview.jpg)](https://tristowww.github.io/siop-conference-data-viz/)

## A quick read of the saved results

The collected dataset contains **3,444 session records across five years**. Two patterns in the saved analysis:

- **AI-related sessions make up a larger share in 2026 than in 2022:** 169 of 552 records (30.6%), compared with 90 of 729 (12.3%). This flag uses titles, descriptions, tracks, and formats.
- **The narrower AI visibility measure also increases:** from 37 of 729 records (5.1%) in 2022 to 113 of 552 (20.5%) in 2026. This measure uses titles, tracks, and formats, leaving out descriptions.

Both measures use all collected session records for the same year as the denominator. Counts and definitions are in the [saved analysis](app/data/siop_ai_story.json); the [analysis script](scripts/build_ai_story_dataset.py) records how the flags and summaries are built.

The source material differs by year, from archived-program OCR to newer workbook and agenda records. Coverage and text detail affect what can be detected. These are descriptive comparisons of the collected records, rather than estimates of the full conference program or evidence of workplace AI adoption.

## Explore the analysis

Start with the year controls, then select a theme to see its terms and session examples. The I-side lens focuses on selection and assessment; the O-side lens focuses on people and organizational contexts. The theme groups use TF-IDF similarity to seed themes and are exploratory.

The [processed session table](data/processed/siop_ai_story_sessions.csv) supports closer inspection. Author parsing is incomplete, and talk-level browsing remains disabled while missing authors are reviewed. The [missing-author table](data/processed/siop_ai_missing_authors.csv) records that work.

## Preview locally

The visualization is a static HTML/CSS/JavaScript app with bundled analysis data. It loads D3 from a public CDN, so the interactive charts need an internet connection.

```bash
python -m http.server 8000 --directory app
```

Open `http://localhost:8000` for the Explorer or `http://localhost:8000/wrapped.html` for SIOP Wrapped. Both pages use bundled results. Wrapped runs directly in the browser when served locally.

## Methods and development

- [Data workflow and development notes](docs/DEVELOPMENT.md): existing source history, processing steps, and build commands.
- [HTML editing guide](docs/html-editing-guide.md): locations for copy, charts, and styling.
- [Scraping plan](docs/scraping-plan.md): source-collection approach and access limits.

This is an independent exploratory project using public conference-program information.
