import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewServer(ThreadingHTTPServer):
    # Parallel Chromium workers can open more than five asset connections at once.
    request_queue_size = 64


if __name__ == '__main__':
    dist = Path(__file__).resolve().parents[1] / 'dist'
    if not all((dist / asset).is_file() for asset in ('index.html', 'react/app.js')):
        sys.exit('Atlas E2E: dist is incomplete. Run npm run build first.')
    handler = partial(SimpleHTTPRequestHandler, directory=str(dist))
    with PreviewServer(('127.0.0.1', int(sys.argv[1])), handler) as server:
        server.serve_forever()
