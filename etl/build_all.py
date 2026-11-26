"""
build_all.py - runs the whole ETL pipeline with one command.

  1. profile_data.py     look at the raw CSVs      -> reports/data_profile.md
  2. clean_transform.py  clean + add revenue etc.  -> data/processed/, reports/data_quality.md
  3. load_db.py          build the SQLite database -> database/apple_retail.db
  4. validate_db.py      prove DB = raw CSVs       -> reports/validation.md

Use this on a new computer or on the server: clone the repo, then
    python etl/build_all.py
Close DB Browser first (Windows locks the database file while it is open).
"""
import time

# These imports work because Python adds this script's own folder (etl/) to the path.
import profile_data
import clean_transform
import load_db
import validate_db

STEPS = [
    ("Profile raw data", profile_data.main),
    ("Clean and transform", clean_transform.main),
    ("Load SQLite database", load_db.main),
    ("Validate database", validate_db.main),
]


def main():
    start = time.time()
    for number, (title, step) in enumerate(STEPS, start=1):
        print(f"\n=== Step {number}/{len(STEPS)}: {title} ===")
        step()            # validate_db stops the build with exit code 1 if a check fails
    print(f"\nBuild complete in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()