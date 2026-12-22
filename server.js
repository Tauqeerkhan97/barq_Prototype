// BARQ server: serves the website and records visitors. No packages needed, only Node.js.
// Run:  node server.js     Then open http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "barq123"; // CHANGE THIS before going live
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const FILE = path.join(DATA_DIR, "visits.json");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png"
};
const PUBLIC_FILES = new Set(["index.html", "admin.html", "style.css", "script.js", "logo.jpeg"]);

let visits = {};
fs.mkdirSync(DATA_DIR, { recursive: true });
try { visits = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { visits = {}; }

let timer = null;
function persist() {
  if (timer) return;
  timer = setTimeout(function () {
    timer = null;
    fs.writeFile(FILE, JSON.stringify(visits), function () {});
  }, 2000);
}

const str = function (v, n) { return String(v == null ? "" : v).slice(0, n); };

function readBody(req, cb) {
  let b = "";
  req.on("data", function (c) { b += c; if (b.length > 5000) req.destroy(); });
  req.on("end", function () { cb(b); });
}

http.createServer(function (req, res) {
  const u = new URL(req.url, "http://localhost");

  // 1) Website sends each visit here
  if (req.method === "POST" && u.pathname === "/api/visit") {
    return readBody(req, function (b) {
      try {
        const r = JSON.parse(b);
        if (!r.sid) throw new Error("no sid");
        const id = str(r.sid, 20);
        visits[id] = {
          sid: id,
          vid: str(r.vid, 20),
          start: Number(r.start) || Date.now(),
          last: Date.now(),
          secs: Math.max(0, Number(r.secs) || 0),
          dev: str(r.dev, 10),
          ref: str(r.ref, 80),
          sec: str(r.sec, 200),
          ev: str(r.ev, 300)
        };
        persist();
        res.writeHead(204); res.end();
      } catch (e) { res.writeHead(400); res.end(); }
    });
  }

  // 2) Admin dashboard reads visits here (needs the key)
  if (u.pathname === "/api/visits") {
    if (u.searchParams.get("key") !== ADMIN_KEY) { res.writeHead(401); return res.end("Wrong key"); }
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    return res.end(JSON.stringify(Object.values(visits)));
  }

  // 3) Static files
  const name = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
  if (!PUBLIC_FILES.has(name)) { res.writeHead(404); return res.end("Not found"); }
  fs.readFile(path.join(ROOT, name), function (err, data) {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(PORT, function () {
  console.log("BARQ is running:  http://localhost:" + PORT);
  console.log("Admin dashboard:  http://localhost:" + PORT + "/admin.html  (key: " + ADMIN_KEY + ")");
});
