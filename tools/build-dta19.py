"""Build the offline German counts. Python 3.11+, no network or private corpus.

python tools/build-dta19.py PATH/dta_kernkorpus_2020-07-20.zip app/vendor/dta19.js
BBAW, Deutsches Textarchiv, Kernkorpus, 2020-07-20, CC BY-SA 4.0.
The derived counts are shared under the same terms. See THIRD_PARTY.md.
"""
import hashlib
import json
from collections import Counter
from pathlib import Path
import re
import sys
import tempfile
import unicodedata
import zipfile

DIGEST = '9949e549f97a272c2d2b3520a98dd1ae0a80a013404c8b072072fc8b6901d283'
N = 32768
T = 4096
WORD = re.compile(r'[a-zäöüß]+|[^\s]')
DROP = re.compile(r'<(fw|note|figure|corr|reg|expan|del)\b[^>]*>.*?</\1>', re.S)


def segments(xml):
    body = xml.split('<body', 1)[1].split('>', 1)[1].split('</body>', 1)[0]
    body = DROP.sub(' ', body)
    body = re.sub(r'[-⸗¬=]\s*<lb\b[^>]*/>\s*', '', body)
    body = re.sub(r'<lb\b[^>]*/>', ' ', body)
    body = re.sub(r'</(?:p|head|l|div|item|cell|ab)>', '.', body)
    body = re.sub(r'<[^>]*>|&[^; \t\n]{1,20};', '', body)
    body = body.replace('a\u0364', 'ä').replace('o\u0364', 'ö').replace('u\u0364', 'ü')
    body = unicodedata.normalize('NFC', body).replace('ſ', 's').lower()
    run = []
    for word in WORD.findall(body):
        if word.isalpha() and len(word) <= 40 and re.fullmatch('[a-zäöüß]+', word):
            run.append(word)
        elif run:
            yield run
            run = []
    if run:
        yield run


def process(archive, output):
    with archive.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != DIGEST:
            raise ValueError('Expected the pinned 2020-07-20 DTA core release.')
    selection = (Path(__file__).with_name('dta19-docs.txt')).read_text('utf8').splitlines()
    wanted = set(selection)
    if len(wanted) != 682 or len(selection) != len(wanted):
        raise ValueError('Expected 682 distinct DTA identifiers.')
    docs, vocab = [], Counter()
    bigrams, trigrams = Counter(), Counter()
    with tempfile.TemporaryFile('w+', encoding='utf8', newline='\n') as corpus:
        with zipfile.ZipFile(archive) as z:
            for path in sorted(z.namelist()):
                slug = path.split('/')[-1].split('.')[0]
                if slug not in wanted or not re.search(r'_18\d\d$', slug):
                    continue
                xml = z.read(path).decode('utf8')
                head = xml.split('</teiHeader>')[0]
                if 'creativecommons.org/licenses/by-sa/4.0' not in head or '<body' not in xml:
                    continue
                docs.append(slug)
                for line in segments(xml):
                    vocab.update(line)
                    if len(line) >= 2:
                        corpus.write(' '.join(line)+'\n')
        if docs != selection:
            raise ValueError('DTA selection, order or license mismatch.')
        print(len(docs), 'documents', vocab.total(), 'tokens', len(vocab), 'types', flush=True)
        lex = vocab.most_common(N-1)
        ids = {w: i for i, (w, _) in enumerate(lex, 1)}
        corpus.seek(0)
        for line in corpus:
            a = b = 0
            for word in line.split():
                c = ids.get(word, 0)
                if b and c:
                    bigrams[b*N + c] += 1
                    if a and a < T and b < T and c < T:
                        trigrams[(a*T+b)*T+c] += 1
                a, b = b, c
    def prune(counter, minimum):
        return {str(k): counter[k] for k in sorted(k for k, v in counter.items() if v >= minimum)}
    data = dict(id='dta19-1', sha256=DIGEST, docs=docs, n=vocab.total(),
                vocab=dict(lex), bi=prune(bigrams, 10), tri=prune(trigrams, 8))
    print(len(data['bi']), 'bigrams', len(data['tri']), 'trigrams', flush=True)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    banner = ('// BBAW, Deutsches Textarchiv Kernkorpus 2020-07-20. Derived counts, CC BY-SA 4.0.\n'
              '// https://www.deutschestextarchiv.de/media/download/dta_kernkorpus_2020-07-20.zip\n'
              '// https://creativecommons.org/licenses/by-sa/4.0/  See THIRD_PARTY.md and tools/build-dta19.py.\n')
    output.write_text(banner+'globalThis.DTA19 = '+text+';\n', encoding='utf8', newline='\n')


if __name__ == '__main__':
    process(Path(sys.argv[1]), Path(sys.argv[2]))
