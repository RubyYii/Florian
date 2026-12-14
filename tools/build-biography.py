"""Rebuild the offline name index from the specified, pinned Deutsche Biographie RDF export.
No network access, no article text. See THIRD_PARTY.md. Python 3.9+.
"""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import zipfile

SOURCE = "https://data.deutsche-biographie.de/beta/sparql/dump/rdf_v3_2024-02-15.zip"
SHA = "06babb4381e0801b6ec7d0f924edc5ed6bff0e7c33f29f6d05eb046d553565bb"
NS = {"n": "http://data.deutsche-biographie.de/ontology/",
      "r": "http://www.w3.org/2000/01/rdf-schema#",
      "rdf": "http://www.w3.org/1999/02/22-rdf-syntax-ns#"}
RES = "{%s}resource" % NS["rdf"]
ABOUT = "{%s}about" % NS["rdf"]


def values(node, key):
    return list(dict.fromkeys(" ".join(t.text.split()) for t in node.findall(key, NS)
                              if t.text and t.text.strip()))


def unpack(raw):
    # Only direct children of the Person record. In particular, an article's
    # dc:creator is not the subject. Never infer dates from interval placeholders.
    root = ET.fromstring(raw)
    for node in root.findall("rdf:Description", NS):
        url = node.get(ABOUT, "")
        if not url.startswith("http://data.deutsche-biographie.de/resource/Person/"):
            continue
        sfz = url.rsplit("/", 1)[-1]
        if not re.fullmatch("sfz[A-Za-z]?[0-9-]+", sfz):
            raise ValueError(sfz)
        names = values(node, "n:preferredPersonName")
        aliases = values(node, "n:variantPersonName")
        labels = values(node, "r:label")
        if len(names) != 1:
            continue
        name = names[0]
        times = ""
        for label in labels:
            if label.startswith(name+" (") and label.endswith(")"):
                times = label[len(name)+2:-1].strip()
                break
        ids = set()
        for ref in node.findall("r:seeAlso", NS):
            m = re.fullmatch(r"https?://d-nb.info/gnd/([0-9]+[0-9X-]*)", ref.get(RES, ""))
            if m:
                ids.add(m.group(1))
        yield [sfz, next(iter(ids)) if len(ids)==1 else "", name, times,
               values(node, "n:occupation"), [a for a in aliases if a != name]]


def main():
    parser = argparse.ArgumentParser(description=SOURCE)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1]/"app/vendor/db-2024.js")
    args = parser.parse_args()
    if args.archive.stat().st_size != 14452797 or hashlib.sha256(args.archive.read_bytes()).hexdigest()!=SHA:
        raise ValueError("Unexpected archive. Verify the source and inspect any schema change first.")
    records = {}
    with zipfile.ZipFile(args.archive) as archive:
        for entry in sorted(archive.namelist()):
            for row in unpack(archive.read(entry)):
                if row[0] in records and records[row[0]] != row:
                    raise ValueError("Conflicting identifiers " + row[0])
                records[row[0]] = row
    rows = [records[key] for key in sorted(records)]
    raw = json.dumps(rows, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    packed = base64.b64encode(gzip.compress(raw, compresslevel=9, mtime=0)).decode("ascii")
    out = ("// Deutsche Biographie, Historische Kommission München · RDF v0.3, 2024-02-15 · CC BY 4.0\n"
           "// " + SOURCE + " · Extracted name metadata. See THIRD_PARTY.md\n"
           'window.FlorianBioData="' + packed + '";\n')
    args.output.write_bytes(out.encode("utf-8"))
    print("rows", len(rows), "GND", sum(bool(r[1]) for r in rows),
          "variants", sum(len(r[5]) for r in rows), "years", sum(bool(r[3]) for r in rows))
    print("raw SHA256", hashlib.sha256(raw).hexdigest())


if __name__=="__main__":
    main()
