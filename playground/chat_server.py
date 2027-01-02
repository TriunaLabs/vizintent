"""Serve the built VizIntent chat locally. Only the question and choice metadata reach LAYA."""
import argparse
import json
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock
from time import monotonic
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

ROOT = Path(__file__).resolve().parent / "dist"
TYPES = {"js": "text/javascript", "css": "text/css", "svg": "image/svg+xml",
         "html": "text/html", "woff2": "font/woff2", "json": "application/json", "txt": "text/plain"}


def predict(agent, request):
    question, choice = request["question"], request["choice"]
    if not isinstance(question, str) or not 0 < len(question) <= 600:
        raise ValueError("Expected a short question")
    options = choice["criteria"]
    if not isinstance(options, dict) or not 2 <= len(options) <= 10:
        raise ValueError("Expected two to ten choices")
    labels = [chr(65+i) for i in range(len(options))]
    if list(options) != labels or any(not isinstance(v, str) or len(v) > 500 for v in options.values()):
        raise ValueError("Invalid choices")
    flipped = dict(zip(labels, reversed(labels)))
    def run(criteria):
        task = {"type": "choice", "instructions": "Which visual best answers the request? Choose the most useful encoding for the stated goal.", "criteria": criteria}
        return agent.predict(question, {"visual": task})["answers"]["visual"]
    original = run(options)
    reverse = run({k: options[v] for k, v in flipped.items()})
    if any(r.get("abstain") or r.get("route") == "review" for r in (original, reverse)) or original["choice"] != flipped[reverse["choice"]]:
        return {"abstain": True}
    return {"choice": original["choice"], "probabilities": original["probabilities"]}


class Chat(BaseHTTPRequestHandler):
    def reply(self, status, data, kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; connect-src 'self'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") != self.server.host:
            return self.reply(403, b"{}")
        path = self.path.partition("?")[0]
        name = "index.html" if path == "/" else path[1:]
        kind = TYPES.get(name.rsplit(".", 1)[-1])
        if not kind or not re.fullmatch(r"[a-zA-Z0-9_-]+(?:\.[a-z0-9]+)+", name) or not (ROOT/name).is_file():
            return self.reply(404, b"{}")
        data = (ROOT/name).read_bytes()
        if name == "index.html":
            data = data.replace(b'<html lang="en">', b'<html lang="en" data-laya="local">')
        self.server.last_activity = monotonic()
        self.reply(200, data, kind)

    def do_POST(self):
        if (self.headers.get("Host") != self.server.host or
                self.headers.get("Origin") != "http://" + self.server.host or
                self.path != "/_laya/rank" or self.headers.get_content_type() != "application/json"):
            return self.reply(403, b"{}")
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 16000:
                raise ValueError()
            inp = json.loads(self.rfile.read(size))
            with self.server.inference:
                result = predict(self.server.agent, inp)
            data = json.dumps(result, allow_nan=False).encode()
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400, b"{}")
        except Exception:
            return self.reply(503, b"{}")
        self.server.last_activity = monotonic()
        self.reply(200, data)

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True, type=Path)
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--port", default=4186, type=int)
    parser.add_argument("--idle-minutes", type=int, default=30, help="Exit after this many idle minutes. Zero disables the idle timeout.")
    args = parser.parse_args()
    if args.idle_minutes < 0:
        parser.error("Set a nonnegative idle timeout.")
    if not (ROOT/"index.html").exists():
        parser.error("Run npm run build --prefix playground first.")
    if not (args.checkpoint/"model.safetensors").is_file():
        parser.error("Supply a local English checkpoint folder.")
    import torch
    import laya
    torch.set_num_threads(min(4, torch.get_num_threads()))
    with ThreadingHTTPServer(("127.0.0.1", args.port), Chat) as server:
        server.host = "127.0.0.1:" + str(server.server_port)
        server.inference = Lock()
        server.agent = laya.Agent(str(args.checkpoint.resolve()), device=args.device)
        print("http://" + server.host + "/#chat", flush=True)
        server.timeout = 3
        server.last_activity = monotonic()
        try:
            while not args.idle_minutes or monotonic()-server.last_activity < 60*args.idle_minutes:
                server.handle_request()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
