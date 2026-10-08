"""A small report to browse with Python syntax highlighting."""
import json
from pathlib import Path


def report() -> None:
    data = json.loads((Path(__file__).parent.parent / "data/example.json").read_text())
    print(f"Project: {data['name']}")
    for language in data["languages"]:
        print(f"  • {language}")


if __name__ == "__main__":
    report()
