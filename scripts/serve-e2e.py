import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewServer(ThreadingHTTPServer):
    # Parallel Chromium workers can open more than five asset connections at once.
    request_queue_size = 64


def read_headers(dist):
    """Apply the same global headers as the static host (dist/_headers, '/*' block) so e2e runs under the real CSP."""
    path = dist / '_headers'
    headers, active = [], False
    if not path.is_file():
        return headers
    for raw in path.read_text(encoding='utf-8').splitlines():
        if not raw.strip():
            continue
        if not raw.startswith((' ', '\t')):
            active = raw.strip() == '/*'
            continue
        if active and ':' in raw:
            name, value = raw.strip().split(':', 1)
            headers.append((name.strip(), value.strip()))
    return headers


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript'}
    site_headers = []

    def end_headers(self):
        for name, value in self.site_headers:
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, format, *args):
        pass

    def do_GET(self):
        # ATLAS_FIRST_RUN=starter asks the app (meta tag, no script) to create the starter agency instead of the
        # full one when a browser has no workspace yet. A request with ?first-run=default keeps the product default.
        path, _, query = self.path.partition('?')
        first_run = os.environ.get('ATLAS_FIRST_RUN', '')
        page = Path(self.directory) / (path.lstrip('/') + ('index.html' if path.endswith('/') else ''))
        if (
            first_run == 'starter'
            and 'first-run=default' not in query
            and page.name == 'index.html'
            and page.resolve().is_relative_to(Path(self.directory).resolve())
            and page.is_file()
        ):
            body = page.read_text(encoding='utf-8').replace(
                '<head>', '<head>\n    <meta name="atlas-first-run" content="starter" />', 1
            ).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


if __name__ == '__main__':
    dist = Path(__file__).resolve().parents[1] / 'dist'
    if not all((dist / asset).is_file() for asset in ('index.html', 'react/app.js')):
        sys.exit('Atlas E2E: dist is incomplete. Run npm run build first.')
    Handler.site_headers = read_headers(dist)
    if not any(name.lower() == 'content-security-policy' for name, _ in Handler.site_headers):
        sys.exit('Atlas E2E: dist/_headers has no Content-Security-Policy for /*.')
    handler = partial(Handler, directory=str(dist))
    with PreviewServer(('127.0.0.1', int(sys.argv[1])), handler) as server:
        server.serve_forever()
