"""Load the processed CSV into SQLite and export the SQL results for GitHub Pages."""

import argparse
import csv
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SESSION_CSV = ROOT / "data/processed/siop_ai_story_sessions.csv"
QUERY = ROOT / "scripts/siop_wrapped.sql"
OUTPUT = ROOT / "app/data/siop_wrapped.json"
STANDALONE = ROOT / "app/generated/siop-wrapped.html"
REPOSITORY = "https://github.com/tristowww/siop-conference-data-viz"
EXPLORER = "https://tristowww.github.io/siop-conference-data-viz/"
SESSION_ID_SUFFIX = re.compile(r"\s*\(session\s+id\s*\d+\)\s*$", re.IGNORECASE)
YEAR_FIELDS = ("year", "total_records", "ai_records", "ai_share", "previous_year", "change_pp")


def generate_recap():
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.row_factory = sqlite3.Row
        connection.execute("""
            CREATE TABLE sessions (
                conference_year INTEGER NOT NULL,
                is_ai_related INTEGER NOT NULL,
                has_visible_ai_signal INTEGER NOT NULL,
                theme TEXT NOT NULL,
                title TEXT NOT NULL
            )
        """)
        with SESSION_CSV.open(encoding="utf-8-sig", newline="") as source:
            rows = (
                (
                    int(row["conference_year"]),
                    int(row["is_ai_related"].strip().casefold() == "true"),
                    int(row["has_visible_ai_signal"].strip().casefold() == "true"),
                    row["theme"].strip(),
                    SESSION_ID_SUFFIX.sub("", row["title"].strip()).removesuffix(" -"),
                )
                for row in csv.DictReader(source)
            )
            connection.executemany("INSERT INTO sessions VALUES (?, ?, ?, ?, ?)", rows)

        editions = {}
        for row in connection.execute(QUERY.read_text(encoding="utf-8")):
            if row["year"] not in editions:
                editions[row["year"]] = {field: row[field] for field in YEAR_FIELDS}
                editions[row["year"]]["themes"] = []
            if row["theme_rank"] is not None:
                editions[row["year"]]["themes"].append({
                    "rank": row["theme_rank"],
                    "theme": row["theme"],
                    "records": row["theme_records"],
                    "example": row["example_title"],
                })
    return {"editions": list(editions.values())}


def export_standalone(recap_json):
    app = ROOT / "app"
    html = (app / "wrapped.html").read_text(encoding="utf-8")
    css = (app / "wrapped.css").read_text(encoding="utf-8")
    javascript = (app / "wrapped.js").read_text(encoding="utf-8")
    safe_json = recap_json.replace("<", r"\u003c")
    html = html.replace('<link rel="stylesheet" href="wrapped.css">', f"<style>\n{css}</style>")
    html = html.replace(
        '<script src="wrapped.js" defer></script>',
        f'<script id="wrapped-data" type="application/json">\n{safe_json}</script>',
    )
    html = html.replace('href="index.html"', f'href="{EXPLORER}"')
    html = html.replace('href="wrapped.html"', 'href="#intro"')
    html = html.replace('href="data/siop_wrapped.json"', f'href="{REPOSITORY}/blob/main/app/data/siop_wrapped.json"')
    html = html.replace("</body>", f"<script>\n{javascript}</script>\n  </body>")
    STANDALONE.parent.mkdir(exist_ok=True)
    STANDALONE.write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--standalone", action="store_true", help="Also export a self-contained HTML demo.")
    args = parser.parse_args()
    result = generate_recap()
    if not result["editions"]:
        raise SystemExit(f"No program records found in {SESSION_CSV}")
    recap_json = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    OUTPUT.write_text(recap_json, encoding="utf-8", newline="\n")
    if args.standalone:
        export_standalone(recap_json)
