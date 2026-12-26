"""Verify the source files and print the Markdown field inventory. Uses Python 3."""
import csv
import json
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"


def load(name):
    return json.loads((DATA / f"{name}.json").read_text())


def csv_value(value):
    if isinstance(value, list):
        return ";".join(value)
    return str(value)


def inventory(title, rows):
    print(f"\n### {title}\n")
    print("| Field | JSON type | Present | Missing | Null | Empty | Distinct | Values or range |")
    print("|---|---|---:|---:|---:|---:|---:|---|")
    for key in dict.fromkeys(key for row in rows for key in row):
        values = [row[key] for row in rows if key in row]
        distinct = {json.dumps(v, sort_keys=True) for v in values}
        types = ", ".join(sorted({type(v).__name__ for v in values}))
        detail = ""
        if len(distinct) <= 12 and types not in ("dict", "list"):
            detail = ", ".join(sorted(distinct))
        elif types in ("int", "float"):
            detail = f"{min(values)} to {max(values)}"
        empty = sum(v in ([], "") for v in values)
        print(f"| {key} | {types} | {len(values)} | {len(rows)-len(values)} | "
              f"{values.count(None)} | {empty} | {len(distinct)} | {detail} |")


def main():
    restaurants, dishes, intents = map(load, ("restaurants", "dishes", "intents"))
    for name, rows in (("restaurants", restaurants), ("dishes", dishes)):
        with (DATA / f"{name}.csv").open(newline="") as file:
            actual = list(csv.DictReader(file))
        expected = [{k: csv_value(v) for k, v in row.items()} for row in rows]
        assert actual == expected, f"{name} JSON/CSV mismatch"
    for rows in (restaurants, dishes, intents):
        assert len({row["id"] for row in rows}) == len(rows)
        assert len({json.dumps(row, sort_keys=True) for row in rows}) == len(rows)
    restaurant_ids = {row["id"] for row in restaurants}
    assert restaurant_ids == {f"R{i:03}" for i in range(1, 121)}
    assert {row["id"] for row in dishes} == {f"D{i:04}" for i in range(1, 3001)}
    assert Counter(row["restaurant_id"] for row in dishes) == dict.fromkeys(restaurant_ids, 25)
    assert sorted(Counter(row["city"] for row in restaurants).values()) == [20] * 6
    assert {row["id"] for row in intents} == set(range(1, 41))
    for name, rows in (("Restaurants", restaurants), ("Dishes", dishes), ("Intents", intents),
                       ("Intent profile", [row["profile"] for row in intents]),
                       ("Intent expectation", [row["expect"] for row in intents])):
        inventory(name, rows)


if __name__ == "__main__":
    main()
