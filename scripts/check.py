"""Check the static package, optionally comparing it with the live Pages site."""
import argparse
import concurrent.futures
import hashlib
import re
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
FILES = {'index.html', 'style.css', 'site.js'}
FILES.update(p.relative_to(ROOT).as_posix() for p in (ROOT / 'assets').rglob('*') if p.is_file())


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links = set(), []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, f"Repeated id: {a['id']}"
            self.ids.add(a['id'])
        self.links.extend(a[k] for k in ('src', 'href') if k in a)


def local():
    page = Links()
    page.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
    page.close()
    page.links.extend(re.findall(r"""url\(['"]?([^)'"]+)""", (ROOT / 'style.css').read_text(encoding='utf-8')))
    for link in page.links:
        if link.startswith('#'):
            assert link[1:] in page.ids, link
        elif not urlsplit(link).scheme:
            assert urlsplit(link).path in FILES, f'Missing path: {link}'
    for name in FILES:
        data = (ROOT / name).read_bytes()
        assert data, name
        if name.endswith('.webp'):
            assert data[:4] == b'RIFF' and data[8:12] == b'WEBP', name
        if name.endswith('.pdf'):
            assert data.startswith(b'%PDF') and b'%%EOF' in data[-1024:], name
        if name.endswith('.ttf'):
            assert data[:4] == b'\x00\x01\x00\x00', name
    print(f'Checked {len(FILES)} files and {len(page.links)} references.')


def live(base, attempts):
    expected = {f: hashlib.sha256((ROOT / f).read_bytes()).digest() for f in FILES}
    def check(name):
        url = urljoin(base, '' if name == 'index.html' else name)
        url += '?v=' + expected[name].hex()[:12]
        try:
            with urlopen(Request(url, headers={'Cache-Control': 'no-cache'}), timeout=12) as response:
                assert response.status == 200, response.status
                if name.endswith('.css'):
                    assert response.headers.get_content_type() == 'text/css', 'incorrect CSS type'
                assert hashlib.sha256(response.read()).digest() == expected[name], 'different bytes'
        except Exception as err:
            print(f'{name}: {err}', flush=True)
            return name
        return None

    pending = sorted(expected)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for attempt in range(attempts):
            if attempt:
                time.sleep(10)
            pending = list(filter(None, pool.map(check, pending)))
            if not pending:
                print(f'Live check OK: {len(expected)} files at {base}', flush=True)
                return
            print(f'Waiting for {len(pending)} file(s) on Pages', flush=True)
    raise SystemExit(f'Pages did not return the current files: {pending}')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--live')
    ap.add_argument('--attempts', type=int, default=17)
    args = ap.parse_args()
    local()
    if args.live:
        live(args.live, args.attempts)
