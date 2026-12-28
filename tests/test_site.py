"""Run after the build with python3 -m unittest discover -s tests."""
from html.parser import HTMLParser
from io import BytesIO
import os
from pathlib import Path
import re
from unittest import TestCase
from urllib.parse import unquote, urljoin, urlsplit

from serve import DIST as OUT, PUBLIC, PortfolioHandler

ORIGIN = (os.environ.get('SITE_URL') or 'https://unberdavid.com').rstrip('/')
CSP = (
    "default-src 'none'; script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src https://fonts.gstatic.com; img-src 'self'; "
    "base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'; "
    "worker-src 'none'; connect-src 'none'; manifest-src 'none'; media-src 'none'"
)

EXPECTED_PAGES = {
    'index.html',
    '404.html',
    'about/index.html',
    'contact/index.html',
    'projects/index.html',
    'findings/index.html',
    'findings/thinkphp-template-selection-rce/index.html',
    'findings/vue-compat-deepmergedata-proto-pollution/index.html',
    'findings/vue-ssr-dynamic-component-tag-injection/index.html',
    'findings/vue-ssr-transitiongroup-tag-injection/index.html',
    'findings/react-fizz-identifierprefix-injection/index.html',
}
EXPECTED_ASSETS = {
    'favicon.svg',
    'illustrations.svg',
    'unber-face.svg',
    'assets/previews/about.png',
    'assets/previews/contact.png',
    'assets/previews/findings.png',
    'assets/previews/home.png',
    'assets/previews/projects.png',
    'assets/previews/react-fizz-identifierprefix-injection.png',
    'assets/previews/thinkphp-template-selection-rce.png',
    'assets/previews/vue-compat-deepmergedata-proto-pollution.png',
    'assets/previews/vue-ssr-dynamic-component-tag-injection.png',
    'assets/previews/vue-ssr-transitiongroup-tag-injection.png',
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = []
        self.links = []
        self.nav = []
        self.active = []
        self.active_value = []
        self.scripts = []
        self.inline_scripts = []
        self.stylesheets = []
        self.meta = {}
        self.canonical = []
        self.unsafe = []
        self.embedded = []
        self.h1 = 0
        self.title = ''
        self._in_title = False
        self._in_nav = False
        self._in_script = False
        self._script_has_src = False
        self._inline_script_buffer = ''
        self.feed(path.read_text(encoding='utf-8'))

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if 'id' in attr:
            self.ids.append(attr['id'])
        if tag == 'nav' and attr.get('aria-label') == 'Main':
            self._in_nav = True
        if tag == 'h1':
            self.h1 += 1
        if tag == 'title':
            self._in_title = True
        if tag == 'script':
            self._in_script = True
            self._script_has_src = 'src' in attr
            self._inline_script_buffer = ''
            if 'src' in attr:
                self.scripts.append(attr['src'])
            else:
                self.inline_scripts.append(attr)
        if tag == 'link':
            if attr.get('rel') == 'canonical' and 'href' in attr:
                self.canonical.append(attr['href'])
            if attr.get('rel') == 'stylesheet' and 'href' in attr:
                self.stylesheets.append(attr['href'])
        if tag == 'meta':
            key = attr.get('property') or attr.get('name') or attr.get('http-equiv')
            if key:
                self.meta[key.lower()] = attr.get('content', '')
        if self._in_nav and tag == 'a':
            self.nav.append(attr['href'])
            if 'aria-current' in attr:
                self.active.append(attr['href'])
                self.active_value.append(attr['aria-current'])
        for name, value in attrs:
            if name.lower().startswith('on'):
                self.unsafe.append((tag, name, value))
        if tag in ('iframe', 'object', 'embed'):
            self.embedded.append(tag)
        for key in ('href', 'src'):
            if key in attr:
                self.links.append(attr[key])
                if attr[key].strip().lower().startswith(('javascript:', 'data:text/html')):
                    self.unsafe.append((tag, key, attr[key]))

    def handle_endtag(self, tag):
        if tag == 'nav':
            self._in_nav = False
        if tag == 'title':
            self._in_title = False
        if tag == 'script':
            if not self._script_has_src and self._inline_script_buffer.strip():
                self.inline_scripts.append({'inline': self._inline_script_buffer})
            self._in_script = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self._in_script and not self._script_has_src:
            self._inline_script_buffer += data


def target_file(path):
    path = path.lstrip('/')
    if path == '' or path.endswith('/'):
        path += 'index.html'
    return path


class SiteTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = {
            f.relative_to(OUT).as_posix()
            for f in OUT.rglob('*')
            if f.is_file()
        }
        cls.pages = {
            name: Page(OUT / name)
            for name in sorted(cls.files)
            if name.endswith('.html')
        }

    def test_build_output(self):
        self.assertTrue(OUT.is_dir())
        self.assertEqual({name for name in self.files if name.endswith('.html')}, EXPECTED_PAGES)
        self.assertEqual(self.pages.keys(), EXPECTED_PAGES)
        self.assertTrue(EXPECTED_ASSETS.issubset(self.files))
        self.assertTrue(any(name.endswith('.css') for name in self.files))
        self.assertTrue(any(name.endswith('.js') for name in self.files))
        for name in self.files:
            self.assertFalse(
                name.endswith(('.astro', '.ts', '.tsx', '.mdx', '.mjs', '.map')),
                name,
            )
            self.assertNotEqual(Path(name).name, 'package.json')

    def test_pages(self):
        active_expectations = {
            'index.html': (['/'], ['page']),
            'about/index.html': (['/about/'], ['page']),
            'contact/index.html': (['/contact/'], ['page']),
            'projects/index.html': (['/projects/'], ['page']),
            'findings/index.html': (['/findings/'], ['page']),
            'findings/thinkphp-template-selection-rce/index.html': (['/findings/'], ['location']),
            'findings/vue-compat-deepmergedata-proto-pollution/index.html': (['/findings/'], ['location']),
            'findings/vue-ssr-dynamic-component-tag-injection/index.html': (['/findings/'], ['location']),
            'findings/vue-ssr-transitiongroup-tag-injection/index.html': (['/findings/'], ['location']),
            'findings/react-fizz-identifierprefix-injection/index.html': (['/findings/'], ['location']),
            '404.html': ([], []),
        }
        for file, page in self.pages.items():
            with self.subTest(page=file):
                self.assertEqual(len(page.ids), len(set(page.ids)))
                self.assertEqual(page.nav, ['/', '/findings/', '/projects/', '/about/', '/contact/'])
                self.assertEqual(page.active, active_expectations[file][0])
                self.assertEqual(page.active_value, active_expectations[file][1])
                self.assertEqual(page.h1, 1)
                self.assertLessEqual(len(page.title), 70)
                self.assertTrue(page.title)
                self.assertEqual(page.inline_scripts, [])
                self.assertTrue(page.scripts)
                for src in page.scripts:
                    self.assertFalse(urlsplit(src).scheme, src)
                    self.assertTrue(src.startswith('/'), src)
                    self.assertIn(src.lstrip('/'), self.files)
                self.assertEqual(page.meta.get('content-security-policy'), CSP)
                self.assertEqual(page.meta.get('referrer'), 'strict-origin-when-cross-origin')
                self.assertEqual(page.meta.get('viewport'), 'width=device-width, initial-scale=1')
                self.assertEqual(page.unsafe, [])
                self.assertEqual(page.embedded, [])

                for link in page.links:
                    if link.startswith('#'):
                        self.assertIn(link[1:], page.ids, link)
                        continue
                    url = urlsplit(urljoin('/' + file, link))
                    if url.scheme:
                        self.assertIn(url.scheme, {'https', 'mailto'}, link)
                        continue
                    self.assertNotIn('index.html', link)
                    target = target_file(unquote(url.path))
                    self.assertIn(target, self.files, link)
                    if url.fragment and target in self.pages:
                        self.assertIn(url.fragment, self.pages[target].ids, link)

                if file == '404.html':
                    self.assertFalse(page.canonical)
                    self.assertEqual(page.meta.get('robots'), 'noindex')
                    self.assertNotIn('og:title', page.meta)
                    self.assertNotIn('og:image', page.meta)
                    self.assertNotIn('twitter:card', page.meta)
                    self.assertFalse(any('fonts.googleapis.com' in link for link in page.links))
                    continue

                self.assertEqual(len(page.canonical), 1)
                canonical = urlsplit(page.canonical[0])
                expected_path = '/' if file == 'index.html' else '/' + file[:-len('index.html')]
                self.assertEqual(page.canonical[0], ORIGIN + expected_path)
                self.assertEqual(page.meta.get('og:url'), ORIGIN + expected_path)
                self.assertEqual(page.meta.get('og:site_name'), 'Unber')
                self.assertIn(page.meta.get('og:type'), {'website', 'article'})
                self.assertTrue(page.meta.get('og:title'))
                self.assertTrue(page.meta.get('og:description'))
                self.assertTrue(page.meta.get('description'))
                self.assertEqual(page.meta.get('twitter:card'), 'summary_large_image')
                self.assertEqual(page.meta.get('twitter:creator'), '@unbe_r')
                for key in ('og:image', 'twitter:image'):
                    image = urlsplit(page.meta[key])
                    self.assertEqual(image.scheme, 'https')
                    self.assertEqual(image.hostname, urlsplit(ORIGIN).hostname)
                    self.assertIn(image.path.lstrip('/'), self.files)

    def test_findings_content(self):
        expected_order = [
            'findings/thinkphp-template-selection-rce/index.html',
            'findings/vue-compat-deepmergedata-proto-pollution/index.html',
            'findings/vue-ssr-dynamic-component-tag-injection/index.html',
            'findings/vue-ssr-transitiongroup-tag-injection/index.html',
            'findings/react-fizz-identifierprefix-injection/index.html',
        ]
        articles = expected_order
        for index, file in enumerate(articles):
            page = self.pages[file]
            article_html = (OUT / file).read_text()
            self.assertIn('class="prose"', article_html)
            self.assertIn('class="toc"', article_html)
            self.assertNotIn('class="contents"', article_html)
            self.assertEqual(page.meta.get('og:type'), 'article')
            if index > 0:
                self.assertIn(f'rel="prev" href="/findings/{Path(articles[index - 1]).parent.name}/"',
                              (OUT / file).read_text())
            if index < len(articles) - 1:
                self.assertIn(f'rel="next" href="/findings/{Path(articles[index + 1]).parent.name}/"',
                              (OUT / file).read_text())

        react = self.pages['findings/react-fizz-identifierprefix-injection/index.html']
        for section in ('environment', 'how-it-works', 'why-i-think-this-is-an-oversight', 'limits-impact'):
            self.assertIn(section, react.ids)
        for anchor in react.links:
            if anchor.startswith('#environment') or anchor.startswith('#limits-impact'):
                self.assertIn(anchor[1:], react.ids)
        self.assertTrue(any(href == '#environment' for href in react.links))

    def test_stylesheets_and_scripts(self):
        css_files = [name for name in self.files if name.endswith('.css')]
        self.assertTrue(css_files)
        for file in css_files:
            stylesheet = (OUT / file).read_text(encoding='utf-8')
            for value in re.findall(r'url\(\s*([^)]+?)\s*\)', stylesheet):
                value = value.strip('\'"')
                if value.startswith(('data:', 'https://', 'http://', '#')):
                    continue
                target = target_file(urlsplit(urljoin('/' + file, value)).path)
                with self.subTest(stylesheet=file, value=value):
                    self.assertIn(target, self.files)
            self.assertIn('tailwindcss v4', stylesheet)
            self.assertNoInlineCssImport(stylesheet)
            for selector in (
                '.sr-only', '.max-w-\\[42rem\\]', '.w-\\[min\\(100\\%\\,440px\\)\\]',
                '.tabular-nums', '.border-rule', '.grid-cols-2',
                '.landscape', '.prose', '.toc', 'border:0 solid',
            ):
                with self.subTest(stylesheet=file, selector=selector):
                    self.assertIn(selector, stylesheet)

        home = self.pages['index.html']
        self.assertTrue(any(link.startswith('/_astro/') and link.endswith('.css') for link in home.stylesheets))
        self.assertTrue(any(src.endswith('.js') for src in home.scripts))
        self.assertIn('class="landscape"', (OUT / 'index.html').read_text())

    def assertNoInlineCssImport(self, stylesheet):
        self.assertNotIn('@import url(', stylesheet)

    def test_legacy_html_redirects(self):
        class Request:
            def __init__(self, path):
                self.path = path

            def makefile(self, *args):
                return BytesIO(f'GET {self.path} HTTP/1.1\r\nHost: localhost\r\n\r\n'.encode())

            def sendall(self, data):
                self.response.write(data)

        class Handler(PortfolioHandler):
            def log_message(self, *args):
                pass

        expected = {
            '/index.html': '/',
            '/about/index.html': '/about/',
            '/contact/index.html': '/contact/',
            '/projects/index.html': '/projects/',
            '/findings/index.html': '/findings/',
            '/findings/thinkphp-template-selection-rce/index.html': '/findings/thinkphp-template-selection-rce/',
            '/findings/vue-compat-deepmergedata-proto-pollution/index.html': '/findings/vue-compat-deepmergedata-proto-pollution/',
            '/findings/vue-ssr-dynamic-component-tag-injection/index.html': '/findings/vue-ssr-dynamic-component-tag-injection/',
            '/findings/vue-ssr-transitiongroup-tag-injection/index.html': '/findings/vue-ssr-transitiongroup-tag-injection/',
            '/findings/react-fizz-identifierprefix-injection/index.html': '/findings/react-fizz-identifierprefix-injection/',
            '/404.html': '/',
        }
        for route, location in expected.items():
            response = BytesIO()
            req = Request(route)
            req.response = response
            Handler(req, ('127.0.0.1', 1234), None, directory=OUT)
            headers = response.getvalue().split(b'\r\n\r\n', 1)[0]
            self.assertIn(b'301', headers.splitlines()[0], route)
            self.assertIn(f'Location: {location}'.encode(), headers, route)
            self.assertIn(b'X-Content-Type-Options: nosniff', headers, route)

    def test_browser_scripts_have_no_html_sinks(self):
        source_root = Path(__file__).resolve().parent.parent
        forbidden = re.compile(
            r'\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval|Function)\b'
        )
        browser_sources = [
            path
            for folder in (source_root / 'src' / 'scripts', source_root / 'src' / 'lib')
            for path in sorted(folder.glob('*.ts'))
        ]
        self.assertTrue(browser_sources)
        for path in browser_sources:
            text = path.read_text(encoding='utf-8')
            self.assertIsNone(forbidden.search(text), path)

    def test_code_composition(self):
        source_root = Path(__file__).resolve().parent.parent
        groups = {
            '.astro': 'ASTRO',
            '.mdx': 'MDX',
            '.ts': 'TS',
            '.tsx': 'TS',
            '.css': 'CSS',
            '.svg': 'SVG',
        }
        counts = {label: 0 for label in ('ASTRO', 'MDX', 'TS', 'CSS', 'SVG')}

        def add_file(path):
            label = groups.get(path.suffix.lower())
            if not label:
                return
            text = path.read_text(encoding='utf-8').replace('\r\n', '\n').replace('\r', '\n').rstrip()
            counts[label] += len(text.split('\n'))

        for base in ('src', 'public'):
            for path in sorted((source_root / base).rglob('*')):
                relative = path.relative_to(source_root)
                if not path.is_file() or any(part.startswith('.') for part in relative.parts):
                    continue
                add_file(path)
        add_file(source_root / 'astro.config.ts')

        rows = sorted(((label, count) for label, count in counts.items() if count > 0),
                      key=lambda row: -row[1])
        maximum = rows[0][1]
        expected = [
            (label, int(count / maximum * 100 + 0.5), count)
            for label, count in rows
        ]
        home = (OUT / 'index.html').read_text(encoding='utf-8')
        actual = [
            (label, int(length), int(count))
            for label, length, count in re.findall(
                r'<div><b>([^<]+)</b><i style="--length:(\d+)%"></i>(\d+)</div>', home
            )
        ]
        self.assertEqual(actual, expected)

    def test_preview_handler(self):
        routes = [
            '/', '/about/', '/contact/', '/projects/', '/findings/',
            '/findings/thinkphp-template-selection-rce/',
            '/findings/react-fizz-identifierprefix-injection/',
            '/favicon.svg', '/illustrations.svg', '/unber-face.svg',
            '/assets/previews/home.png',
        ]
        css = next(name for name in sorted(self.files) if name.endswith('.css'))
        js = next(name for name in sorted(self.files) if name.endswith('.js'))
        routes += ['/' + css, '/' + js]

        class Request:
            def __init__(self, path):
                self.path = path

            def makefile(self, *args):
                return BytesIO(f'GET {self.path} HTTP/1.1\r\nHost: localhost\r\n\r\n'.encode())

            def sendall(self, data):
                self.response.write(data)

        class Handler(PortfolioHandler):
            def log_message(self, *args):
                pass

        def request(path):
            response = BytesIO()
            req = Request(path)
            req.response = response
            Handler(req, ('127.0.0.1', 1234), None, directory=OUT)
            headers, body = response.getvalue().split(b'\r\n\r\n', 1)
            return headers, body

        for route in routes:
            headers, body = request(route)
            self.assertIn(b'200', headers.splitlines()[0], route)
            self.assertIn(b'X-Content-Type-Options: nosniff', headers)
            self.assertIn(b"Content-Security-Policy: frame-ancestors 'none'", headers)
            self.assertIn(b'Referrer-Policy: strict-origin-when-cross-origin', headers)
            self.assertIn(b'X-Frame-Options: DENY', headers)
            self.assertIn(b'X-Permitted-Cross-Domain-Policies: none', headers)
            self.assertIn(b'Cross-Origin-Opener-Policy: same-origin', headers)
            self.assertIn(b'Cross-Origin-Resource-Policy: same-origin', headers)
            self.assertIn(b'Permissions-Policy: accelerometer=()', headers)
            self.assertTrue(body)

        for route in ('/missing-page', '/package.json', '/../package.json', '/_astro/does-not-exist.js'):
            headers, body = request(route)
            self.assertIn(b'404', headers.splitlines()[0], route)
            self.assertEqual(body, (OUT / '404.html').read_bytes())
            self.assertIn(b'X-Content-Type-Options: nosniff', headers)
