"""Load the processed CSV into SQLite and export the SQL results for GitHub Pages."""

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


if __name__ == "__main__":
    result = generate_recap()
    if not result["editions"]:
        raise SystemExit(f"No program records found in {SESSION_CSV}")
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
