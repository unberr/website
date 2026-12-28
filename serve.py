"""Loopback-only preview of the Astro build output in dist/."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
DIST = ROOT / 'dist'
PUBLIC = {
    file.relative_to(DIST).as_posix()
    for file in DIST.rglob('*')
    if file.is_file()
} if DIST.is_dir() else set()

# Match the production xtq-web redirects for legacy .html URLs.
HTML_REDIRECTS = {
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


class PortfolioHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "frame-ancestors 'none'")
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('X-Permitted-Cross-Domain-Policies', 'none')
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header(
            'Permissions-Policy',
            'accelerometer=(), autoplay=(), camera=(), geolocation=(), gyroscope=(), '
            'magnetometer=(), microphone=(), midi=(), payment=(), usb=()',
        )
        super().end_headers()

    def send_head(self):
        redirect = HTML_REDIRECTS.get(unquote(urlsplit(self.path).path))
        if redirect:
            self.send_response(301)
            self.send_header('Location', redirect)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        path = Path(self.translate_path(self.path))
        file = path / 'index.html' if path.is_dir() else path
        try:
            relative = file.resolve().relative_to(DIST.resolve()).as_posix()
        except ValueError:
            relative = None
        if file.resolve() != file or relative not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def send_error(self, code, message=None, explain=None):
        if code != 404:
            return super().send_error(code, message, explain)
        content = (DIST / '404.html').read_bytes()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(content)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(content)

    def list_directory(self, path):
        self.send_error(404)


if __name__ == '__main__':
    handler = partial(PortfolioHandler, directory=DIST)
    ThreadingHTTPServer(('127.0.0.1', 4321), handler).serve_forever()
