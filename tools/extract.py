"""把一份含文字层的 PDF 转成分页草稿。不会翻译，也不会联网。"""
from pathlib import Path
import argparse
import hashlib
import json
import re
from pypdf import PdfReader


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(value):
    return sha(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode())


def extract(path, key, title, edition, category):
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,32}", key):
        raise ValueError("版本编号只用 1 至 32 个英文字母、数字、短横线或下划线。")
    if not all(0 < len(s.strip()) <= 100 for s in [title, edition, category]):
        raise ValueError("书名、版本、类型均须为 1 至 100 字。")
    reader = PdfReader(path)
    if reader.is_encrypted:
        raise ValueError("请换用你有权读取的未加密副本。")
    if not 1 <= len(reader.pages) <= 80:
        raise ValueError("练习版每册支持 1 至 80 页。请先练习小样。")
    pages = []
    for n, page in enumerate(reader.pages, start=1):
        raw = (page.extract_text() or "").strip()
        print("PDF", n, "字符", len(raw), "需查看图像" if not raw else "待核")
        if len(raw) > 30000:
            raise ValueError(f"PDF {n} 超过练习版每页 3 万字符限制。")
        pages.append(dict(pdf=n, printed="", raw=raw, text=raw, checked=False))
    book = dict(key=key, title=title, edition=edition, category=category,
                filename=path.name, sha256=sha(path.read_bytes()), pages=pages)
    return dict(kind="raw-v1", book=book, seal=digest(book))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("pdf", type=Path)
    p.add_argument("key", help="一份 PDF 一个版本号，如 A-v1")
    p.add_argument("title")
    p.add_argument("edition")
    p.add_argument("category")
    a = p.parse_args()
    out = Path(a.key + ".raw.json")
    if out.exists():
        raise SystemExit("已有同名草稿。请用新编号或先把旧稿移走。")
    if not a.pdf.is_file() or a.pdf.stat().st_size > 50*1024*1024:
        raise SystemExit("请检查文件是否存在、是否小于或等于 50 MiB。")
    result = extract(a.pdf, a.key, a.title, a.edition, a.category)
    with out.open("x", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print("已生成", out, "。请在第一册同时选入这份文件和原 PDF。")


if __name__ == "__main__":
    main()
