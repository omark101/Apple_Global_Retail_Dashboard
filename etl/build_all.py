import time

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
        step()
    print(f"\nBuild complete in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()
