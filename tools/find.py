"""在核过的页文里找连续字串。只打印命中原文和出处。"""
import argparse
from pathlib import Path
import json
from extract import digest, sha


def lookup(checked, pdf, term):
    data = json.loads(checked.read_text(encoding="utf-8-sig"))
    book = data["book"]
    if data["kind"] != "checked-v1" or digest(book) != data["seal"]:
        raise ValueError("核对记录不完整或被改动。请重新核对。")
    if book["sha256"] != sha(pdf.read_bytes()):
        raise ValueError("PDF 与核对记录不相符。")
    if not term.strip():
        raise ValueError("请输入非空的检索词。")
    hits = []
    for n, row in enumerate(book["pages"], 1):
        if row["checked"] is not True or row["pdf"] != n or not row["text"].strip():
            raise ValueError("有未核对或页序错误的记录。")
        if term.strip().lower() in row["text"].lower():
            ref = f'{book["key"]}#{n} / {book["title"]} / {book["edition"]} / {book["category"]}'
            hits.append(f'{ref} / PDF {n} / 印页 {row["printed"]}\n{row["text"]}')
    return hits


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("checked", type=Path)
    p.add_argument("pdf", type=Path)
    p.add_argument("term")
    a = p.parse_args()
    result = lookup(a.checked, a.pdf, a.term)
    print("\n\n".join(result) if result else "当前范围没有字面命中。")
