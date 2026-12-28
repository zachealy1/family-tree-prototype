"""Start the local archive without exposing the repository or research files."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ArchiveServer(ThreadingHTTPServer):
    # Allow simultaneous browser tabs to request scripts, fonts and data.
    request_queue_size = 128


class ArchiveHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def list_directory(self, path):
        self.send_error(404)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8791)
    args = parser.parse_args()
    handler = partial(ArchiveHandler, directory=str(Path(__file__).resolve().parent / "app"))
    with ArchiveServer(("127.0.0.1", args.port), handler) as server:
        print(f"Alder Family Archive at http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
