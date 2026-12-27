# Stub of Hermes api_server for client-logic tests (no real gateway, no keys).
import json, os, time, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STATE = {"msgs": [], "runs": {}, "seq": 0}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _send(self, code, obj, ctype="application/json"):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self._cors()
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/stub/state":
            return self._send(200, {"msgs": STATE["msgs"], "steers": STATE.get("steer_log", []), "runs": STATE["runs"]})
        if self.path.startswith("/v1/runs/"):
            rid = self.path.split("/")[3]
            st = STATE["runs"].get(rid)
            if not st:
                return self._send(404, {"error": {"message": "Run not found", "code": "run_not_found"}})
            if st.get("stop"):
                st["status"] = "cancelled"
            elif time.time() - st["t0"] >= st["dur"]:
                if st["status"] != "completed":
                    st["status"] = "completed"
                    st["output"] = "stub runs ok: " + st["input"]
                    STATE["msgs"].append({"role": "user", "content": st["input"]})
                    for sv in st.get("steers", []):
                        STATE["msgs"].append({"role": "user", "content": sv})
                    STATE["msgs"].append({"role": "assistant", "content": st["output"]})
            else:
                st["status"] = "running"
            return self._send(200, {"object": "hermes.run", "run_id": rid, "status": st["status"],
                                    "tool": "execute_code" if st["status"] == "running" else "",
                                    "progress_at": st["t0"],
                                    "output": st.get("output", ""), "error": st.get("error", ""),
                                    "usage": {"total_tokens": 42} if st["status"] == "completed" else {}})
        if self.path == "/api/sessions":
            self._send(200, {"data": [{"id": "stub1"}]})
        elif self.path.endswith("/messages"):
            self._send(200, {"data": STATE["msgs"]})
        elif self.path.endswith("/model"):
            self._send(200, {"ok": True})
        else:
            self._send(404, {"error": {"message": "nope"}})

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(n) or b"{}")
        if self.path == "/v1/runs":
            STATE["seq"] += 1
            rid = "run_stub_%d" % STATE["seq"]
            dur = 120 if str(body.get("input", "")).startswith("долго") else (6 if str(body.get("input", "")).startswith("безстир") else 2)
            STATE["runs"][rid] = {"status": "queued", "t0": time.time(), "dur": dur,
                                  "input": body.get("input", ""), "session_id": body.get("session_id"),
                                  "no_steer": str(body.get("input", "")).startswith("безстир")}
            return self._send(202, {"run_id": rid, "status": "started", "replayed": False})
        if self.path.startswith("/v1/runs/") and self.path.endswith("/steer"):
            rid = self.path.split("/")[3]
            st = STATE["runs"].get(rid)
            if not st:
                return self._send(404, {"error": {"message": "Run not found"}})
            if st["status"] in ("completed", "cancelled", "failed") or st.get("stop") or st.get("no_steer"):
                return self._send(409, {"error": {"message": "Run is not currently accepting steer input: " + rid,
                                                  "code": "run_not_accepting_steer"}})
            txt = str(body.get("input") or body.get("message") or "").strip()
            if not txt:
                return self._send(400, {"error": {"message": "Missing non-empty steer text"}})
            st.setdefault("steers", []).append(txt)
            STATE.setdefault("steer_log", []).append({"run": rid, "input": txt, "t": time.time()})
            return self._send(200, {"object": "hermes.run.steer", "run_id": rid, "accepted": True})
        if self.path.startswith("/v1/runs/") and self.path.endswith("/stop"):
            rid = self.path.split("/")[3]
            st = STATE["runs"].get(rid)
            if not st:
                return self._send(404, {"error": {"message": "Run not found"}})
            st["stop"] = True
            return self._send(200, {"run_id": rid, "status": "stopping"})
        if self.path == "/stub/add":
            STATE["msgs"].append({"role": body.get("role", "user"), "content": body.get("content", "")})
            return self._send(200, {"ok": True})
        if self.path == "/api/sessions":
            self._send(200, {"session": {"id": "stub1"}})
        elif self.path.endswith("/model"):
            self._send(200, {"ok": True})
        elif self.path.endswith("/chat"):
            STATE["msgs"].append({"role": "user", "content": body.get("message")})
            STATE["msgs"].append({"role": "assistant", "content": "stub plain ok"})
            self._send(200, {"ok": True})
        elif self.path.endswith("/chat/stream"):
            STATE["msgs"].append({"role": "user", "content": body.get("message")})
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self._cors()
            self.end_headers()
            def ev(name, data):
                self.wfile.write(("event: %s\ndata: %s\n\n" % (name, json.dumps(data))).encode())
                self.wfile.flush()
            ev("run.started", {})
            time.sleep(0.2)
            for part in ("stub ", "stream ", "ok"):
                ev("assistant.delta", {"delta": part})
                time.sleep(0.2)
            text = "stub stream ok"
            STATE["msgs"].append({"role": "assistant", "content": text})
            ev("assistant.completed", {"messages": [{"role": "assistant", "content": text}]})
            ev("run.completed", {"usage": {"total_tokens": 42}})
            ev("done", {})
        else:
            self._send(404, {"error": {"message": "nope"}})

if __name__ == "__main__":
    port = int(os.environ.get("STUB_PORT", "1863"))
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()