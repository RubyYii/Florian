"""Offline form support from the pinned DTA core. See THIRD_PARTY.md.

python tools/build-dta19-forms.py PATH/dta_kernkorpus_2020-07-20.zip app/vendor/dta19-forms.js
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import runpy
import sys
from zipfile import ZipFile

root = Path(__file__).resolve().parent
base = runpy.run_path(str(root / "build-dta19.py"))


def build(archive, target):
    with archive.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != base['DIGEST']:
            raise ValueError('Expected the pinned 2020-07-20 DTA core release.')
    source = (root.parent / 'app/vendor/dta19.js').read_text('utf8')
    data = json.loads(source.split('globalThis.DTA19 = ', 1)[1].strip().removesuffix(';'))
    docs = set(data['docs'])
    if len(docs) != 682 or data['sha256'] != base['DIGEST']:
        raise ValueError('Mismatched language model')
    counts = Counter()
    with ZipFile(archive) as z:
        for path in sorted(z.namelist()):
            slug = path.split('/')[-1].split('.')[0]
            if slug not in docs:
                continue
            xml = z.read(path).decode('utf8')
            if 'creativecommons.org/licenses/by-sa/4.0' not in xml.split('</teiHeader>')[0]:
                raise ValueError('Unexpected metadata for ' + slug)
            # Each document contributes at most once to a given spelling.
            counts.update({w for line in base['segments'](xml) for w in line if len(w) >= 4})
            docs.remove(slug)
    if docs:
        raise ValueError('Missing source files')
    words = sorted(w for w, n in counts.items() if n >= 2 and w not in data['vocab'])
    support = dict(id='dta19-forms-1', sha256=data['sha256'], count=len(words), words=' '.join(words))
    header = source.split('globalThis.DTA19 = ', 1)[0].replace('build-dta19.py', 'build-dta19-forms.py')
    content = json.dumps(support, ensure_ascii=False, separators=(',', ':'))
    target.write_text(header + 'globalThis.DTA19Forms = ' + content + ';\n', encoding='utf8', newline='\n')
    print('extra forms', len(words), 'bytes', target.stat().st_size)


if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(sys.argv[2]))
